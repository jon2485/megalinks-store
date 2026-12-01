import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {realpathSync,readFileSync} from 'node:fs';
const require=createRequire(realpathSync('node_modules/wrangler')+'/package.json'),{build}=require('esbuild');
// "מה חשוב היום" (owner 01.12.2026): the real module with fake lobby data and a fake Claude. Buttons, pages and
// numbers must come from the facts whatever Claude answers; without Claude the same facts show in a fixed order.
const fakes={
 './server':`
  export const T=globalThis.__td={settings:{}};
  export class ApiError extends Error{constructor(status,message){super(message);this.status=status;}}
  export function assert(ok,message,status=400){if(!ok)throw new ApiError(status,message);}
  export const now=()=>new Date().toISOString();let n=0;export const uid=()=>'id'+(++n);
  export const all=async()=>[];export const one=async()=>null;export const stmt=()=>({run:async()=>({meta:{changes:1}})});export const audit=async()=>{};
  export const setting=async(k,f)=>k in T.settings?JSON.parse(JSON.stringify(T.settings[k])):f;export const saveSetting=async(k,v)=>{T.settings[k]=JSON.parse(JSON.stringify(v));};`,
 './admin-control-center':`export const adminControlCenter=async()=>globalThis.__td.cc;`,
 './admin-updates':`export const adminUpdates=async()=>globalThis.__td.updates;`,
 './admin-pulse':`export const adminPulse=async()=>globalThis.__td.pulse;`,
 './admin-anomalies':`export const anomalyView=async()=>null;`,
};
const out=await build({entryPoints:['lib/admin-today.ts'],bundle:true,platform:'node',format:'esm',write:false,plugins:[{name:'fakes',setup(b){b.onResolve({filter:/^\.\//},a=>fakes[a.path]?{path:a.path,namespace:'fake'}:null);b.onLoad({filter:/.*/,namespace:'fake'},a=>({contents:fakes[a.path],loader:'js'}));}}]});
const m=await import('data:text/javascript;base64,'+Buffer.from(out.outputFiles[0].text).toString('base64'));
const T=globalThis.__td;
const q=(id,label,page,count,oldest=null)=>({id,label,page,count,oldest});
T.cc={queues:[q('invoices','מסמכים חסרים','admin-invoices',10,'2026-10-19T22:27:42Z'),q('mail','דיוור לטיפול','admin-notifications',18),q('prices','שינויי מחירים','admin-websites',65,'2026-11-23T11:20:05Z'),q('late','כתבות באיחור','admin-publication',8),q('monthly','חשבונות','admin-monthly',0)]};
const hour=new Date(Date.now()-8*3600000).toISOString();
T.updates={tasks:{
 delivery:{lane:'urgent',total:1,oldest:hour,rows:[{title:'תקלה בשליחת כתבה',detail:'מתי ולאיזה חוף באשדוד כדאי להגיע?',website_name:'ווינט',number:'#1002',happened_at:hour,page:'admin-article/d1',action:'פתיחת הכתבה'}]},
 late:{lane:'content',total:8,oldest:'2026-11-15T19:59:54Z',rows:[{title:'כתבה באיחור אצל הספק',website_name:'RER - פורטל הטכנולוגיה',number:'#1018',happened_at:'2026-11-15T19:59:54Z',page:'admin-article/l1',action:'מעקב מול הספק'}]},
 paid:{lane:'info',total:14,rows:[{title:'תשלום אושר'}]}},abandoned:1};
T.pulse={awaiting:{count:2,cents:1229914,oldest_days:27}};

// Facts: urgent first, info lane left out, money and the follow-up queues after, empty queues skipped.
const facts=await m.todayFacts();
assert.equal(facts[0].id,'task:delivery');assert.equal(facts[0].tone,'red');assert.equal(facts[0].page,'admin-article/d1');assert.equal(facts[0].action,'פתיחת הכתבה');
assert.ok(facts[0].text.includes('#1002')&&facts[0].text.includes('ווינט'));
assert.ok(!facts.some(f=>f.id==='task:paid'),'info lane is not a task');
assert.ok(!facts.some(f=>f.id==='queue:monthly'),'empty queues are skipped');
const late=facts.find(f=>f.id==='task:late');assert.equal(late.page,'admin-publication');assert.equal(late.tag,'איחור');
const aw=facts.find(f=>f.id==='awaiting');assert.deepEqual(aw.preset,['orders-bucket','awaiting']);assert.ok(aw.text.includes('12,299'));
assert.deepEqual(facts.find(f=>f.id==='queue:invoices').preset,['invoices-status','missing']);

// Without Claude: the first five facts as they are.
let brief=await m.buildTodayBrief(null);assert.equal(brief.source,'rules');assert.equal(brief.items.length,5);assert.equal(brief.items[0].id,'task:delivery');
assert.ok(!('facts' in brief.items[0])&&!('rank' in brief.items[0]));

// With Claude: its order and words, but unknown ids, duplicates and markup are dropped; pages stay from the facts.
let prompt='';
const claude=async p=>{prompt=p;return JSON.stringify({items:[{id:'awaiting',text:'**2 הזמנות** מחכות <script>x</script> לתשלום'},{id:'made-up',text:'שקר'},{id:'task:delivery',text:'כתבה תקועה'},{id:'awaiting',text:'שוב'}]});};
brief=await m.buildTodayBrief(claude);
assert.equal(brief.source,'claude');assert.deepEqual(brief.items.map(i=>i.id),['awaiting','task:delivery']);
assert.equal(brief.items[0].page,'admin-orders');assert.ok(!/[<>]/.test(brief.items[0].text));assert.ok(prompt.includes('#1002')&&prompt.includes('אל תמציא'));
// A broken answer keeps the fixed-order facts.
brief=await m.buildTodayBrief(async()=>'not json');assert.equal(brief.source,'rules');

// Cached for the day: a second read does not call Claude; refresh does.
let calls=0;const counting=async()=>async p=>{calls++;return claude(p);};
await m.adminToday(counting,true);assert.equal(calls,1);
await m.adminToday(counting);assert.equal(calls,1,'same day: cached');
await m.adminToday(counting,true);assert.equal(calls,2);

// Reminders: Claude reads the date; a past or nonsense date falls back to today; done / undo / delete.
const today=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Jerusalem'}).format(new Date());
const later=new Date(Date.parse(today+'T12:00:00Z')+3*86400000).toISOString().slice(0,10);
let r=await m.addReminder({text:'תזכיר לי ביום חמישי לסגור את חודש נובמבר'},async()=>JSON.stringify({due:later,text:'לסגור את חודש נובמבר'}));
assert.equal(r.reminder.due,later);assert.equal(r.reminder.text,'לסגור את חודש נובמבר');assert.equal(r.reminders.upcoming.length,1);
r=await m.addReminder({text:'להתקשר לספק'},async()=>JSON.stringify({due:'2020-01-01',text:'להתקשר לספק'}));assert.equal(r.reminder.due,today);assert.equal(r.reminders.due.length,1);
r=await m.addReminder({text:'בלי בינה'},null);assert.equal(r.reminder.due,today);
await assert.rejects(m.addReminder({text:' '},null),/מה להזכיר/);
let v=await m.finishReminder(r.reminder.id);assert.ok(!v.reminders.due.some(x=>x.id===r.reminder.id));
v=await m.finishReminder(r.reminder.id,true);assert.ok(v.reminders.due.some(x=>x.id===r.reminder.id));
v=await m.deleteReminder(r.reminder.id);assert.ok(!v.reminders.due.some(x=>x.id===r.reminder.id));
await assert.rejects(m.deleteReminder('nope'),/לא נמצאה/);
const t=(await m.adminToday(async()=>null));assert.equal(t.reminders.upcoming[0].due,later);
console.log('ADMIN TODAY PASS: facts from the lobby queries; Claude picks and words only; safe fallback; daily cache; reminders');
