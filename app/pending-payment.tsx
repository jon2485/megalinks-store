'use client';
// Bank-transfer orders that wait for payment (owner approved 01.12.2026):
// a card at the top of "העדכונים שלך" (no X), and after 24 hours a thin bar on the other pages (with an X that hides it
// there only). Both offer the transfer proof, a card payment, the transfer details and, on the card, cancelling the order.
import React,{useEffect,useState} from 'react';
import {Clock3,CreditCard,Upload,X} from 'lucide-react';
import {api,useData} from '@/lib/client';
import type {Row} from '@/lib/shared';
import {isBankPayment} from '@/lib/payment-state';
import {effectiveOrderTotal,orderCancellation} from '@/lib/order-finance';
import {PaymentReportForm} from './payment-reports';
import type {Ctx} from './workspace';
import './pending-payment.css';

const DAY=24*60*60*1000,HIDDEN_KEY='ml-due-hidden';
const shekels=(cents:number)=>'₪'+(cents/100).toLocaleString('en-US',{minimumFractionDigits:cents%100?2:0,maximumFractionDigits:2});
const number=(o:Row)=>String(o.number||'').replace(/^#/,'');

/** Unpaid bank-transfer orders of this customer, newest first. A reported transfer is still listed (shown as "in review"). */
export function pendingBankOrders(orders:Row[]){
 return orders.filter(o=>isBankPayment(o)&&!o.paid&&!o.payment_settled&&!o.demo&&!o.on_account&&o.status==='pending'&&orderCancellation(o)==='none'&&effectiveOrderTotal(o)>0)
  .sort((a,b)=>String(b.created||'').localeCompare(String(a.created||'')));
}
const reported=(o:Row)=>o.payment_report_status==='pending';

function usePayActions(ctx:Ctx,order:Row){
 const card=useData('wallet-topups/config',ctx.revision,true).data;
 const [busy,setBusy]=useState(false),[error,setError]=useState('');
 const due=effectiveOrderTotal(order);
 const report=()=>ctx.open({kind:'payment-report',sky:true,title:'דיווח תשלום להזמנה '+number(order),description:'הדיווח יועבר לאישור מנהל',render:(close:()=>void)=><PaymentReportForm ctx={ctx} order={order} amount={due} close={close}/>});
 const payByCard=async()=>{if(busy)return;setBusy(true);setError('');try{const result=await api('orders/'+order.id+'/payment-link','POST',{});window.location.assign(result.payment_url);}catch(e){setError((e as Error).message);setBusy(false);}};
 return {cardEnabled:!!card?.card_enabled,busy,error,due,report,payByCard};
}

function CancelUnpaid({ctx,order,close,pay}:{ctx:Ctx;order:Row;close:()=>void;pay:()=>void}){
 const [busy,setBusy]=useState(false),[error,setError]=useState('');
 const cancel=async()=>{if(busy)return;setBusy(true);setError('');try{await api('orders/'+order.id+'/cancel','POST',{unpaid_self_cancel:true});close();ctx.refresh();}catch(e){setError((e as Error).message);setBusy(false);}};
 return <div className="ml-due-cancel-box">
  <p className="ml-due-cancel-text">בביטול ההזמנה מאבדים את המחיר שקיבלת במעמד הרכישה.</p>
  {error&&<p className="ml-due-error" role="alert">{error}</p>}
  <div className="ml-due-cancel-actions"><button type="button" className="ml-due-1" onClick={()=>{close();pay();}}>לתשלום עכשיו</button><button type="button" className="ml-due-danger" disabled={busy} onClick={cancel}>{busy?'מבטלים…':'ביטול ההזמנה'}</button></div>
 </div>;
}

function DueCard({ctx,order}:{ctx:Ctx;order:Row}){
 const a=usePayActions(ctx,order),checking=reported(order);
 const askCancel=()=>ctx.open({kind:'cancel-unpaid',sky:true,title:'לבטל את ההזמנה?',description:'הזמנה #'+number(order)+' · '+shekels(a.due),render:(close:()=>void)=><CancelUnpaid ctx={ctx} order={order} close={close} pay={()=>ctx.go('order-confirmed/'+order.id)}/>});
 return <section className="ml-due" aria-label={'הזמנה '+number(order)+' ממתינה לתשלום'}>
  <span className="ml-due-ic" aria-hidden="true"><Clock3 size={26}/></span>
  <div className="ml-due-body">
   <span className="ml-due-pill"><i/>{checking?'התשלום בבדיקה':'ממתין להעברה'}</span>
   <h3>{checking?'הזמנה #'+number(order)+': בודקים את ההעברה':'הזמנה #'+number(order)+' ממתינה לתשלום'}</h3>
   <p>{checking?'קיבלנו את האסמכתא. נשלח לך הודעה ברגע שהתשלום יאושר.':<>נשאר להעביר <b>{shekels(a.due)}</b> ולצרף אסמכתא. מעדיפים אשראי? אפשר לשלם עכשיו ולהתחיל מיד.</>}</p>
   {a.error&&<p className="ml-due-error" role="alert">{a.error}</p>}
  </div>
  {!checking&&<div className="ml-due-actions">
   <button type="button" className="ml-due-1" onClick={a.report}><Upload size={18} aria-hidden="true"/>העלאת אסמכתא</button>
   {a.cardEnabled&&<button type="button" className="ml-due-2" disabled={a.busy} onClick={a.payByCard}><CreditCard size={18} aria-hidden="true"/>{a.busy?'פותח תשלום…':'תשלום באשראי'}</button>}
   <div className="ml-due-links"><button type="button" onClick={()=>ctx.go('order-confirmed/'+order.id)}>לפרטי ההעברה</button><span aria-hidden="true">·</span><button type="button" className="ml-due-cancel" onClick={askCancel}>ביטול ההזמנה</button></div>
  </div>}
 </section>;
}

/** The cards at the top of "העדכונים שלך". */
export function PendingPaymentCards({ctx,orders}:{ctx:Ctx;orders:Row[]}){
 const list=pendingBankOrders(orders);
 return list.length?<div className="ml-due-list">{list.map(o=><DueCard key={o.id} ctx={ctx} order={o}/>)}</div>:null;
}

function readHidden():string[]{try{const v=JSON.parse(localStorage.getItem(HIDDEN_KEY)||'[]');return Array.isArray(v)?v:[];}catch{return [];}}

/** The bar on the other pages: only for an order unpaid and unreported for 24 hours, until the customer hides it. */
export function PendingPaymentBar({ctx}:{ctx:Ctx}){
 const orders=useData('orders',ctx.revision,!!ctx.user&&ctx.user.role!=='admin',60000).data?.orders||[];
 const [hidden,setHidden]=useState<string[]>([]);
 useEffect(()=>setHidden(readHidden()),[]);
 const order=pendingBankOrders(orders).find(o=>!reported(o)&&Date.now()-Date.parse(o.created||'')>=DAY&&!hidden.includes(o.id));
 if(!order)return null;
 const hide=()=>{const next=[...hidden,order.id];setHidden(next);try{localStorage.setItem(HIDDEN_KEY,JSON.stringify(next.slice(-50)));}catch{/* private mode: hidden for this visit only */}};
 return <div className="ml-due-bar" role="status">
  <span className="ml-due-bar-ic" aria-hidden="true"><Clock3 size={20}/></span>
  <span className="ml-due-bar-txt"><b>הזמנה #{number(order)} עדיין ממתינה לתשלום</b><small>נשאר להעביר {shekels(effectiveOrderTotal(order))}. אפשר גם לשלם באשראי.</small></span>
  <button type="button" className="ml-due-bar-go" onClick={()=>ctx.go('order-confirmed/'+order.id)}>להשלמת התשלום</button>
  <button type="button" className="ml-due-bar-x" aria-label="הסתרת ההתראה" onClick={hide}><X size={18}/></button>
 </div>;
}
