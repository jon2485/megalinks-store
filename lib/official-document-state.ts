// Official documents from Green Invoice issued by hand from an order (owner 29.11.2026, design v3).
// The admin picks one of three types; only the one that fits the order's state is open, so a document is never issued
// twice and a receipt always follows its invoice:
//  - not paid, no document yet        -> חשבונית מס (the customer pays by it)
//  - paid, a חשבונית מס already issued -> קבלה, linked to that invoice
//  - paid, no document yet            -> חשבונית מס/קבלה (one document for the charge and the payment)
//  - anything else                    -> nothing more to issue
// Shared by the server (which enforces it) and the admin screen (which shows it).
import type {Row} from './shared';
import {paymentConfirmed} from './admin-order-buckets';
import {orderCancellation,effectiveOrderAmounts} from './order-finance';

export type OfficialType='invoice'|'invoice_receipt'|'receipt';
export const officialTypes:OfficialType[]=['invoice','invoice_receipt','receipt'];
export const officialLabels:Record<OfficialType,string>={invoice:'חשבונית מס',invoice_receipt:'חשבונית מס/קבלה',receipt:'קבלה'};
// Green Invoice document types.
export const GI_OFFICIAL_TYPE:Record<OfficialType,number>={invoice:305,invoice_receipt:320,receipt:400};
export type OfficialDoc={id:string;number:string;url:string;file_id?:string;amount_cents:number;at:string;email?:string;client_name?:string;tax_id?:string;auto?:boolean};

// Documents already on the order. A חשבונית מס/קבלה issued automatically after a payment counts too.
export function officialDocs(o:Row):Record<OfficialType,OfficialDoc|null>{
 const auto=o.green_invoice&&o.green_invoice.green_invoice_id?{id:String(o.green_invoice.green_invoice_id),number:String(o.green_invoice.green_invoice_number||''),url:String(o.green_invoice.green_invoice_url||''),amount_cents:Number(o.total||0),at:String(o.green_invoice.green_invoice_at||''),auto:true}:null;
 return {invoice:o.gi_invoice||null,receipt:o.gi_receipt||null,invoice_receipt:o.gi_invoice_receipt||auto};
}

export type OfficialState={allowed:OfficialType|null;reasons:Record<OfficialType,string>;docs:Record<OfficialType,OfficialDoc|null>;paid:boolean;next:string};
export function officialState(o:Row):OfficialState{
 const docs=officialDocs(o),paid=paymentConfirmed(o),reasons={} as Record<OfficialType,string>;
 const no=(why:string)=>{for(const t of officialTypes)reasons[t]=why;return {allowed:null,reasons,docs,paid,next:why};};
 // Regular orders get their document automatically when paid (auto-invoice.ts); by hand only on monthly orders,
 // so the two never meet.
 if(!(o.on_account||o.payment==='monthly'))return no('בהזמנה רגילה המסמך מופק אוטומטית עם התשלום.');
 if(o.demo)return no('הזמנת הדגמה. לא מפיקים לה מסמך רשמי.');
 if(orderCancellation(o)==='full')return no('ההזמנה בוטלה.');
 if(docs.invoice_receipt)return no('כבר הופקה חשבונית מס/קבלה'+(docs.invoice_receipt.number?' מס׳ '+docs.invoice_receipt.number:'')+'.');
 if(docs.invoice&&docs.receipt)return no('כבר הופקו חשבונית מס וקבלה.');
 if(!(effectiveOrderAmounts(o).total>0))return no('אין סכום לחיוב בהזמנה.');
 const n=docs.invoice?.number?' מס׳ '+docs.invoice.number:'';
 if(docs.invoice){
  reasons.invoice='כבר הופקה להזמנה'+(n?':'+n:'')+'.';
  reasons.invoice_receipt='לא מתאים, כי כבר יש חשבונית מס. מפיקים קבלה בלבד.';
  if(!paid){reasons.receipt='זמין אחרי שהתשלום מסומן כשולם.';return {allowed:null,reasons,docs,paid,next:'הקבלה תופק אחרי שהתשלום יתקבל.'};}
  reasons.receipt='על התשלום שהתקבל, מקושרת לחשבונית מס'+n+'.';return {allowed:'receipt',reasons,docs,paid,next:'אפשר להפיק קבלה.'};
 }
 if(paid){
  reasons.invoice='לא מתאים, כי התשלום כבר התקבל. מפיקים חשבונית מס/קבלה.';reasons.invoice_receipt='מסמך אחד על החיוב ועל התשלום שהתקבל.';reasons.receipt='אין עדיין חשבונית מס להזמנה, אז אי אפשר קבלה לבד.';
  return {allowed:'invoice_receipt',reasons,docs,paid,next:'טרם הופק'};
 }
 reasons.invoice='לפני תשלום. הלקוח משלם לפיה, והקבלה תופק כשהכסף יתקבל.';reasons.invoice_receipt='זמין רק אחרי שהתשלום מסומן כשולם.';reasons.receipt='זמין רק אחרי שהתשלום מסומן כשולם ויש חשבונית מס.';
 return {allowed:'invoice',reasons,docs,paid,next:'טרם הופק'};
}

// Lines are typed before VAT. The document carries them with VAT included (like the automatic documents), spread so the
// lines add up exactly to the total: net + VAT rounded once.
export function officialTotals(lines:{amount_cents:number}[],vatPercent:number){
 const net=lines.reduce((s,l)=>s+Math.round(Number(l.amount_cents)||0),0),vat=Math.round(net*vatPercent/100);return {net,vat,total:net+vat};
}
export function grossLines(lines:{description:string;amount_cents:number}[],vatPercent:number){
 const {net,total}=officialTotals(lines,vatPercent);if(!net)return lines.map(l=>({...l,amount_cents:0}));
 let used=0;return lines.map((l,i)=>{const g=i===lines.length-1?total-used:Math.round(l.amount_cents*total/net);used+=g;return {description:l.description,amount_cents:g};});
}
export const officialPaymentMethods:Record<string,{label:string;gi:number}>={bank_transfer:{label:'העברה בנקאית',gi:4},card:{label:'כרטיס אשראי',gi:3},check:{label:'צ׳ק',gi:2},cash:{label:'מזומן',gi:1}};

// Israeli ID / company / dealer number check digit (Green Invoice refuses a number that fails it, seen 29.11.2026).
// Shorter numbers are padded with zeros to 9 digits, like the Population Registry does.
export function validTaxId(v:unknown){
 const d=String(v||'').replace(/[\s-]/g,'');if(!/^\d{5,9}$/.test(d))return false;
 return [...d.padStart(9,'0')].reduce((s,c,i)=>{const n=Number(c)*(i%2+1);return s+(n>9?n-9:n);},0)%10===0;
}
