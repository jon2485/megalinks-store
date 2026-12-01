import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {readFileSync,readdirSync,realpathSync} from 'node:fs';
import {createRequire} from 'node:module';
// Security audit 01.12.2026 (fingerprint lib/supplier-article-request.ts:stale:pending-issue-revived-after-recall-redispatch).
// A supplier's fix/reject request belongs to the delivery it was filed on. When the admin pulls the article back with
// the ordinary status change (sent -> revisions) and later sends it again, the old request must not come back as the
// open request of the new delivery, and an old admin answer must not be shown on it. Needs `npm run build` first.
const require=createRequire(realpathSync('node_modules/wrangler')+'/package.json'),{Miniflare}=require('miniflare');
const mf=new Miniflare({modules:[{type:'ESModule',path:'dist/server/index.js'},...readdirSync('dist/server',{recursive:true}).filter(p=>/\.(m?js)$/.test(p)&&p!=='index.js').map(p=>({type:'ESModule',path:'dist/server/'+p}))],compatibilityDate:'2026-05-15',compatibilityFlags:['nodejs_compat'],d1Databases:['DB'],r2Buckets:['BUCKET'],bindings:{SETTINGS_ENCRYPTION_KEY:randomBytes(32).toString('base64'),POSTFLOW_OWNER_EMAIL:'owner@example.test'},assets:{directory:'dist/client',binding:'ASSETS',routerConfig:{has_user_worker:true,invoke_user_worker_ahead_of_assets:true}},cf:false,outboundService:async()=>new Response('{}',{status:200})});
const headers=user=>user?{'oai-authenticated-user-id':user,'oai-authenticated-user-email':user+'@example.test'}:{};
async function api(path,{user='owner',method='GET',body,status=200}={}){const r=await mf.dispatchFetch('https://postflow.test/api/'+path,{method,headers:{...headers(user),'Content-Type':'application/json'},body:body===undefined?undefined:JSON.stringify(body)});const text=await r.text();assert.equal(r.status,status,method+' '+path+' '+text.slice(0,300));return JSON.parse(text);}
let checks=0;const check=(v,m)=>{assert(v,m);checks++;};
try{
 const db=await mf.getD1Database('DB');for(const migration of readdirSync('drizzle').filter(f=>f.endsWith('.sql')).sort())for(const part of readFileSync('drizzle/'+migration,'utf8').split('--> statement-breakpoint').map(x=>x.trim()).filter(Boolean))await db.prepare(part).run();
 for(const user of ['owner','client'])await api('me',{user});
 const stamp=new Date().toISOString(),run=(sql,...a)=>db.prepare(sql).bind(...a).run();
 await run("INSERT INTO websites(id,name,url,category,price,dr,active,data,updated) VALUES ('site-1','Site','https://site.example.test','general',10000,40,1,'{}',?)",stamp);
 await run("INSERT INTO orders(id,user_id,number,status,subtotal,discount,vat,total,payment,paid,data,idempotency,created,updated) VALUES ('order-1','client','#1001','paid',10000,0,1800,11800,'invoice',1,'{\"vat_percent\":18}','order-1-fixture',?,?)",stamp,stamp);
 await run("INSERT INTO articles(id,order_id,user_id,website_id,status,title,content,data,updated) VALUES ('art-1','order-1','client','site-1','sent','Title','<p>Version one</p>','{}',?)",stamp);
 const link=async id=>{const raw=randomBytes(24).toString('hex'),hash=Buffer.from(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(raw))).toString('hex');
  await run("INSERT INTO tokens(id,hash,kind,user_id,resource,expires,used) VALUES (?,?,'supplier','owner','art-1',?,0)",id,hash,new Date(Date.now()+86400000).toISOString());return raw;};
 const version=async()=>Number((await db.prepare("SELECT version FROM articles WHERE id='art-1'").first()).version);
 const issue=async()=>JSON.parse((await db.prepare("SELECT data FROM records WHERE id='supplier-issue:art-1'").first()).data);
 // 1. First delivery: the supplier asks to reject the article. The admin sees it, the supplier's report is blocked.
 const first=await link('tok-1');
 await api('supplier/'+first,{user:null,method:'POST',body:{issue:'reject',text:'The site does not accept this topic'}});
 check((await api('articles/art-1')).article.issue_request?.type==='reject','admin sees the request');
 // 2. The admin pulls the article back with the ordinary status change.
 await api('articles/art-1/status',{method:'POST',body:{status:'revisions',version:await version(),note:'Please change the topic'}});
 check((await issue()).status==='returned','the open request is closed by the recall');
 // 3. The customer fixes it and it is sent again, with a new link (as dispatchArticle does: status 'sent', no hold stamps).
 await run("UPDATE articles SET status='sent',content='<p>Version two</p>',version=version+1 WHERE id='art-1'");
 const second=await link('tok-2');
 check((await api('articles/art-1')).article.issue_request==null,'the admin no longer sees the old request as current');
 check(!(await api('supplier/'+second,{user:null})).article.issue?.open,'the new link does not show the old request as open');
 const queue=await db.prepare("SELECT COUNT(*) AS n FROM records r JOIN articles a ON a.id=json_extract(r.data,'$.article_id') WHERE r.id='supplier-issue:art-1' AND json_extract(r.data,'$.status')='pending' AND a.status='sent'").first();
 check(queue.n===0,'no open request in the admin work center');
 // The new delivery can file its own request, and it is the one the admin sees.
 await api('supplier/'+second,{user:null,method:'POST',body:{issue:'fix',text:'Please shorten the second paragraph'}});
 check((await api('articles/art-1')).article.issue_request?.type==='fix','the new delivery files its own request');
 // 4. An admin answer given on a delivery that was pulled back is not shown on the next delivery.
 await api('articles/art-1/supplier-issue',{method:'POST',body:{note:'Publish as is, thanks'}});
const shown=(await api('supplier/'+second,{user:null})).article.issue;
 check(shown?.answer==='Publish as is, thanks','the answer is shown on its own delivery');
 await api('articles/art-1/status',{method:'POST',body:{status:'revisions',version:await version(),note:'One more change'}});
 await run("UPDATE articles SET status='sent',version=version+1 WHERE id='art-1'");
 const third=await link('tok-3');
 check((await api('supplier/'+third,{user:null})).article.issue==null,'the old answer is not shown on the next delivery');
 // and the new link can report its publication (the old request does not block it at the request check)
 const blocked=await mf.dispatchFetch('https://postflow.test/api/supplier/'+third,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({url:'https://site.example.test/post'})});
 check(!(await blocked.text()).includes('שלחתם בקשה למנהל'),'the publication report is not blocked by an old request');
 console.log('supplier-issue-recall: ok ('+checks+' checks)');
}finally{await mf.dispose();}
