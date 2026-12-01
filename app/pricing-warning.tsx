'use client';
import {useEffect,useState} from 'react';
import {AlertTriangle,ShieldCheck} from 'lucide-react';
import {Dialog,DialogContent,DialogHeader,DialogTitle,DialogDescription} from '@/components/ui/dialog';
import {Button} from '@/components/ui/button';
import {Checkbox} from '@/components/ui/checkbox';
type Customer={user_id:string;name:string;price:number;loss:number};
type Personal={website_id:string;website_name:string;cost:number;before_cost:number|null;minimum:number;customers:Customer[]};
type Update={owner_id:string;website_id:string;price_ils:number};
type Warning={warnings:string[];personal?:Personal[];resolve:(allow:boolean,updates?:Update[])=>void;handled?:boolean};
const ils=(cents:number)=>(cents/100).toLocaleString('he-IL',{maximumFractionDigits:2})+' ₪';
export default function PricingWarningDialog(){const [warning,setWarning]=useState<Warning|null>(null),[accepted,setAccepted]=useState(false),[mode,setMode]=useState<''|'update'|'keep'>(''),[prices,setPrices]=useState<Record<string,string>>({});useEffect(()=>{let active:Warning|null=null;const listener=(e:Event)=>{const detail=(e as CustomEvent<Warning>).detail;detail.handled=true;if(active)active.resolve(false);active=detail;setAccepted(false);setMode('');setPrices(Object.fromEntries((detail.personal||[]).flatMap(p=>p.customers.map(c=>[c.user_id+'|'+p.website_id,String(p.minimum/100)]))));setWarning(detail);};window.addEventListener('megalinks:pricing-warning',listener);return()=>{window.removeEventListener('megalinks:pricing-warning',listener);active?.resolve(false);};},[]);
 const personal=warning?.personal||[];
 // The lines for customers are shown in their own section below, not again in the orange list.
 const personalLines=new Set(personal.flatMap(p=>p.customers.map(c=>p.website_name+' / '+c.name+':')));
 const general=(warning?.warnings||[]).filter(text=>![...personalLines].some(prefix=>text.startsWith(prefix)));
 const updates:Update[]=mode==='update'?personal.flatMap(p=>p.customers.map(c=>({owner_id:c.user_id,website_id:p.website_id,price_ils:Number(prices[c.user_id+'|'+p.website_id])}))).filter(u=>Number.isFinite(u.price_ils)&&u.price_ils>=0):[];
 // Raising every customer to a valid price answers the customer warnings; anything else still needs the checkbox.
 const covered=mode==='update'&&general.length===0&&updates.length===personal.reduce((n,p)=>n+p.customers.length,0)&&personal.every(p=>p.customers.every(c=>Number(prices[c.user_id+'|'+p.website_id])*100>=p.minimum));
 const close=(allow:boolean)=>{warning?.resolve(allow,allow?updates:[]);setWarning(null);setAccepted(false);setMode('');};
 return <Dialog open={!!warning} onOpenChange={open=>{if(!open)close(false);}}><DialogContent dir="rtl" className="max-h-[90dvh] overflow-y-auto rounded-3xl border-orange-200 sm:max-w-xl"><DialogHeader><div className="mb-2 grid size-12 place-items-center rounded-2xl bg-orange-100 text-orange-700"><AlertTriangle size={27}/></div><DialogTitle className="text-right text-2xl text-[#09234b]">יש לבדוק את המחירים לפני שמירה</DialogTitle><DialogDescription className="text-right text-base leading-7">מחיר המינימום הוא עלות האתר + 30 ₪. המחירים הבאים עלולים לגרום להפסד, או שלא ניתן לבדוק אותם משום שחסרה עלות.</DialogDescription></DialogHeader>
  {general.length>0&&<div role="alert" className="max-h-64 space-y-2 overflow-y-auto rounded-2xl border border-orange-200 bg-orange-50 p-4">{general.map((text,i)=><p key={i} className="border-b border-orange-100 pb-2 text-sm leading-6 font-semibold text-orange-900">{text}</p>)}</div>}
  {personal.map((p,pi)=><section key={p.website_id} className="pw-personal" aria-label={'לקוחות עם מחיר אישי ב'+p.website_name}>
   <h4>{p.customers.length===1?'לקוח אחד':p.customers.length+' לקוחות'} עם מחיר אישי שיפסיד ב{p.website_name}</h4>
   <p>העלות {p.before_cost!=null?<>עולה מ-<b>{ils(p.before_cost)}</b> ל-</>:<>היא </>}<b>{ils(p.cost)}</b>. המינימום החדש הוא <b>{ils(p.minimum)}</b>. כל עוד המחיר לא עודכן, הזמנה במחיר שמתחת לעלות תיעצר לאישורך לפני שליחה לספק.</p>
   {p.customers.map(c=>{const key=c.user_id+'|'+p.website_id;return <div className="pw-row" key={key}><b>{c.name}</b><small>מחיר אישי {ils(c.price)}{c.loss>0?<> · <em>הפסד {ils(c.loss)}</em></>:<> · <em>מתחת למינימום</em></>}</small><label>מחיר חדש <input inputMode="decimal" value={prices[key]??''} disabled={mode==='keep'} onChange={e=>{setPrices(v=>({...v,[key]:e.target.value}));setMode('update');}} aria-label={'מחיר חדש ל'+c.name}/> ₪</label></div>;})}
   {pi===personal.length-1&&<div className="pw-choice"><button type="button" className={mode==='update'?'is-on':''} aria-pressed={mode==='update'} onClick={()=>setMode('update')}>עדכון כל המחירים למינימום</button><button type="button" className={'is-quiet'+(mode==='keep'?' is-on':'')} aria-pressed={mode==='keep'} onClick={()=>setMode('keep')}>להשאיר, ולעצור הזמנות לאישורי</button>{mode==='update'&&<small>המחירים האישיים יעודכנו מיד אחרי השמירה.</small>}</div>}
  </section>)}
  {!covered&&<label className="flex items-start gap-3 rounded-xl bg-slate-50 p-4 text-sm leading-6 text-slate-800"><Checkbox className="mt-1" checked={accepted} onCheckedChange={v=>setAccepted(v===true)}/><span>בדקתי את האזהרות ואני מאשר לשמור את המחירים האלה בכל זאת. האישור יישמר ביומן הפעילות.</span></label>}
  <div className="flex flex-wrap gap-3"><Button className="min-h-11 flex-1 rounded-xl bg-[#09234b] text-white" disabled={!accepted&&!covered} onClick={()=>close(true)}><ShieldCheck size={17}/>{covered?'שמירה ועדכון המחירים':'אישור ושמירה בכל זאת'}</Button><Button variant="outline" className="min-h-11 rounded-xl" onClick={()=>close(false)}>חזרה לתיקון המחירים</Button></div>
  <style>{`.pw-personal{border-radius:16px;box-shadow:inset 0 0 0 1px #f3d4d1;background:#fffafa;padding:14px 16px}
.pw-personal h4{margin:0;font-size:16px;font-weight:700;color:#b4000f}
.pw-personal>p{margin:4px 0 10px;font-size:14px;color:#424245;line-height:1.5}
.pw-row{display:flex;flex-wrap:wrap;align-items:center;gap:8px 12px;padding:10px 0;border-top:1px solid #f3dedb}
.pw-row b{font-size:15px;flex:1 1 160px}
.pw-row small{font-size:14px;color:#424245}
.pw-row small em{font-style:normal;font-weight:700;color:#d70015}
.pw-row label{display:flex;align-items:center;gap:6px;font-size:14px}
.pw-row input{width:92px;height:36px;border-radius:10px;border:1px solid #d2d2d7;padding:0 8px;font:inherit;font-size:15px;text-align:center;background:#fff}
.pw-choice{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-top:10px}
.pw-choice button{display:inline-flex;align-items:center;min-height:38px;padding:0 14px;border-radius:999px;background:#09234b;color:#fff;font-size:14px;font-weight:700}
.pw-choice button.is-quiet{background:#fff;color:#424245;box-shadow:inset 0 0 0 1px rgba(15,23,42,.12)}
.pw-choice button.is-on{outline:3px solid #1b6fe0;outline-offset:2px}
.pw-choice small{flex-basis:100%;font-size:13px;color:#424245}`}</style>
 </DialogContent></Dialog>;}
