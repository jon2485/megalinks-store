'use client';
// Official document from Green Invoice, issued by hand from a monthly order (owner 29.11.2026, design v3 approved):
// one button, three types (only the one that fits the order is open), editable details, and a confirmation with the
// name and amount before anything is issued.
import React,{useRef,useState} from 'react';
import {Download,ReceiptText,X} from 'lucide-react';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';
import {api,useData} from '@/lib/client';
import type {Row} from '@/lib/shared';
import {officialState,officialLabels,officialTypes,officialTotals,officialPaymentMethods,type OfficialType,type OfficialDoc} from '@/lib/official-document-state';
import {orderMoney,orderTimestamp} from './order-presentation';
import {ErrorBox,type Ctx} from './workspace';
import './official-document.css';

const TITLE='הפקת מסמך רשמי מחשבונית ירוקה';
const toCents=(v:string)=>{const n=Number(String(v).replace(/[,₪\s]/g,''));return Number.isFinite(n)?Math.round(n*100):NaN;};
const toText=(c:number)=>(Math.round(c)/100).toFixed(2);
type Line={description:string;amount:string};

export function OfficialDocumentButton({ctx,order,disabled=false}:{ctx:Ctx;order:Row;disabled?:boolean}){
 if(ctx.user?.role!=='admin'||!officialState(order).allowed)return null;
 return <Button variant="outline" className="od-open" disabled={disabled} onClick={()=>ctx.open({kind:'admin-finance',title:TITLE,description:'המסמך נוצר בחשבונית ירוקה ונשלח ללקוח במייל.',touchCalm:true,render:(close:()=>void)=><OfficialDocumentDialog ctx={ctx} id={order.id} close={close}/>})}><ReceiptText size={16} aria-hidden="true"/>{TITLE}</Button>;
}

// Rows for the "חיוב ומסמכים" card: what was issued, and what comes next.
export function OfficialDocumentRows({order}:{order:Row}){
 if(!(order.on_account||order.payment==='monthly'))return null;
 const s=officialState(order),issued=officialTypes.map(t=>[t,s.docs[t]] as [OfficialType,OfficialDoc|null]).filter(([,d])=>d&&!d.auto) as [OfficialType,OfficialDoc][];
 const waiting=s.docs.invoice&&!s.docs.receipt&&!s.paid;
 return <>{issued.map(([t,d])=><div key={t} className="aom-doc od-doc is-done"><div><b>{officialLabels[t]}{d.number?' מס׳ '+d.number:''}</b><small>הופקה <bdi>{orderTimestamp(d.at).split(',')[0]}</bdi>{d.email?' · נשלחה ללקוח':''}</small></div><span>{(d.file_id||d.url)&&<a className="aom-btn" href={d.file_id?'/api/files/'+encodeURIComponent(d.file_id):d.url} target={d.file_id?undefined:'_blank'} rel="noopener noreferrer"><Download size={16} aria-hidden="true"/>הורדה</a>}</span></div>)}
  {waiting?<div className="aom-doc od-doc"><div><b>קבלה</b><small>תופק אחרי שהתשלום יתקבל</small></div></div>
  :!issued.length&&s.allowed?<div className="aom-doc od-doc"><div><b>מסמך רשמי מחשבונית ירוקה</b><small>טרם הופק</small></div></div>:null}</>;
}

export function OfficialDocumentDialog({ctx,id,close}:{ctx:Ctx;id:string;close:()=>void}){
 const state=useData('orders/'+encodeURIComponent(id)+'/official-document',0),d=state.data;
 if(!d)return <div className="od-form" dir="rtl"><p className="om-pay-note" role={state.error?'alert':'status'}>{state.error||'טוען את פרטי ההזמנה…'}</p></div>;
 return <OfficialDocumentForm ctx={ctx} id={id} d={d} close={close}/>;
}
function OfficialDocumentForm({ctx,id,d,close}:{ctx:Ctx;id:string;d:Row;close:()=>void}){
 const x=d.defaults;
 const [f,setF]=useState<Row>(()=>({client_name:x.client_name,tax_id:x.tax_id,email:x.email,remarks:'',method:x.payment.method,date:x.payment.date,reference:x.payment.reference,paid:toText(x.payment.amount_cents)})),[lines,setLines]=useState<Line[]>(()=>x.lines.map((l:Row)=>({description:l.description,amount:toText(l.amount_cents)}))),[confirmed,setConfirmed]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(''),[done,setDone]=useState<Row|null>(null),lock=useRef(false);
 const s=d.state,type:OfficialType|null=s.allowed,receipt=type==='receipt',withPayment=type==='receipt'||type==='invoice_receipt';
 const set=(k:string,v:string)=>{setF(o=>({...o,[k]:v}));setConfirmed(false);};
 const setLine=(i:number,k:keyof Line,v:string)=>{setLines(ls=>ls.map((l,j)=>j===i?{...l,[k]:v}:l));setConfirmed(false);};
 const centsLines=lines.map(l=>({description:l.description.trim(),amount_cents:toCents(l.amount)}));
 const totals=officialTotals(centsLines.map(l=>({amount_cents:Number.isFinite(l.amount_cents)?l.amount_cents:0})),d.vat_percent);
 const amount=receipt?toCents(f.paid):totals.total,label=type?officialLabels[type]:'',name=String(f.client_name||'').trim();
 const invoice=s.docs.invoice as OfficialDoc|null;
 const missing=!type?s.next:name.length<2?'השם במסמך':!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(f.email||'').trim())?'מייל לשליחה':f.tax_id&&!/^\d{5,9}$/.test(String(f.tax_id).replace(/[\s-]/g,''))?'ח.פ / ת.ז תקין':!receipt&&(!lines.length||centsLines.some(l=>l.description.length<2||!Number.isFinite(l.amount_cents)||!l.amount_cents))?'תיאור וסכום לכל שורה':withPayment&&!f.date?'תאריך התשלום':!(amount>0)?'סכום':!confirmed?'אישור השם והסכום':'';
 if(done)return <div className="od-form" dir="rtl"><div className="om-result is-ok" role="status"><strong>{done.label} מס׳ {done.number} הופקה</strong><span>{done.mail_status==='failed'?'המסמך הופק, אבל המייל ללקוח לא נשלח. אפשר לשלוח שוב ממסך התראות ודיוור.':'המסמך נשלח במייל אל '+f.email+'.'}</span></div><div className="om-pay-actions od-actions">{(done.file_id||done.url)&&<a className="om-btn" href={done.file_id?'/api/files/'+encodeURIComponent(done.file_id):done.url} target={done.file_id?undefined:'_blank'} rel="noopener noreferrer"><Download size={17} aria-hidden="true"/>הורדת המסמך</a>}<button type="button" className="om-btn is-primary" onClick={close}>סיום</button></div></div>;
 const submit=async(e:React.FormEvent)=>{e.preventDefault();if(lock.current||missing||!type)return;lock.current=true;setBusy(true);setError('');
  try{const r=await ctx.run(()=>api('orders/'+encodeURIComponent(id)+'/official-document','POST',{type,confirmed:true,client_name:name,tax_id:String(f.tax_id||'').replace(/[\s-]/g,''),email:String(f.email).trim(),remarks:f.remarks,lines:receipt?[]:centsLines,payment:withPayment?{method:f.method,date:f.date,reference:f.reference,amount_cents:receipt?amount:totals.total}:undefined,expected_total_cents:amount}),label+' הופקה בחשבונית ירוקה');setDone(r);}
  catch(err){setError((err as Error).message);}finally{lock.current=false;setBusy(false);}};
 return <form noValidate className="od-form om-pay-form" dir="rtl" aria-busy={busy} onSubmit={submit}>
  <fieldset disabled={busy} className="od-cols">
   <div className="od-col">
    <div className="od-sum"><div className="is-wide"><span>לקוח</span><b>{d.order.customer}</b></div><div><span>הזמנה</span><b><bdi>{d.order.number}</bdi></b></div><div><span>{invoice?'חשבונית מס':'מצב'}</span><b>{invoice?<bdi>{invoice.number}</bdi>:s.paid?'שולם':'טרם שולם'}</b></div><div className="is-total"><span>סה״כ ההזמנה כולל מע״מ</span><b><bdi>{orderMoney(d.order.total_cents)}</bdi></b></div></div>
    <h4>סוג המסמך</h4>
    <div className="od-types" role="radiogroup" aria-label="סוג המסמך">{officialTypes.map(t=><label key={t} className={'od-type'+(t===type?' is-on':' is-off')}><input type="radio" name="od-type" checked={t===type} disabled={t!==type} readOnly/><span><b>{officialLabels[t]}</b><small>{s.reasons[t]}</small></span></label>)}</div>
   </div>
   {type&&<div className="od-col">
    <h4>פרטי הלקוח במסמך</h4>
    <div className="od-grid2"><label>שם במסמך<Input value={f.client_name} maxLength={200} onChange={e=>set('client_name',e.target.value)}/></label><label>ח.פ / ת.ז<Input value={f.tax_id} inputMode="numeric" maxLength={12} placeholder="לא חובה" onChange={e=>set('tax_id',e.target.value)}/></label></div>
    <label>לשלוח אל (מייל)<Input type="email" dir="ltr" value={f.email} maxLength={200} onChange={e=>set('email',e.target.value)}/></label>
    {!receipt&&<><h4>תוכן המסמך</h4><div className="od-lines"><span className="od-label">שורות במסמך (לפני מע״מ)</span>
     {lines.map((l,i)=><div key={i} className="od-line"><Input aria-label={'תיאור שורה '+(i+1)} value={l.description} maxLength={200} onChange={e=>setLine(i,'description',e.target.value)}/><Input aria-label={'סכום שורה '+(i+1)} dir="ltr" inputMode="decimal" value={l.amount} onChange={e=>setLine(i,'amount',e.target.value)}/><button type="button" className="od-x" aria-label={'הסרת שורה '+(i+1)} disabled={lines.length<2} onClick={()=>{setLines(ls=>ls.filter((_,j)=>j!==i));setConfirmed(false);}}><X size={16} aria-hidden="true"/></button></div>)}
     <button type="button" className="od-add" disabled={lines.length>=50} onClick={()=>{setLines(ls=>[...ls,{description:'',amount:''}]);setConfirmed(false);}}>+ הוספת שורה</button></div>
     <div className="od-tot"><div><span>לפני מע״מ</span><b><bdi>{orderMoney(totals.net)}</bdi></b></div><div><span>מע״מ {d.vat_percent}%</span><b><bdi>{orderMoney(totals.vat)}</bdi></b></div><div className="is-total"><span>סה״כ במסמך</span><b><bdi>{orderMoney(totals.total)}</bdi></b></div></div>
     {totals.total!==d.order.total_cents&&<p className="om-pay-warn">הסכום במסמך שונה מסה״כ ההזמנה (<bdi>{orderMoney(d.order.total_cents)}</bdi>).</p>}</>}
    {withPayment&&<><h4>פרטי התשלום</h4><div className="od-grid2"><label>אמצעי תשלום<select value={f.method} onChange={e=>set('method',e.target.value)}>{Object.entries(officialPaymentMethods).map(([k,m])=><option key={k} value={k}>{m.label}</option>)}</select></label><label>תאריך התשלום<Input type="date" value={f.date} onChange={e=>set('date',e.target.value)}/></label><label>אסמכתא<Input value={f.reference} maxLength={100} placeholder="לא חובה" onChange={e=>set('reference',e.target.value)}/></label>{receipt?<label>סכום שהתקבל (כולל מע״מ)<Input dir="ltr" inputMode="decimal" value={f.paid} onChange={e=>set('paid',e.target.value)}/></label>:<label>סכום התשלום<Input dir="ltr" value={toText(totals.total)} readOnly/></label>}</div></>}
    {receipt&&invoice&&<p className="od-link">הקבלה תקושר לחשבונית מס מס׳ <bdi>{invoice.number}</bdi> על סך <bdi>{orderMoney(invoice.amount_cents)}</bdi>.</p>}
    {receipt&&invoice&&amount>0&&amount!==invoice.amount_cents&&<p className="om-pay-warn">הסכום שונה מסכום החשבונית.</p>}
    <label>הערה במסמך (לא חובה)<Input value={f.remarks} maxLength={500} onChange={e=>set('remarks',e.target.value)}/></label>
    <small className="od-note">הפרטים מולאו מההזמנה. שינוי כאן משנה רק את המסמך, לא את ההזמנה.</small>
   </div>}
  </fieldset>
  {type&&<div className="od-bottom"><label className="om-pay-confirm"><input type="checkbox" checked={confirmed} disabled={busy||!(amount>0)} onChange={e=>setConfirmed(e.target.checked)}/><span>להפיק {label} ל<b>{name||'…'}</b> על סך <bdi className="nowrap">{amount>0?orderMoney(amount):'…'}</bdi>. בדקתי את השם והסכום</span></label><p className="om-pay-warn">זה מסמך רשמי. אחרי ההפקה אי אפשר למחוק אותו, רק לבטל בחשבונית זיכוי.</p></div>}
  <ErrorBox error={error}/>
  <div className="om-pay-actions od-actions"><span className={'om-foot-status'+(missing?'':' is-ready')}>{!type?'':missing?'חסר: '+missing:'מוכן להפקה'}</span>{type&&<button type="submit" className="om-btn is-primary" disabled={busy||!!missing}><ReceiptText size={17} aria-hidden="true"/>{busy?'מפיק…':'הפקת '+label}</button>}<button type="button" className="om-btn" disabled={busy} onClick={close}>{type?'ביטול':'סגירה'}</button></div>
 </form>;
}
