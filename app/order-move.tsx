'use client';
// Moving items to another monthly order of the same customer, or to next month (owner 30.11.2026, design v2 approved):
// one button at the top of the admin order page, a window to pick the items and the target, the sums before and after,
// and a confirmation. The server checks everything again (lib/order-move.ts).
import React,{useRef,useState} from 'react';
import {ArrowLeftRight} from 'lucide-react';
import {api,useData} from '@/lib/client';
import {type Row,stages} from '@/lib/shared';
import {paymentConfirmed} from '@/lib/admin-order-buckets';
import {orderCancellation} from '@/lib/order-finance';
import {orderMoney} from './order-presentation';
import {ErrorBox,type Ctx} from './workspace';
import './official-document.css';
import './order-move.css';

const TITLE='העברת פריטים להזמנה אחרת';
export const monthName=(month:string)=>{const [y,m]=String(month||'').split('-').map(Number);if(!y||!m)return '';return new Intl.DateTimeFormat('he-IL',{month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(Date.UTC(y,m-1,1)));};
const isMonthly=(o:Row)=>!!(o.on_account||o.payment==='monthly'||o.payment==='demo_monthly');
const canOffer=(o:Row)=>isMonthly(o)&&!paymentConfirmed(o)&&orderCancellation(o)!=='full'&&!o.trashed_at;
const host=(u:string)=>String(u||'').replace(/^https?:\/\//,'').replace(/\/$/,'');

export function OrderMoveButton({ctx,order,disabled=false}:{ctx:Ctx;order:Row;disabled?:boolean}){
 if(ctx.user?.role!=='admin'||!canOffer(order))return null;
 return <button type="button" className="aom-btn om-move-open" disabled={disabled} onClick={()=>ctx.open({kind:'admin-finance',title:TITLE,description:'הפריט עובר עם כל מה שכבר נעשה בו. המחיר לא משתנה.',touchCalm:true,render:(close:()=>void)=><OrderMoveDialog ctx={ctx} id={order.id} close={close}/>})}><ArrowLeftRight size={17} aria-hidden="true"/>{TITLE}</button>;
}

// A note when the customer has another open monthly order for the same month (often opened by mistake).
export function OrderMoveBanner({ctx,order}:{ctx:Ctx;order:Row}){
 const on=ctx.user?.role==='admin'&&canOffer(order);
 const state=useData('orders/'+encodeURIComponent(order.id)+'/move-items',ctx.revision,on),d=state.data;
 if(!on||!d||d.block)return null;
 const same=(d.targets||[]).filter((t:Row)=>t.month===d.order.month&&!t.block);if(!same.length)return null;
 return <div className="approved-report-review om-move-banner" role="note"><span>ללקוח יש עוד הזמנה חודשית פתוחה ל{monthName(d.order.month).split(' ')[0]}: {same.map((t:Row,i:number)=><React.Fragment key={t.id}>{i?', ':''}הזמנה <bdi>{t.number}</bdi> עם {t.items===1?'פריט אחד':t.items+' פריטים'}</React.Fragment>)}.</span></div>;
}

export function OrderMoveDialog({ctx,id,close}:{ctx:Ctx;id:string;close:()=>void}){
 const state=useData('orders/'+encodeURIComponent(id)+'/move-items',0),d=state.data;
 if(!d)return <div className="od-form" dir="rtl"><p className="om-pay-note" role={state.error?'alert':'status'}>{state.error||'טוען את פרטי ההזמנה…'}</p></div>;
 return <OrderMoveForm ctx={ctx} id={id} d={d} close={close}/>;
}

function OrderMoveForm({ctx,id,d,close}:{ctx:Ctx;id:string;d:Row;close:()=>void}){
 const items:Row[]=(d.items||[]).filter((a:Row)=>!a.block),targets:Row[]=d.targets||[],next:Row|null=d.next_month;
 const firstOpen=targets.find(t=>!t.block);
 const [picked,setPicked]=useState<string[]>([]),[to,setTo]=useState<string>(firstOpen?firstOpen.id:next?'next_month':''),[reason,setReason]=useState(''),[confirmed,setConfirmed]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(''),[done,setDone]=useState<Row|null>(null),lock=useRef(false);
 if(done)return <div className="od-form" dir="rtl"><div className="om-result is-ok" role="status"><strong>{done.moved===1?'הפריט הועבר':done.moved+' פריטים הועברו'} להזמנה <bdi>{done.target.number}</bdi></strong><span>{done.target.created?'נפתחה הזמנה חודשית ל'+monthName(done.target.month)+'. ':''}{done.source.emptied?'ההזמנה הקודמת נשארה ריקה ונסגרה בלי חיוב.':''}</span></div><div className="om-pay-actions od-actions"><button type="button" className="om-btn" onClick={()=>{close();ctx.go('admin-order/'+done.target.id);}}>מעבר להזמנה <bdi>{done.target.number}</bdi></button><button type="button" className="om-btn is-primary" onClick={()=>{close();ctx.refresh();}}>סיום</button></div></div>;
 if(d.block||!items.length)return <div className="od-form" dir="rtl"><p className="om-pay-warn">{d.block?'אי אפשר להעביר פריטים מההזמנה הזו. '+d.block:'אין בהזמנה פריטים שאפשר להעביר.'}</p><div className="om-pay-actions od-actions"><button type="button" className="om-btn" onClick={close}>סגירה</button></div></div>;
 const chosen=items.filter(a=>picked.includes(a.id)),gross=chosen.reduce((n,a)=>n+Number(a.gross||0),0),all=chosen.length===items.length&&items.length===(d.items||[]).length;
 const target:Row|null=to==='next_month'?(next?{id:next.order_id,number:next.number,total:next.total,month:next.month,isNew:!next.order_id}:null):(()=>{const t=targets.find(x=>x.id===to);return t?{...t,isNew:false}:null;})();
 const targetName=target?(target.isNew?'הזמנה חדשה ל'+monthName(target.month):'הזמנה '+target.number):'';
 const toggle=(aid:string)=>{setPicked(p=>p.includes(aid)?p.filter(x=>x!==aid):[...p,aid]);setConfirmed(false);};
 const missing=!chosen.length?'בחירת פריט':!target?'בחירת הזמנה':!confirmed?'אישור ההעברה':'';
 const stagesOf=[...new Set(chosen.map(a=>stages[a.status]||''))].filter(Boolean);
 const submit=async(e:React.FormEvent)=>{e.preventDefault();if(lock.current||missing)return;lock.current=true;setBusy(true);setError('');
  try{const r=await ctx.run(()=>api('orders/'+encodeURIComponent(id)+'/move-items','POST',{article_ids:chosen.map(a=>a.id),target:to,reason:reason.trim(),expected_total:d.order.total,...(target&&!target.isNew?{expected_target_total:target.total}:{})}),chosen.length===1?'הפריט הועבר':'הפריטים הועברו');setDone(r);}
  catch(err){setError((err as Error).message);}finally{lock.current=false;setBusy(false);}};
 return <form noValidate className="od-form om-pay-form om-move-form" dir="rtl" aria-busy={busy} onSubmit={submit}>
  <fieldset disabled={busy} className="od-cols">
   <div className="od-col">
    <div className="od-sum"><div className="is-wide"><span>לקוח</span><b>{d.order.customer}</b></div><div><span>מהזמנה</span><b><bdi>{d.order.number}</bdi></b></div><div><span>חודש חיוב</span><b>{monthName(d.order.month)}</b></div></div>
    <h4>אילו פריטים להעביר</h4>
    <div className="mv-items">{items.map(a=><label key={a.id} className={'mv-item'+(picked.includes(a.id)?' is-on':'')}><input type="checkbox" checked={picked.includes(a.id)} onChange={()=>toggle(a.id)}/><span><b dir="ltr">{host(a.url)||'אתר'}</b><small>{stages[a.status]||''}</small></span><em><bdi>{orderMoney(a.net)}</bdi></em></label>)}</div>
    {items.length>1&&<button type="button" className="mv-all" onClick={()=>{setPicked(chosen.length===items.length?[]:items.map(a=>a.id));setConfirmed(false);}}>{chosen.length===items.length?'ביטול הסימון':'סימון כל הפריטים (איחוד ההזמנות)'}</button>}
    <small className="od-note">מחירים לפני מע״מ. פריט שבוטל, או שיש עליו בקשת ביטול, לא מופיע כאן.</small>
   </div>
   <div className="od-col">
    <h4>לאן להעביר</h4>
    <div className="od-types" role="radiogroup" aria-label="לאן להעביר">
     {targets.map(t=><label key={t.id} className={'od-type'+(t.block?' is-off':to===t.id?' is-on':'')}><input type="radio" name="mv-to" checked={to===t.id} disabled={!!t.block} onChange={()=>{setTo(t.id);setConfirmed(false);}}/><span><b>הזמנה <bdi>{t.number}</bdi> · {monthName(t.month)}</b><small>{t.block?t.block+' אי אפשר להעביר אליה.':<>פתוחה לרכישות · {t.items===1?'פריט אחד':t.items+' פריטים'} · <bdi>{orderMoney(t.total)}</bdi></>}</small></span></label>)}
     {next&&<label className={'od-type'+(to==='next_month'?' is-on':'')}><input type="radio" name="mv-to" checked={to==='next_month'} onChange={()=>{setTo('next_month');setConfirmed(false);}}/><span><b>החודש הבא: {monthName(next.month)}</b><small>{next.order_id?<>יצטרף להזמנה <bdi>{next.number}</bdi> של {monthName(next.month).split(' ')[0]} · <bdi>{orderMoney(next.total)}</bdi></>:'תיפתח הזמנה חודשית ל'+monthName(next.month).split(' ')[0]+', ורכישות של הלקוח ב'+monthName(next.month).split(' ')[0]+' יצטרפו אליה.'}</small></span></label>}
     {!targets.length&&!next&&<p className="om-pay-warn">אין הזמנה פתוחה אחרת של הלקוח.</p>}
    </div>
    {chosen.length>0&&target&&<><h4>הסכומים אחרי ההעברה (כולל מע״מ)</h4>
     <div className="mv-ba"><div><span>הזמנה <bdi>{d.order.number}</bdi></span><b><s><bdi>{orderMoney(d.order.total)}</bdi></s><bdi>{orderMoney(d.order.total-gross)}</bdi></b></div><div><span>{target.isNew?'הזמנה חדשה':<>הזמנה <bdi>{target.number}</bdi></>}</span><b>{!target.isNew&&<s><bdi>{orderMoney(target.total)}</bdi></s>}<bdi>{orderMoney(Number(target.isNew?0:target.total)+gross)}</bdi></b></div></div>
     {all&&<p className="om-pay-warn">כל הפריטים עוברים. ההזמנה <bdi>{d.order.number}</bdi> תישאר ריקה ותיסגר בלי חיוב.</p>}</>}
    <label>סיבה (לא חובה, תופיע בהיסטוריה של שתי ההזמנות)<input className="mv-input" value={reason} maxLength={300} placeholder="למשל: הלקוח ביקש לשלם בחודש הבא" onChange={e=>setReason(e.target.value)}/></label>
    {chosen.length>0&&<p className="mv-keep">{chosen.length===1?'הכתבה ממשיכה':'הכתבות ממשיכות'} מאותו שלב{stagesOf.length===1?<> (<b>{stagesOf[0]}</b>)</>:''}, עם אותו כותב ואותו ספק. התשלום לספק לא משתנה.</p>}
   </div>
  </fieldset>
  {chosen.length>0&&target&&<div className="od-bottom"><label className="om-pay-confirm"><input type="checkbox" checked={confirmed} disabled={busy} onChange={e=>setConfirmed(e.target.checked)}/><span>להעביר {chosen.length===1?'פריט אחד':chosen.length+' פריטים'} (<bdi className="nowrap">{orderMoney(gross)}</bdi> כולל מע״מ) מהזמנה <bdi>{d.order.number}</bdi> ל{target.isNew?targetName:<>הזמנה <bdi>{target.number}</bdi></>}</span></label></div>}
  <ErrorBox error={error}/>
  <div className="om-pay-actions od-actions"><span className={'om-foot-status'+(missing?'':' is-ready')}>{missing?'חסר: '+missing:'מוכן להעברה'}</span><button type="submit" className="om-btn is-primary" disabled={busy||!!missing}><ArrowLeftRight size={17} aria-hidden="true"/>{busy?'מעביר…':chosen.length>1?'העברת הפריטים':'העברת הפריט'}</button><button type="button" className="om-btn" disabled={busy} onClick={close}>ביטול</button></div>
 </form>;
}
