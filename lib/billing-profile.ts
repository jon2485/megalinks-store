// Invoice details saved in "פרטי החשבון" (owner, 03.12.2026). They fill the checkout form of every new order; a change
// made in the cart applies to that order only and does not change what is saved here.
// One record per user, 'billing-profile:<user id>': {invoice_name, company_id, invoice_cc}. invoice_cc is an extra
// address that gets a copy of every invoice/receipt e-mail, besides the account's own e-mail.
import {stmt,one,now,uid,assert} from './server';
import {queueMail} from './mail';
import type {Row} from './shared';

export type BillingProfile={invoice_name:string;company_id:string;invoice_cc:string};
const recordId=(userId:string)=>'billing-profile:'+userId;
const EMAIL=/^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const TAX_ID_ERROR='ח.פ / ע.מ / ת.ז צריך להכיל 5 עד 9 ספרות. תקנו או השאירו ריק';

export async function billingProfile(userId:string):Promise<BillingProfile>{
 const row=await one('SELECT data FROM records WHERE id=?',recordId(userId));
 let d:Row={};try{d=row?JSON.parse(row.data):{};}catch{d={};}
 return {invoice_name:String(d.invoice_name||''),company_id:String(d.company_id||''),invoice_cc:String(d.invoice_cc||'')};
}

// What fills the forms: the saved details first; what is not saved comes from the customer's last own order
// (owner 29.11.2026), so the account page shows exactly what the checkout will fill in.
export async function billingDefaults(userId:string):Promise<BillingProfile&{saved:boolean}>{
 const saved=await billingProfile(userId);
 const last:Row=await one("SELECT json_extract(data,'$.invoice_name') AS invoice_name,json_extract(data,'$.company_id') AS company_id FROM orders WHERE user_id=? AND COALESCE(json_extract(data,'$.created_by_admin'),'')='' AND COALESCE(json_extract(data,'$.exchange'),0)=0 AND COALESCE(json_extract(data,'$.demo'),0)=0 ORDER BY created DESC LIMIT 1",userId)||{};
 return {invoice_name:saved.invoice_name||String(last.invoice_name||''),company_id:saved.company_id||String(last.company_id||'').replace(/[\s-]/g,''),invoice_cc:saved.invoice_cc,saved:!!(saved.invoice_name||saved.company_id||saved.invoice_cc)};
}

// Only the keys given are changed. Empty strings clear a value.
export async function setBillingProfile(user:Row,b:Row){
 const has=(k:string)=>b&&Object.prototype.hasOwnProperty.call(b,k)&&typeof b[k]==='string';
 if(!['invoice_name','company_id','invoice_cc'].some(has))return;
 const current=await billingProfile(user.id),next={...current};
 if(has('invoice_name'))next.invoice_name=String(b.invoice_name).trim().slice(0,200);
 if(has('company_id')){const digits=String(b.company_id).replace(/[\s-]/g,'');assert(!digits||/^\d{5,9}$/.test(digits),TAX_ID_ERROR);next.company_id=digits;}
 if(has('invoice_cc')){const cc=String(b.invoice_cc).trim().slice(0,200);assert(!cc||EMAIL.test(cc),'כתובת המייל הנוסף לחשבוניות אינה תקינה');next.invoice_cc=cc;}
 if(JSON.stringify(next)===JSON.stringify(current))return;
 const stamp=now();
 await stmt('INSERT INTO records(id,kind,user_id,data,created,updated) VALUES (?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET data=excluded.data,updated=excluded.updated',recordId(user.id),'billing_profile',user.id,JSON.stringify({...next,updated_at:stamp}),stamp,stamp).run();
 await stmt('INSERT INTO activity(id,user_id,resource,action,data,created) VALUES (?,?,?,?,?,?)',uid(),user.id,recordId(user.id),'עדכון פרטים לחשבונית',JSON.stringify({invoice_name:next.invoice_name,company_id:next.company_id,invoice_cc:!!next.invoice_cc}),stamp).run();
}

// A copy of an invoice/receipt e-mail to the customer's extra invoice address, when one is saved and differs from the
// address the mail already went to. Never throws: the main mail and the document already exist.
export async function invoiceCopyMail(jobId:string,userId:string,mail:Row){
 try{
  const {invoice_cc}=await billingProfile(userId);
  if(!invoice_cc||invoice_cc.toLowerCase()===String(mail.to||'').trim().toLowerCase())return;
  await queueMail(jobId+':cc',userId,{...mail,to:invoice_cc});
 }catch{/* the copy is best effort */}
}
