// "מה חשוב היום" (owner approved 01.12.2026, mockup /mnt/project-files/admin-review/claude-today):
// a card at the top of the lobby. The facts come from the same queries as the lobby itself; Claude only picks the
// most important ones, orders them and writes one short Hebrew sentence for each. Buttons, links and numbers come
// from the facts, never from the model. With no AI connection, or when Claude fails, the card falls back to the
// same facts in a fixed order. One summary per day (Israel date), cached in settings; "סיכום חדש" makes a new one.
// "תזכורות שלך": free-text reminders ("תזכיר לי ביום חמישי לסגור את חודש נובמבר"); Claude reads the date.
import {setting,saveSetting,now,uid,assert,all,one,stmt,audit} from './server';
import {anomalyView} from './admin-anomalies';
import {adminControlCenter} from './admin-control-center';
import {adminUpdates} from './admin-updates';
import {adminPulse} from './admin-pulse';
import {israelDate} from './admin-order-buckets';
import type {Row} from './shared';

export type AiRun=(prompt:string,cheap?:boolean)=>Promise<string>;
export type TodayItem={id:string;tag:string;tone:'red'|'org'|'blue';text:string;page:string;action:string;preset?:[string,unknown]};
type Fact=TodayItem&{rank:number;facts:Record<string,unknown>};
type Reminder={id:string;text:string;due:string;created:string;done_at?:string};

const BRIEF_KEY='admin_today_brief',REMINDERS_KEY='admin_reminders',MAX_ITEMS=5;
const money=(cents:number)=>'‏'+Math.round(Number(cents||0)/100).toLocaleString('he-IL')+' ₪';
const today=()=>israelDate(new Date().toISOString());
const daysSince=(iso:string)=>{const d=israelDate(iso);return d?Math.max(0,Math.round((Date.parse(today()+'T12:00:00Z')-Date.parse(d+'T12:00:00Z'))/86400000)):0;};
const age=(iso:string)=>{const n=daysSince(iso);if(n>=2)return n+' ימים';if(n===1)return 'יום';const h=Math.max(1,Math.round((Date.now()-Date.parse(iso))/3600000));return h===1?'שעה':h+' שעות';};

// Follow-up queues from the lobby: [queue id, tag, tone, sentence, page, action, preset].
const follow:[string,string,'org'|'blue',(n:number,oldest:string)=>string,string,string,[string,unknown]?][]=[
 ['invoices','מסמכים','org',n=>`${n===1?'הזמנה אחת שולמה':n+' הזמנות שולמו'} ועדיין אין להן חשבונית או קבלה.`,'admin-invoices','למסמכים החסרים',['invoices-status','missing']],
 ['monthly','כסף','blue',n=>`${n===1?'חשבון חודשי אחד פתוח':n+' חשבונות חודשיים פתוחים'} ועוד לא נסגרו.`,'admin-monthly','לחשבונות החודשיים'],
 ['supplier_due','ספקים','blue',n=>`${n===1?'ספק אחד מחכה':n+' ספקים וחודשים מחכים'} להתחשבנות.`,'admin-supplier-finance','להתחשבנות ספקים'],
 ['mail','דיוור','org',n=>`${n===1?'הודעה אחת לא נשלחה':n+' הודעות לא נשלחו'} ומחכות לטיפול.`,'admin-notifications','לדיוור',['mail-status','attention']],
 ['connections','חיבורים','org',n=>`${n===1?'תקלה אחת':n+' תקלות'} בחיבורים למערכות אחרות.`,'admin-jobs','ליומן החיבורים',['jobs-status','issues']],
 ['prices','קטלוג','blue',(n,o)=>`${n} שינויי מחיר בקטלוג מחכים לבדיקה${o?' מאז '+israelDate(o).slice(8,10)+'.'+israelDate(o).slice(5,7):''}.`,'admin-websites','לבדיקת המחירים'],
 ['pricing_review','קטלוג','blue',n=>`${n===1?'מחיר קבוע אחד':n+' מחירים קבועים'} לבדיקה בעקבות שינוי עלות.`,'admin-pricing','למחירים הקבועים'],
 ['sync','קטלוג','blue',()=>'עדכון מ-Google Sheets מחכה לבדיקה.','admin-websites','לסנכרון הקטלוג'],
];

export async function todayFacts():Promise<Fact[]>{
 const [cc,updates,pulse]=await Promise.all([adminControlCenter(),adminUpdates(new URLSearchParams('view=tasks')),adminPulse().catch(()=>null)]);
 const queues:Row[]=cc.queues||[],queue=(id:string)=>queues.find(q=>q.id===id);
 const facts:Fact[]=[];
 // Tasks that need a decision (the lobby's "דורש טיפול"): urgent first, then content and service.
 for(const [key,t] of Object.entries((updates as Row).tasks||{}) as [string,Row][]){
  if(!t?.total||t.lane==='info')continue;const first:Row=t.rows?.[0]||{};const n=Number(t.total);
  const urgent=t.lane==='urgent',late=key==='late';
  const where=[first.website_name,first.number&&'הזמנה '+first.number].filter(Boolean).join(', ');
  const text=n===1
   ?`${first.title||'משימה'}${first.detail?': "'+String(first.detail).trim()+'"':''}${where?' ('+where+')':''}, לפני ${age(first.happened_at||'')}.`
   :`${n} × ${first.title||'משימות'}. הוותיקה${first.website_name?' ב-'+first.website_name:''} מחכה ${age(t.oldest||first.happened_at||'')}${first.number?' (הזמנה '+first.number+')':''}.`;
  facts.push({id:'task:'+key,tag:urgent?'דחוף':late?'איחור':t.lane==='service'?'שירות':'תוכן',tone:urgent?'red':late?'org':'blue',text,
   page:n===1&&first.page?first.page:(queue(key)?.page||first.page||'admin'),action:n===1&&first.action?first.action:'לרשימה',
   rank:urgent?0:late?1:3,facts:{kind:first.title,count:n,oldest_waiting:age(t.oldest||first.happened_at||''),example:{title:first.detail,site:first.website_name,order:first.number,customer:first.user_name}}});
 }
 const awaiting:Row|null=(pulse as Row|null)?.awaiting||null;
 if(awaiting&&Number(awaiting.count)>0)facts.push({id:'awaiting',tag:'כסף',tone:'blue',text:`${awaiting.count===1?'הזמנה אחת מחכה':awaiting.count+' הזמנות מחכות'} לתשלום, ${money(awaiting.cents)}${awaiting.count>1?' יחד':''}.${awaiting.oldest_days>0?' הוותיקה מחכה '+awaiting.oldest_days+' ימים.':''}`,
  page:'admin-orders',action:'להזמנות',preset:['orders-bucket','awaiting'],rank:2,facts:{count:awaiting.count,total:money(awaiting.cents),oldest_days:awaiting.oldest_days}});
 const abandoned=Number((updates as Row).abandoned||0);
 if(abandoned>0)facts.push({id:'abandoned',tag:'כסף',tone:'org',text:`${abandoned===1?'הזמנה אחת נזנחה':abandoned+' הזמנות נזנחו'}: אין דיווח תשלום כבר יותר מ-14 ימים.`,page:'admin-orders',action:'להזמנות שנזנחו',preset:['orders-bucket','abandoned'],rank:4,facts:{count:abandoned}});
 for(const [id,tag,tone,sentence,page,action,preset] of follow){const q=queue(id),n=Number(q?.count||0);if(n>0)facts.push({id:'queue:'+id,tag,tone,text:sentence(n,q?.oldest||''),page,action,...(preset?{preset}:{}),rank:tone==='org'?3:5,facts:{what:q?.label,count:n,since:q?.oldest?israelDate(q.oldest):null}});}
 return facts.sort((a,b)=>a.rank-b.rank);
}

const strip=({rank:_r,facts:_f,...item}:Fact):TodayItem=>item;
const clean=(text:string)=>String(text||'').replace(/[<>]/g,'').replace(/\s+/g,' ').trim().slice(0,240);

export async function buildTodayBrief(ai:AiRun|null){
 const facts=await todayFacts(),date=today();
 let items:TodayItem[]=facts.slice(0,MAX_ITEMS).map(strip),source='rules';
 if(ai&&facts.length){
  const prompt=`אתה עוזר אישי של מנהל אתר Mega Links (מכירת כתבות וקישורים באתרים בישראל). היום ${date}.
אלה הדברים הפתוחים במערכת עכשיו, כ-JSON. כל פריט: id, תווית, ניסוח בסיסי, ונתונים:
${JSON.stringify(facts.map(f=>({id:f.id,tag:f.tag,basic:f.text,data:f.facts})))}
בחר עד ${MAX_ITEMS} פריטים שהכי חשוב לטפל בהם היום, לפי סדר עדיפות: קודם מה שדחוף או תקוע, אחר כך כסף שמחכה ואיחורים, ובסוף שאר המעקבים.
לכל פריט כתוב משפט אחד או שניים קצרים בעברית פשוטה ובגוף שני (עד 30 מילים), שאומר מה קורה ומה כדאי לעשות.
השתמש רק במספרים, בשמות ובתאריכים שמופיעים בנתונים. אל תמציא שום פרט. אפשר להדגיש מילה או שתיים כך: **מילה**.
החזר JSON בצורה: {"items":[{"id":"...","text":"..."}]}`;
  try{
   const out=JSON.parse(await ai(prompt,true));const picked:TodayItem[]=[];
   for(const x of Array.isArray(out?.items)?out.items:[]){const f=facts.find(f=>f.id===x?.id);if(!f||picked.some(p=>p.id===f.id)||!clean(x.text))continue;picked.push({...strip(f),text:clean(x.text)});if(picked.length>=MAX_ITEMS)break;}
   if(picked.length){items=picked;source='claude';}
  }catch{/* keep the fixed-order facts */}
 }
 const brief={date,generated_at:now(),source,items};
 await saveSetting(BRIEF_KEY,brief);
 return brief;
}

async function reminders():Promise<Reminder[]>{return (await setting(REMINDERS_KEY,[])).filter((r:Reminder)=>r&&r.id&&r.due);}
function reminderView(list:Reminder[]){
 const d=today();
 return {due:list.filter(r=>!r.done_at&&r.due<=d).sort((a,b)=>a.due.localeCompare(b.due)),
  upcoming:list.filter(r=>!r.done_at&&r.due>d).sort((a,b)=>a.due.localeCompare(b.due))};
}
// Orders stopped before the supplier because a personal price is below cost (owner 01.12.2026). Always live, never
// part of the cached summary, and always first in the card.
export async function lossHolds(){
 const rows=await all(`SELECT a.id,a.order_id,a.status,a.data,o.number,u.name AS user_name,u.email AS user_email FROM articles a JOIN orders o ON o.id=a.order_id LEFT JOIN users u ON u.id=a.user_id
  WHERE COALESCE(json_extract(a.data,'$.loss_hold'),0)=1 AND json_extract(a.data,'$.loss_hold_ok') IS NULL AND a.status<>'cancelled' AND o.status<>'cancelled' ORDER BY json_extract(a.data,'$.purchased_at') LIMIT 20`);
 return rows.map(r=>{const d=JSON.parse(r.data||'{}'),cost=Number(d.loss_hold_cost||0),price=Number(d.loss_hold_price||0);
  return {id:r.id,order_id:r.order_id,page:'admin-order/'+r.order_id,
   text:`הזמנה **${r.number}** של ${r.user_name||r.user_email||'לקוח'} **נעצרה לפני שליחה לספק**: ${d.website_name||'האתר'} נמכר במחיר אישי **${money(price)}**, מתחת לעלות **${money(cost)}** (הפסד ${money(cost-price)}).`};});
}
export async function approveLossHold(articleId:string,u:Row,dispatch:(a:Row)=>Promise<unknown>){
 const a=await one('SELECT * FROM articles WHERE id=?',articleId);assert(a,'הכתבה לא נמצאה',404);
 const d=JSON.parse(a.data||'{}');assert(d.loss_hold&&!d.loss_hold_ok,'הכתבה כבר אושרה',409);
 const stamp=now(),changed=await stmt("UPDATE articles SET data=json_set(data,'$.loss_hold_ok',?,'$.loss_hold_by',?),version=version+1,updated=? WHERE id=? AND version=?",stamp,u.id,stamp,a.id,a.version).run();
 assert(changed.meta.changes,'הכתבה השתנתה בינתיים. רעננו ונסו שוב',409);
 await audit(u,a.order_id,'אושרה שליחה לספק במחיר מתחת לעלות',{article_id:a.id,cost:d.loss_hold_cost,price:d.loss_hold_price});
 // Already approved for publishing and due now: send it to the supplier right away. Otherwise it goes on as usual.
 let sent=false;
 if(a.status==='approved'&&(!d.dispatch_at||String(d.dispatch_at)<=stamp)){try{const fresh=await one('SELECT * FROM articles WHERE id=?',a.id);await dispatch({...fresh!,...JSON.parse(fresh!.data||'{}'),data:JSON.parse(fresh!.data||'{}')});sent=true;}catch{/* stays approved; the usual "delivery failed" queue shows it */}}
 return {sent,holds:await lossHolds()};
}
export async function adminToday(ai:()=>Promise<AiRun|null>,refresh=false){
 const cached=await setting(BRIEF_KEY,null);
 const brief=!refresh&&cached?.date===today()?cached:await buildTodayBrief(await ai());
 const [holds,anomalies,list]=await Promise.all([lossHolds().catch(()=>[]),anomalyView().catch(()=>null),reminders()]);
 return {brief,holds,anomalies,reminders:reminderView(list),today:today()};
}

const weekday=(iso:string)=>['ראשון','שני','שלישי','רביעי','חמישי','שישי','שבת'][new Date(iso+'T12:00:00Z').getUTCDay()];
export async function addReminder(body:Row,ai:AiRun|null){
 const raw=clean(String(body?.text||'')).slice(0,200);assert(raw.length>=2,'כתבו מה להזכיר');
 const d=today(),limit=new Date(Date.parse(d+'T12:00:00Z')+366*86400000).toISOString().slice(0,10);
 let due=/^\d{4}-\d{2}-\d{2}$/.test(String(body?.due||''))?String(body.due):'',text=raw;
 if(!due&&ai){
  try{
   const out=JSON.parse(await ai(`היום ${d}, יום ${weekday(d)}. מנהל כתב תזכורת לעצמו: "${raw}".
מצא את התאריך שבו להזכיר (YYYY-MM-DD). "יום חמישי" הוא יום חמישי הקרוב שאחרי היום. אם אין תאריך, השתמש בהיום.
כתוב גם את התזכורת עצמה בלי מילות הזמן ובלי "תזכיר לי", בעברית, עד 15 מילים.
החזר JSON: {"due":"YYYY-MM-DD","text":"..."}`,true));
   if(/^\d{4}-\d{2}-\d{2}$/.test(out?.due||''))due=out.due;
   if(clean(out?.text))text=clean(out.text).slice(0,200);
  }catch{/* fall back to today */}
 }
 if(!due||due<d||due>limit)due=d;
 const list=await reminders(),item:Reminder={id:uid(),text,due,created:now()};
 await saveSetting(REMINDERS_KEY,[...list.filter(r=>!r.done_at||r.done_at>new Date(Date.now()-30*86400000).toISOString()),item].slice(-200));
 return {reminder:item,reminders:reminderView([...list,item])};
}
export async function finishReminder(id:string,undo=false){
 const list=await reminders();assert(list.some(r=>r.id===id),'התזכורת לא נמצאה',404);
 const next=list.map(r=>r.id===id?{...r,done_at:undo?undefined:now()}:r);
 await saveSetting(REMINDERS_KEY,next);
 return {reminders:reminderView(next)};
}
export async function deleteReminder(id:string){
 const list=await reminders();assert(list.some(r=>r.id===id),'התזכורת לא נמצאה',404);
 const next=list.filter(r=>r.id!==id);await saveSetting(REMINDERS_KEY,next);
 return {reminders:reminderView(next)};
}
