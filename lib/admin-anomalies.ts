// Daily anomaly check (owner approved 01.12.2026, mockup /mnt/project-files/admin-review/claude-anomalies):
// every day at 17:00 Israel time the system goes over the orders of the last 24 hours and looks for anything unusual,
// such as a price below cost, a price far from the list, or a payment that does not match. The numbers are computed here, in code;
// Claude only writes one short explanation for each finding and orders them by importance. The findings are shown
// in the lobby card "מה חשוב היום", one collapsed line each with a "פירוט" button, until the owner marks them "בדקתי, תקין".
import {all,one,setting,saveSetting,now,assert,allIn,mapIn,parse} from './server';
import {israelDate} from './admin-order-buckets';
import type {Row} from './shared';
import type {AiRun} from './admin-today';

const KEY='admin_anomalies',RUN_HOUR=17;
// Thresholds the owner approved (01.12.2026).
export const LIMITS={listGap:0.30,minMargin:0.15,maxDiscount:0.25,bigOrder:1_000_000,avgTimes:3,newCustomerBig:500_000,duplicateHours:48};

export type Chip={label:string;value:string;key?:boolean};
export type Anomaly={id:string;check:number;tone:'red'|'org';title:string;line:string;order_id:string;order_number:string;customer:string;site:string;chips:Chip[];why:string;rank:number};
export type AnomalyRun={date:string;ran_at:string;checked:number;source:'claude'|'rules';items:Anomaly[];dismissed:string[];status?:'running'};

const ils=(cents:number,exact=false)=>{const v=Number(cents||0)/100;return '‏'+(exact&&Math.round(v)!==v?v.toLocaleString('he-IL',{minimumFractionDigits:2,maximumFractionDigits:2}):Math.round(v).toLocaleString('he-IL'))+' ₪';};
const pct=(x:number)=>Math.round(x*100)+'%';
const clean=(text:string)=>String(text||'').replace(/[<>]/g,'').replace(/\s+/g,' ').trim().slice(0,240);
const israelHour=(d=new Date())=>Number(new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Jerusalem',hour:'2-digit',hour12:false}).format(d))%24;
const today=()=>israelDate(new Date().toISOString());
const dataOf=(row:Row)=>typeof row?.data==='string'?JSON.parse(row.data||'{}'):(row?.data||{});

/** The numbers: every check that can be decided from the data, for the orders created in [since, until). */
export async function findAnomalies(since:string,until=now()){
 const orders=(await all(`SELECT o.*,u.name AS user_name,u.email AS user_email,u.created AS user_created FROM orders o LEFT JOIN users u ON u.id=o.user_id
  WHERE o.created>=? AND o.created<? AND o.status<>'cancelled' AND o.status NOT LIKE 'demo%' AND COALESCE(json_extract(o.data,'$.demo'),0)=0 AND COALESCE(json_extract(o.data,'$.trashed_at'),'')='' ORDER BY o.created`,since,until)).map((o:Row):Row=>({...o,data:dataOf(o)}));
 // A monthly order collects articles all month, so its new lines are found by the article's purchase time too.
 const lines=(await all(`SELECT a.* FROM articles a JOIN orders o ON o.id=a.order_id WHERE json_extract(a.data,'$.purchased_at')>=? AND json_extract(a.data,'$.purchased_at')<? AND a.status<>'cancelled' AND COALESCE(json_extract(a.data,'$.demo'),0)=0`,since,until)).map((a:Row):Row=>({...a,data:dataOf(a)}));
 const orderIds=[...new Set([...orders.map(o=>o.id),...lines.map(a=>a.order_id)])];
 const allOrders=new Map<string,Row>(orders.map(o=>[String(o.id),o]));
 for(const [id,o] of await mapIn('orders','id',orderIds.filter(id=>!allOrders.has(id))))allOrders.set(id,{...o,data:dataOf(o)});
 const userIds=[...new Set([...allOrders.values()].map(o=>o.user_id))];
 const [users,sites,personal,credit,reports,history,published,recent,coupons]=await Promise.all([
  mapIn('users','id',userIds),
  mapIn('websites','id',lines.map(a=>a.website_id)),
  allIn('pricing_overrides','owner_id',userIds,"scope='user'").catch(()=>[] as Row[]),
  mapIn('credit_accounts','user_id',userIds),
  mapIn('records','id',orderIds.map(id=>'payment-report:'+id)),
  all(`SELECT user_id,COUNT(*) AS n,AVG(total) AS avg FROM orders WHERE user_id IN (SELECT value FROM json_each(?)) AND created<? AND status<>'cancelled' AND status NOT LIKE 'demo%' GROUP BY user_id`,JSON.stringify(userIds),since),
  all(`SELECT user_id,website_id,MAX(updated) AS at FROM articles WHERE user_id IN (SELECT value FROM json_each(?)) AND status='published' AND COALESCE(json_extract(data,'$.purchased_at'),'')<? GROUP BY user_id,website_id`,JSON.stringify(userIds),since),
  all(`SELECT id,order_id,user_id,website_id,json_extract(data,'$.purchased_at') AS at FROM articles WHERE user_id IN (SELECT value FROM json_each(?)) AND json_extract(data,'$.purchased_at')>=? AND status<>'cancelled'`,JSON.stringify(userIds),new Date(Date.parse(since)-LIMITS.duplicateHours*3600000).toISOString()),
  mapIn('coupons','id',[...allOrders.values()].map(o=>o.data?.coupon_id)),
 ]);
 const userName=(id:string)=>{const u=users.get(String(id));return String(u?.name||u?.email||'לקוח');};
 const siteOf=(id:string)=>parse(sites.get(String(id))||null);
 const out:Anomaly[]=[];
 const add=(a:Omit<Anomaly,'rank'>&{rank?:number})=>{if(!out.some(x=>x.id===a.id))out.push({rank:a.tone==='red'?1:2,...a});};
 const base=(o:Row,site='')=>({order_id:String(o.id),order_number:String(o.number||''),customer:userName(o.user_id),site});
 // An order can hold several lines on the same site (e.g. two articles). Line checks are kept once per order and site:
 // the second line adds its numbers to the first finding instead of showing the same alert twice (owner, 03.12.2026).
 const sums=new Map<string,{n:number;net:number;cost:number;pub:number;list:number}>();
 const many=(n:number)=>n>1?` (${n} פריטים)`:'';
 const lineText=(check:number,o:Row,siteName:string,s:{n:number;net:number;cost:number;pub:number;list:number})=>{
  const count=s.n>1?[{label:'פריטים',value:String(s.n)}]:[];
  if(check===1)return {line:`הזמנה **${o.number}** נמכרה **ב-${ils(s.cost-s.net)} מתחת לעלות**${s.n>1?` (${s.n} פריטים ב${siteName})`:''}`,
   chips:[...count,{label:'הלקוח שילם',value:ils(s.net)},{label:'העלות לספק',value:ils(s.cost)},{label:'הפסד',value:ils(s.cost-s.net),key:true}]};
  if(check===3)return {line:`בהזמנה **${o.number}** הרווח ב${siteName}${many(s.n)} הוא **רק ${pct((s.net-s.cost)/s.net)}**`,
   chips:[...count,{label:'הלקוח שילם',value:ils(s.net)},{label:'העלות לספק',value:ils(s.cost)},{label:'רווח',value:pct((s.net-s.cost)/s.net),key:true}]};
  return {line:`הזמנה **${o.number}** נמכרה **${pct(1-s.pub/s.list)} מתחת למחירון**${s.n>1?` (${s.n} פריטים ב${siteName})`:''}`,
   chips:[...count,{label:'מחיר במחירון',value:ils(s.list)},{label:'הלקוח שילם',value:ils(s.pub)},{label:'פער',value:pct(1-s.pub/s.list),key:true}]};
 };
 const addLine=(a:Omit<Anomaly,'rank'|'line'|'chips'>&{rank?:number;line?:string;chips?:Chip[]},o:Row,siteName:string,nums:{net:number;cost:number;pub:number;list:number})=>{
  const g=sums.get(a.id);
  if(g){g.n++;g.net+=nums.net;g.cost+=nums.cost;g.pub+=nums.pub;g.list+=nums.list;const f=out.find(x=>x.id===a.id);
   if(f){if([1,2,3].includes(f.check))Object.assign(f,lineText(f.check,o,siteName,g));else{f.line=f.line.replace(/ \(\d+ פריטים\)$/,'')+many(g.n);f.chips=[{label:'פריטים',value:String(g.n)},...f.chips.filter(c=>c.label!=='פריטים')];}}
   return;}
  const s={n:1,...nums};sums.set(a.id,s);
  add({...a,...([1,2,3].includes(a.check)?lineText(a.check,o,siteName,s):{line:a.line||'',chips:a.chips||[]})});
 };

 // Lines: price against cost, list price and margin (checks 1, 2, 3, 7, 8, 9, 10).
 for(const a of lines){
  const o=allOrders.get(a.order_id);if(!o)continue;const d=a.data,w=siteOf(a.website_id);const siteName=String(d.website_name||w?.name||'');
  const key=a.order_id+':'+a.website_id;
  const net=Number(d.paid_net_amount??d.unit_price??0)-Number(d.writing_net_amount||0);// publication part, after coupon, before VAT
  const cost=d.cost_recorded===false?null:Number(d.cost_cents??NaN);
  const list=Number(d.list_price_cents??w?.price??NaN);
  const b=base(o,siteName);
  if(cost!=null&&Number.isFinite(cost)&&cost>0&&net<cost){
   addLine({id:'1:'+key,check:1,tone:'red',title:'מחיר מתחת לעלות',...b,
    why:d.price_source==='personal'?'המחיר האישי של הלקוח נמוך מהעלות הנוכחית. כדאי לעדכן את המחיר האישי שלו.':'המחיר ששולם נמוך מהעלות לספק.',rank:0},o,siteName,{net,cost,pub:0,list:0});
  }else if(cost!=null&&Number.isFinite(cost)&&cost>0&&net>0&&(net-cost)/net<LIMITS.minMargin){
   addLine({id:'3:'+key,check:3,tone:'org',title:'רווח נמוך',...b,why:`הסף הוא ${pct(LIMITS.minMargin)} רווח לפחות.`},o,siteName,{net,cost,pub:0,list:0});
  }
  // Check 2: only when nothing explains the gap (no coupon, no personal price, no bundle, no quote).
  const explained=Number(o.discount||0)>0||d.price_source==='personal'||d.bundle_applied||d.quote_id||personal.some(p=>p.owner_id===a.user_id&&p.website_id===a.website_id);
  const pub=Number(d.unit_price??0)-Number(d.editorial_price||0);
  if(!explained&&Number.isFinite(list)&&list>0&&pub>=0&&pub<list*(1-LIMITS.listGap))
   addLine({id:'2:'+key,check:2,tone:'org',title:'מחיר רחוק מהמחירון',...b,why:`אין קופון, מחיר אישי או חבילה שמסבירים את הפער (הסף: ${pct(LIMITS.listGap)}).`},o,siteName,{net:0,cost:0,pub,list});
  // Check 7: the same customer bought the same site again within 48 hours, in another order.
  const twin=recent.find(r=>r.id!==a.id&&r.user_id===a.user_id&&r.website_id===a.website_id&&r.order_id!==a.order_id&&Math.abs(Date.parse(r.at)-Date.parse(d.purchased_at))<=LIMITS.duplicateHours*3600000);
  if(twin){const other=allOrders.get(twin.order_id);add({id:'7:'+[a.order_id,twin.order_id].sort().join(':')+':'+a.website_id,check:7,tone:'org',title:'אולי הזמנה כפולה',line:`הלקוח הזמין את **${siteName}** פעמיים תוך ${LIMITS.duplicateHours} שעות`,...b,
   chips:[{label:'הזמנה',value:String(o.number)},{label:'הזמנה נוספת',value:String(other?.number||'אחרת')},{label:'אתר',value:siteName,key:true}],why:'כדאי לוודא עם הלקוח שהוא באמת רוצה שתי כתבות באותו אתר.'});}
  // Check 8: this customer already has a published article on this site.
  const before=published.find(p=>p.user_id===a.user_id&&p.website_id===a.website_id);
  if(before)addLine({id:'8:'+key,check:8,tone:'org',title:'כבר פורסם באתר הזה',line:`ללקוח של הזמנה **${o.number}** כבר יש כתבה שפורסמה ב**${siteName}**`,...b,
   chips:[{label:'פורסמה',value:israelDate(before.at).split('-').reverse().slice(0,2).join('.')},{label:'אתר',value:siteName,key:true}],why:'קישור נוסף לאותו דומיין מאותו אתר שווה פחות. כדאי לבדוק עם הלקוח.'},o,siteName,{net:0,cost:0,pub:0,list:0});
  // Check 9: the site is paused, archived or inactive now.
  if(w&&(!w.active||w.archived_at||w.paused))addLine({id:'9:'+key,check:9,tone:'red',title:'האתר לא פעיל',line:`הזמנה **${o.number}** כוללת את **${siteName}**, שלא פעיל עכשיו`,...b,
   chips:[{label:'מצב האתר',value:w.archived_at?'בארכיון':'לא פעיל',key:true}],why:'לבדוק מול הספק אם אפשר לפרסם, או להציע ללקוח אתר אחר.'},o,siteName,{net:0,cost:0,pub:0,list:0});
  // Check 10: the list price went up after the order, and this customer got the old one.
  if(Number.isFinite(Number(d.list_price_cents))&&w&&Number(w.price)>Number(d.list_price_cents)&&d.price_source!=='personal')
   addLine({id:'10:'+key,check:10,tone:'org',title:'המחיר עלה אחרי ההזמנה',line:`מחיר **${siteName}** עלה אחרי הזמנה **${o.number}**`,...b,
    chips:[{label:'במחירון בזמן ההזמנה',value:ils(Number(d.list_price_cents))},{label:'במחירון עכשיו',value:ils(Number(w.price)),key:true}],why:'ההזמנה נקלטה במחיר הישן. כדאי לוודא שהעלות לספק עדיין משאירה רווח.'},o,siteName,{net:0,cost:0,pub:0,list:0});
 }

 // Orders: payment, totals, size, new customer, credit and invoice details (checks 4, 5, 6, 11, 12, 13, 14).
 for(const o of allOrders.values()){
  if(!orders.some(x=>x.id===o.id)&&!lines.some(a=>a.order_id===o.id))continue;
  const d=o.data||{},b=base(o),total=Number(o.total||0),sub=Number(o.subtotal||0),disc=Number(o.discount||0),vat=Number(o.vat||0),vp=Number(d.vat_percent??18);
  const isNew=orders.some(x=>x.id===o.id);
  // 4: a big discount, or a coupon that is expired or used more than allowed.
  const c=coupons.get(String(d.coupon_id||''));
  if(sub>0&&disc/sub>LIMITS.maxDiscount)add({id:'4:'+o.id,check:4,tone:'org',title:'הנחה גדולה',line:`בהזמנה **${o.number}** ניתנה **הנחה של ${pct(disc/sub)}**`,...b,
   chips:[{label:'לפני הנחה',value:ils(sub)},{label:'הנחה',value:ils(disc)},{label:'שיעור',value:pct(disc/sub),key:true}],why:`${d.coupon?'קופון '+d.coupon+'. ':''}הסף הוא ${pct(LIMITS.maxDiscount)}.`});
  if(c&&((c.expires&&String(c.expires)<String(o.created).slice(0,10))||(Number(c.max_uses)>0&&Number(c.uses)>Number(c.max_uses))))add({id:'4c:'+o.id,check:4,tone:'red',title:'קופון לא בתוקף',line:`בהזמנה **${o.number}** נוצל קופון **${c.code}** ${c.expires&&String(c.expires)<String(o.created).slice(0,10)?'שפג תוקפו':'מעבר למספר הפעמים'}`,...b,
   chips:[{label:'קופון',value:String(c.code)},{label:'תוקף',value:String(c.expires||'ללא')},{label:'נוצל',value:`${c.uses}/${c.max_uses||'∞'}`,key:true}],why:'כדאי לבדוק איך הקופון עבר, ולכבות אותו אם צריך.'});
  // 5: the reported or paid amount differs from what the order says.
  const report=parse(reports.get('payment-report:'+o.id)||null);
  const due=total-Number(d.wallet_amount||0);
  if(report&&Number.isFinite(Number(report.amount_cents))&&Math.abs(Number(report.amount_cents)-due)>100){
   const gap=due-Number(report.amount_cents),beforeVat=Math.abs(Number(report.amount_cents)-(due-vat))<=100;
   add({id:'5:'+o.id,check:5,tone:'red',title:'סכום תשלום לא תואם',line:`בהזמנה **${o.number}** ${gap>0?'חסרים':'שולמו ביותר'} **${ils(Math.abs(gap),true)}** בתשלום`,...b,
    chips:[{label:'סכום ההזמנה',value:ils(due,true)},{label:'דווח ששולם',value:ils(Number(report.amount_cents),true)},{label:gap>0?'חסר':'עודף',value:ils(Math.abs(gap),true),key:true}],
    why:beforeVat?`ההפרש שווה בדיוק למע"מ (${vp}%). כנראה הלקוח העביר את הסכום לפני מע"מ.`:'לבדוק את ההעברה מול הבנק לפני שמאשרים את התשלום.',rank:0});
  }
  // 6: the totals do not add up.
  const expectVat=Math.round((sub-disc)*vp/100);
  if(disc<0||Math.abs(sub-disc+vat-total)>1||Math.abs(vat-expectVat)>Math.max(2,Math.round(sub/10000)))add({id:'6:'+o.id,check:6,tone:'red',title:'הסכומים לא מסתדרים',line:`בהזמנה **${o.number}** הסכום לפני מע"מ ועוד מע"מ **לא שווה לסה"כ**`,...b,
   chips:[{label:'לפני מע"מ',value:ils(sub-disc,true)},{label:'מע"מ',value:ils(vat,true)},{label:'סה"כ',value:ils(total,true),key:true}],why:`לפי ${vp}% מע"מ הסה"כ אמור להיות ${ils(sub-disc+expectVat,true)}.`,rank:0});
  // 11 and 12: a very big order, or far above this customer's usual; a new customer with a big first order.
  const h=history.find(x=>x.user_id===o.user_id),prior=Number(h?.n||0),avg=Number(h?.avg||0);
  if(isNew&&prior===0&&total>LIMITS.newCustomerBig)add({id:'12:'+o.id,check:12,tone:'org',title:'לקוח חדש עם הזמנה גדולה',line:`לקוח חדש פתח בהזמנה של **${ils(total)}** (הזמנה **${o.number}**)`,...b,
   chips:[{label:'סכום',value:ils(total)},{label:'הזמנות קודמות',value:'אין'},{label:'תשלום',value:String(o.payment==='on_account'||d.on_account?'חודשי':o.paid?'שולם':'ממתין'),key:true}],why:'כדאי לוודא את פרטי הלקוח ואת התשלום לפני שמתחילים לעבוד.'});
  else if(isNew&&(total>LIMITS.bigOrder||(prior>=2&&avg>0&&total>avg*LIMITS.avgTimes)))add({id:'11:'+o.id,check:11,tone:'org',title:'הזמנה גדולה מהרגיל',line:`הזמנה **${o.number}** של **${ils(total)}**${prior>=2&&avg>0?`, פי ${(total/avg).toFixed(1)} מהממוצע של הלקוח`:''}`,...b,
   chips:[{label:'סכום',value:ils(total)},{label:'ממוצע הלקוח',value:prior?ils(avg):'אין'},{label:'הזמנות קודמות',value:String(prior),key:true}],why:'לוודא שהסל נכון ושהתשלום בדרך.'});
  // 13: a monthly order without an approved account, or over its limit.
  if(d.on_account){const acc=credit.get(String(o.user_id));const bal=Number(acc?.balance||0),lim=Number(acc?.credit_limit||0);
   if(!acc?.enabled||bal>lim)add({id:'13:'+o.id,check:13,tone:'red',title:'חודשי מעל המסגרת',line:`הזמנה חודשית **${o.number}** ${!acc?.enabled?'בלי מסגרת אשראי מאושרת':'מעל מסגרת האשראי'}`,...b,
    chips:[{label:'יתרה חודשית',value:ils(bal)},{label:'מסגרת',value:acc?.enabled?ils(lim):'אין'},{label:'חריגה',value:ils(Math.max(0,bal-lim)),key:true}],why:'לבדוק עם הלקוח לפני שממשיכים לעבוד על החשבון.',rank:0});}
  // 14: invoice details missing, or different from the customer's file.
  const u=users.get(String(o.user_id));const name=String(d.invoice_name||'').trim(),company=String(u?.company||'').trim();
  if(!name||(company&&d.company&&String(d.company).trim()!==company&&name!==company))add({id:'14:'+o.id,check:14,tone:'org',title:'פרטי חשבונית',line:`בהזמנה **${o.number}** ${!name?'**חסר שם לחשבונית**':'שם החשבונית **שונה מתיק הלקוח**'}`,...b,
   chips:[{label:'שם בחשבונית',value:name||'חסר'},{label:'בתיק הלקוח',value:company||String(u?.name||''),key:true}],why:'לוודא לפני הפקת החשבונית.'});
 }
 return {checked:new Set([...orders.map(o=>o.id),...lines.map(a=>a.order_id)]).size,items:out.sort((a,b)=>a.rank-b.rank||(a.tone===b.tone?0:a.tone==='red'?-1:1))};
}

/** Runs the check and asks Claude for one explanation per finding, in order of importance. */
export async function runAnomalyCheck(ai:AiRun|null,at=new Date()){
 const since=new Date(at.getTime()-24*3600000).toISOString();
 const {checked,items}=await findAnomalies(since,at.toISOString());
 let ordered=items,source:'claude'|'rules'='rules';
 if(ai&&items.length){
  const prompt=`אתה עוזר של מנהל Mega Links (מכירת כתבות באתרים בישראל). בדקתי את ההזמנות של 24 השעות האחרונות ומצאתי חריגים.
כל חריג: id, סוג, הזמנה, לקוח, אתר, המספרים, והסבר בסיסי:
${JSON.stringify(items.map(x=>({id:x.id,type:x.title,order:x.order_number,customer:x.customer,site:x.site,numbers:x.chips.map(c=>c.label+': '+c.value),basic:x.why})))}
סדר את כל החריגים לפי חשיבות: קודם הפסד כספי וכסף שחסר, אחר כך מה שעלול להפסיד, ובסוף מה שרק כדאי לבדוק.
לכל חריג כתוב משפט אחד או שניים קצרים בעברית פשוטה (עד 30 מילים): מה כנראה קרה ומה כדאי לעשות.
השתמש רק במספרים ובשמות שמופיעים בנתונים. אל תמציא שום פרט.
החזר JSON בצורה: {"items":[{"id":"...","why":"..."}]}`;
  try{
   const out=JSON.parse(await ai(prompt,true));const picked:Anomaly[]=[];
   for(const x of Array.isArray(out?.items)?out.items:[]){const f=items.find(f=>f.id===x?.id);if(!f||picked.some(p=>p.id===f.id))continue;picked.push({...f,why:clean(x.why)||f.why});}
   if(picked.length){ordered=[...picked,...items.filter(f=>!picked.some(p=>p.id===f.id))];source='claude';}
  }catch{/* keep the fixed order */}
 }
 const prev:AnomalyRun|null=await setting(KEY,null);
 const run:AnomalyRun={date:israelDate(at.toISOString()),ran_at:at.toISOString(),checked,source,items:ordered,dismissed:(prev?.dismissed||[]).filter(id=>ordered.some(x=>x.id===id))};
 await saveSetting(KEY,run);
 return run;
}

/** Called every minute by the maintenance tick: runs once a day, from 17:00 Israel time. */
export async function maybeRunAnomalyCheck(ai:()=>Promise<AiRun|null>){
 const d=today();if(israelHour()<RUN_HOUR)return null;
 const prev:AnomalyRun|null=await setting(KEY,null);
 if(prev?.date===d&&(prev.status!=='running'||Date.now()-Date.parse(prev.ran_at)<15*60000))return null;
 await saveSetting(KEY,{...(prev||{items:[],dismissed:[],checked:0,source:'rules'}),date:d,ran_at:now(),status:'running'});
 return runAnomalyCheck(await ai());
}

/** For the lobby card: the latest finished run (it stays until the next one), without the dismissed findings. */
export async function anomalyView(){
 const run:AnomalyRun|null=await setting(KEY,null);
 if(!run||run.status==='running'&&!run.items?.length)return null;
 // A run saved before 03.12.2026 kept one finding per article, so two articles on the same site showed twice: show it once.
 const seen=new Set<string>();
 const items=(run.items||[]).filter(x=>{if(run.dismissed?.includes(x.id))return false;const k=[x.check,x.order_id,x.site,x.line].join('|');if(seen.has(k))return false;seen.add(k);return true;});
 return {ran_at:run.ran_at,date:run.date,checked:run.checked,source:run.source,items,dismissed:run.dismissed?.length||0};
}
export async function dismissAnomaly(id:string,undo=false){
 const run:AnomalyRun|null=await setting(KEY,null);assert(run&&run.items?.some(x=>x.id===id),'החריג לא נמצא',404);
 // Also the hidden copies of the same finding in an older run (see anomalyView).
 const f=run.items.find(x=>x.id===id)!,same=run.items.filter(x=>x.check===f.check&&x.order_id===f.order_id&&x.site===f.site&&x.line===f.line).map(x=>x.id);
 const dismissed=undo?run.dismissed.filter(x=>!same.includes(x)):[...new Set([...(run.dismissed||[]),...same])];
 await saveSetting(KEY,{...run,dismissed});
 return anomalyView();
}
