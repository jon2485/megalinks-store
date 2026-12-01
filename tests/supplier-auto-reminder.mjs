// Owner 01.12.2026: automatic supplier reminders for articles late more than two days, and the last reminder on the list.
// Real isolated Worker/D1; the mail connection is off, so reminders are stored but never leave.
import assert from 'node:assert/strict';
import {createAdminFixture} from './admin-glass.mjs';
const f=await createAdminFixture({POSTFLOW_AUTOMATION_KEY:'isolated-test-key'});let checks=0;
const ago=days=>new Date(Date.now()-days*86400000).toISOString(),day=d=>d.slice(0,10);
// The same rule as lib/supplier-auto-reminder.ts: Sunday to Thursday, 09:00-18:00 Israel time.
const parts=Object.fromEntries(new Intl.DateTimeFormat('en-US',{timeZone:'Asia/Jerusalem',weekday:'short',hour:'2-digit',hourCycle:'h23'}).formatToParts(new Date()).map(p=>[p.type,p.value]));
const working=['Sun','Mon','Tue','Wed','Thu'].includes(parts.weekday)&&Number(parts.hour)>=9&&Number(parts.hour)<18;
async function sent(id,sentDays){await f.db.prepare('INSERT INTO articles(id,order_id,user_id,website_id,status,title,content,data,updated) VALUES(?,?,?,?,?,?,?,?,?)').bind(id,'card','buyer','site','sent',id,'',JSON.stringify({supplier_sent_at:ago(sentDays)}),ago(sentDays)).run();
 await f.db.prepare('INSERT INTO jobs(id,user_id,kind,status,data,created,updated) VALUES(?,?,?,?,?,?,?)').bind('email:supplier:'+id,'buyer','email','succeeded',JSON.stringify({to:'supplier@example.test',subject:id,text:id,supplier_article:id}),ago(sentDays),ago(sentDays)).run();}
async function reminder(id,days,auto){const at=ago(days);await f.db.prepare('INSERT INTO jobs(id,user_id,kind,status,data,created,updated) VALUES(?,?,?,?,?,?,?)').bind('reminder:'+id+':'+day(at),'buyer','email','succeeded',JSON.stringify({to:'supplier@example.test',auto_reminder:auto?1:0}),at,at).run();}
const reminders=async id=>(await f.db.prepare("SELECT id,created,json_extract(data,'$.auto_reminder') AS auto FROM jobs WHERE kind='email' AND id>? AND id<? ORDER BY created").bind('reminder:'+id+':','reminder:'+id+';').all()).results;
try{
 await sent('late-new',3);await sent('fresh',1);await sent('reminded-yesterday',4);await reminder('reminded-yesterday',1,false);
 await sent('reminded-before',6);await reminder('reminded-before',3,true);await sent('five-autos',14);for(const d of [11,9,7,5,3])await reminder('five-autos',d,true);
 await sent('cancel',5);await f.db.prepare("UPDATE articles SET data=json_set(data,'$.cancel_pending',1) WHERE id='cancel'").run();
 // The list: late after two days, and the last reminder with how it was sent.
 const list=Object.fromEntries((await f.json('/api/admin/content?view=publication')).articles.map(a=>[a.id,a]));
 assert.equal(list['late-new'].supplier_late,1,'late after two days');assert.equal(list.fresh.supplier_late,0,'one day is on time');checks+=2;
 assert.equal(list['late-new'].last_reminder_at,undefined,'no reminder yet');assert.equal(list['reminded-yesterday'].last_reminder_auto,0);assert.equal(day(list['reminded-yesterday'].last_reminder_at),day(ago(1)));assert.equal(list['reminded-before'].last_reminder_auto,1);checks+=4;
 const r=await f.mf.dispatchFetch('https://admin.test/api/maintenance/scheduled-articles',{method:'POST',headers:{authorization:'Bearer isolated-test-key'}});assert.equal(r.status,200);await r.text();checks++;
 // The reminders run after the answer (waitUntil); wait for them.
 for(let i=0;i<50&&working&&(await reminders('late-new')).length===0;i++)await new Promise(ok=>setTimeout(ok,100));
 await new Promise(ok=>setTimeout(ok,300));
 const late=await reminders('late-new'),before=await reminders('reminded-before');
 if(working){assert.equal(late.length,1,'late article reminded');assert.equal(late[0].auto,1);assert.equal(before.length,2,'reminded again after two days');checks+=3;}
 else{assert.equal(late.length,0,'nothing outside working hours');checks++;}
 assert.equal((await reminders('fresh')).length,0,'not before two days');assert.equal((await reminders('reminded-yesterday')).length,1,'a manual reminder yesterday counts');assert.equal((await reminders('five-autos')).length,5,'at most five automatic reminders');assert.equal((await reminders('cancel')).length,0,'never while a cancellation waits');checks+=4;
 if(working){const after=Object.fromEntries((await f.json('/api/admin/content?view=publication')).articles.map(a=>[a.id,a]));assert.equal(after['late-new'].last_reminder_auto,1);assert.equal(day(after['late-new'].last_reminder_at),day(new Date().toISOString()));checks+=2;}
 console.log('PASS supplier auto reminders: '+checks+' checks'+(working?'':' (outside Israel working hours: sending side checked as idle)'));
}finally{await f.mf.dispose();}
