import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {readFileSync,readdirSync,realpathSync} from 'node:fs';
import {createRequire} from 'node:module';
// Security audit 01.12.2026 (fingerprint lib/mail.ts:mailFileByToken:recalled-supplier-mail-files-reopen).
// When an admin pulls a sent article back for revisions, the download links in the supplier's earlier e-mails close
// for good: sending the article again (maybe to another supplier) must not reopen them. Needs `npm run build` first.
const require=createRequire(realpathSync('node_modules/wrangler')+'/package.json'),{Miniflare}=require('miniflare');
const mf=new Miniflare({modules:[{type:'ESModule',path:'dist/server/index.js'},...readdirSync('dist/server',{recursive:true}).filter(p=>/\.(m?js)$/.test(p)&&p!=='index.js').map(p=>({type:'ESModule',path:'dist/server/'+p}))],compatibilityDate:'2026-05-15',compatibilityFlags:['nodejs_compat'],d1Databases:['DB'],r2Buckets:['BUCKET'],bindings:{SETTINGS_ENCRYPTION_KEY:randomBytes(32).toString('base64'),POSTFLOW_OWNER_EMAIL:'owner@example.test'},assets:{directory:'dist/client',binding:'ASSETS',routerConfig:{has_user_worker:true,invoke_user_worker_ahead_of_assets:true}},cf:false,outboundService:async()=>new Response('{}',{status:200})});
const headers=user=>({'oai-authenticated-user-id':user,'oai-authenticated-user-email':user+'@example.test'});
async function api(path,{user='owner',method='GET',body,status=200}={}){const r=await mf.dispatchFetch('https://postflow.test/api/'+path,{method,headers:{...headers(user),'Content-Type':'application/json'},body:body===undefined?undefined:JSON.stringify(body)});const text=await r.text();assert.equal(r.status,status,method+' '+path+' '+text.slice(0,300));return text;}
// The links are opened from an e-mail, without signing in.
const file=async(token,n=0)=>{const r=await mf.dispatchFetch('https://postflow.test/api/mail-file/'+token+'/'+n+'/article.docx');await r.arrayBuffer();return r.status;};
const tok=()=>randomBytes(24).toString('hex');
try{
 const db=await mf.getD1Database('DB');for(const migration of readdirSync('drizzle').filter(f=>f.endsWith('.sql')).sort())for(const part of readFileSync('drizzle/'+migration,'utf8').split('--> statement-breakpoint').map(x=>x.trim()).filter(Boolean))await db.prepare(part).run();
 for(const user of ['owner','client'])await api('me',{user});
 const stamp=new Date().toISOString(),run=(sql,...a)=>db.prepare(sql).bind(...a).run();
 await run("INSERT INTO websites(id,name,url,category,price,dr,active,data,updated) VALUES ('site-1','Site','https://site.example.test','general',10000,40,1,'{}',?)",stamp);
 await run("INSERT INTO orders(id,user_id,number,status,subtotal,discount,vat,total,payment,paid,data,idempotency,created,updated) VALUES ('order-1','client','#1001','paid',10000,0,1800,11800,'invoice',1,'{\"vat_percent\":18}','order-1-fixture',?,?)",stamp,stamp);
 await run("INSERT INTO articles(id,order_id,user_id,website_id,status,title,content,data,updated) VALUES ('art-1','order-1','client','site-1','sent','Title','<p>Version one</p>','{}',?)",stamp);
 // The supplier's first e-mail, an "updated version" follow-up, and an e-mail recalled before this fix (token still set).
 const first=tok(),update=tok(),old=tok(),other=tok();
 const job=(id,token,extra={})=>run("INSERT INTO jobs(id,user_id,kind,status,data,created,updated) VALUES (?,'client','email','succeeded',?,?,?)",id,JSON.stringify({to:'old-supplier@example.test',subject:'',text:'',attach_article:'art-1',file_token:token,...extra}),stamp,stamp);
 await job('email:supplier:art-1',first);await job('email:supplier-update:art-1:2',update,{supplier_followup:'update',supplier_article:'art-1'});
 await job('email:supplier:art-1:recalled:2026-11-01T00:00:00.000Z',old);
 // A mail of another article is not touched.
 await run("INSERT INTO articles(id,order_id,user_id,website_id,status,title,content,data,updated) VALUES ('art-2','order-1','client','site-1','sent','Other','<p>Other</p>','{}',?)",stamp);
 await run("INSERT INTO jobs(id,user_id,kind,status,data,created,updated) VALUES ('email:supplier:art-2','client','email','succeeded',?,?,?)",JSON.stringify({to:'s@example.test',attach_article:'art-2',file_token:other}),stamp,stamp);
 assert.equal(await file(first),200,'the link works while the article is with the supplier');assert.equal(await file(update),200);
 // The admin pulls the article back for revisions.
 const version=Number((await db.prepare("SELECT version FROM articles WHERE id='art-1'").first()).version);
 await api('articles/art-1/status',{method:'POST',body:{status:'revisions',version,note:'Please fix the intro'}});
 assert.equal((await db.prepare("SELECT status FROM articles WHERE id='art-1'").first()).status,'revisions');
 assert.equal(await file(first),404);assert.equal(await file(update),404);
 // The article is fixed and sent again (status 'sent', then 'published'): the old links stay closed.
 await run("UPDATE articles SET status='sent',content='<p>Version two</p>' WHERE id='art-1'");
 assert.equal(await file(first),404,'the first e-mail link stays closed after the article is sent again');assert.equal(await file(update),404,'the follow-up link too');
 assert.equal(await file(old),404,'an e-mail recalled before this fix (token still set) stays closed');
 await run("UPDATE articles SET status='published' WHERE id='art-1'");
 for(const t of [first,update,old])assert.equal(await file(t),404,'and after it is published');
 // The new dispatch's own e-mail gets its own links, and they work.
 const fresh=tok();await job('email:supplier:art-1',fresh);assert.equal(await file(fresh),200,'the new e-mail link works');
 assert.equal(await file(other),200,'another article is not affected');
 // Owner 01.12.2026: the Word file downloads under its own name (code + headline), even from an older link that ends in /article.docx.
 {const r=await mf.dispatchFetch('https://postflow.test/api/mail-file/'+other+'/0/article.docx');await r.arrayBuffer();const cd=r.headers.get('content-disposition')||'';
  assert.equal(decodeURIComponent(cd.split("UTF-8''")[1]||''),'כתבה ART2 - Other.docx',cd);}
 const revoked=await db.prepare("SELECT COUNT(*) AS n FROM jobs WHERE json_extract(data,'$.files_revoked') IS NOT NULL AND json_extract(data,'$.file_token') IS NULL").first();
 assert.equal(revoked.n,3,'every earlier e-mail of the article lost its token');
 console.log('mail-file-recall: ok (links closed on recall stay closed after the article is sent and published again; new links work)');
}finally{await mf.dispose();}
