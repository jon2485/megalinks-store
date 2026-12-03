// E-mail preferences end to end (owner 03.12.2026): the account tab API, the send path (a kind turned off is not sent,
// the rest carry the footer line and List-Unsubscribe), and the unsubscribe link (page, one-click POST, undo).
// Runs the built worker (npm run build) on Miniflare. Fictional data only; Resend is stubbed.
import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {readFileSync,realpathSync,readdirSync} from 'node:fs';
import {createRequire} from 'node:module';
const require=createRequire(realpathSync('node_modules/wrangler')+'/package.json'),{Miniflare}=require('miniflare');
let checks=0;const ok=(c,m)=>{assert(c,m);checks++;};
const sent=[];
const mf=new Miniflare({outboundService:async request=>{const url=new URL(request.url);if(url.hostname==='api.resend.com'){sent.push(await request.json());return Response.json({id:'stub-'+sent.length});}return new Response('reachable',{status:200});},
 modules:[{type:'ESModule',path:'dist/server/index.js'},...readdirSync('dist/server',{recursive:true}).filter(p=>/\.(m?js)$/.test(p)&&p!=='index.js').map(p=>({type:'ESModule',path:'dist/server/'+p}))],compatibilityDate:'2026-05-15',compatibilityFlags:['nodejs_compat'],d1Databases:['DB'],r2Buckets:['BUCKET'],bindings:{SETTINGS_ENCRYPTION_KEY:randomBytes(32).toString('base64'),POSTFLOW_OWNER_EMAIL:'owner@example.test'},cf:false});
const as=(id,email)=>({'oai-authenticated-user-id':id,'oai-authenticated-user-email':email});
const call=async(path,method='GET',body,status=200,who=as('owner','owner@example.test'))=>{const res=await mf.dispatchFetch('https://megalinks.test/api/'+path,{method,headers:{'Content-Type':'application/json',...who},body:body===undefined?undefined:JSON.stringify(body)}),j=await res.json();assert.equal(res.status,status,path+' '+JSON.stringify(j));checks++;return j;};
const dana=as('dana','dana@example.test');
let db;
const mail=async(id,data)=>{await db.prepare("INSERT INTO jobs(id,user_id,kind,status,data,created,updated) VALUES (?,'dana','email','requested',?,datetime('now'),datetime('now'))").bind(id,JSON.stringify({to:'dana@example.test',subject:'s',text:'t',button:{label:'x',url:'https://megalinks.test/purchased'},origin:'https://megalinks.test',...data})).run();await call('admin/mail/'+encodeURIComponent(id),'POST',{});return (await db.prepare('SELECT status FROM jobs WHERE id=?').bind(id).first()).status;};
const page=async(path,init={})=>{const res=await mf.dispatchFetch('https://megalinks.test'+path,{redirect:'manual',...init});return {status:res.status,csp:res.headers.get('content-security-policy')||'',type:res.headers.get('content-type')||'',body:await res.text()};};
try{
 db=await mf.getD1Database('DB');for(const m of readdirSync('drizzle').filter(x=>x.endsWith('.sql')).sort())for(const part of readFileSync('drizzle/'+m,'utf8').split('--> statement-breakpoint').map(x=>x.trim()).filter(Boolean))await db.prepare(part).run();
 await call('me');await call('me','GET',undefined,200,dana);
 await call('admin/integration/email','PATCH',{provider:'resend',secret:'re_test_key_123',secret_storage:'encrypted_server',enabled:true});
 // Account tab.
 let r=await call('me/mail-prefs','GET',undefined,200,dana);ok(r.prefs.articles&&r.prefs.quotes&&r.prefs.support,'all on by default');
 r=await call('me/mail-prefs','PATCH',{prefs:{support:false}},200,dana);ok(r.prefs.support===false&&r.prefs.articles,'account switch saves');
 // Send path.
 ok(await mail('email:ticket-reply:t1:1',{})==='unsubscribed'&&sent.length===0,'a kind turned off is not sent');
 ok(await mail('email:published:a1:1:dana@example.test',{})==='succeeded','an article update is sent');
 let m=sent.at(-1);const link=/https:\/\/megalinks\.test\/api\/unsubscribe\/dana\/articles\/[0-9a-f]{64}/.exec(m.html)?.[0];
 ok(link&&m.headers['List-Unsubscribe']==='<'+link+'>'&&m.headers['List-Unsubscribe-Post']==='List-Unsubscribe=One-Click','footer link and one-click headers');
 ok(m.html.includes('רוצה להפסיק לקבל מיילים מסוג זה?')&&m.text.includes(link),'footer and text line');
 ok(await mail('email:payment-approved:o1',{})==='succeeded'&&sent.at(-1).html.includes('ולכן הוא נשלח תמיד')&&!sent.at(-1).headers?.['List-Unsubscribe'],'an order mail is always sent, with its own line');
 // The link: GET shows a page that posts back, changes nothing.
 const path=new URL(link).pathname;let p=await page(path);
 ok(p.status===200&&p.type.startsWith('text/html')&&p.body.includes('method="post"')&&p.csp.includes("form-action 'self'"),'confirm page');
 ok((await call('me/mail-prefs','GET',undefined,200,dana)).prefs.articles===true,'opening the link alone does not unsubscribe');
 p=await page(path,{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded',Origin:'https://megalinks.test'},body:'do=off'});
 ok(p.status===200&&p.body.includes('הוסרת מהמיילים מסוג זה')&&p.body.includes('ביטול ההסרה'),'page post unsubscribes');
 ok((await call('me/mail-prefs','GET',undefined,200,dana)).prefs.articles===false,'saved');
 ok(await mail('email:published:a1:2:dana@example.test',{})==='unsubscribed','next article mail is not sent');
 p=await page(path,{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded',Origin:'https://megalinks.test'},body:'do=on'});ok(p.body.includes('ההסרה בוטלה'),'undo');
 // Gmail one-click: POST with no Origin, body List-Unsubscribe=One-Click.
 const res=await mf.dispatchFetch('https://megalinks.test'+path,{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:'List-Unsubscribe=One-Click'});ok(res.status===200,'one-click 200');await res.text();
 ok((await call('me/mail-prefs','GET',undefined,200,dana)).prefs.articles===false,'one-click unsubscribes');
 // Bad links.
 p=await page(path.replace(/[0-9a-f]{64}$/,'0'.repeat(64)));ok(p.status===404&&p.body.includes('הקישור אינו תקין'),'wrong token');
 p=await page(path.replace('/articles/','/marketing/'));ok(p.status===404,'unknown kind');
 const before=(await db.prepare("SELECT data FROM records WHERE id='mail-prefs:dana'").first()).data;
 await page(path.replace(/[0-9a-f]{64}$/,'0'.repeat(64)),{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:'do=on'});
 ok((await db.prepare("SELECT data FROM records WHERE id='mail-prefs:dana'").first()).data===before,'a wrong token changes nothing');
 // Another user's link cannot touch Dana.
 await page(path.replace('/dana/','/owner/'),{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:'do=on'});ok((await call('me/mail-prefs','GET',undefined,200,dana)).prefs.articles===false,'token bound to its user');
 console.log('MAIL PREFS ROUTE PASSED:',checks,'checks');
}finally{await mf.dispose();}
