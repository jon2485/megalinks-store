import type {Row} from './shared';
import {mailPage,mailHeading,mailDetails,mailSection,mailParagraph,mailButton,mailFine,mailRaw} from './mail-design';
import {MAIL_FILES_MARK} from './mail-template';
const esc=(v:any)=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
const cash=(v:number)=>'₪ '+(v/100).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
export function orderCloseEmail(summary:Row,origin:string){const number=summary.order_number,url=origin+'/purchased/orders',greeting='שלום '+summary.customer.name+',';const intro='הזמנה '+number+' נסגרה לרכישות נוספות. מצורף קובץ PDF עם פירוט האתרים, המחירים ופרטי ההעברה הבנקאית.';const rows=[['תאריך ההזמנה',new Intl.DateTimeFormat('he-IL',{timeZone:'Asia/Jerusalem'}).format(new Date(summary.order_date))],['סכום לפני מע״מ',cash(summary.net)],['מע״מ ('+(summary.vat_percent??18)+'%)',cash(summary.vat)],['סכום כולל מע״מ',cash(summary.total)]];return {to:summary.customer.email,subject:summary.order_type==='monthly'?'הזמנה חודשית מספר '+String(number).replace(/^#+/,'')+' נסגרה לתשלום':'סיכום הזמנה '+number+' מצורף',text:[greeting,intro,...rows.map(r=>r.join(': ')),summary.paid?'התשלום עבור ההזמנה אושר.':'אם טרם שילמת, ניתן לדווח על התשלום באזור האישי.',summary.bank.name,'סניף: '+summary.bank.branch,'מס׳ חשבון: '+summary.bank.account,'מוטב: '+summary.bank.beneficiary,'סיכום ההזמנה אינו חשבונית מס או קבלה.'].join('\n\n'),button:{label:summary.paid?'לצפייה בהזמנה':'לצפייה בהזמנה ולדיווח תשלום',url},demo:!!summary.demo,order_id:summary.order_id,attach_order_statement:summary.order_id,origin,html:orderCloseHtml(summary,origin,greeting,intro,rows)};}

// Design A (owner, 29.11.2026): the sums as on a receipt with the total last, then the PDF, then how to pay, and
// only then the button for reporting the payment.
function orderCloseHtml(summary:Row,origin:string,greeting:string,intro:string,rows:string[][]){
 const total=rows[rows.length-1],label=summary.paid?'לצפייה בהזמנה':'לצפייה בהזמנה ולדיווח תשלום',url=origin+'/purchased/orders';
 const b=summary.bank||{};
 return mailPage({origin,title:'סיכום ההזמנה שלך מוכן',pill:'הזמנה '+summary.order_number,blocks:[
  mailHeading('סיכום ההזמנה שלך מוכן',esc(greeting)+' '+esc(intro)),
  mailDetails(rows.slice(0,-1).map(([l,v])=>[l,'<bdi>'+esc(v)+'</bdi>'] as [string,string]),{total:[total[0],'<bdi>'+esc(total[1])+'</bdi>']}),
  mailRaw(MAIL_FILES_MARK,0),
  mailSection('פרטים להעברה בנקאית'),
  mailDetails([['בנק',esc(b.name)],['סניף','<bdi>'+esc(b.branch)+'</bdi>'],['מס׳ חשבון','<bdi>'+esc(b.account)+'</bdi>'],['מוטב',esc(b.beneficiary)]],{top:4,plain:true}),
  mailParagraph(summary.paid?'התשלום עבור ההזמנה אושר.':'אם טרם שילמת, ניתן לדווח על התשלום באזור האישי.',{center:true,top:26}),
  mailButton(label,url,'',14),
  mailFine(['סיכום ההזמנה אינו חשבונית מס או קבלה.','תודה שבחרת במגה לינקס']),
 ]});
}
