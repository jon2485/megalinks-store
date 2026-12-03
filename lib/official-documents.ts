// Issuing an official document from Green Invoice by hand, from the admin order page (owner 29.11.2026, design v3).
// The admin picks the type (only the one that fits is open, see official-document-state.ts), checks and edits the
// details (name, ח.פ, e-mail, lines, payment), confirms the name and amount, and the document is issued once:
// - one job per order for the first document (חשבונית מס or חשבונית מס/קבלה) and one for the receipt, so a double
//   click, a retry or two admins at once never issue twice;
// - the state is checked again on the server, and the total the admin saw must match the lines sent;
// - a receipt is linked to the order's חשבונית מס.
// Edits change only the document, never the order. The PDF is kept with the order and e-mailed to the address given.
import {env} from 'cloudflare:workers';
import {one,all,stmt,now,uid,assert,audit,parse} from './server';
import type {Row} from './shared';
import {postGreenInvoiceDocument,greenInvoicePdfSoon,cleanTaxId} from './green-invoice';
import {invoicesReady} from './auto-invoice';
import {queueMail} from './mail';
import {invoiceCopyMail} from './billing-profile';
import {remainingArticleNet,effectiveOrderAmounts} from './order-finance';
import {officialState,officialLabels,officialTotals,grossLines,officialPaymentMethods,GI_OFFICIAL_TYPE,validTaxId,type OfficialType} from './official-document-state';
import {orderPaymentEvidence,paymentEvidenceRows} from './payment-evidence';

const israelDay=(d=new Date())=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Jerusalem',year:'numeric',month:'2-digit',day:'2-digit'}).format(d);
const shekel=(c:number)=>'₪'+(c/100).toLocaleString('he-IL',{minimumFractionDigits:2,maximumFractionDigits:2});
const host=(u:string)=>{try{return new URL(/^https?:/i.test(u)?u:'https://'+u).hostname;}catch{return String(u||'');}};
const text=(v:unknown,max:number)=>String(v??'').replace(/\s+/g,' ').trim().slice(0,max);
const vatOf=(o:Row)=>Number(o.vat_percent??18);

async function orderRow(id:string){const o=parse(await one(`SELECT o.*,(SELECT name FROM users WHERE id=o.user_id) AS user_name,(SELECT email FROM users WHERE id=o.user_id) AS user_email,(SELECT company FROM users WHERE id=o.user_id) AS user_company,(SELECT settled FROM monthly_charges c WHERE c.order_id=o.id) AS payment_settled FROM orders o WHERE id=?`,id));assert(o,'ההזמנה לא נמצאה',404);return o;}

// What the window opens with: the order's details, the lines per site (before VAT) and the payment that was recorded.
export async function officialDraft(id:string){
 const o=await orderRow(id),state=officialState(o),vat=vatOf(o),amounts=effectiveOrderAmounts(o);
 const items=(await all('SELECT a.*,w.name AS website_name,w.url AS website_url FROM articles a LEFT JOIN websites w ON w.id=a.website_id WHERE a.order_id=? ORDER BY a.rowid',o.id)).map(a=>parse(a)!);
 const lines=items.map(a=>({description:'פרסום כתבה באתר '+host(a.website_url||a.data?.website_url||a.website_name||''),amount_cents:remainingArticleNet(a,o)})).filter(l=>l.amount_cents>0);
 const sum=lines.reduce((s,l)=>s+l.amount_cents,0);if(amounts.net&&sum!==amounts.net)lines.push({description:sum>amounts.net?'הנחה':'התאמה',amount_cents:amounts.net-sum});
 const evidence=state.paid?orderPaymentEvidence(o,await paymentEvidenceRows(o.user_id)):null;
 const invoice=state.docs.invoice,method=String(evidence?.payment_method||'');
 return {state,vat_percent:vat,order:{id:o.id,number:o.number,total_cents:amounts.total,net_cents:amounts.net,customer:o.user_name||o.name||''},
  defaults:{client_name:String(invoice?.client_name||o.invoice_name||o.company||o.user_company||o.name||o.user_name||''),tax_id:invoice?String(invoice.tax_id||''):cleanTaxId(o.company_id),email:String(invoice?.email||o.user_email||''),lines,
   payment:{method:officialPaymentMethods[method]?method:/card/.test(method)?'card':'bank_transfer',date:String(evidence?.payment_date||'').slice(0,10)||israelDay(),reference:String(evidence?.reference||''),amount_cents:invoice?invoice.amount_cents:amounts.total}}};
}

type Input={type:OfficialType;client_name:string;tax_id:string;email:string;lines:{description:string;amount_cents:number}[];payment:{method:string;date:string;reference:string;amount_cents:number};remarks:string;expected_total_cents:number};
function readInput(b:Row,state:ReturnType<typeof officialState>):Input{
 assert(b.confirmed===true,'יש לאשר שבדקת את השם והסכום');
 const type=String(b.type) as OfficialType;assert(type in officialLabels,'סוג מסמך לא מוכר');
 assert(state.allowed===type,state.allowed?'אפשר להפיק להזמנה הזו רק '+officialLabels[state.allowed]:state.next||'אין מסמך להפקה בהזמנה הזו',409);
 const client_name=text(b.client_name,200);assert(client_name.length>=2,'יש להזין את השם שיופיע במסמך');
 const rawTax=String(b.tax_id||'').trim(),tax_id=cleanTaxId(rawTax);assert(!rawTax||tax_id,'ח.פ / ת.ז צריך להיות 5 עד 9 ספרות');assert(!tax_id||validTaxId(tax_id),'מספר ח.פ / ת.ז לא תקין (ספרת הביקורת לא מתאימה)');
 const email=text(b.email,200);assert(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email),'כתובת המייל לשליחת המסמך אינה תקינה');
 const lines=(Array.isArray(b.lines)?b.lines:[]).slice(0,50).map((l:Row)=>({description:text(l.description,200),amount_cents:Math.round(Number(l.amount_cents))}));
 const p=b.payment||{};const payment={method:String(p.method||''),date:String(p.date||''),reference:text(p.reference,100),amount_cents:Math.round(Number(p.amount_cents))};
 if(type!=='receipt'){assert(lines.length,'יש להוסיף לפחות שורה אחת למסמך');for(const l of lines){assert(l.description.length>=2,'לכל שורה צריך תיאור');assert(Number.isFinite(l.amount_cents)&&l.amount_cents!==0,'לכל שורה צריך סכום');}}
 if(type!=='invoice'){assert(officialPaymentMethods[payment.method],'יש לבחור אמצעי תשלום');assert(/^\d{4}-\d{2}-\d{2}$/.test(payment.date),'יש לבחור את תאריך התשלום');assert(payment.date<=israelDay(),'תאריך התשלום לא יכול להיות בעתיד');}
 return {type,client_name,tax_id,email,lines,payment,remarks:text(b.remarks,500),expected_total_cents:Math.round(Number(b.expected_total_cents))};
}

// The Green Invoice request body (exported for the tests).
export function officialBody(input:Input,o:Row,invoiceId=''):Row{
 const vat=vatOf(o),money=(c:number)=>Math.round(c)/100;
 const totals=officialTotals(input.lines,vat),gross=grossLines(input.lines,vat);
 const paymentTotal=input.type==='invoice_receipt'?totals.total:input.payment.amount_cents;
 return {type:GI_OFFICIAL_TYPE[input.type],lang:'he',currency:'ILS',vatType:0,signed:true,rounding:false,attachment:false,
  description:'הזמנה '+String(o.number||'').replace(/^#/,''),...(input.remarks?{remarks:input.remarks}:{}),
  client:{name:input.client_name,...(input.tax_id?{taxId:input.tax_id}:{}),add:false},
  ...(input.type!=='receipt'?{income:gross.map(l=>({description:l.description,quantity:1,price:money(l.amount_cents),currency:'ILS',vatType:1}))}:{}),
  ...(input.type!=='invoice'?{payment:[{type:officialPaymentMethods[input.payment.method].gi,price:money(paymentTotal),currency:'ILS',date:input.payment.date,...(input.payment.reference?{transactionId:input.payment.reference}:{})}]}:{}),
  ...(input.type==='receipt'&&invoiceId?{linkedDocumentIds:[invoiceId],linkType:'link'}:{})};
}
export function officialAmount(input:Input,o:Row){return input.type==='receipt'?input.payment.amount_cents:officialTotals(input.lines,vatOf(o)).total;}

export async function issueOfficial(u:Row,id:string,b:Row,origin:string){
 const o=await orderRow(id),state=officialState(o),input=readInput(b,state),amount=officialAmount(input,o);
 assert(amount>0,'סכום המסמך צריך להיות גדול מאפס');
 assert(amount===input.expected_total_cents,'הסכום השתנה. יש לבדוק שוב את הפרטים',409);
 const invoice=state.docs.invoice;if(input.type==='receipt')assert(invoice?.id,'לא נמצאה חשבונית מס לקשר אליה את הקבלה',409);
 const {c,ready}=await invoicesReady();assert(ready,'החיבור לחשבונית ירוקה לא מוגדר. אפשר להגדיר אותו במערכת והגדרות',503);
 // One job per step: the first document (invoice or invoice-receipt) and the receipt. A failed attempt can be sent again.
 const jobId='gi-official:'+o.id+':'+(input.type==='receipt'?'receipt':'first');
 await stmt("INSERT OR IGNORE INTO jobs(id,user_id,kind,status,data,created,updated) VALUES (?,?,'green_invoice_official','requested',?,?,?)",jobId,o.user_id,JSON.stringify({target:o.id,type:input.type}),now(),now()).run();
 const claim=await stmt("UPDATE jobs SET status='writing',data=json_set(data,'$.type',?,'$.attempts',COALESCE(json_extract(data,'$.attempts'),0)+1),updated=? WHERE id=? AND status IN ('requested','failed')",input.type,now(),jobId).run();
 assert(claim.meta.changes,'המסמך כבר הופק או נמצא בהפקה. יש לרענן את העמוד',409);
 try{
  const body=officialBody(input,o,invoice?.id||'');
  const key=jobId+':'+(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(body))).then(h=>[...new Uint8Array(h)].slice(0,8).map(x=>x.toString(16).padStart(2,'0')).join('')));
  const doc=await postGreenInvoiceDocument(c,body,key);
  const label=officialLabels[input.type];let fileId='';
  const pdf=doc.url?await greenInvoicePdfSoon(doc.url):null;
  if(pdf&&env.BUCKET){fileId=uid();const fkey='green-invoice/'+fileId;await env.BUCKET.put(fkey,pdf,{httpMetadata:{contentType:'application/pdf'}});
   await stmt('INSERT INTO files(id,user_id,name,type,size,key,created) VALUES (?,?,?,?,?,?,?)',fileId,o.user_id,label.replace('/','-')+'-'+(doc.number||doc.id)+'.pdf','application/pdf',pdf.length,fkey,now()).run();}
  const stamp=now(),info={id:doc.id,number:doc.number,url:doc.url,file_id:fileId,amount_cents:amount,at:stamp,by:u.id,email:input.email,client_name:input.client_name,tax_id:input.tax_id};
  const docType={invoice:'invoice',invoice_receipt:'invoice_receipt',receipt:'receipt'}[input.type];
  // The order keeps the document. The first one also becomes the order's payment document when none is attached yet.
  await stmt(`UPDATE orders SET data=json_set(data,'$.gi_${input.type}',json(?)${fileId?",'$.invoice_file_id',CASE WHEN COALESCE(json_extract(data,'$.invoice_file_id'),'')='' THEN ? ELSE json_extract(data,'$.invoice_file_id') END,'$.invoice_document_type',CASE WHEN COALESCE(json_extract(data,'$.invoice_file_id'),'')='' THEN ? ELSE json_extract(data,'$.invoice_document_type') END,'$.invoice_document_number',CASE WHEN COALESCE(json_extract(data,'$.invoice_file_id'),'')='' THEN ? ELSE json_extract(data,'$.invoice_document_number') END,'$.invoice_attached_at',CASE WHEN COALESCE(json_extract(data,'$.invoice_file_id'),'')='' THEN ? ELSE json_extract(data,'$.invoice_attached_at') END":''}),updated=? WHERE id=?`,JSON.stringify(info),...(fileId?[fileId,docType,doc.number,stamp]:[]),stamp,o.id).run();
  await stmt("UPDATE jobs SET status='succeeded',data=json_set(data,'$.document',json(?)),updated=? WHERE id=?",JSON.stringify(info),stamp,jobId).run();
  await audit(u,o.id,label+' הופקה בחשבונית ירוקה',{number:doc.number,amount,type:input.type,client_name:input.client_name});
  let mail='skipped';
  const message={to:input.email,subject:label+' '+(doc.number||'')+' · הזמנה '+String(o.number||'').replace(/^#/,''),
   text:(input.type==='invoice'?'מצורפת חשבונית מס על סך '+shekel(amount)+' להזמנה '+o.number+'.':'תודה על התשלום.\nמצורפת '+label+' על סך '+shekel(amount)+' להזמנה '+o.number+'.'),
   ...(fileId?{attach_file_id:fileId}:{}),button:{label:'להזמנות שלי',url:(origin||'')+'/purchased/orders'},origin};
  try{mail=(await queueMail('email:gi-official:'+jobId+':'+doc.id,o.user_id,message))?.status||'requested';}catch{mail='failed';}
  await invoiceCopyMail('email:gi-official:'+jobId+':'+doc.id,o.user_id,message);
  return {status:'succeeded',type:input.type,label,number:doc.number,file_id:fileId,url:doc.url,mail_status:mail};
 }catch(e){
  const reason=String((e as Error)?.message||e).slice(0,500);
  await stmt("UPDATE jobs SET status='failed',data=json_set(data,'$.error',?),updated=? WHERE id=?",reason,now(),jobId).run();
  throw e;
 }
}
