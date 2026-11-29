import type {Row} from './shared';
import {styledWorkbook,fitWidths,excelDay,colName,XS,type XCell} from './styled-xlsx';
/** "ייצוא לאקסל" on the admin month-close screen (owner 29.11.2026): a clear profit report.
 *  Top: report title with the month, the period dates and summary totals. Then one row per order:
 *  customer, order number, order date, amount before VAT, expenses, profit, VAT and number of sites, and a totals row. */
const MONTHS=['ינואר','פברואר','מרץ','אפריל','מאי','יוני','יולי','אוגוסט','ספטמבר','אוקטובר','נובמבר','דצמבר'];
const dmy=(day:string)=>day.slice(8,10)+'.'+day.slice(5,7)+'.'+day.slice(0,4);
const lastDay=(y:number,m:number)=>new Date(Date.UTC(y,m,0)).getUTCDate();
/** Israel calendar day of a stored timestamp (orders are saved in UTC). */
export function israelDay(value:string){if(!value)return '';if(/^\d{4}-\d{2}-\d{2}$/.test(value))return value;const d=new Date(value);if(Number.isNaN(d.getTime()))return value.slice(0,10);
 const p=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Jerusalem',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(d).map(x=>[x.type,x.value]));return `${p.year}-${p.month}-${p.day}`;}
/** "נובמבר 2026" for a whole calendar month, otherwise the months the range covers. */
export function periodName(from:string,to:string){
 const [fy,fm]=from.split('-').map(Number),[ty,tm]=to.split('-').map(Number);
 if(fy===ty&&fm===tm)return MONTHS[fm-1]+' '+fy+(from.endsWith('-01')&&Number(to.slice(8))===lastDay(ty,tm)?'':' (חלקי)');
 return MONTHS[fm-1]+(fy!==ty?' '+fy:'')+' – '+MONTHS[tm-1]+' '+ty;
}
export function monthProfitWorkbook(report:Row,generated=new Date()){
 const s=report.summary||{},orders:Row[]=[...(report.orders||[])].filter(o=>o.confirmed!==false).sort((a,b)=>String(a.created).localeCompare(String(b.created))||String(a.number).localeCompare(String(b.number),undefined,{numeric:true}));
 const missing=orders.filter(o=>o.cost_net===null||o.cost_net===undefined);
 const exchange=Number(s.exchange_adjustments||0);
 const sites=(o:Row)=>Array.isArray(o.items)?o.items.length:Number(o.site_count||0);
 const net=(o:Row)=>Number(o.income_net??o.amounts?.net??0)/100,vat=(o:Row)=>Number(o.income_vat??o.amounts?.vat??0)/100;
 const known=orders.filter(o=>!missing.includes(o));
 const totalNet=orders.reduce((n,o)=>n+net(o),0),totalVat=orders.reduce((n,o)=>n+vat(o),0),totalCost=known.reduce((n,o)=>n+Number(o.cost_net)/100,0)+exchange/100,totalProfit=known.reduce((n,o)=>n+net(o)-Number(o.cost_net)/100,0)-exchange/100,totalSites=orders.reduce((n,o)=>n+sites(o),0);
 const basis=report.basis==='order'?'לפי תאריך ההזמנה':'לפי מועד אישור התשלום הסופי';
 const stamp=new Intl.DateTimeFormat('he-IL',{timeZone:'Asia/Jerusalem',day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'}).format(generated);
 const rows:(XCell|null)[][]=[];
 // 1-3: title and period
 rows.push([{v:'דוח רווחים – '+periodName(report.from,report.to),s:XS.title}]);
 rows.push([{v:'תקופה: '+dmy(report.from)+' – '+dmy(report.to)+'   ·   '+basis+'   ·   הופק: '+stamp,s:XS.subtitle}]);
 rows.push([]);
 // 4-5: summary cards (label over value), one card per column
 const card=(label:string,v:number,s:number=XS.cardMoney)=>[{v:label,s:XS.cardLabel},{v,s}] as const;
 // Wide money cards sit over the wide columns, so the numbers never turn into ###.
 const pct=totalNet&&!missing.length?Math.round(totalProfit/totalNet*100)+'%':'—';
 const cards=[card('הכנסות לפני מע״מ',totalNet),card('הזמנות',orders.length,XS.cardCount),card('אתרים',totalSites,XS.cardCount),card('מע״מ',totalVat),card('הכנסות כולל מע״מ',totalNet+totalVat),card('הוצאות (עלויות)',totalCost),card('רווח לפני מס',totalProfit,XS.cardProfit),[{v:'אחוז רווח',s:XS.cardLabel},{v:pct,s:XS.cardCount}]];
 rows.push(cards.map(c=>c[0]));rows.push(cards.map(c=>c[1]));
 rows.push([]);
 // 7: table header, then one row per order
 const head=['שם הלקוח','מספר הזמנה','תאריך ההזמנה','סכום לפני מע״מ','הוצאות (עלויות)','רווח','מע״מ','כמות אתרים'];
 const headRow=rows.length+1;rows.push(head.map(v=>({v,s:XS.head})));
 const first=rows.length+1;
 for(const o of orders){const cost=missing.includes(o)?null:Number(o.cost_net)/100,r=rows.length+1,day=israelDay(String(o.created||''));
  rows.push([{v:o.user_name||o.name||'לקוח',s:XS.text},{v:'#'+String(o.number??'').replace(/^#/,''),s:XS.center},day?{v:excelDay(day),s:XS.date}:{v:'',s:XS.center},{v:net(o),s:XS.money},
   cost===null?{v:'חסרה עלות',s:XS.missing}:{v:cost,s:XS.money},cost===null?{v:'חסרה עלות',s:XS.missing}:{f:`D${r}-E${r}`,v:net(o)-cost,s:XS.profit},{v:vat(o),s:XS.money},{v:sites(o),s:XS.count}]);}
 const last=rows.length;
 if(exchange){const r=rows.length+1;rows.push([{v:'התאמת עלויות החלפה',s:XS.text},{v:'',s:XS.center},{v:'',s:XS.center},{v:0,s:XS.money},{v:exchange/100,s:XS.money},{f:`D${r}-E${r}`,v:-exchange/100,s:XS.profit},{v:0,s:XS.money},{v:'',s:XS.count}]);}
 const end=rows.length,sum=(c:string)=>orders.length?`SUM(${c}${first}:${c}${end})`:'0';
 rows.push([{v:'סה״כ',s:XS.totalLabel},{v:orders.length+' הזמנות',s:XS.totalCount},{v:'',s:XS.totalCount},{f:sum('D'),v:totalNet,s:XS.totalMoney},{f:sum('E'),v:totalCost,s:XS.totalMoney},{f:sum('F'),v:totalProfit,s:XS.totalProfit},{f:sum('G'),v:totalVat,s:XS.totalMoney},{f:sum('H'),v:totalSites,s:XS.totalCount}]);
 const totalRow=rows.length;
 rows.push([]);
 const notes=['הסכומים בשקלים. רווח = סכום לפני מע״מ פחות הוצאות. הרווח הוא לפני מס הכנסה.','הוצאות = עלות הפרסום אצל הספק ועלות הכתיבה, כפי שנשמרו ברכישה. אתר שבוטל לא נספר.'];
 if(missing.length)notes.push(missing.length===1?'שימו לב: להזמנה '+String(missing[0].number).replace(/^#/,'')+' חסרה עלות, ולכן היא לא נכללת בסה״כ ההוצאות והרווח.':'שימו לב: ל-'+missing.length+' הזמנות חסרה עלות ('+missing.map(o=>String(o.number).replace(/^#/,'')).join(', ')+'), ולכן הן לא נכללות בסה״כ ההוצאות והרווח.');
 if(report.missing_payment_dates)notes.push(report.missing_payment_dates+' תשלומים מאושרים בלי תאריך אישור אינם בדוח.');
 for(const n of notes)rows.push([{v:n,s:XS.note}]);
 const widths=fitWidths(rows,headRow-1,[26,14,15,20,20,20,20,13]);
 const merges=['A1:H1','A2:H2',...notes.map((_,i)=>`A${totalRow+2+i}:H${totalRow+2+i}`)];
 return styledWorkbook([{name:'דוח רווחים',rows,widths,merges,freezeRows:headRow,filter:orders.length?`A${headRow}:${colName(7)}${last}`:undefined,heights:{1:34,2:22,4:30,5:36,[headRow]:30,[totalRow]:26}}]);
}
