'use client';
// "מה חשוב היום" card at the top of the lobby (owner approved 01.12.2026). Server: lib/admin-today.ts.
import React,{useEffect,useState} from 'react';
import {Sparkles,RefreshCw,Bell,ChevronLeft,ChevronDown,ChevronUp,Check,X,Loader2} from 'lucide-react';
import {toast} from 'sonner';
import {api} from '@/lib/client';
import {saveAdminViewState} from '@/lib/admin-view-state';
import type {Row} from '@/lib/shared';
import type {Ctx} from './workspace';
import './admin-today.css';

const time=(iso:string)=>{try{return new Intl.DateTimeFormat('he-IL',{timeZone:'Asia/Jerusalem',hour:'2-digit',minute:'2-digit'}).format(new Date(iso));}catch{return '';}};
const dayLabel=(due:string,today:string)=>{if(due===today)return 'היום';const d=new Date(due+'T12:00:00Z');const t=new Date(today+'T12:00:00Z');const n=Math.round((+d-+t)/86400000);if(n===1)return 'מחר';if(n<0)return 'מ-'+due.slice(8,10)+'.'+due.slice(5,7);return 'יום '+['ראשון','שני','שלישי','רביעי','חמישי','שישי','שבת'][d.getUTCDay()]+' '+due.slice(8,10)+'.'+due.slice(5,7);};
// Claude may mark a word or two with **…**; anything else is plain text.
const rich=(text:string)=>String(text||'').split('**').map((part,i)=>i%2?<b key={i}>{part}</b>:<React.Fragment key={i}>{part}</React.Fragment>);

export function AdminTodayCard({ctx}:{ctx:Ctx}){
 const [data,setData]=useState<Row|null>(null),[error,setError]=useState(''),[busy,setBusy]=useState(''),[draft,setDraft]=useState('');
 useEffect(()=>{let live=true;api('admin/today','GET',undefined,{background:true}).then(d=>{if(live)setData(d);}).catch(e=>{if(live)setError((e as Error).message);});return()=>{live=false;};},[ctx.revision]);
 async function refresh(){if(busy)return;setBusy('refresh');setError('');try{setData(await api('admin/today/refresh','POST',{},{background:true}));}catch(e){setError((e as Error).message);}finally{setBusy('');}}
 async function remind(e:React.FormEvent){e.preventDefault();const text=draft.trim();if(busy||text.length<2)return;setBusy('add');try{const r=await api('admin/today/reminders','POST',{text},{background:true});setData(d=>d?{...d,reminders:r.reminders}:d);setDraft('');toast.success('התזכורת נשמרה ל'+dayLabel(r.reminder.due,data?.today||r.reminder.due));}catch(err){toast.error((err as Error).message);}finally{setBusy('');}}
 async function done(id:string,undo=false){if(busy)return;setBusy(id);try{const r=await api('admin/today/reminders/'+encodeURIComponent(id)+'/'+(undo?'undo':'done'),'POST',{},{background:true});setData(d=>d?{...d,reminders:r.reminders}:d);if(!undo)toast.success('סומן כבוצע',{action:{label:'ביטול',onClick:()=>void done(id,true)}});}catch(err){toast.error((err as Error).message);}finally{setBusy('');}}
 async function remove(id:string){if(busy)return;setBusy(id);try{const r=await api('admin/today/reminders/'+encodeURIComponent(id),'DELETE',undefined,{background:true});setData(d=>d?{...d,reminders:r.reminders}:d);}catch(err){toast.error((err as Error).message);}finally{setBusy('');}}
 async function approveHold(id:string){if(busy)return;setBusy('hold:'+id);try{const r=await api('admin/today/holds/'+encodeURIComponent(id)+'/approve','POST',{},{background:true});setData(d=>d?{...d,holds:r.holds}:d);toast.success(r.sent?'אושר ונשלח לספק':'אושר. הכתבה תמשיך כרגיל');}catch(err){toast.error((err as Error).message);}finally{setBusy('');}}
 async function dismiss(id:string,undo=false){if(busy)return;setBusy('anom:'+id);try{const r=await api('admin/today/anomalies/'+encodeURIComponent(id)+'/'+(undo?'undo':'dismiss'),'POST',{},{background:true});setData(d=>d?{...d,anomalies:r.anomalies}:d);if(!undo)toast.success('סומן כתקין',{action:{label:'ביטול',onClick:()=>void dismiss(id,true)}});}catch(err){toast.error((err as Error).message);}finally{setBusy('');}}
 const open=(item:Row)=>{if(item.preset)saveAdminViewState(item.preset[0],item.preset[1]);ctx.go(item.page);};
 const holds:Row[]=data?.holds||[],anomalies:Row|null=data?.anomalies||null;
 const brief=data?.brief,items:Row[]=brief?.items||[],due:Row[]=data?.reminders?.due||[],upcoming:Row[]=data?.reminders?.upcoming||[];
 return <section className="lb-today" aria-labelledby="lb-today-title">
  <header><span className="lbt-spark" aria-hidden="true"><Sparkles size={20}/></span><div><h2 id="lb-today-title">מה חשוב היום</h2><small>{brief?(brief.source==='claude'?'סיכום של Claude':'סיכום אוטומטי')+' · עודכן היום ב-'+time(brief.generated_at):'Claude מכין את הסיכום…'}</small></div>
   <button type="button" className="lbt-refresh" disabled={!!busy||!data} aria-busy={busy==='refresh'||undefined} onClick={refresh}>{busy==='refresh'?<Loader2 size={16} className="lb-spin" aria-hidden="true"/>:<RefreshCw size={16} aria-hidden="true"/>}<span>סיכום חדש</span></button></header>
  {error&&<p className="lbt-error" role="alert">{error}</p>}
  {!data&&!error?<div className="lbt-skel" role="status" aria-label="טוען את הסיכום"><i/><i/><i/></div>
   :busy==='refresh'?<div className="lbt-skel" role="status" aria-label="Claude כותב סיכום חדש"><i/><i/><i/></div>
   :data&&(items.length||holds.length?<ol>{holds.map(h=><li key={'hold:'+h.id} className="lbt-hold"><span className="lbt-tag is-red">עצור</span><p>{rich(h.text)}</p><div className="lbt-acts"><button type="button" className="lbt-go is-primary" disabled={!!busy} aria-busy={busy==='hold:'+h.id||undefined} onClick={()=>approveHold(h.id)}>אישור ושליחה לספק<ChevronLeft size={15} aria-hidden="true"/></button><button type="button" className="lbt-go" onClick={()=>ctx.go(h.page)}>פתיחת ההזמנה<ChevronLeft size={15} aria-hidden="true"/></button></div></li>)}{items.map(item=><li key={item.id}><span className={'lbt-tag is-'+item.tone}>{item.tag}</span><p>{rich(item.text)}</p><button type="button" className="lbt-go" onClick={()=>open(item)}>{item.action}<ChevronLeft size={15} aria-hidden="true"/></button></li>)}</ol>
   :<p className="lbt-calm"><Check size={18} aria-hidden="true"/>אין היום משהו פתוח שדורש טיפול.</p>)}
  {due.length>0&&<ul className="lbt-due" aria-label="תזכורות להיום">{due.map(r=><li key={r.id}><Bell size={17} aria-hidden="true"/><p><b>{dayLabel(r.due,data?.today||r.due)}:</b> {r.text}</p><button type="button" className="lbt-done" disabled={!!busy} onClick={()=>done(r.id)}><Check size={15} aria-hidden="true"/>בוצע</button></li>)}</ul>}
  {anomalies&&<Anomalies run={anomalies} busy={busy} onOpen={(page:string)=>ctx.go(page)} onDismiss={dismiss}/>}
  <form className="lbt-remind" onSubmit={remind}><Bell size={18} aria-hidden="true"/><b>תזכורות שלך</b><input value={draft} maxLength={200} onChange={e=>setDraft(e.target.value)} aria-label="תזכורת חדשה" placeholder="תזכיר לי… למשל: ביום חמישי לסגור את חודש נובמבר"/>{draft.trim().length>=2&&<button type="submit" className="lbt-save" disabled={!!busy}>{busy==='add'?<Loader2 size={15} className="lb-spin" aria-hidden="true"/>:null}שמירה</button>}</form>
  {upcoming.length>0&&<ul className="lbt-next" aria-label="תזכורות קרובות">{upcoming.slice(0,5).map(r=><li key={r.id}><span>{dayLabel(r.due,data?.today||r.due)}</span><p>{r.text}</p><button type="button" aria-label={'מחיקת התזכורת: '+r.text} disabled={!!busy} onClick={()=>remove(r.id)}><X size={15} aria-hidden="true"/></button></li>)}</ul>}
 </section>;
}

// "חריגים בהזמנות": the daily 17:00 check (lib/admin-anomalies.ts). One collapsed line each; "פירוט" opens the numbers,
// Claude's explanation and the buttons (owner 01.12.2026).
function Anomalies({run,busy,onOpen,onDismiss}:{run:Row;busy:string;onOpen:(page:string)=>void;onDismiss:(id:string)=>void}){
 const [open,setOpen]=useState('');const items:Row[]=run.items||[];
 return <section className="lbt-anom" aria-labelledby="lbt-anom-title">
  <h3 id="lbt-anom-title">חריגים בהזמנות{items.length>0&&<i>{items.length}</i>}</h3>
  <p>בדיקת {run.source==='claude'?'Claude':'המערכת'} {run.date===new Date().toLocaleDateString('en-CA',{timeZone:'Asia/Jerusalem'})?'מהיום':'מאתמול'} ב-{time(run.ran_at)} · נבדקו {run.checked===1?'הזמנה אחת':run.checked+' הזמנות'} מ-24 השעות האחרונות</p>
  {items.length===0?<p className="lbt-calm"><Check size={18} aria-hidden="true"/>לא נמצאו חריגים{run.dismissed?' (סימנת '+run.dismissed+' כתקינים)':''}.</p>
  :items.map(x=>{const isOpen=open===x.id;return <article key={x.id} className={'lbt-ar is-'+x.tone+(isOpen?' is-open':'')}>
   <div className="s"><span className="tg">חריג</span><span className="l">{rich(x.line)}</span><button type="button" className="x" aria-expanded={isOpen} onClick={()=>setOpen(isOpen?'':x.id)}>{isOpen?<>סגירה<ChevronUp size={15} aria-hidden="true"/></>:<>פירוט<ChevronDown size={15} aria-hidden="true"/></>}</button></div>
   {isOpen&&<div className="d"><b className="t">{x.title}</b>
    <div className="w">הזמנה <bdi>{x.order_number}</bdi>{x.customer?' · '+x.customer:''}{x.site?' · '+x.site:''}</div>
    {x.chips?.length>0&&<div className="n">{x.chips.map((c:Row,i:number)=><span key={i} className={c.key?'k':''}>{c.label}<b>{c.value}</b></span>)}</div>}
    <p className="c"><Sparkles size={16} aria-hidden="true"/>{x.why}</p>
    <div className="a"><button type="button" className="lbt-go" onClick={()=>onOpen('admin-order/'+x.order_id)}>פתיחת ההזמנה<ChevronLeft size={15} aria-hidden="true"/></button><button type="button" className="lbt-ok" disabled={!!busy} onClick={()=>onDismiss(x.id)}><Check size={15} aria-hidden="true"/>בדקתי, תקין</button></div>
   </div>}
  </article>;})}
 </section>;
}
