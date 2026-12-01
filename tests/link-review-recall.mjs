import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {readFileSync,readdirSync,realpathSync} from 'node:fs';
import {createRequire} from 'node:module';
// Security audit 01.12.2026 (fingerprint lib/supplier-link-review.ts:stale:pending-review-revived-after-recall-redispatch).
// A link waiting for the admin's manual check belongs to the delivery it was reported on. When the admin pulls the
// article back (sent -> revisions) and sends the fixed version again, the old link must not come back as pending, must
// not be approvable as the publication of the new version, and an old rejection note is not shown on the next delivery.
// Needs `npm run build` first.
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
 const review=async(status,extra={})=>run("INSERT INTO records(id,kind,user_id,data,created,updated) VALUES ('supplier-link-review:art-1','supplier_link_review','client',?,?,?) ON CONFLICT(id) DO UPDATE SET data=excluded.data",JSON.stringify({status,article_id:'art-1',order_id:'order-1',url:'https://site.example.test/old-version',review_reason:'the page did not answer',submitted_at:new Date().toISOString(),submitted_by:'owner',via:'token',history:[],...extra}),stamp,stamp);
 const resend=async id=>{await run("UPDATE articles SET status='sent',content='<p>Version two</p>',version=version+1 WHERE id='art-1'");return link(id);};
 // 1. The supplier's link waits for the manual check (as saveLinkReview stores it); the admin sees it.
 const first=await link('tok-1');await review('pending');
 check((await api('articles/art-1')).article.link_review?.url==='https://site.example.test/old-version','admin sees the waiting link');
 check((await api('supplier/'+first,{user:null})).article.link_review?.status==='pending','supplier sees it waiting');
 // 2. Recall, fix, send again.
 await api('articles/art-1/status',{method:'POST',body:{status:'revisions',version:await version(),note:'Please change the intro'}});
 const second=await resend('tok-2');
 check((await api('articles/art-1')).article.link_review==null,'the old link is not shown as waiting on the new delivery');
 check((await api('supplier/'+second,{user:null})).article.link_review==null,'the new link page shows the report form, not the old link');
 const queue=await db.prepare("SELECT COUNT(*) AS n FROM records WHERE id='supplier-link-review:art-1' AND json_extract(data,'$.status')='pending'").first();check(queue.n===0,'nothing waits in the admin queue');
 // the admin cannot approve the old link as the publication of the new version
 await api('articles/art-1/link-review',{method:'POST',body:{decision:'approve'},status:409});
 const a=await db.prepare("SELECT status,published_url FROM articles WHERE id='art-1'").first();check(a.status==='sent'&&!a.published_url,'the article is not marked published with the old link');
 check((await db.prepare("SELECT used FROM tokens WHERE id='tok-2'").first()).used===0,'the new supplier link stays open');
 // 3. An old rejection note is not shown on the next delivery.
 await review('rejected',{decision_note:'This is the wrong article',handled_at:new Date().toISOString()});
 check((await api('supplier/'+second,{user:null})).article.link_review?.note==='This is the wrong article','the rejection shows on its own delivery');
 await api('articles/art-1/status',{method:'POST',body:{status:'revisions',version:await version(),note:'Another change'}});
 const third=await resend('tok-3');
 check((await api('supplier/'+third,{user:null})).article.link_review==null,'the old rejection is not shown on the next delivery');
 console.log('link-review-recall: ok ('+checks+' checks)');
}finally{await mf.dispose();}
