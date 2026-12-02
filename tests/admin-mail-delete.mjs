// Delete a mail that never went out (owner, 02.12.2026: "למחוק אותן"). Only blocked or failed mails, admins only,
// and the deletion is written to the activity log. No outgoing calls.
import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {readFileSync,realpathSync,readdirSync} from 'node:fs';
import {createRequire} from 'node:module';
const require=createRequire(realpathSync('node_modules/wrangler')+'/package.json'),{Miniflare}=require('miniflare');
let checks=0;const ok=(c,m)=>{assert(c,m);checks++;};
const sent=[];let nextStatus=200;
const mf=new Miniflare({outboundService:async request=>{const url=new URL(request.url);if(['api.resend.com','hooks.example.test'].includes(url.hostname)){sent.push({url:url.href,auth:request.headers.get('authorization'),key:request.headers.get('idempotency-key'),body:await request.json()});return Response.json(url.hostname==='api.resend.com'?{id:'stub-'+sent.length}:{ok:true},{status:nextStatus});}return new Response('reachable',{status:200});},
 modules:[{type:'ESModule',path:'dist/server/index.js'},...readdirSync('dist/server',{recursive:true}).filter(p=>/\.(m?js)$/.test(p)&&p!=='index.js').map(p=>({type:'ESModule',path:'dist/server/'+p}))],compatibilityDate:'2026-05-15',compatibilityFlags:['nodejs_compat'],d1Databases:['DB'],r2Buckets:['BUCKET'],bindings:{SETTINGS_ENCRYPTION_KEY:randomBytes(32).toString('base64'),POSTFLOW_OWNER_EMAIL:'owner@example.test'},cf:false});
const call=async(path,method='GET',body,status=200)=>{const res=await mf.dispatchFetch('https://megalinks.test/api/'+path,{method,headers:{'Content-Type':'application/json','oai-authenticated-user-id':'owner','oai-authenticated-user-email':'owner@example.test'},body:body===undefined?undefined:JSON.stringify(body)}),j=await res.json();assert.equal(res.status,status,path+' '+JSON.stringify(j));checks++;return j;};
let db;
const add=async(id,status)=>db.prepare("INSERT INTO jobs(id,user_id,kind,status,data,created,updated) VALUES (?,'owner','email',?,?,datetime('now'),datetime('now'))").bind(id,status,JSON.stringify({to:'owner@example.test',subject:'סיכום יום '+id,text:'x'})).run();
const has=async id=>!!(await db.prepare('SELECT id FROM jobs WHERE id=?').bind(id).first());
try{
 db=await mf.getD1Database('DB');for(const m of readdirSync('drizzle').filter(x=>x.endsWith('.sql')).sort())for(const part of readFileSync('drizzle/'+m,'utf8').split('--> statement-breakpoint').map(x=>x.trim()).filter(Boolean))await db.prepare(part).run();
 await call('me');
 for(const [id,st] of [['email:daily-summary:a','blocked'],['email:daily-summary:b','failed'],['email:sent:c','succeeded'],['email:demo:d','demo'],['email:busy:e','writing'],['email:new:f','requested']])await add(id,st);
 await call('admin/mail/'+encodeURIComponent('email:daily-summary:a'),'DELETE',{});ok(!await has('email:daily-summary:a'),'a mail waiting for the connection is deleted');
 await call('admin/mail/'+encodeURIComponent('email:daily-summary:b'),'DELETE',{});ok(!await has('email:daily-summary:b'),'a failed mail is deleted');
 for(const id of ['email:sent:c','email:demo:d','email:busy:e','email:new:f']){await call('admin/mail/'+encodeURIComponent(id),'DELETE',{},400);ok(await has(id),'kept: '+id);}
 await call('admin/mail/'+encodeURIComponent('email:missing'),'DELETE',{},404);
 const log=await db.prepare("SELECT resource,action,data FROM activity WHERE action='הודעת דיוור נמחקה לפני שליחה' ORDER BY created").all();
 ok(log.results.length===2&&log.results[0].resource.startsWith('email:daily-summary:')&&JSON.parse(log.results[0].data).subject.startsWith('סיכום יום'),'each deletion is in the activity log with its subject');
 const list=(await call('admin/mail')).messages.map(m=>m.id);ok(!list.includes('email:daily-summary:a')&&list.includes('email:sent:c'),'the mail list no longer shows the deleted mails');
 ok(sent.length===0,'nothing was sent');
 console.log('ADMIN MAIL DELETE PASSED:',checks,'checks: blocked and failed mails deleted, sent/demo/in-flight/new kept, missing 404, activity log, list updated, nothing sent.');
}finally{await mf.dispose();}
