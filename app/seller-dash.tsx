'use client';
// "My sites" seller dashboard, approved by the owner 30.11.2026 (mockups in project files
// my-sites-today/dashboard-redesign v3 + tabs-v2/v3). Presentation only: the data, the
// requests and the dialogs stay in seller-workspace.tsx / seller-articles.tsx.
import React,{useState} from 'react';
import {Banknote,CalendarDays,Check,ChevronDown,ExternalLink,FileText,Globe,Landmark,Plus,Search,Upload,Wallet,ArrowLeftRight} from 'lucide-react';
import type {Row} from '@/lib/shared';
import {sellerCash,sellerMonth} from './seller-display';
import {DropdownMenu,DropdownMenuTrigger,DropdownMenuContent,DropdownMenuItem,DropdownMenuSeparator} from '@/components/ui/dropdown-menu';
import './seller-dash.css';

export const sdHost=(u:string)=>String(u||'').replace(/^https?:\/\/(www\.)?/i,'').replace(/\/$/,'');
const isUrl=(u:string)=>/^https?:\/\//i.test(String(u||''));
/** A site address is always shown as a blue, clickable link (owner 30.11.2026). */
export function SdLink({url,text,className}:{url:string;text?:string;className?:string}){
 const href=isUrl(url)?url:url?'https://'+url:'';
 if(!href)return <span className={className}>—</span>;
 return <a className={'sd-url'+(className?' '+className:'')} href={href} target="_blank" rel="noopener noreferrer" dir="ltr" onClick={e=>e.stopPropagation()}>{text??sdHost(href)}</a>;
}
export const sdDate=(v:string)=>{const d=new Date(v);return Number.isFinite(d.getTime())?new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Jerusalem',day:'2-digit',month:'2-digit',year:'numeric'}).format(d).replace(/\//g,'.'):'—';};
const monthShift=(m:string,n:number)=>{const[y,mo]=m.split('-').map(Number);return new Date(Date.UTC(y,mo-1+n,1)).toISOString().slice(0,7);};
const payDate=(m:string)=>{const n=monthShift(m,1);return '10.'+n.slice(5)+'.'+n.slice(0,4);};
const closeDate=(m:string)=>{const d=new Date(Date.UTC(Number(m.slice(0,4)),Number(m.slice(5,7)),0)).getUTCDate();return d+'.'+m.slice(5);};
const monthOnly=(m:string)=>new Intl.DateTimeFormat('he-IL',{timeZone:'UTC',month:'long'}).format(new Date(m+'-01T12:00:00Z'));

type Step={title:string;sub:string;s:''|'now'|'done'};
export function sdSteps(month:string,statement:Row|undefined,count:number):Step[]{
 const st=statement?.status;
 return [
  {title:'פרסומים מאומתים',sub:count===1?'פרסום אחד':count+' פרסומים',s:count?'done':'now'},
  {title:statement?'החודש נסגר':'סגירת החודש',sub:'ב־'+closeDate(month),s:statement?'done':count?'now':''},
  {title:st==='invoice_review'?'חשבונית בבדיקה':st==='rejected'?'חשבונית מתוקנת':'העלאת חשבונית',sub:st==='rejected'?'נדרש תיקון':st==='invoice_review'?'בבדיקת מנהל':'אחרי סגירת החודש',s:st==='approved'||st==='paid'?'done':statement?'now':''},
  {title:st==='paid'?'התשלום הועבר':'תשלום',sub:'עד '+payDate(month).slice(0,5),s:st==='paid'?'done':st==='approved'?'now':''},
 ];
}

export function SdTop({month,thisMonth,setMonth,onAdd,monthNet,pubCount,pendingCount,pendingSites,activeCount,siteCount,reviewCount,onReport,statement}:{month:string;thisMonth:string;setMonth:(m:string)=>void;onAdd:()=>void;monthNet:number|null;pubCount:number;pendingCount:number;pendingSites:number;activeCount:number;siteCount:number;reviewCount:number;onReport:()=>void;statement?:Row}){
 const months=Array.from({length:12},(_,i)=>monthShift(thisMonth,-i));
 const avg=monthNet!=null&&pubCount?Math.round(monthNet/pubCount/100)*100:null;
 const steps=sdSteps(month,statement,pubCount);
 return <div className="sd-top">
  <header className="sd-head"><div><span className="sd-eyebrow">לוח בקרה למוכרים</span><h1>האתרים שלי</h1><p>כל מה שקורה באתרים שלך: הכנסות, כתבות שמחכות לך ותשלומים.</p></div>
   <div className="sd-head-acts"><label className="sd-month"><CalendarDays size={18} aria-hidden="true"/><span className="sd-sr">חודש</span><select value={month} onChange={e=>setMonth(e.target.value)}>{months.map(m=><option key={m} value={m}>{sellerMonth(m)}</option>)}</select><ChevronDown size={15} aria-hidden="true"/></label><button type="button" className="sd-add" onClick={onAdd}><Plus size={18} aria-hidden="true"/>הוספת אתר</button></div></header>
  <div className="sd-kpis">
   <article className="sd-k sd-k-main"><div className="sd-kt"><span className="sd-ki"><Banknote size={18} aria-hidden="true"/></span>הכנסה ב{monthOnly(month)}</div><strong><bdi>{monthNet==null?'—':sellerCash(monthNet)}</bdi></strong><div className="sd-kf">לפני מע״מ · {pubCount===1?'פרסום מאומת אחד':pubCount+' פרסומים מאומתים'}</div><div className="sd-kfoot"><div><small>פרסומים מאומתים</small><b>{pubCount===1?'כתבה אחת':pubCount+' כתבות'}</b></div><div><small>התשלום הבא</small><b>{payDate(month)}</b></div></div></article>
   <article className="sd-k sd-k-warn"><div className="sd-kt"><span className="sd-ki"><FileText size={18} aria-hidden="true"/></span>ממתינות לפרסום</div><strong>{pendingCount}</strong><div className="sd-kf">{pendingCount?(pendingSites===1?'באתר אחד':'ב־'+pendingSites+' אתרים')+' · הגיעו במייל':'אין כתבות שממתינות לך'}</div>{pendingCount>0&&<button type="button" className="sd-kbtn" onClick={onReport}>לדיווח פרסום</button>}</article>
   <article className="sd-k"><div className="sd-kt"><span className="sd-ki sd-v"><Check size={18} aria-hidden="true"/></span>פורסמו החודש</div><strong>{pubCount}</strong><div className="sd-kf">{avg!=null?sellerCash(avg)+' בממוצע לכתבה':'עדיין אין פרסומים החודש'}</div></article>
   <article className="sd-k"><div className="sd-kt"><span className="sd-ki sd-g"><Globe size={18} aria-hidden="true"/></span>אתרים פעילים</div><strong>{activeCount}<small>/{siteCount}</small></strong><div className="sd-kf">{reviewCount?(reviewCount===1?'אחד בבדיקת מנהל':reviewCount+' בבדיקת מנהל'):activeCount===siteCount?'כל האתרים מוצגים בקטלוג':'חלק מהאתרים לא מוצגים'}</div><div className="sd-prog"><i style={{width:(siteCount?activeCount/siteCount*100:0)+'%'}}/></div></article>
  </div>
  <section className="sd-card sd-pay" aria-label="התשלום הבא"><div><h2>התשלום הבא</h2><p>על הפרסומים של {monthOnly(month)}</p></div><div className="sd-pay-amt"><strong><bdi>{monthNet==null?'—':sellerCash(monthNet)}</bdi></strong><span>עד {payDate(month)}</span></div>
   <ol className="sd-steps">{steps.map((x,i)=><li key={i} data-s={x.s||undefined}><span className="sd-n">{x.s==='done'?<Check size={16} aria-hidden="true"/>:i+1}</span><b>{x.title}</b><small>{x.sub}</small></li>)}</ol></section>
 </div>;
}

export function SdTabs({tab,setTab,items}:{tab:string;setTab:(t:string)=>void;items:{id:string;label:string;short:string;sub:string;subShort:string;badge?:number}[]}){
 const icons:Record<string,typeof Globe>={sites:Globe,articles:FileText,payments:Wallet,exchanges:ArrowLeftRight};
 return <nav className="sd-tabs" aria-label="ניהול האתרים שלי">{items.map(it=>{const Icon=icons[it.id]||Globe;return <button type="button" key={it.id} aria-pressed={tab===it.id} onClick={()=>setTab(it.id)}><span className="sd-ti"><Icon size={22} aria-hidden="true"/></span><span className="sd-tt"><b><span className="sd-lg">{it.label}</span><span className="sd-sm">{it.short}</span>{!!it.badge&&<em>{it.badge}</em>}</b><small><span className="sd-lg">{it.sub}</span><span className="sd-sm">{it.subShort}</span></small></span></button>;})}</nav>;
}

export function SdSearch({value,onChange,placeholder}:{value:string;onChange:(v:string)=>void;placeholder:string}){
 return <label className="sd-search"><Search size={17} aria-hidden="true"/><input type="search" value={value} onChange={e=>onChange(e.target.value)} placeholder={placeholder} aria-label={placeholder}/></label>;
}
export function SdFilters({value,onChange,items,label}:{value:string;onChange:(v:string)=>void;items:[string,string,number|null][];label:string}){
 return <div className="sd-flt" role="group" aria-label={label}>{items.map(([id,t,n])=><button type="button" key={id} aria-pressed={value===id} onClick={()=>onChange(id)}>{t}{n!=null&&<em>{n}</em>}</button>)}</div>;
}

type SiteRow={site:Row;tone:string;logo:React.ReactNode;actions:{label:string;run:()=>void;danger?:boolean}[]};
export function SdSites({rows,onOpen}:{rows:SiteRow[];onOpen:(s:Row)=>void}){
 const[q,setQ]=useState(''),[f,setF]=useState('all');
 const group=(t:string)=>t==='ok'?'ok':t==='wait'||t==='danger'?'wait':'muted';
 const count=(g:string)=>rows.filter(r=>group(r.tone)===g).length;
 const needle=q.trim().toLowerCase();
 const shown=rows.filter(r=>(f==='all'||group(r.tone)===f)&&(!needle||String(r.site.name||'').toLowerCase().includes(needle)||String(r.site.url||'').toLowerCase().includes(needle)));
 const filters:[string,string,number|null][]=[['all','הכול',rows.length],['ok','פעילים',count('ok')],['wait','בבדיקה',count('wait')],['muted','מושהים',count('muted')]];
 return <section className="sd-list" aria-labelledby="sd-sites-title"><header className="sd-lh"><div><h2 id="sd-sites-title">האתרים שלך</h2><p>כדי לשנות פרטים או מחיר, בחרו &quot;פעולות&quot; ליד האתר.</p></div><div className="sd-tools"><SdSearch value={q} onChange={setQ} placeholder="חיפוש לפי שם אתר או כתובת"/><SdFilters value={f} onChange={setF} label="סינון אתרים" items={filters.filter(([id,,n])=>id==='all'||n)}/></div></header>
  <div className="sd-grid">{!shown.length?<p className="sd-empty">לא נמצאו אתרים.</p>:shown.map(r=><div key={r.site.id} className="sd-row sd-site" role="button" tabIndex={0} aria-label={'ניהול '+r.site.name} onClick={()=>onOpen(r.site)} onKeyDown={e=>{if(e.target===e.currentTarget&&(e.key==='Enter'||e.key===' ')){e.preventDefault();onOpen(r.site);}}}>
   <div className="sd-c1">{r.logo}<div className="sd-nm"><strong>{r.site.name}</strong><span className="sd-sub"><SdLink url={r.site.url}/></span></div></div>
   <div onClick={e=>e.stopPropagation()} onKeyDown={e=>e.stopPropagation()}><DropdownMenu dir="rtl"><DropdownMenuTrigger asChild><button type="button" className="sd-act">פעולות<ChevronDown size={15} aria-hidden="true"/></button></DropdownMenuTrigger><DropdownMenuContent align="end" className="sd-menu">{r.actions.map((a,i)=><React.Fragment key={a.label}>{a.danger&&i>0&&<DropdownMenuSeparator/>}<DropdownMenuItem className={a.danger?'sd-danger':undefined} onSelect={a.run}>{a.label}</DropdownMenuItem></React.Fragment>)}</DropdownMenuContent></DropdownMenu></div>
  </div>)}</div>
 </section>;
}

const payLabels:Record<string,[string,string]>={open:['now','החודש פתוח'],closed:['now','החודש נסגר'],awaiting_invoice:['wait','ממתין לחשבונית'],rejected:['wait','נדרשת חשבונית מתוקנת'],invoice_review:['now','חשבונית בבדיקה'],approved:['now','החשבונית אושרה'],paid:['ok','שולם']};
export function SdPayments({data,month,thisMonth,onInvoice,onPayout}:{data:Row;month:string;thisMonth:string;onInvoice:(statement:Row)=>void;onPayout:()=>void}){
 const[q,setQ]=useState(''),[f,setF]=useState('all'),[openMonths,setOpen]=useState<string[]>([]);
 const statements:Row[]=[...(data.statements||[])].sort((a,b)=>String(b.month).localeCompare(String(a.month)));
 const pubs:Row[]=data.publications||[],shown=data.month||month;
 const sum=(rows:Row[])=>rows.every(r=>typeof r.unit_fee==='number')?rows.reduce((n,r)=>n+r.unit_fee,0):null;
 const list:Row[]=[...(!statements.some(s=>s.month===shown)?[{month:shown,status:shown>=thisMonth?'open':'closed',publications:pubs,net:sum(pubs),live:true}]:[]),...statements].sort((a,b)=>String(b.month).localeCompare(String(a.month)));
 const waiting=(s:Row)=>['awaiting_invoice','rejected','invoice_review'].includes(s.status);
 const needle=q.trim();
 const rows=list.filter(s=>(f==='all'||(f==='invoice'?waiting(s)&&s.status!=='invoice_review':s.status==='paid'))&&(!needle||sellerMonth(s.month).includes(needle)||s.month.includes(needle)));
 const sub=(s:Row)=>{const n=(s.publications||[]).length,c=n===1?'פרסום אחד':n+' פרסומים';const x=s.status==='open'?'נסגר ב־'+closeDate(s.month)+' · תשלום עד '+payDate(s.month).slice(0,5):s.status==='closed'?'החודש ייסגר בקרוב':s.status==='awaiting_invoice'?'יש להעלות חשבונית כדי לקבל תשלום':s.status==='rejected'?(s.review_note||'יש להעלות חשבונית מתוקנת'):s.status==='invoice_review'?'החשבונית בבדיקת מנהל':s.status==='approved'?'תשלום עד '+payDate(s.month).slice(0,5):s.paid_on?'שולם ב־'+sdDate(s.paid_on).slice(0,5):'התשלום הועבר';return c+' · '+x;};
 const toggle=(m:string)=>setOpen(o=>o.includes(m)?o.filter(x=>x!==m):[...o,m]);
 const details=String(data.profile?.payment_details||''),bank=details.split('\n').find(l=>l.startsWith('שם הבנק: '))?.slice(9),acct=details.split('\n').find(l=>l.startsWith('מספר חשבון: '))?.slice(12);
 const bankText=details?[bank,acct?'חשבון ••••'+acct.slice(-3):''].filter(Boolean).join(' · ')||'פרטי התשלום נשמרו':'עדיין לא נשלחו פרטי תשלום';
 return <section className="sd-list" aria-labelledby="sd-pay-title"><header className="sd-lh"><div><h2 id="sd-pay-title">תשלומים</h2><p>סיכום לכל חודש. התשלום מועבר עד ה־10 בחודש שאחרי, אחרי שהחשבונית אושרה.</p></div><div className="sd-tools"><SdSearch value={q} onChange={setQ} placeholder="חיפוש לפי חודש"/><SdFilters value={f} onChange={setF} label="סינון חודשים" items={[['all','הכול',list.length],['invoice','ממתינים לחשבונית',list.filter(s=>waiting(s)&&s.status!=='invoice_review').length],['paid','שולמו',list.filter(s=>s.status==='paid').length]]}/></div></header>
  <div className="sd-grid sd-pays">{!rows.length?<p className="sd-empty">אין חודשים להצגה.</p>:rows.map(s=>{const[tone,label]=payLabels[s.status]||['now',s.status],isOpen=openMonths.includes(s.month),P:Row[]=s.publications||[],net=s.net??sum(P);return <article key={s.month} className="sd-row sd-payrow" data-t={tone}>
   <div className="sd-c1"><span className="sd-pic"><CalendarDays size={20} aria-hidden="true"/></span><div className="sd-nm"><strong>{sellerMonth(s.month)}</strong><span className="sd-sub">{sub(s)}</span></div></div>
   <div className="sd-acts"><span className="sd-amt"><bdi>{net==null?'חסר מחיר':sellerCash(net)}</bdi><small>לפני מע״מ</small></span><span className="sd-st" data-t={tone}><i/>{label}</span><span className="sd-btns"><button type="button" className="sd-act" aria-expanded={isOpen} onClick={()=>toggle(s.month)}>פירוט<ChevronDown size={15} aria-hidden="true" className={isOpen?'sd-flip':undefined}/></button>{!s.live&&waiting(s)&&<button type="button" className="sd-main" onClick={()=>onInvoice(s)}><Upload size={16} aria-hidden="true"/>{s.invoice_file_id?'החלפת חשבונית':'העלאת חשבונית'}</button>}{s.invoice_file_id&&<a className="sd-act" href={'/api/selling/invoice?'+new URLSearchParams({id:s.id})} target="_blank" rel="noopener noreferrer">צפייה בחשבונית</a>}</span></div>
   {isOpen&&<div className="sd-det"><div className="sd-dh"><span>פירוט הפרסומים ב{monthOnly(s.month)}</span><span>{P.length===1?'פרסום אחד':P.length+' פרסומים'} · {net==null?'חסר מחיר':sellerCash(net)+' לפני מע״מ'}</span></div>
    {!P.length?<p className="sd-empty">אין פרסומים שאומתו בחודש הזה.</p>:<><div className="sd-dcols" aria-hidden="true"><span>כתבה</span><span>קישור לכתבה שפורסמה</span><span>תאריך פרסום</span><span>סכום</span></div>
    {P.map(p=><div key={p.id} className="sd-dr"><div className="sd-dt"><b>{p.title||'כתבה'}</b><span>{p.site_name}</span></div>{p.url?<a className="sd-url sd-link" href={p.url} target="_blank" rel="noopener noreferrer" dir="ltr"><ExternalLink size={13} aria-hidden="true"/>{String(p.url).replace(/^https?:\/\/(www\.)?/i,'')}</a>:<span className="sd-link sd-dim">אין קישור</span>}<span className="sd-dd"><small>פורסם ב־</small>{sdDate(p.date)}</span><b className="sd-sum"><bdi>{typeof p.unit_fee==='number'?sellerCash(p.unit_fee):'חסר'}</bdi></b></div>)}</>}
    <div className="sd-df"><span>סה״כ לחשבונית (לפני מע״מ)</span><b><bdi>{net==null?'—':sellerCash(net)}</bdi></b></div>
    {s.total!=null&&<div className="sd-df sd-df2"><span>מע״מ לפי המסמך: <bdi>{sellerCash(s.vat)}</bdi></span><span>כולל מע״מ: <bdi>{sellerCash(s.total)}</bdi></span></div>}
    {s.reference&&<div className="sd-df sd-df2"><span>אסמכתת העברה: <bdi>{s.reference}</bdi></span></div>}
   </div>}
  </article>;})}</div>
  <section className="sd-bank"><span className="sd-pic sd-pic2"><Landmark size={20} aria-hidden="true"/></span><div className="sd-nm"><strong>פרטי קבלת תשלום</strong><span className="sd-sub">{bankText}{details&&<> · <b className={data.profile?.payout_approved?'sd-ok':'sd-wait'}>{data.profile?.payout_approved?'✓ אושר':'ממתין לאישור מנהל'}</b></>}</span></div><button type="button" className="sd-act" onClick={onPayout}>{details?'עדכון פרטים':'הוספת פרטים'}</button></section>
  <p className="sd-foot">מועד התשלום המיועד הוא ה־10 בחודש הבא, בכפוף לאישור חשבונית וביצוע ההעברה.</p>
 </section>;
}
