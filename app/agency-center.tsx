'use client';
// Agency centre "ניהול לקוחות" as a full page (owner approved 01.12.2026, /mnt/project-files/agency-full-page/):
// a menu on the right, the page title on top, and the data in one white panel with a blue glow. No site header or
// footer on these pages (only for the agency itself; the admin's read-only view keeps the admin frame around it).
// Every action uses the existing records and routes. The personal area (client-hub.tsx) is not changed.
import React,{useEffect,useLayoutEffect,useMemo,useRef,useState} from 'react';
import {SiteMatchButton} from './site-match';
import {ArrowRight,ShoppingCart,Users,Globe,Search,UserPlus,Download,ExternalLink,Archive,ArchiveRestore,LoaderCircle,Plus,X,Upload,Trash2,LayoutDashboard,ListChecks,Wallet,PencilLine,RotateCcw,CreditCard,CalendarClock,ChartColumn,FilePen,NotebookPen,Settings as SettingsIcon,FileSpreadsheet,CalendarDays,ChevronRight,ChevronLeft,ChevronDown,PackageOpen,ArrowLeft,Eye,EyeOff,Menu,Ellipsis,Lightbulb,Check,Phone,UserRound,Sparkles,FileText,Link2,CircleDollarSign,Printer,FileDown,ClipboardPaste} from 'lucide-react';
import {api,useData} from '@/lib/client';
import {type Row,writingStyles} from '@/lib/shared';
import type {Ctx} from './workspace';
import {setBuyingFor,emptyBriefDefaults} from './agency-buying';
import './agency-center.css';
import './agency-full.css';
import {PurchaseActions} from './purchased-view';
import {hasAgencyCentre,agencyCentreName,BRIEF_DEFAULT_MAX} from '@/lib/agency-shared';
import {budgetState,safeCell} from '@/lib/agency-shared';
import {exportSpreadsheet,readSpreadsheet} from '@/lib/office';

const COLORS=['#1467cf','#7c3aed','#0f9f8f','#ea580c','#b45309','#db2777','#0369a1','#16a34a','#0891b2','#65a30d','#c2410c','#be185d'];
const colorFor=(id:string)=>COLORS[[...String(id)].reduce((s,c)=>s+c.charCodeAt(0),0)%COLORS.length];
const ils=(cents:number)=>'₪'+(Math.round(Number(cents||0))/100).toLocaleString('he-IL',{maximumFractionDigits:2});
const day=(iso:string)=>iso?new Date(iso).toLocaleDateString('he-IL',{timeZone:'Asia/Jerusalem',day:'2-digit',month:'2-digit',year:'numeric'}):'—';
const israelDay=(iso:string)=>iso?new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Jerusalem'}).format(new Date(iso)):'';
const norm=(v:unknown)=>String(v||'').trim().toLocaleLowerCase();
const bare=(u:unknown)=>String(u||'').replace(/^https?:\/\/(www\.)?/,'').replace(/\/$/,'');
const href=(u:unknown)=>{const t=String(u||'').trim();return !t?'':/^https?:\/\//i.test(t)?t:'https://'+t;};
const plain=(e:React.MouseEvent)=>e.button===0&&!e.metaKey&&!e.ctrlKey&&!e.shiftKey&&!e.altKey;
const plural=(n:number,one:string,many:string)=>n===1?one:`${n} ${many}`;
const MONTHS=['ינואר','פברואר','מרץ','אפריל','מאי','יוני','יולי','אוגוסט','ספטמבר','אוקטובר','נובמבר','דצמבר'];
const MONTH_SHORT=['ינו׳','פבר׳','מרץ','אפר׳','מאי','יוני','יולי','אוג׳','ספט׳','אוק׳','נוב׳','דצמ׳'];
const pad=(n:number)=>String(n).padStart(2,'0');
const monthLabel=(ym:string)=>{const [y,m]=ym.split('-').map(Number);return y&&m?`${MONTHS[m-1]} ${y}`:'';};
function israelToday(){const [y,m,d]=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Jerusalem'}).format(new Date()).split('-').map(Number);return {y,m,d};}
const csvCell=(v:unknown)=>{const t=safeCell(v);return /[",\n]/.test(t)?'"'+t.replace(/"/g,'""')+'"':t;};
// Excel gets the same rows as the CSV, through the site's Excel helper; characters a sheet cannot hold are dropped.
const xlsCell=(v:unknown)=>safeCell(v).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,'');
function saveCsv(name:string,lines:unknown[][]){const blob=new Blob(['﻿'+lines.map(l=>l.map(csvCell).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),4000);}

// The site's logo; if there is none or it does not load, the site's name in the same tile (as on the catalog cards).
function SiteLogo({src,name}:{src?:string;name?:string}){const [failed,setFailed]=useState(false);const label=String(name||'').trim();return <span className="ax-logo">{src&&!failed?<img src={src} alt="" onError={()=>setFailed(true)}/>:label?<span className="nm" aria-hidden="true">{label.split(/\s+/)[0].slice(0,8)}</span>:<Globe size={17}/>}</span>;}
function Avatar({name,id,size=36}:{name:string;id:string;size?:number}){return <span className="ag-av" aria-hidden="true" style={{background:colorFor(id),width:size,height:size,fontSize:Math.round(size*.42)}}>{String(name||'?').trim().charAt(0)||'?'}</span>;}
function Link({ctx,to,className,children,label,current,style}:{ctx:Ctx;to:string;className?:string;children:React.ReactNode;label?:string;current?:boolean;style?:React.CSSProperties}){
 return <a href={'/'+to} className={className} style={style} aria-label={label} aria-current={current?'page':undefined} onClick={e=>{if(!plain(e))return;e.preventDefault();ctx.go(to);}}>{children}</a>;
}
// A small menu that opens on click and closes on a click outside or Escape (export, more actions).
function Pop({label,className,children,icon,ariaLabel}:{label?:React.ReactNode;className?:string;children:(close:()=>void)=>React.ReactNode;icon?:React.ReactNode;ariaLabel?:string}){
 const [open,setOpen]=useState(false),ref=useRef<HTMLSpanElement>(null);
 useEffect(()=>{if(!open)return;const out=(e:Event)=>{if(ref.current&&!ref.current.contains(e.target as Node))setOpen(false);},key=(e:KeyboardEvent)=>{if(e.key==='Escape')setOpen(false);};document.addEventListener('pointerdown',out);document.addEventListener('keydown',key);return()=>{document.removeEventListener('pointerdown',out);document.removeEventListener('keydown',key);};},[open]);
 return <span className="ax-pop" ref={ref}><button type="button" className={className} aria-expanded={open} aria-label={ariaLabel} onClick={()=>setOpen(!open)}>{icon}{label}</button>{open&&<span className="ax-pop-menu" role="menu">{children(()=>setOpen(false))}</span>}</span>;
}

// Where the centre reads its data and where its links go. The admin's read-only view (owner's decision 4) reads through
// /api/admin/agency-view/<user>/... (GET only on the server) and stays under /admin-agency-view/<user>/...
let AP='agency',RP='purchased/agency';
const NAV=[['overview','ראשי',LayoutDashboard],['new','לקוח חדש',UserPlus],['customers','לקוחות',Users],['tasks','לטיפול',ListChecks],['calendar','לוח פרסומים',CalendarDays],['reports','דוחות',ChartColumn]] as const;
const TITLES:Record<string,[string,React.ElementType,string]>={overview:['ראשי',LayoutDashboard,'תמונת מצב של כל הלקוחות שלך'],new:['לקוח חדש',UserPlus,'מוסיפים לקוח פעם אחת, ואז רואים במקום אחד את כל מה שנרכש עבורו'],customers:['לקוחות',Users,'כל הלקוחות, הפרסומים והתקציבים שלהם'],tasks:['לטיפול',ListChecks,'כל מה שמחכה לך, לפי סדר דחיפות'],calendar:['לוח פרסומים',CalendarDays,'מתי פורסם ומתי יתפרסם, לכל הלקוחות'],reports:['דוחות',ChartColumn,'דוח פעילות ללקוח, ודוח הוצאות לפי תקופה'],settings:['הגדרות',SettingsIcon,'איך נראה הדוח ללקוחות, ומה קורה בכל לקוח חדש']};
const pathFor=(key:string)=>key==='new'?RP+'/customers/new':RP+'/'+key;

export default function AgencyCenter({ctx,view,viewAs}:{ctx:Ctx;view:string;viewAs?:string}){
 const rest=view.split('/').slice(2);
 // "דוח פרסומים" became part of "דוחות" (owner 01.12.2026); old links to it open the reports.
 const section=rest[0]==='publications'?'reports':rest[0]||'overview';
 const isNew=section==='customers'&&rest[1]==='new',key=isNew?'new':TITLES[section]?section:'customers';
 const owner=useData(viewAs?'admin/agency-view/'+encodeURIComponent(viewAs):'',0,!!viewAs);
 const who=viewAs?owner.data?.user:ctx.user;
 AP=viewAs?'admin/agency-view/'+encodeURIComponent(viewAs):'agency';RP=viewAs?'admin-agency-view/'+encodeURIComponent(viewAs):'purchased/agency';
 const agency=viewAs?ctx.user?.role==='admin':hasAgencyCentre(ctx.user),name=agencyCentreName(who);
 const ready=agency&&!!who;
 const customers=useData(AP+'/customers',ctx.revision,ready),tasks=useData(AP+'/tasks',ctx.revision,ready);
 const [menu,setMenu]=useState(false);
 useEffect(()=>{if(ctx.user&&!agency&&!viewAs)ctx.go('purchased/customers');},[agency,ctx,viewAs]);
 // The agency's own pages are a full page: the site header and footer step aside while they are open.
 useEffect(()=>{if(viewAs)return;const root=document.documentElement;root.classList.add('ag-full');return()=>root.classList.remove('ag-full');},[viewAs]);
 useEffect(()=>{setMenu(false);},[view]);
 useEffect(()=>{if(!menu)return;const key=(e:KeyboardEvent)=>{if(e.key==='Escape')setMenu(false);};document.addEventListener('keydown',key);return()=>document.removeEventListener('keydown',key);},[menu]);
 if(!agency)return <section className="ag" dir="rtl"><div className="ag-card ag-empty"><Users size={34}/><h3>ניהול הלקוחות פתוח לחשבונות לקוח</h3><p>מעבירים אתכם לרשימת הלקוחות שלכם.</p></div></section>;
 if(viewAs&&owner.error)return <section className="ag" dir="rtl"><p className="ag-alert" role="alert">{owner.error}</p></section>;
 if(viewAs&&!who)return <section className="ag" dir="rtl"><div className="ag-skel" style={{height:160}}/></section>;
 const active=(customers.data?.customers||[]).filter((c:Row)=>c.status!=='archived').length;
 const open=(tasks.data?.tasks||[]).filter((t:Row)=>t.kind!=='scheduled').length;
 const [title,TitleIcon,sub]=TITLES[key];
 const home=viewAs?'admin-customer-account/'+encodeURIComponent(viewAs)+'/agency':'purchased';
 return <div className={'ax'+(viewAs?' ax-admin':'')+(menu?' ax-menu':'')} dir="rtl">
  <aside className="ax-side" id="ax-side" aria-label={name}>
   <div className="ax-brand"><img src="/brand/megalinks-logo-dark.png" alt="Mega Links" width={132} height={28}/><button type="button" className="ax-close" aria-label="סגירת התפריט" onClick={()=>setMenu(false)}><X size={20}/></button></div>
   <Link ctx={ctx} to={home} className="ax-home"><ArrowRight size={18} aria-hidden="true"/><span>{viewAs?'חזרה לכרטיס הלקוח':'חזרה לאזור האישי'}</span></Link>
   <SideNav ctx={ctx} current={key} active={active} open={open} viewAs={!!viewAs}/>
   <p className="ax-ver"><bdi>{who?.company||who?.name}</bdi>{who?.email&&<> · <bdi dir="ltr">{who.email}</bdi></>}</p>
  </aside>
  {menu&&<button type="button" className="ax-dim" aria-label="סגירת התפריט" onClick={()=>setMenu(false)}/>}
  <div className="ax-main">
   {viewAs&&<div className="ag-viewas" role="status"><Eye size={17} aria-hidden="true"/><span><b>צפייה בלבד</b> · כך <bdi>{who.company||who.name}</bdi> רואה את {name}. אי אפשר לשנות דבר, והצפייה נרשמה ביומן הפעולות.</span></div>}
   <header className="ax-top">
    <button type="button" className="ax-burger" aria-label="תפריט" aria-expanded={menu} aria-controls="ax-side" onClick={()=>setMenu(true)}><Menu size={22}/></button>
    <div className="ax-title"><span className="ax-title-ic" aria-hidden="true"><TitleIcon size={20}/></span><h1 id="ag-title">{title}</h1>{key==='overview'?open>0&&<span className="ax-pill"><i/>{open} לטיפול</span>:key!=='new'&&active>0&&<span className="ax-pill blue">{active} פעילים</span>}</div>
    {!viewAs&&<Link ctx={ctx} to="purchased" className="ax-home-m"><ArrowRight size={17} aria-hidden="true"/><span>לאזור האישי</span></Link>}
    {!viewAs&&<div className="ax-actions"><button type="button" className="ax-btn ghost" onClick={()=>ctx.go('catalog')}><ShoppingCart size={17}/>רכישת פרסום</button>{key!=='new'&&<Link ctx={ctx} to={RP+'/customers/new'} className="ax-btn"><UserPlus size={17}/>לקוח חדש</Link>}</div>}
   </header>
   <p className="ax-sub">{sub}</p>
   <div className="ax-glow"><section className="ag ax-body" key={key} aria-labelledby="ag-title">
    {key==='overview'?<Overview ctx={ctx} who={who}/>
     :key==='tasks'?<Tasks ctx={ctx}/>
     :key==='calendar'?<Calendar ctx={ctx}/>
     :key==='reports'?<Reports ctx={ctx} tab={rest[1]==='expenses'?'exp':'cust'}/>
     :key==='settings'?<AgencySettings ctx={ctx}/>
     :<Customers ctx={ctx} customerId={isNew?'new':rest[1]||''} tab={rest[2]||''} state={customers}/>}
   </section></div>
  </div>
 </div>;
}

// The menu: the blue pill slides from the item that was chosen to the new one (owner approved the motion, 01.12.2026).
function SideNav({ctx,current,active,open,viewAs}:{ctx:Ctx;current:string;active:number;open:number;viewAs:boolean}){
 const ref=useRef<HTMLElement>(null),[pill,setPill]=useState<{y:number;h:number}|null>(null);
 useLayoutEffect(()=>{const nav=ref.current,on=nav?.querySelector<HTMLElement>('.ax-item.on');if(!nav||!on){setPill(null);return;}
  const place=()=>setPill({y:on.offsetTop,h:on.offsetHeight});place();const ro=new ResizeObserver(place);ro.observe(nav);return()=>ro.disconnect();},[current]);
 const item=(k:string,label:string,Icon:React.ElementType,extra?:React.ReactNode)=><Link key={k} ctx={ctx} to={pathFor(k)} current={current===k} className={'ax-item'+(current===k?' on':'')}><Icon size={19} aria-hidden="true"/><span>{label}</span>{extra}</Link>;
 return <nav className="ax-nav" ref={ref} aria-label="תפריט ניהול הלקוחות">
  {pill&&<span className="ax-ind" aria-hidden="true" style={{transform:`translateY(${pill.y}px)`,height:pill.h}}/>}
  {NAV.filter(([k])=>!(viewAs&&k==='new')).map(([k,label,Icon])=>item(k,label,Icon,k==='customers'&&active?<i className="ax-count">{active}</i>:k==='tasks'&&open?<b className="ax-badge" aria-label={open+' משימות פתוחות'}>{open}</b>:null))}
  <div className="ax-sep"/>
  {item('settings','הגדרות',SettingsIcon)}
 </nav>;
}

// ---------- overview (owner approved 01.12.2026: greeting, 3 numbers, what waits, recently published, chart last) ----------
const TASK_TEXT:Record<string,[React.ElementType,string,string,string]>={review:[PencilLine,'#eef5ff','#1467cf','לבדיקת הטקסט'],revisions:[RotateCcw,'#fff4e5','#b45309','לתיקון הכתבה'],draft:[FilePen,'#f3f0ff','#6d28d9','להשלמת הכתבה'],payment:[CreditCard,'#fdecec','#c2262e','לתשלום'],budget:[Wallet,'#fff4e5','#b45309','לכרטיס הלקוח'],scheduled:[CalendarClock,'#eefbf6','#0f7a55','לפרטים']};
const taskTo=(t:Row)=>t.kind==='payment'?'purchased/orders':t.kind==='budget'?RP+'/customers/'+encodeURIComponent(t.customer_id):'article/'+t.article_id;
function taskSentence(t:Row){
 if(t.kind==='review')return 'הטקסט מוכן. צריך לבדוק ולאשר';
 if(t.kind==='revisions')return 'הכתבה חזרה אליך לתיקון';
 if(t.kind==='draft')return 'כתבה שנקנתה ועדיין לא נשלחה';
 if(t.kind==='payment')return <>הזמנה <bdi>{t.number}</bdi> עדיין לא שולמה</>;
 if(t.kind==='budget')return <>{t.level==='over'?'תקציב החודש של':'תקציב החודש של'} <bdi>{t.customer_name}</bdi> {t.level==='over'?'נוצל עד הסוף':'כמעט נוצל'} (<bdi>{t.pct}%</bdi>)</>;
 return 'יתפרסם השבוע';
}
function taskSub(t:Row){
 if(t.kind==='payment')return <>נפתחה ב־<bdi>{day(t.date)}</bdi></>;
 if(t.kind==='budget')return <><bdi>{ils(t.spend)}</bdi> מתוך <bdi>{ils(t.budget)}</bdi></>;
 return <>{t.customer_name||'ללא לקוח'} · {t.title||t.website_name}</>;
}
const relDay=(iso:string)=>{if(!iso)return '';const d=israelDay(iso),t=israelToday(),today=`${t.y}-${pad(t.m)}-${pad(t.d)}`,y=new Date(Date.UTC(t.y,t.m-1,t.d-1)).toISOString().slice(0,10);return d===today?'היום':d===y?'אתמול':day(iso);};
function Overview({ctx,who}:{ctx:Ctx;who:Row}){
 const state=useData(AP+'/overview',ctx.revision),d=state.data,[field,setField]=useState<'published'|'spend'>('published');
 if(state.error)return <p className="ag-alert" role="alert">{state.error}</p>;
 if(!d)return <div className="mn"><div className="ag-skel" style={{height:60}}/><div className="ag-skel" style={{height:110}}/><div className="ag-skel" style={{height:220}}/></div>;
 const k=d.kpis;
 if(!k.customers&&!d.recent.length)return <div className="ag-empty"><LayoutDashboard size={32}/><h3>ברוכים הבאים ל{agencyCentreName(who)}</h3><p>שלושה צעדים כדי להתחיל:</p>
  <div className="ag-start">{[['1','הוסיפו לקוח',RP+'/customers/new'],['2','רכשו פרסום עבורו',RP+'/customers'],['3','שייכו כתבות קיימות','purchased/articles']].map(([n,l,to])=><Link key={n} ctx={ctx} to={to} className="ag-start-step"><span>{n}</span>{l}</Link>)}</div></div>;
 const openTasks:Row[]=d.open_tasks||(d.tasks||[]).filter((t:Row)=>t.kind!=='scheduled'),total=d.tasks_open??openTasks.length,shown=openTasks.slice(0,3),more=total-shown.length;
 const first=String(who?.name||'').trim().split(/\s+/)[0];
 const max=Math.max(1,...d.chart.map((r:Row)=>r[field]));
 return <div className="mn">
  <div className="mn-hello"><h2>שלום{first?<> <bdi>{first}</bdi></>:''}</h2><p>{total>0?<>יש <b>{total===1?'דבר אחד':total+' דברים'}</b> {total===1?'שמחכה':'שמחכים'} לך.</>:'אין כרגע משהו שמחכה לך.'}</p></div>
  <div className="mn-kpis">
   <Link ctx={ctx} to={RP+'/customers'}><small>לקוחות פעילים</small><b>{k.customers}</b><em>{k.customers_new_month?plural(k.customers_new_month,'1 חדש החודש','חדשים החודש'):'אין חדשים החודש'}</em></Link>
   <Link ctx={ctx} to={RP+'/calendar'}><small>כתבות שפורסמו החודש</small><b>{k.published_month}</b><em>בחודש שעבר: <bdi>{k.published_prev}</bdi></em></Link>
   <Link ctx={ctx} to={RP+'/reports/expenses'}><small>הוצאה החודש</small><b><bdi>{ils(k.spend_month)}</bdi></b><em>לפני מע״מ</em></Link>
  </div>
  <div className="mn-grid">
   <section className="mn-card"><header><h3>מה מחכה לך</h3>{total>0&&<Link ctx={ctx} to={RP+'/tasks'}>{total===1?'למשימה':`לכל ${total} המשימות`}<ChevronLeft size={15}/></Link>}</header>
    {shown.length?shown.map((t,i)=>{const [Icon,bg,fg,action]=TASK_TEXT[t.kind]||TASK_TEXT.review;return <div key={i} className="mn-task"><span className="mn-ic" style={{background:bg,color:fg}}><Icon size={18}/></span><span className="mn-t"><b>{taskSentence(t)}</b><small>{taskSub(t)}</small></span><Link ctx={ctx} to={taskTo(t)} className="mn-go">{action}</Link></div>;})
     :<div className="ag-empty" style={{padding:'20px 8px'}}><Check size={26}/><p>הכול מטופל. אין כרגע משימות פתוחות.</p></div>}
    {more>0&&<p className="mn-more">{more===1&&openTasks[3]?<>ועוד 1: {taskSentence(openTasks[3])}</>:<>ועוד {more} משימות</>}</p>}
   </section>
   <section className="mn-card"><header><h3>פורסם לאחרונה</h3><Link ctx={ctx} to={RP+'/calendar'}>ללוח הפרסומים<ChevronLeft size={15}/></Link></header>
    {d.recent.length?d.recent.slice(0,3).map((a:Row)=><div key={a.id} className="mn-pub"><span className="mn-ok"><Check size={15}/></span><span className="mn-t"><b>{a.website_name}</b><small>עבור {a.customer_name||'ללא לקוח'} · {relDay(a.published_at)}</small></span>{a.published_url&&<a href={a.published_url} target="_blank" rel="noreferrer">לכתבה<ExternalLink size={14}/></a>}</div>):<p className="ag-muted">עדיין לא פורסמו כתבות.</p>}
   </section>
  </div>
  <section className="mn-card mn-chart"><header><h3>{field==='published'?'פורסמו בשנה האחרונה':'הוצאה בשנה האחרונה · לפני מע״מ'}</h3><span className="ax-seg" role="group" aria-label="מה להציג בגרף"><button type="button" className={field==='published'?'on':''} aria-pressed={field==='published'} onClick={()=>setField('published')}>כתבות</button><button type="button" className={field==='spend'?'on':''} aria-pressed={field==='spend'} onClick={()=>setField('spend')}>הוצאה</button></span></header>
   <div className="mn-bars" role="img" aria-label={field==='published'?'כתבות שפורסמו לפי חודש, 12 חודשים':'הוצאה לפי חודש, 12 חודשים'}>{d.chart.map((r:Row,i:number)=>{const v=r[field];return <div key={r.month}><i>{v?field==='spend'?Math.round(v/100).toLocaleString('he-IL'):v:''}</i><span className={i===d.chart.length-1?'now':''} style={{height:Math.max(3,Math.round(v/max*120))}}/><small>{MONTH_SHORT[Number(String(r.month).slice(5))-1]}</small></div>;})}</div>
  </section>
 </div>;
}

// ---------- to-do (owner approved v3, 01.12.2026: tiles that filter, one coloured card per kind) ----------
const TASK_GROUPS:[string,string,string,React.ElementType,string,string,string][]=[
 ['review','לאישור שלך','הכותב סיים. קוראים ומאשרים.',PencilLine,'#1467cf','#eaf2fd','לבדיקה'],
 ['revisions','לתיקון','הכתבה חזרה אליך לתיקון לפני פרסום.',RotateCcw,'#c2410c','#fdf0e7','לתיקון'],
 ['payment','לתשלום','הזמנות שעדיין לא שולמו. יש לבצע תשלום כדי להתחיל לפרסם.',CreditCard,'#be123c','#fceef1','לתשלום'],
 ['draft','טיוטות שלא נשלחו','נקנו לפני יותר מ־3 ימים, עדיין בלי תוכן.',FilePen,'#6d28d9','#f2eefd','להשלמה'],
 ['budget','תקציב','לקוח שהגיע ל־80% מהתקציב החודשי, או עבר אותו.',Wallet,'#a16207','#fbf4e2','לכרטיס'],
 ['scheduled','לידיעה','יתפרסם השבוע. לא צריך לעשות כלום.',CalendarClock,'#0f766e','#e8f6f4','לפרטים']];
function Tasks({ctx}:{ctx:Ctx}){
 const state=useData(AP+'/tasks',ctx.revision),customers=useData(AP+'/customers',ctx.revision);
 const [who,setWho]=useState(''),[only,setOnly]=useState('');
 if(state.error)return <p className="ag-alert" role="alert">{state.error}</p>;
 if(state.loading&&!state.data)return <div className="ag-skel" style={{height:160}}/>;
 const all:Row[]=(state.data?.tasks||[]).filter((t:Row)=>!who||t.customer_id===who);
 const groups=TASK_GROUPS.map(g=>({g,items:all.filter(t=>t.kind===g[0])})).filter(x=>x.items.length);
 const count=all.filter(t=>t.kind!=='scheduled').length;
 const custs:Row[]=(customers.data?.customers||[]).filter((c:Row)=>c.status!=='archived');
 return <div className="kt3">
  <div className="k3-top"><div><h2>{count?(count===1?'דבר אחד מחכה לך':`${count} דברים מחכים לך`):'הכול מטופל'}</h2><p>{groups.length?'מסודר לפי דחיפות. לחיצה על ריבוע מסננת.':'כשכתבה תחכה לאישור שלך, תחזור לתיקון או תחכה לתשלום, היא תופיע כאן.'}</p></div>
   <label className="ax-select"><small>לקוח</small><select value={who} onChange={e=>{setWho(e.target.value);setOnly('');}}><option value="">כל הלקוחות</option>{custs.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select><ChevronDown size={15} aria-hidden="true"/></label></div>
  {groups.length>0&&<div className="k3-tiles">{groups.map(({g,items})=><button key={g[0]} type="button" className={'k3-tile'+(only===g[0]?' on':'')} aria-pressed={only===g[0]} style={{'--c':g[4],'--bg':g[5]} as React.CSSProperties} onClick={()=>setOnly(only===g[0]?'':g[0])}><span className="k3-ti">{React.createElement(g[3],{size:18})}</span><b>{items.length}</b><small>{g[1]}</small></button>)}</div>}
  <div className="k3-grid">{groups.filter(({g})=>!only||g[0]===only).map(({g,items})=><section key={g[0]} className="k3-card" style={{'--c':g[4],'--bg':g[5]} as React.CSSProperties}><header><span className="k3-ti">{React.createElement(g[3],{size:17})}</span><div><h3>{g[1]}<i>{items.length}</i></h3><small>{g[2]}</small></div></header>
   <ul>{items.map((t,i)=><li key={i}><span><b>{t.kind==='payment'?<>הזמנה <bdi>{t.number}</bdi></>:t.kind==='budget'?t.customer_name:t.title||'כתבה באתר '+t.website_name}</b><small>{t.kind==='payment'?<>נפתחה ב־<bdi>{day(t.date)}</bdi></>:t.kind==='budget'?<><bdi>{ils(t.spend)}</bdi> מתוך <bdi>{ils(t.budget)}</bdi> · <bdi>{t.pct}%</bdi></>:<>{t.customer_name||'ללא לקוח'} · {t.website_name}{t.kind==='scheduled'&&t.date?<> · <bdi>{day(t.date).slice(0,5)}</bdi></>:null}</>}</small></span><Link ctx={ctx} to={taskTo(t)}>{g[6]}<ChevronLeft size={15}/></Link></li>)}</ul></section>)}</div>
 </div>;
}

// ---------- customers ----------
function Customers({ctx,customerId,tab,state}:{ctx:Ctx;customerId:string;tab:string;state:{data:any;error:string;loading:boolean}}){
 const all:Row[]=state.data?.customers||[];
 const [query,setQuery]=useState(''),[filter,setFilter]=useState<'active'|'archived'>('active');
 const counts={active:all.filter(c=>c.status!=='archived').length,archived:all.filter(c=>c.status==='archived').length};
 const rows=all.filter(c=>(filter==='archived')===(c.status==='archived')&&(!query||[c.name,c.company,c.email,c.phone,c.contact_name,...(c.domains||[])].some(v=>norm(v).includes(norm(query)))));
 if(customerId==='new')return <div className="nw-solo"><CustomerForm ctx={ctx} customer={null}/></div>;
 // On a wide screen the first customer opens by itself; on a phone the list comes first.
 const shown=all.find(c=>c.id===customerId)||(!customerId?rows[0]||all[0]:null);
 const open=!!customerId;
 return <div className="ag-split ax-split" data-open={open}>
  <section className="ag-card ag-list" aria-label="הלקוחות שלי">
   <div className="ag-list-top">
    <label className="ag-search"><Search size={17} aria-hidden="true"/><input type="search" placeholder="חיפוש לפי שם או אתר" aria-label="חיפוש לקוח לפי שם, חברה, מייל, טלפון או אתר" value={query} onChange={e=>setQuery(e.target.value)}/>{query&&<button type="button" className="ag-icon-btn" aria-label="ניקוי החיפוש" onClick={()=>setQuery('')}><X size={16}/></button>}</label>
   </div>
   <div className="ag-seg" role="group" aria-label="סינון לקוחות">{([['active','פעילים',counts.active],['archived','בארכיון',counts.archived]] as const).map(([k,label,n])=><button key={k} type="button" aria-pressed={filter===k} onClick={()=>setFilter(k)}>{label} (<bdi>{n}</bdi>)</button>)}</div>
   <div className="ag-list-items" role="list">
    {state.error&&<p className="ag-alert" role="alert">{state.error}</p>}
    {state.loading&&!state.data?[0,1,2,3].map(i=><div key={i} className="ag-cust"><span className="ag-av" style={{background:'#e8eef5'}}/><span className="t"><span className="ag-skel" style={{width:'70%'}}/></span></div>)
     :!rows.length?<div className="ag-empty"><Users size={28}/><h3>{query?'לא נמצאו לקוחות':filter==='archived'?'אין לקוחות בארכיון':'עדיין אין לקוחות'}</h3><p>{query?'נסו חיפוש אחר.':'מוסיפים לקוח, ומשייכים אליו כתבות ופרסומים.'}</p></div>
     :rows.map(c=><div role="listitem" key={c.id}><Link ctx={ctx} to={RP+'/customers/'+encodeURIComponent(c.id)} current={shown?.id===c.id} className={'ag-cust'+(shown?.id===c.id?' on':'')}><Avatar name={c.name} id={c.id}/><span className="t"><b>{c.name}</b><small>{c.company||c.domains?.[0]||' '}</small></span><BudgetMark customer={c}/>{c.stats?.waiting>0&&<span className="ag-pending ls-wait">{c.stats.waiting} מחכות לך</span>}</Link></div>)}
   </div>
  </section>
  <section className="ag-card ag-main" aria-live="polite">
   {shown?<CustomerScreen key={shown.id} ctx={ctx} customer={shown} tab={tab} backLink={open}/>
    :state.loading?<div className="ag-skel" style={{height:24,width:'40%'}}/>
    :customerId?<div className="ag-empty"><Users size={30}/><h3>הלקוח לא נמצא</h3><p>ייתכן שנמחק. בחרו לקוח מהרשימה.</p></div>
    :<div className="ag-empty"><UserPlus size={30}/><h3>הוסיפו את הלקוח הראשון</h3><p>שומרים את פרטי הלקוח, ואז רואים במקום אחד את כל מה שפורסם עבורו.</p><Link ctx={ctx} to={RP+'/customers/new'} className="ax-btn"><Plus size={17}/>לקוח חדש</Link></div>}
  </section>
 </div>;
}
// The small marker in the customers list, only from 80% of the budget.
function BudgetMark({customer}:{customer:Row}){
 const b=budgetState(customer.stats?.month_spend,customer.monthly_budget_cents);if(!b||b.level==='ok')return null;
 return <span className={'ag-budget-mark '+b.level} title={b.label}><Wallet size={12} aria-hidden="true"/><span className="sr-only">{b.label} </span><bdi>{b.pct}%</bdi></span>;
}

// Three stages for the agency (owner 01.12.2026): no "בדרך" and no "הכול".
type Stage='edit'|'wait'|'pub';
const STAGES:[Stage,string,string][]=[['edit','בעריכה','בעריכה'],['wait','ממתינים לפרסום','ממתין לפרסום'],['pub','פורסמו','פורסם']];
const stageOf=(a:Row):Stage=>a.status==='published'?'pub':['admin_review','scheduled','approved','sent'].includes(a.status)?'wait':'edit';
const boughtArticles=(rows:Row[])=>rows.filter(a=>a.status!=='cancelled'&&a.status!=='demo_completed'&&!a.demo&&!a.publication_refunded&&(a.paid||a.on_account));
const CUSTOMER_TABS=[['publications','כתבות ופרסומים'],['used-sites','אתרים ששומשו ללקוח זה'],['links','ביטויי מפתח'],['notes','הערות'],['details','פרטים']] as const;
function CustomerScreen({ctx,customer,tab,backLink}:{ctx:Ctx;customer:Row;tab:string;backLink:boolean}){
 const current=tab==='articles'?'publications':CUSTOMER_TABS.some(([k])=>k===tab)?tab:'publications';
 const base=RP+'/customers/'+encodeURIComponent(customer.id);
 const articles=useData(AP+'/customers/'+encodeURIComponent(customer.id)+'/articles',ctx.revision);
 const rows=boughtArticles(articles.data?.articles||[]);
 const [stage,setStage]=useState<Stage>(()=>tab==='articles'?'edit':'pub');
 const year=String(israelToday().y),thisYear=rows.filter(a=>israelDay(a.published_at||a.purchased_at).startsWith(year));
 const by=(s:Stage)=>thisYear.filter(a=>stageOf(a)===s).length;
 const b=budgetState(customer.stats?.month_spend,customer.monthly_budget_cents);
 const meta=[customer.company,customer.domains?.[0],...(customer.tags||[])].filter(Boolean);
 const unused=customer.stats?.unused||0;
 return <>
  {backLink&&<Link ctx={ctx} to={RP+'/customers'} className="tx-back-list"><ArrowRight size={16}/>כל הלקוחות</Link>}
  <div className="tx-head">
   <Avatar name={customer.name} id={customer.id} size={48}/>
   <div className="tx-id"><h2>{customer.name}</h2>{meta.length>0&&<p>{meta.map((m:string,i:number)=><React.Fragment key={i}>{i?' · ':''}<bdi dir={m===customer.domains?.[0]?'ltr':undefined}>{m}</bdi></React.Fragment>)}{customer.status==='archived'&&' · בארכיון'}</p>}</div>
   {customer.status!=='archived'&&<div className="tx-acts"><button type="button" className="tx-btn" onClick={()=>{setBuyingFor({id:customer.id,name:customer.name});ctx.go('catalog');}}><Plus size={17}/>רכישה עבור הלקוח</button><SiteMatchButton ctx={ctx} className="tx-btn ghost" label="אתרים מומלצים" initial={{target_url:(customer.domains||[])[0]||'',customer_id:customer.id,customer_name:customer.name}}/></div>}
  </div>
  <div className={'tx-strip'+(unused?'':' two')}>
   <div className="tx-s"><small>פרסומים השנה</small><b>{articles.data?thisYear.length:'…'}</b><em>{articles.data?[by('pub')&&`${by('pub')} פורסמו`,by('edit')&&`${by('edit')} בעריכה`,by('wait')&&`${by('wait')} ממתינים לפרסום`].filter(Boolean).join(' · ')||'עדיין אין':' '}</em></div>
   <div className="tx-s"><small>תקציב החודש</small>{b?<><b><bdi>{ils(b.spend)}</bdi> <i>מתוך <bdi>{ils(b.budget)}</bdi></i></b><span className={'tx-bar '+b.level}><i style={{width:Math.min(100,b.pct)+'%'}}/></span></>:<><b><bdi>{ils(customer.stats?.month_spend||0)}</bdi></b><em>לא הוגדר תקציב חודשי</em></>}</div>
   {unused>0&&<button type="button" className="tx-s tx-unused" onClick={()=>{setStage('edit');ctx.go(base+'/publications');}}><PackageOpen size={18} aria-hidden="true"/><span><b>{unused===1?'כתבה אחת לא נוצלה':`${unused} כתבות לא נוצלו`}</b><em>לצפייה ושיבוץ</em></span><ChevronLeft size={16} aria-hidden="true"/></button>}
  </div>
  <div className="tx-tabs" role="tablist" aria-label={'הלקוח '+customer.name}>{CUSTOMER_TABS.map(([k,label])=><button key={k} type="button" role="tab" aria-selected={current===k} className={current===k?'on':''} onClick={()=>ctx.go(base+'/'+k)}>{label}{k==='publications'&&customer.stats?.waiting>0&&<i>{customer.stats.waiting}</i>}</button>)}</div>
  <div role="tabpanel" className="tx-pane">
   {current==='details'?<CustomerForm ctx={ctx} customer={customer}/>:current==='used-sites'?<UsedSites ctx={ctx} customer={customer}/>:current==='links'?<CustomerKeywords ctx={ctx} customer={customer}/>:current==='notes'?<CustomerNotes ctx={ctx} customer={customer}/>
    :<CustomerPublications ctx={ctx} customer={customer} state={articles} rows={rows} stage={stage} setStage={setStage}/>}
  </div>
 </>;
}

// ---------- "כתבות ופרסומים" of one customer ----------
function CustomerPublications({ctx,customer,state,rows,stage,setStage}:{ctx:Ctx;customer:Row;state:{data:any;error:string;loading:boolean};rows:Row[];stage:Stage;setStage:(s:Stage)=>void}){
 const [month,setMonth]=useState(''),[openId,setOpenId]=useState('');
 const when=(a:Row)=>israelDay(a.published_at||a.purchased_at);
 const inStage=rows.filter(a=>stageOf(a)===stage),months=[...new Set(inStage.map(a=>when(a).slice(0,7)).filter(Boolean))].sort().reverse();
 const list=inStage.filter(a=>!month||when(a).startsWith(month));
 const spend=list.reduce((s,a)=>s+Number(a.spend||0),0);
 const lines=()=>[['אתר','כתובת האתר','סטטוס','תאריך','קישור לכתבה','עוגן','קישור יעד','הזמנה','עלות לפני מע"מ'],...list.map(a=>[a.website_name,a.website_url,STAGES.find(s=>s[0]===stageOf(a))![2],day(a.published_at||a.purchased_at),a.published_url,a.anchor,a.target_url,a.number,(Number(a.spend||0)/100).toFixed(2)])];
 const file='publications-'+(customer.name||'customer').replace(/[^\p{L}\p{N}]+/gu,'-')+(month?'-'+month:'');
 if(state.loading&&!state.data)return <div className="ag-skel" style={{height:140,marginTop:16}}/>;
 if(state.error)return <p className="ag-alert" role="alert">{state.error}</p>;
 return <>
  <p className="pb-lead">כל הכתבות שנקנו ללקוח, מהרגע שהוזמנו ועד שפורסמו. לחיצה על החץ פותחת עוגן, קישור יעד ועלות.</p>
  <div className="tx-filters">
   <span className="ax-seg" role="group" aria-label="שלב">{STAGES.map(([k,label])=><button key={k} type="button" className={stage===k?'on':''} aria-pressed={stage===k} onClick={()=>{setStage(k);setMonth('');setOpenId('');}}><span>{label} (<bdi>{rows.filter(a=>stageOf(a)===k).length}</bdi>)</span></button>)}</span>
   <label className="ax-select"><small>חודש</small><select value={month} onChange={e=>setMonth(e.target.value)}><option value="">כל החודשים</option>{months.map(m=><option key={m} value={m}>{monthLabel(m)}</option>)}</select><ChevronDown size={15} aria-hidden="true"/></label>
   <span className="grow"/>
   <Pop className="ax-select ghost" icon={<Download size={16}/>} label={<>ייצוא<ChevronDown size={15}/></>}>{close=><><button type="button" role="menuitem" disabled={!list.length} onClick={()=>{saveCsv(file+'.csv',lines());close();}}><Download size={15}/>CSV</button><button type="button" role="menuitem" disabled={!list.length} onClick={()=>{exportSpreadsheet(file+'.xlsx',lines().map(l=>l.map(xlsCell)),'כתבות ופרסומים');close();}}><FileSpreadsheet size={15}/>אקסל</button></>}</Pop>
  </div>
  {!list.length?<div className="ag-empty"><FileText size={30}/><h3>{stage==='pub'?'עדיין לא פורסמו כתבות':stage==='edit'?'אין כתבות בעריכה':'אין כתבות שממתינות לפרסום'}{month?' בחודש הזה':''}</h3><p>{stage==='edit'?'כתבה שנקנתה ללקוח מופיעה כאן עד שהיא נשלחת לפרסום.':'אפשר לבחור שלב או חודש אחר, או לרכוש פרסום עבור הלקוח.'}</p></div>
   :<div className="tx-list"><div className="tx-lh"><span>אתר</span><span>{stage==='pub'?'פורסם':'נרכשה'}</span><span>סטטוס</span><span/></div>
    {list.map(a=>{const s=stageOf(a),isOpen=openId===a.id;return <div key={a.id} className={'tx-row'+(isOpen?' open':'')}>
     <div className="tx-r">
      <div className="tx-site"><SiteLogo src={a.website_logo} name={a.website_name}/><span><b>{a.website_name}</b>{a.website_url&&<a className="us-url" href={href(a.website_url)} target="_blank" rel="noreferrer" dir="ltr">{bare(a.website_url)}</a>}</span></div>
      <span className="tx-date" data-label={s==='pub'?'פורסם':'נרכשה'}><bdi>{day(a.published_at||a.purchased_at)}</bdi></span>
      <span className={'tx-st '+s}>{STAGES.find(x=>x[0]===s)![2]}</span>
      <span className="tx-ra">
       {a.published_url?<a className="tx-mini" href={a.published_url} target="_blank" rel="noreferrer"><ExternalLink size={15}/>לכתבה</a>:<Link ctx={ctx} to={'article/'+a.id} className="tx-mini"><FileText size={15}/>{s==='edit'?'להמשך עריכה':'פתיחה'}</Link>}
       <Pop className="tx-dots" ariaLabel="עוד פעולות" icon={<Ellipsis size={18}/>}>{()=><span className="tx-acts-menu"><PurchaseActions article={a} ctx={ctx} compact assign={false}/></span>}</Pop>
       <button type="button" className="tx-chev" aria-label={isOpen?'סגירת הפרטים':'פרטים: עוגן, קישור יעד ועלות'} aria-expanded={isOpen} onClick={()=>setOpenId(isOpen?'':a.id)}><ChevronDown size={17}/></button>
      </span>
     </div>
     {isOpen&&<dl className="tx-more"><div><dt>עוגן</dt><dd>{a.anchor||'—'}{a.anchor_2?<> · {a.anchor_2}</>:null}</dd></div><div><dt>קישור יעד</dt><dd>{a.target_url?<a className="us-url" href={href(a.target_url)} target="_blank" rel="noreferrer" dir="ltr">{bare(a.target_url)}</a>:'—'}</dd></div><div><dt>עלות לפני מע״מ</dt><dd><bdi>{ils(a.spend)}</bdi></dd></div><div><dt>הזמנה</dt><dd><bdi>{a.number||'—'}</bdi></dd></div></dl>}
    </div>;})}
   </div>}
  {list.length>0&&<p className="tx-total">{stage==='pub'?plural(list.length,'כתבה אחת שפורסמה','כתבות שפורסמו'):stage==='edit'?plural(list.length,'כתבה אחת בעריכה','כתבות בעריכה'):plural(list.length,'כתבה אחת ממתינה לפרסום','כתבות ממתינות לפרסום')} · <bdi>{ils(spend)}</bdi> לפני מע״מ</p>}
 </>;
}

// ---------- details (new customer and the "פרטים" tab, one form, owner approved 01.12.2026) ----------
function CustomerForm({ctx,customer}:{ctx:Ctx;customer:Row|null}){
 const initial=()=>({name:customer?.name||'',company:customer?.company||'',contact_name:customer?.contact_name||'',email:customer?.email||'',phone:customer?.phone||'',monthly_budget_ils:customer?.monthly_budget_cents?String(customer.monthly_budget_cents/100):'',notes:customer?.notes||''});
 const [v,setV]=useState(initial),[domains,setDomains]=useState<string[]>(()=>customer?.domains?.length?[...customer.domains]:['']),[tags,setTags]=useState<string[]>(()=>[...(customer?.tags||[])]),[tag,setTag]=useState('');
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[saved,setSaved]=useState(false),[more,setMore]=useState(!!customer);
 const [bd,setBd]=useState(()=>emptyBriefDefaults(customer?.brief_defaults));
 const set=(k:string,value:string)=>{setV(x=>({...x,[k]:value}));setSaved(false);};
 const addTag=()=>{const t=tag.trim().replace(/,/g,'');if(t&&!tags.includes(t))setTags([...tags,t]);setTag('');setSaved(false);};
 const save=async(status?:string)=>{if(busy)return;if(!v.name.trim()){setError('יש להזין את שם הלקוח');return;}setBusy(true);setError('');try{
   const allTags=tag.trim()?[...tags,tag.trim()]:tags;
   const body={...v,name:v.name.trim(),domains:domains.map(d=>d.trim()).filter(Boolean),tags:allTags,status:status||customer?.status||'active',brief_defaults:bd};
   const out=await ctx.run(()=>api(customer?AP+'/customers/'+encodeURIComponent(customer.id):AP+'/customers',customer?'PATCH':'POST',body),status==='archived'?'הלקוח הועבר לארכיון':status==='active'&&customer?.status==='archived'?'הלקוח הוחזר מהארכיון':customer?'פרטי הלקוח נשמרו':'הלקוח נשמר');
   if(!customer&&out?.id)ctx.go(RP+'/customers/'+encodeURIComponent(out.id));else setSaved(true);
  }catch(e){setError((e as Error).message);}finally{setBusy(false);}};
 const f=(k:keyof ReturnType<typeof initial>,label:string,opts:{ph?:string;type?:string;area?:boolean;hint?:React.ReactNode;ltr?:boolean;req?:boolean}={})=><label className="nw-f"><span>{label}{opts.req&&<i> *</i>}</span>{opts.area?<textarea value={v[k]} placeholder={opts.ph} disabled={busy} onChange={e=>set(k,e.target.value)}/>:<input type={opts.type||'text'} value={v[k]} placeholder={opts.ph} required={opts.req} disabled={busy} dir={opts.ltr?'ltr':undefined} inputMode={opts.type==='number'?'decimal':undefined} onChange={e=>set(k,e.target.value)}/>}{opts.hint&&<small>{opts.hint}</small>}</label>;
 return <form className="nw" onSubmit={e=>{e.preventDefault();save();}} noValidate>
  <p className="nw-lead">{customer?<>כל הפרטים של הלקוח. משנים, ולוחצים ״שמירת שינויים״.</>:<>רק <b>השם</b> חובה. את כל השאר אפשר להשלים גם אחר כך.</>}</p>
  <section className="nw-sec"><h3><span><UserRound size={18}/></span>מי הלקוח</h3><div className="nw-grid">
   {f('name','שם הלקוח',{req:true,ph:'למשל: מרפאת שיניים לב'})}
   <div className="nw-f"><span>האתר של הלקוח</span>{domains.map((d,i)=><span key={i} className="nw-dom"><input value={d} dir="ltr" placeholder="example.co.il" disabled={busy} aria-label={i?'אתר נוסף':'האתר של הלקוח'} onChange={e=>{const n=[...domains];n[i]=e.target.value;setDomains(n);setSaved(false);}}/>{domains.length>1&&<button type="button" aria-label="הסרת האתר" disabled={busy} onClick={()=>{setDomains(domains.filter((_,j)=>j!==i));setSaved(false);}}><X size={15}/></button>}</span>)}<small><button type="button" className="nw-link" disabled={busy} onClick={()=>setDomains([...domains,''])}>+ הוספת אתר נוסף</button></small></div>
  </div></section>
  <section className="nw-sec"><h3><span><Phone size={18}/></span>איך יוצרים קשר <em>לא חובה</em></h3><div className="nw-grid three">
   {f('contact_name','איש קשר',{ph:'שם מלא'})}{f('phone','טלפון',{type:'tel',ltr:true,ph:'050-0000000'})}{f('email','מייל',{type:'email',ltr:true,ph:'name@example.co.il'})}
  </div></section>
  <div className={'nw-more'+(more?' open':'')}>
   <button type="button" className="nw-sum" aria-expanded={more} onClick={()=>setMore(!more)}><span><Plus size={17}/></span><b>עוד פרטים</b><em>חברה, תקציב, תגיות, הערות ומה לכתוב בכתבות</em><i><ChevronDown size={18}/></i></button>
   {more&&<><div className="nw-grid">
    {f('company','שם החברה',{ph:'למשל: לב שיניים בע״מ'})}
    {f('monthly_budget_ils','תקציב חודשי',{type:'number',ph:'₪ לפני מע״מ',hint:'כשמתקרבים אליו, תופיע תזכורת ב״לטיפול״'})}
    <label className="nw-f"><span>תגיות</span><span className="nw-chips">{tags.map(t=><b key={t}>{t}<button type="button" aria-label={'הסרת התגית '+t} disabled={busy} onClick={()=>{setTags(tags.filter(x=>x!==t));setSaved(false);}}><X size={13}/></button></b>)}<input value={tag} placeholder="הוספת תגית" disabled={busy} onChange={e=>setTag(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'||e.key===','){e.preventDefault();addTag();}}} onBlur={addTag}/></span><small>עוזר למצוא ולסנן לקוחות</small></label>
    {f('notes','הערות',{area:true,ph:'מה חשוב לזכור על הלקוח'})}
   </div>
   <div className="nw-brief"><h4><PencilLine size={17}/>מה לכתוב בכל כתבה של הלקוח</h4><p>ימולא לבד בכל הזמנה. אפשר לשנות בכל כתבה.</p><div className="nw-grid three">
    <label className="nw-f"><span>על מי כותבים</span><input value={bd.brand||''} maxLength={BRIEF_DEFAULT_MAX.brand} placeholder={v.name||'שם העסק כמו שיופיע בכתבה'} disabled={busy} onChange={e=>{setBd(x=>({...x,brand:e.target.value}));setSaved(false);}}/></label>
    <label className="nw-f"><span>למי פונים</span><input value={bd.audience||''} maxLength={BRIEF_DEFAULT_MAX.audience} placeholder="למשל: תושבי הצפון שאוהבים קפה" disabled={busy} onChange={e=>{setBd(x=>({...x,audience:e.target.value}));setSaved(false);}}/></label>
    <label className="nw-f"><span>סגנון כתיבה</span><span className="nw-select"><select value={bd.style||''} disabled={busy} onChange={e=>{setBd(x=>({...x,style:e.target.value}));setSaved(false);}}><option value="">לפי הכותב</option>{writingStyles.map(s=><option key={s} value={s}>{s}</option>)}</select><ChevronDown size={16} aria-hidden="true"/></span></label>
   </div></div></>}
  </div>
  {error&&<p className="ag-alert" role="alert">{error}</p>}
  {saved&&<p className="ag-ok" role="status">השינויים נשמרו</p>}
  <div className="nw-actions">
   <button type="submit" className="nw-save" disabled={busy}>{busy?<LoaderCircle size={17} className="animate-spin"/>:<Check size={18}/>}{customer?'שמירת שינויים':'שמירת הלקוח'}</button>
   {customer?<><span className="grow"/>{customer.status==='archived'
    ?<button type="button" className="nw-cancel" disabled={busy} onClick={()=>save('active')}><ArchiveRestore size={17}/>החזרה מהארכיון</button>
    :<button type="button" className="nw-cancel" disabled={busy} onClick={()=>save('archived')}><Archive size={17}/>העברה לארכיון</button>}</>
    :<button type="button" className="nw-cancel" disabled={busy} onClick={()=>ctx.go(RP+'/customers')}>ביטול</button>}
  </div>
 </form>;
}

// ---------- "אתרים ששומשו ללקוח זה" (owner 01.12.2026: one switch, blue links, add from outside or an Excel file) ----------
function UsedSites({ctx,customer}:{ctx:Ctx;customer:Row}){
 const base=AP+'/customers/'+encodeURIComponent(customer.id)+'/used-sites';
 const state=useData(base,ctx.revision),data=state.data;
 const [text,setText]=useState(''),[paste,setPaste]=useState(false),[busy,setBusy]=useState(''),[error,setError]=useState(''),[result,setResult]=useState<Row|null>(null),[query,setQuery]=useState('');
 const run=async(kind:string,fn:()=>Promise<any>,done:string)=>{if(busy)return;setBusy(kind);setError('');try{return await ctx.run(fn,done);}catch(e){setError((e as Error).message);}finally{setBusy('');}};
 const add=async(value:string,kind='import')=>{if(!value.trim()){setError('לא נמצאו כתובות אתרים בקובץ.');return;}const out=await run(kind,()=>api(base+'/import','POST',{text:value}),'הרשימה עודכנה');if(out){setResult(out);setText('');setPaste(false);}};
 const readText=async(file?:File|null)=>{if(!file)return;if(file.size>2_000_000){setError('הקובץ גדול מדי. אפשר עד 2MB.');return;}add(await file.text());};
 // Excel (or CSV): every cell is read, and the import keeps only what looks like a site address.
 const readExcel=async(file?:File|null)=>{if(!file)return;if(file.size>5_000_000){setError('הקובץ גדול מדי. אפשר עד 5MB.');return;}setError('');try{const rows=await readSpreadsheet(file);add(rows.flat().map(c=>String(c??'').trim()).filter(c=>/[a-z0-9-]+\.[a-z]{2,}/i.test(c)).join('\n'),'excel');}catch(e){setError((e as Error).message||'לא הצלחנו לקרוא את הקובץ.');}};
 const rows:Row[]=[...(data?.system||[]).map((s:Row)=>({key:'s:'+s.website_id,source:'system',name:s.website_name,domain:bare(s.website_url),date:s.last,catalog:true})),
  ...(data?.manual||[]).map((m:Row)=>({key:'m:'+m.domain+m.path,source:'manual',name:m.catalog?.[0]?.name||'',domain:m.domain+m.path,date:m.added_at,catalog:!!m.catalog?.length,entry:m,more:Math.max(0,(m.catalog?.length||0)-1)}))]
  .filter(r=>!query||norm(r.domain+' '+r.name).includes(norm(query)));
 const total=(data?.system?.length||0)+(data?.manual?.length||0);
 const exportCsv=()=>saveCsv('used-sites.csv',[['כתובת','שם באתר מגה לינקס','איך נוסף','תאריך'],...rows.map(r=>[r.domain,r.name,r.source==='system'?'דרך המערכת':'נוסף ידנית',r.date?day(r.date):''])]);
 if(state.loading&&!data)return <div className="ag-skel" style={{height:140,marginTop:16}}/>;
 return <div className="us">
  <p className="us-lead">אתרים ש<bdi>{customer.name}</bdi> כבר קיבלו בהם כתבה. כך לא קונים שוב באותו אתר בטעות. אפשר להוסיף אתרים מבחוץ, להדביק או להעלות קובץ אקסל, והמערכת תזהה אותם.</p>
  <div className="us-mode"><span>כשקונים עבור הלקוח, האתרים האלה:</span><div className="ax-seg" role="radiogroup" aria-label="מה קורה ברכישה עבור הלקוח">{([['warn','יופיעו עם סימון',Eye],['hide','לא יופיעו',EyeOff]] as const).map(([mode,label,Icon])=><button key={mode} type="button" role="radio" aria-checked={data?.mode===mode} className={data?.mode===mode?'on':''} disabled={!!busy} onClick={()=>data?.mode!==mode&&run('mode',()=>api(base,'PATCH',{mode}),'ההגדרה נשמרה')}><Icon size={16}/>{label}</button>)}</div></div>
  <div className="us-bar"><b>{plural(total,'אתר אחד','אתרים')}</b><label className="us-search"><Search size={16} aria-hidden="true"/><input type="search" placeholder="חיפוש" aria-label="חיפוש ברשימת האתרים" value={query} onChange={e=>setQuery(e.target.value)}/></label><span className="grow"/>
   <button type="button" className="us-add" aria-expanded={paste} onClick={()=>setPaste(!paste)}><Plus size={16}/>הוספת אתרים מבחוץ</button>
   <label className={'us-add us-xl'+(busy?' off':'')}>{busy==='excel'?<LoaderCircle size={16} className="animate-spin"/>:<FileSpreadsheet size={16}/>}העלאת קובץ אקסל<input type="file" accept=".xlsx,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv" className="sr-only" disabled={!!busy} onChange={e=>{readExcel(e.target.files?.[0]);e.target.value='';}}/></label>
   <button type="button" className="us-ic" aria-label="ייצוא הרשימה" title="ייצוא" disabled={!rows.length} onClick={exportCsv}><Download size={17}/></button></div>
  {paste&&<div className="us-paste">
   <label htmlFor="ag-used-text"><ClipboardPaste size={17}/>מדביקים כתובות של אתרים, אחת בשורה או מופרדות בפסיק</label>
   <textarea id="ag-used-text" value={text} disabled={!!busy} placeholder={'example.co.il\nhttps://www.example.com/section'} onChange={e=>setText(e.target.value)}/>
   <div><button type="button" className="ax-btn sm" disabled={!!busy||!text.trim()} onClick={()=>add(text)}>{busy==='import'?<LoaderCircle size={16} className="animate-spin"/>:<Plus size={16}/>}הוספה לרשימה</button><label className="us-add us-xl"><Upload size={16}/>קובץ CSV או TXT<input type="file" accept=".csv,.txt,text/csv,text/plain" className="sr-only" onChange={e=>{readText(e.target.files?.[0]);e.target.value='';}}/></label><button type="button" className="us-add us-xl" onClick={()=>{setPaste(false);setText('');}}>ביטול</button></div>
  </div>}
  {result&&<p className="us-result" role="status"><b>{plural(result.added,'אתר אחד נוסף','אתרים נוספו')}</b>{result.in_catalog>0&&<span>{result.in_catalog} מהם נמכרים אצלנו</span>}{result.duplicates>0&&<span>{result.duplicates} כבר היו ברשימה</span>}{result.invalid_count>0&&<span title={(result.invalid||[]).join(', ')}>{result.invalid_count} לא זוהו ככתובת אתר</span>}{result.over_limit>0&&<span>{result.over_limit} מעבר למגבלה של 5,000</span>}</p>}
  {(error||state.error)&&<p className="ag-alert" role="alert">{error||state.error}</p>}
  {!rows.length?<div className="ag-empty"><Globe size={30}/><h3>{query?'לא נמצא':'הרשימה ריקה'}</h3><p>{query?'נסו חיפוש אחר.':'אתרים שפורסם בהם עבור הלקוח דרך המערכת יופיעו כאן לבד.'}</p></div>
   :<div className="us-list">{rows.map(r=><div key={r.key} className="us-row">
    <span className="us-site">{r.name?<><b>{r.name}{r.more?` +${r.more}`:''}</b><a className="us-url" href={href(r.domain)} target="_blank" rel="noreferrer" dir="ltr">{r.domain}</a></>:<><a className="us-url big" href={href(r.domain)} target="_blank" rel="noreferrer" dir="ltr">{r.domain}</a>{!r.catalog&&<small>לא נמכר אצלנו</small>}</>}</span>
    <span className={'us-src'+(r.source==='system'?'':' man')}>{r.source==='system'?'דרך המערכת':'נוסף ידנית'}</span>
    <span className="us-date"><bdi>{r.date?day(r.date):'—'}</bdi></span>
    {r.source==='manual'?<button type="button" className="us-ic" aria-label={'הסרת '+r.domain+' מהרשימה'} disabled={!!busy} onClick={()=>run('remove',()=>api(base+'/remove','POST',{domain:r.entry.domain,path:r.entry.path}),'האתר הוסר מהרשימה')}><Trash2 size={16}/></button>:<span className="us-ic ghost"/>}
   </div>)}</div>}
 </div>;
}

// ---------- "ביטויי מפתח" (owner 01.12.2026: a table per phrase, and a short summary with a light bulb) ----------
const isHome=(u:string)=>{try{const p=new URL(href(u)).pathname.replace(/\/+$/,'');return !p;}catch{return false;}};
function CustomerKeywords({ctx,customer}:{ctx:Ctx;customer:Row}){
 const state=useData(AP+'/customers/'+encodeURIComponent(customer.id)+'/links',ctx.revision),words:Row[]=state.data?.keywords||[],links:Row[]=state.data?.links||[];
 if(state.error)return <p className="ag-alert" role="alert">{state.error}</p>;
 if(state.loading&&!state.data)return <div className="ag-skel" style={{height:140,marginTop:16}}/>;
 if(!words.length)return <div className="ag-empty"><Link2 size={30}/><h3>עדיין אין ביטויי מפתח</h3><p>הביטויים (העוגנים) והעמודים מהכתבות של הלקוח יופיעו כאן, כדי לגוון ולא לחזור על אותו ביטוי.</p></div>;
 const sent=links.reduce((s,l)=>s+l.count,0),top=links[0],topCount=top?.count||0,topWord=words[0];
 return <>
  <p className="pb-lead">כל ביטוי (עוגן) שנשלח בכתבות של הלקוח, לאיזה עמוד הוא הפנה, כמה פעמים ובאילו אתרים. ביטוי שחוזר 3 פעמים ומעלה מסומן. כדאי לגוון.</p>
  <div className="lt"><div className="lt-h"><span>ביטוי</span><span>העמוד שנבחר</span><span>כמות שימוש</span><span>שומש באתרים</span></div>
   {words.map(w=>{const hot=w.count>=3;return <div key={w.anchor} className={'lt-r'+(hot?' hot':'')}>
    <span className="lt-a" data-l="ביטוי"><b>{w.anchor}</b>{hot&&<em>חוזר הרבה</em>}</span>
    <span data-l="העמוד שנבחר">{w.target_url?<a className="us-url" href={href(w.target_url)} target="_blank" rel="noreferrer" dir="ltr">{bare(w.target_url)}</a>:'—'}{w.pages>1&&<small className="lt-more"> ועוד {w.pages-1}</small>}</span>
    <span className="lt-c" data-l="כמות שימוש"><b>{w.count}</b> {w.count===1?'פעם':'פעמים'}</span>
    <span className="lt-s" data-l="שומש באתרים" title={w.sites.join(', ')}>{w.sites.join(', ')}</span>
   </div>;})}
  </div>
  <div className="lt-sum2"><span className="lt-bulb" aria-hidden="true"><Lightbulb size={24}/></span><div><h4>בקצרה</h4><p>
   עד היום {sent===1?<>נשלח <b>קישור אחד</b></>:<>נשלחו <b>{sent} קישורים</b></>} ל{links.length===1?<><b>עמוד אחד</b></>:<>־<b>{links.length} עמודים</b></>} באתר של הלקוח, עם {words.length===1?<><b>ביטוי אחד</b></>:<><b>{words.length} ביטויים</b></>}.
   {links.length>1&&topCount>1&&<> רוב הקישורים (<b>{topCount} מתוך {sent}</b>) הולכים ל{isHome(top.target_url)?'עמוד הבית':<> <bdi dir="ltr">{bare(top.target_url)}</bdi></>}.</>}
   {topWord&&topWord.count>1&&<> הביטוי <b>״{topWord.anchor}״</b> חזר כבר <b>{topWord.count} פעמים</b>.</>}
  </p></div></div>
 </>;
}

// ---------- notes (owner 01.12.2026: one line to add, compact cards, bold text) ----------
function CustomerNotes({ctx,customer}:{ctx:Ctx;customer:Row}){
 const base=AP+'/customers/'+encodeURIComponent(customer.id)+'/notes';
 const state=useData(base,ctx.revision),notes:Row[]=state.data?.notes||[];
 const [text,setText]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const run=async(fn:()=>Promise<any>,done:string)=>{if(busy)return false;setBusy(true);setError('');try{await ctx.run(fn,done);return true;}catch(e){setError((e as Error).message);return false;}finally{setBusy(false);}};
 return <>
  <form className="nt-new2" onSubmit={async e=>{e.preventDefault();if(text.trim()&&await run(()=>api(base,'POST',{text}),'ההערה נשמרה'))setText('');}}>
   <input value={text} maxLength={4000} disabled={busy} aria-label="הערה חדשה" placeholder="הערה חדשה: מה סוכם, איפה לא לפרסם, למי פונים לאישור..." onChange={e=>setText(e.target.value)}/>
   <button type="submit" disabled={busy||!text.trim()}>{busy?<LoaderCircle size={16} className="animate-spin"/>:null}שמירה</button>
  </form>
  {(error||state.error)&&<p className="ag-alert" role="alert">{error||state.error}</p>}
  {state.loading&&!state.data?<div className="ag-skel" style={{height:80,marginTop:14}}/>:!notes.length?<div className="ag-empty"><NotebookPen size={28}/><h3>אין הערות</h3><p>הערות נשמרות רק אצלך, עם תאריך.</p></div>
   :<div className="nt-grid">{notes.map(n=><article key={n.id} className={'nt2'+(n.pinned?' pin':'')}><header>{n.pinned&&<span className="nt-tag">מוצמדת</span>}<bdi>{day(n.created)}</bdi></header><p>{n.text}</p><footer>
    <button type="button" disabled={busy} onClick={()=>run(()=>api(base+'/'+encodeURIComponent(n.id),'PATCH',{pinned:!n.pinned}),n.pinned?'ההצמדה בוטלה':'ההערה הוצמדה')}>{n.pinned?'ביטול הצמדה':'הצמדה'}</button>
    <button type="button" disabled={busy} onClick={()=>{if(window.confirm('למחוק את ההערה?'))run(()=>api(base+'/'+encodeURIComponent(n.id),'DELETE'),'ההערה נמחקה');}}>מחיקה</button></footer></article>)}</div>}
 </>;
}

// ---------- publication calendar (owner approved 01.12.2026: names in the days, white popup on hover) ----------
// The calendar card stays inside the calendar (owner 02.12.2026): it opens above the tag when there is no room below,
// and toward the inside when the tag sits near the left edge.
function placeTip(e:React.SyntheticEvent<HTMLElement>){
 const chip=e.currentTarget,grid=chip.closest('.cl-grid'),tip=chip.querySelector<HTMLElement>('.cl-tip');if(!grid||!tip)return;
 const r=chip.getBoundingClientRect(),g=grid.getBoundingClientRect(),h=tip.offsetHeight||250,w=tip.offsetWidth||280;
 const below=g.bottom-r.bottom,above=r.top-g.top;
 chip.dataset.up=below<h+12&&above>below?'1':'';
 chip.dataset.side=r.right+10-w<g.left?'l':'';
}
const WEEKDAYS=['א׳','ב׳','ג׳','ד׳','ה׳','ו׳','ש׳'],WEEKDAY_NAMES=['ראשון','שני','שלישי','רביעי','חמישי','שישי','שבת'];
function Calendar({ctx}:{ctx:Ctx}){
 const today=israelToday(),[ym,setYm]=useState({y:today.y,m:today.m}),[who,setWho]=useState(''),[sel,setSel]=useState('');
 const month=`${ym.y}-${pad(ym.m)}`,state=useData(AP+'/calendar?month='+month,ctx.revision),customers=useData(AP+'/customers',ctx.revision);
 // While another month loads, the previous month's items are not shown on this month's grid.
 const items:Row[]=(state.data?.month===month?state.data.items:[]).filter((i:Row)=>!who||(who==='none'?!i.customer_id:i.customer_id===who));
 const days=new Date(Date.UTC(ym.y,ym.m,0)).getUTCDate(),first=new Date(Date.UTC(ym.y,ym.m-1,1)).getUTCDay();
 const byDay=new Map<string,Row[]>();for(const i of items)byDay.set(i.date,[...(byDay.get(i.date)||[]),i]);
 const todayKey=`${today.y}-${pad(today.m)}-${pad(today.d)}`;
 const picked=sel&&sel.startsWith(month)?sel:byDay.has(todayKey)?todayKey:[...byDay.keys()].find(k=>k>=todayKey)||[...byDay.keys()][0]||'';
 const move=(d:number)=>{setSel('');setYm(({y,m})=>{const t=new Date(Date.UTC(y,m-1+d,1));return {y:t.getUTCFullYear(),m:t.getUTCMonth()+1};});};
 const color=(i:Row)=>i.customer_id?colorFor(i.customer_id):'#64748b';
 const legend=[...new Map(items.map(i=>[i.customer_id||'',i.customer_name||'ללא לקוח'])).entries()];
 const pub=items.filter(i=>i.kind==='published').length,sch=items.length-pub;
 const dayName=(key:string)=>{const [y,m,d]=key.split('-').map(Number),w=new Date(Date.UTC(y,m-1,d)).getUTCDay();return `יום ${WEEKDAY_NAMES[w]}, ${d} ב${MONTHS[m-1]}`;};
 const custs:Row[]=(customers.data?.customers||[]).filter((c:Row)=>c.status!=='archived');
 const row=(i:Row,full=false)=><div key={i.id} className="cl-item" style={{'--c':color(i)} as React.CSSProperties}><span className="cl-bar"/><span className="cl-t"><b>{i.website_name}</b><small>{i.customer_name||'ללא לקוח'} · {full?(i.kind==='published'?'פורסם':'מתוכנן'):i.title||(i.kind==='published'?'פורסם':'מתוכנן')}</small></span>{i.published_url?<a href={i.published_url} target="_blank" rel="noreferrer">לכתבה<ExternalLink size={13}/></a>:<Link ctx={ctx} to={'article/'+i.id}>פתיחה</Link>}</div>;
 const S=picked?byDay.get(picked)||[]:[];
 return <div className="cl">
  <div className="cl-top"><div className="cl-nav"><button type="button" aria-label="החודש הקודם" onClick={()=>move(-1)}><ChevronRight size={17}/></button><h2>{MONTHS[ym.m-1]} {ym.y}</h2><button type="button" aria-label="החודש הבא" onClick={()=>move(1)}><ChevronLeft size={17}/></button>{(ym.y!==today.y||ym.m!==today.m)&&<button type="button" className="cl-today" onClick={()=>{setSel('');setYm({y:today.y,m:today.m});}}>היום</button>}</div>
   <p className="cl-sum"><b>{pub}</b> פורסמו · <b>{sch}</b> מתוכננים {ym.y===today.y&&ym.m===today.m?'החודש':'בחודש הזה'}</p><span className="grow"/>
   <label className="ax-select"><small>לקוח</small><select value={who} onChange={e=>setWho(e.target.value)}><option value="">כל הלקוחות</option><option value="none">ללא לקוח</option>{custs.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select><ChevronDown size={15} aria-hidden="true"/></label></div>
  <div className="cl-key"><span className="cl-k pub"><i/>פורסם</span><span className="cl-k sch"><i/>מתוכנן</span>{legend.length>0&&<span className="cl-sep"/>}{legend.map(([id,n])=><span key={id} style={{'--c':id?colorFor(id):'#64748b'} as React.CSSProperties}><i/>{n}</span>)}</div>
  {state.error&&<p className="ag-alert" role="alert">{state.error}</p>}
  <div className="cl-wrap"><div className="cl-grid" role="grid" aria-label={'לוח פרסומים '+MONTHS[ym.m-1]+' '+ym.y}>
   {WEEKDAYS.map(w=><div key={w} className="cl-h" role="columnheader">{w}</div>)}
   {Array.from({length:first},(_,i)=><div key={'e'+i} className="cl-d empty"/>)}
   {Array.from({length:days},(_,i)=>{const key=`${month}-${pad(i+1)}`,list=byDay.get(key)||[];return <div key={key} role="gridcell" className={'cl-d'+(key===todayKey?' today':'')+(key===picked?' sel':'')+(key<todayKey?' past':'')}>
    <button type="button" className="cl-n" disabled={!list.length} aria-label={`${i+1} ${MONTHS[ym.m-1]}: ${list.length} פרסומים`} onClick={()=>setSel(key)}>{i+1}{key===todayKey&&<em>היום</em>}</button>
    {list.slice(0,3).map(x=><button key={x.id} type="button" onMouseEnter={placeTip} onFocus={placeTip} className={'cl-chip '+(x.kind==='published'?'pub':'sch')} style={{'--c':color(x)} as React.CSSProperties} onClick={()=>setSel(key)} aria-label={`${x.website_name}, ${x.customer_name||'ללא לקוח'}, ${x.kind==='published'?'פורסם':'מתוכנן'}`}><i/><span className="nm">{x.website_name}</span>
     <span className="cl-tip" role="tooltip"><span className="cl-tip-h">{x.customer_name||'ללא לקוח'}</span><ul><li><i className="b"><FileText size={14}/></i><span><small>כותרת הכתבה</small>{x.title||'עדיין בלי כותרת'}</span></li><li><i className="t"><Link2 size={14}/></i><span><small>האתר</small>{x.website_name}</span></li><li><i className="o"><CalendarDays size={14}/></i><span><small>תאריך פרסום</small>{x.kind==='published'?'פורסם':'יתפרסם'} ב־<bdi>{day(key+'T12:00:00Z')}</bdi></span></li></ul></span></button>)}
    {list.length>3&&<button type="button" className="cl-more" onClick={()=>setSel(key)}>ועוד {list.length-3}</button>}
   </div>;})}
  </div>
  <aside className="cl-side" aria-live="polite">{picked?<><h3>{dayName(picked)}</h3><p>{[S.filter(x=>x.kind==='published').length&&`${S.filter(x=>x.kind==='published').length} פורסמו`,S.filter(x=>x.kind!=='published').length&&`${S.filter(x=>x.kind!=='published').length} מתוכננים`].filter(Boolean).join(' · ')}</p>{S.map(i=>row(i))}</>:<><h3>{MONTHS[ym.m-1]} {ym.y}</h3><p>{state.loading?'טוען…':'אין פרסומים בחודש הזה.'}</p></>}</aside></div>
  <div className="cl-agenda">{[...byDay.keys()].map(k=><section key={k}><h4>{Number(k.slice(8))} ב{MONTHS[ym.m-1]}{k===todayKey?' · היום':''}</h4>{(byDay.get(k)||[]).map(i=>row(i,true))}</section>)}{!items.length&&!state.loading&&<p className="ag-muted">אין פרסומים בחודש הזה.</p>}</div>
 </div>;
}

// ---------- reports (owner approved 01.12.2026: "דוח ללקוח" with a live preview, and a separate "דוח הוצאות") ----------
const esc=(v:unknown)=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'} as Record<string,string>)[c]);
const cleanColor=(c:unknown)=>/^#[0-9a-f]{6}$/i.test(String(c||''))?String(c):'#1467cf';
const lastMonthsList=(n:number)=>{const t=israelToday(),out:string[]=[];for(let i=0;i<n;i++){const d=new Date(Date.UTC(t.y,t.m-1-i,1));out.push(`${d.getUTCFullYear()}-${pad(d.getUTCMonth()+1)}`);}return out;};
const monthRange=(ym:string)=>{const [y,m]=ym.split('-').map(Number);return {from:`${ym}-01`,to:`${ym}-${pad(new Date(Date.UTC(y,m,0)).getUTCDate())}`};};
function reportHtml({agency,color,customer,month,rows,costs,logo}:{agency:string;color:string;customer:string;month:string;rows:Row[];costs:boolean;logo?:string}){
 const font=window.location.origin+'/brand/heebo-variable.ttf',c=esc(cleanColor(color)),total=rows.reduce((s,a)=>s+Number(a.spend||0),0),sites=new Set(rows.map(a=>a.website_id)).size,words=new Set(rows.map(a=>String(a.anchor||'').trim()).filter(Boolean)).size;
 const img=logo&&/^data:image\/(png|jpeg|webp);base64,[a-z0-9+/=]+$/i.test(logo)?`<img src="${logo}" alt="">`:`<span class="pic">${esc(String(agency||'').trim().charAt(0))}</span>`;
 return `<!doctype html><html lang="he" dir="rtl"><head><meta charset="utf-8"><title>${esc('דוח פעילות · '+customer+' · '+monthLabel(month))}</title><style>@font-face{font-family:H;src:url(${font})}body{margin:0;font-family:H,Arial,sans-serif;color:#0b1b2f;font-variant-numeric:tabular-nums;background:#fff}main{max-width:900px;margin:0 auto;padding:36px 28px}
header{display:flex;justify-content:space-between;align-items:center;gap:16px;padding-bottom:18px;border-bottom:3px solid ${c}}.ag{display:flex;align-items:center;gap:12px;font-weight:800;font-size:19px;color:#0b2850}.ag img{max-height:52px;max-width:160px;object-fit:contain}.pic{width:48px;height:48px;border-radius:12px;background:${c};color:#fff;display:grid;place-items:center;font-size:22px}
.when{text-align:left}.when small{display:block;color:#7a8799;font-size:13px}.when b{font-size:19px;color:${c}}.cust{margin:22px 0 0}.cust small{color:#7a8799;font-size:13px}.cust h1{margin:2px 0 0;font-size:28px}
.stats{display:flex;gap:12px;margin:20px 0}.stats div{flex:1;padding:12px 16px;border-radius:12px;background:#f4f7fb}.stats b{display:block;font-size:24px}.stats small{color:#5b6b82;font-size:13px}
table{width:100%;border-collapse:collapse;font-size:13.5px}th{text-align:right;padding:9px 10px;background:#f7f9fc;color:#5b6b82;font-size:12.5px}td{padding:11px 10px;border-bottom:1px solid #eef2f6;vertical-align:middle}td a{color:#1467cf;word-break:break-all}.ltr{direction:ltr;unicode-bidi:isolate}.kw{display:inline-block;padding:3px 9px;border-radius:7px;background:#eaf2fd;color:#0b4fa8;font-weight:700}
footer{margin-top:24px;padding-top:12px;border-top:1px solid #eef2f6;display:flex;justify-content:space-between;color:#93a0b2;font-size:12px}@media print{main{padding:0}.noprint{display:none}}</style></head><body><main>
<header><div class="ag">${img}<span>${esc(agency)}</span></div><div class="when"><small>דוח פעילות חודשי</small><b>${esc(monthLabel(month))}</b></div></header>
<div class="cust"><small>הלקוח</small><h1>${esc(customer)}</h1></div>
<div class="stats"><div><b>${rows.length}</b><small>כתבות שפורסמו</small></div><div><b>${sites}</b><small>אתרים שונים</small></div><div><b>${words}</b><small>ביטויי מפתח</small></div>${costs?`<div><b class="ltr">${esc(ils(total))}</b><small>עלות לפני מע״מ</small></div>`:''}</div>
<table><thead><tr><th>תאריך פרסום</th><th>האתר</th><th>ביטוי מפתח</th><th>העמוד שקיבל קישור</th>${costs?'<th>עלות</th>':''}</tr></thead><tbody>
${rows.map(a=>`<tr><td class="ltr"><b>${esc(day(a.published_at))}</b></td><td><b>${esc(a.website_name)}</b>${a.published_url?`<br><a class="ltr" href="${esc(a.published_url)}">${esc(bare(a.published_url))}</a>`:''}</td><td>${a.anchor?`<span class="kw">${esc(a.anchor)}</span>`:'—'}</td><td class="ltr">${esc(bare(a.target_url)||'—')}</td>${costs?`<td class="ltr">${esc(ils(a.spend))}</td>`:''}</tr>`).join('')||'<tr><td colspan="5">לא פורסמו כתבות בחודש הזה.</td></tr>'}
</tbody></table><footer><span>הופק ב־<span class="ltr">${esc(day(new Date().toISOString()))}</span></span><span>${esc(agency)}</span></footer>
<p class="noprint" style="margin-top:20px"><button onclick="window.print()" style="font:inherit;padding:10px 18px;border-radius:10px;border:0;background:${c};color:#fff;cursor:pointer">הדפסה או שמירה כ-PDF</button></p></main></body></html>`;
}
// The report window is written from here, so the logo goes in as data (it also stays in a saved PDF).
async function logoData(url?:string){if(!url)return '';try{const r=await fetch(url,{credentials:'same-origin'});if(!r.ok)return '';const blob=await r.blob();if(!['image/png','image/jpeg','image/webp'].includes(blob.type))return '';return await new Promise<string>(ok=>{const f=new FileReader();f.onload=()=>ok(String(f.result||''));f.onerror=()=>ok('');f.readAsDataURL(blob);});}catch{return '';}}
// The report logo is saved right away: upload the image, then store it in the settings (the same logo as in "הגדרות").
function useLogo(ctx:Ctx,settings:Row|null,onSaved:(s:Row)=>void){
 const [busy,setBusy]=useState(false),[error,setError]=useState('');
 const upload=async(file?:File|null)=>{if(!file||busy||!settings)return;setError('');
  if(!['image/png','image/jpeg','image/webp'].includes(file.type)){setError('הלוגו צריך להיות תמונה מסוג PNG, JPG או WEBP.');return;}
  if(file.size>1024*1024){setError('הלוגו גדול מדי. אפשר עד 1MB.');return;}
  setBusy(true);try{const form=new FormData();form.append('file',file);const up=await api('files','POST',form);const out=await ctx.run(()=>api(AP+'/settings','PATCH',{...settings,logo_file_id:up.id}),'הלוגו נשמר');onSaved({...settings,logo_file_id:out.logo_file_id,logo_url:out.logo_url});}catch(e){setError((e as Error).message);}finally{setBusy(false);}};
 const drop=async()=>{if(busy||!settings)return;setBusy(true);setError('');try{const out=await ctx.run(()=>api(AP+'/settings','PATCH',{...settings,logo_file_id:''}),'הלוגו הוסר');onSaved({...settings,logo_file_id:out.logo_file_id,logo_url:''});}catch(e){setError((e as Error).message);}finally{setBusy(false);}};
 return {busy,error,upload,drop};
}
function LogoPic({url,name,color,size='md'}:{url?:string;name:string;color?:string;size?:'md'|'sm'}){return url?<span className={'ax-pic img '+size}><img src={url} alt=""/></span>:<span className={'ax-pic '+size} style={color?{background:cleanColor(color)}:undefined}>{String(name||'?').trim().charAt(0)||'?'}</span>;}

function Reports({ctx,tab}:{ctx:Ctx;tab:'cust'|'exp'}){
 return <div className="r2">
  <div className="r3-tabs" role="tablist" aria-label="סוג הדוח">
   <Link ctx={ctx} to={RP+'/reports'} current={tab==='cust'} className={tab==='cust'?'on':''}><span className="ic b"><UserRound size={20}/></span><span><b>דוח ללקוח</b><small>דוח פעילות חודשי לשליחה ללקוח, עם הלוגו שלך</small></span></Link>
   <Link ctx={ctx} to={RP+'/reports/expenses'} current={tab==='exp'} className={tab==='exp'?'on g':''}><span className="ic g"><CircleDollarSign size={20}/></span><span><b>דוח הוצאות</b><small>כמה פורסם וכמה הוצאת על כל לקוח. לשימוש שלך</small></span></Link>
  </div>
  {tab==='exp'?<SpendReport ctx={ctx}/>:<CustomerReport ctx={ctx}/>}
 </div>;
}
function CustomerReport({ctx}:{ctx:Ctx}){
 const customers=useData(AP+'/customers',ctx.revision),settingsState=useData(AP+'/settings',ctx.revision);
 const list:Row[]=(customers.data?.customers||[]).filter((c:Row)=>c.status!=='archived');
 const months=useMemo(()=>lastMonthsList(13),[]);
 const [query,setQuery]=useState(''),[who,setWho]=useState(''),[month,setMonth]=useState(months[1]),[costs,setCosts]=useState<boolean|null>(null),[settings,setSettings]=useState<Row|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState('');
 useEffect(()=>{if(settingsState.data)setSettings(settingsState.data);},[settingsState.data]);
 const logo=useLogo(ctx,settings,setSettings);
 const found=list.filter(c=>!query||[c.name,c.company,...(c.domains||[])].some(v=>norm(v).includes(norm(query))));
 const chosen=list.find(c=>c.id===who)||(found.length===1?found[0]:null)||(!query&&!who?list[0]:null);
 const range=monthRange(month);
 const pubs=useData(chosen?AP+'/publications?'+new URLSearchParams({customer:chosen.id,from:range.from,to:range.to,status:'published'}).toString():'',ctx.revision,!!chosen);
 const rows:Row[]=(pubs.data?.publications||[]).filter((a:Row)=>a.status==='published').sort((x:Row,y:Row)=>String(x.published_at).localeCompare(String(y.published_at)));
 const showCosts=costs??!!settings?.show_amounts,agency=settings?.report_name||'',color=cleanColor(settings?.report_color);
 const total=rows.reduce((s,a)=>s+Number(a.spend||0),0),sites=new Set(rows.map(a=>a.website_id)).size,words=new Set(rows.map(a=>String(a.anchor||'').trim()).filter(Boolean)).size;
 const print=async()=>{if(!chosen)return;setError('');const win=window.open('','_blank');if(!win){setError('הדפדפן חסם חלון חדש. אפשרו חלונות קופצים לאתר.');return;}win.document.write('<p dir="rtl" style="font-family:Arial;padding:24px">מכין את הדוח…</p>');setBusy(true);
  try{const data=await logoData(settings?.logo_url);win.document.open();win.document.write(reportHtml({agency,color,customer:chosen.name,month,rows,costs:showCosts,logo:data}));win.document.close();setTimeout(()=>{try{win.focus();win.print();}catch{}},400);}
  catch(e){win.close();setError((e as Error).message);}finally{setBusy(false);}};
 return <div className="r2-grid">
  <section className="r2-side">
   <div className="r2-step"><span className="n">1</span><b>בוחרים לקוח</b></div>
   <label className="r2-search"><Search size={17} aria-hidden="true"/><input type="search" value={query} placeholder="חיפוש לקוח לפי שם" aria-label="חיפוש לקוח לפי שם" onChange={e=>{setQuery(e.target.value);setWho('');}}/></label>
   <div className="r2-list" role="listbox" aria-label="לקוחות">{customers.loading&&!customers.data?<div className="ag-skel" style={{height:42}}/>:found.slice(0,query?20:6).map(c=><button key={c.id} type="button" role="option" aria-selected={chosen?.id===c.id} className={chosen?.id===c.id?'on':''} onClick={()=>setWho(c.id)}><i style={{'--c':colorFor(c.id)} as React.CSSProperties}/>{c.name}{c.stats?.published>0&&<small>{plural(c.stats.published,'פרסום אחד','פרסומים')}</small>}</button>)}{!found.length&&<p className="ag-muted">{list.length?'לא נמצא לקוח בשם הזה.':'עדיין אין לקוחות.'}</p>}{!query&&found.length>6&&<p className="ag-muted" style={{fontSize:13}}>ועוד {found.length-6}. מחפשים לפי שם.</p>}</div>
   <div className="r2-step"><span className="n">2</span><b>בוחרים חודש</b></div>
   <label className="r2-sel"><CalendarDays size={17} aria-hidden="true"/><select value={month} aria-label="חודש" onChange={e=>setMonth(e.target.value)}>{months.map(m=><option key={m} value={m}>{monthLabel(m)}</option>)}</select><ChevronDown size={15} aria-hidden="true"/></label>
   <div className="r2-step"><span className="n">3</span><b>הלוגו שלך בדוח</b></div>
   <div className="r2-logo"><LogoPic url={settings?.logo_url} name={agency} color={color}/><span className="t"><b>{agency||'השם שלך'}</b><small>PNG, JPG או WEBP, עד 1MB</small></span><label className={'r2-up'+(logo.busy?' off':'')}>{logo.busy?<LoaderCircle size={15} className="animate-spin"/>:<Upload size={15}/>}{settings?.logo_url?'החלפה':'העלאה'}<input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" disabled={logo.busy||!settings} onChange={e=>{logo.upload(e.target.files?.[0]);e.target.value='';}}/></label></div>
   {logo.error&&<p className="ag-alert" role="alert">{logo.error}</p>}
   <button type="button" className="r2-tog" role="switch" aria-checked={showCosts} onClick={()=>setCosts(!showCosts)}><b>להציג עלויות בדוח</b><span className={'st-tog'+(showCosts?'':' off')}><i/></span></button>
  </section>
  <section className="r2-prev" aria-label="תצוגה מקדימה">
   <div className="r2-ph"><span><Eye size={16}/>תצוגה מקדימה</span><div><button type="button" className="r2-ghost" disabled={!chosen||busy} onClick={print}><FileDown size={16}/>שמירה כ־PDF</button><button type="button" className="r2-go" disabled={!chosen||busy} onClick={print}>{busy?<LoaderCircle size={16} className="animate-spin"/>:<Printer size={16}/>}הדפסה</button></div></div>
   {error&&<p className="ag-alert" role="alert">{error}</p>}
   <article className="r2-paper" style={{'--rc':color} as React.CSSProperties}>
    <header><div className="ag-id"><LogoPic url={settings?.logo_url} name={agency} color={color}/><b>{agency||'השם שלך'}</b></div><div className="when"><small>דוח פעילות חודשי</small><b>{monthLabel(month)}</b></div></header>
    {!chosen?<div className="ag-empty"><Users size={28}/><p>בוחרים לקוח, ורואים כאן את הדוח.</p></div>:<>
     <div className="r2-cust"><small>הלקוח</small><h2>{chosen.name}</h2></div>
     <div className="r2-stats"><div><b>{rows.length}</b><small>כתבות שפורסמו</small></div><div><b>{sites}</b><small>אתרים שונים</small></div><div><b>{words}</b><small>ביטויי מפתח</small></div>{showCosts&&<div><b><bdi>{ils(total)}</bdi></b><small>עלות לפני מע״מ</small></div>}</div>
     {pubs.loading&&!pubs.data?<div className="ag-skel" style={{height:120}}/>:pubs.error?<p className="ag-alert" role="alert">{pubs.error}</p>
      :!rows.length?<div className="ag-empty"><FileText size={26}/><p>לא פורסמו כתבות ל<bdi>{chosen.name}</bdi> ב{monthLabel(month)}.</p></div>
      :<div className={'r2-t'+(showCosts?' costs':'')}><div className="h"><span>תאריך פרסום</span><span>האתר</span><span>ביטוי מפתח</span><span>העמוד שקיבל קישור</span>{showCosts&&<span>עלות</span>}</div>
       {rows.map(a=><div key={a.id}><span className="d"><bdi>{day(a.published_at)}</bdi></span><span className="s"><SiteLogo src={a.website_logo} name={a.website_name}/><span><b>{a.website_name}</b>{a.published_url&&<a href={a.published_url} target="_blank" rel="noreferrer" dir="ltr">{bare(a.published_url)}</a>}</span></span><span>{a.anchor?<em>{a.anchor}</em>:'—'}</span><span className="u" dir="ltr">{bare(a.target_url)||'—'}</span>{showCosts&&<span><bdi>{ils(a.spend)}</bdi></span>}</div>)}</div>}
    </>}
    <footer><span>הופק ב־<bdi>{day(new Date().toISOString())}</bdi></span><span>{agency}</span></footer>
   </article>
  </section>
 </div>;
}
type Range={label:string;from:string;to:string};
function ranges():Range[]{const {y,m}=israelToday(),last=(yy:number,mm:number)=>new Date(Date.UTC(yy,mm,0)).getUTCDate();const pm=m===1?12:m-1,py=m===1?y-1:y;
 const start12=new Date(Date.UTC(y,m-12,1));
 return [{label:'החודש',from:`${y}-${pad(m)}-01`,to:`${y}-${pad(m)}-${pad(last(y,m))}`},{label:'החודש הקודם',from:`${py}-${pad(pm)}-01`,to:`${py}-${pad(pm)}-${pad(last(py,pm))}`},{label:'השנה',from:`${y}-01-01`,to:`${y}-12-31`},{label:'12 חודשים',from:`${start12.getUTCFullYear()}-${pad(start12.getUTCMonth()+1)}-01`,to:`${y}-${pad(m)}-${pad(last(y,m))}`},{label:'הכול',from:'',to:''}];}
function SpendReport({ctx}:{ctx:Ctx}){
 const quick=useMemo(ranges,[]),[range,setRange]=useState<Range>(quick[1]);
 const q=new URLSearchParams({...(range.from?{from:range.from}:{}),...(range.to?{to:range.to}:{})}).toString();
 const state=useData(AP+'/publications?'+q,ctx.revision),pubs:Row[]=(state.data?.publications||[]).filter((a:Row)=>!a.publication_refunded&&a.status!=='cancelled');
 const by=new Map<string,Row>();for(const a of pubs){const key=a.customer_id||'';const r=by.get(key)||{id:key,name:a.customer_name||'ללא לקוח',count:0,published:0,spend:0};r.count++;if(a.status==='published')r.published++;r.spend+=Number(a.spend||0);by.set(key,r);}
 const rows=[...by.values()].sort((x,y)=>y.spend-x.spend),total=rows.reduce((s,r)=>s+r.spend,0),count=rows.reduce((s,r)=>s+r.count,0),published=rows.reduce((s,r)=>s+r.published,0);
 const lines=()=>[['לקוח','כתבות','פורסמו','הוצאה לפני מע"מ'],...rows.map(r=>[r.name,r.count,r.published,(r.spend/100).toFixed(2)]),['סה"כ',count,published,(total/100).toFixed(2)]];
 const file='expenses-'+(range.from||'all');
 return <section className="r3-exp">
  <div className="r3-top"><div className="ax-seg wide" role="group" aria-label="תקופה">{quick.map(r=><button key={r.label} type="button" className={range.label===r.label?'on':''} aria-pressed={range.label===r.label} onClick={()=>setRange(r)}>{r.label}</button>)}</div>
   <div className="r3-x"><button type="button" className="r2-ghost" disabled={!rows.length} onClick={()=>saveCsv(file+'.csv',lines())}><Download size={16}/>ייצוא CSV</button><button type="button" className="r3-go" disabled={!rows.length} onClick={()=>exportSpreadsheet(file+'.xlsx',lines().map(l=>l.map(xlsCell)),'הוצאות לפי לקוח')}><FileSpreadsheet size={16}/>ייצוא לאקסל</button></div></div>
  {state.error&&<p className="ag-alert" role="alert">{state.error}</p>}
  <div className="r3-sum"><div><small>סה״כ הוצאה, לפני מע״מ</small><b><bdi>{state.data?ils(total):'…'}</bdi></b></div><div><small>כתבות שנקנו</small><b>{state.data?count:'…'}</b></div><div><small>פורסמו</small><b>{state.data?published:'…'}</b></div><div><small>לקוחות</small><b>{state.data?rows.filter(r=>r.id).length:'…'}</b></div></div>
  {state.loading&&!state.data?<div className="ag-skel" style={{height:160}}/>:!rows.length?<div className="ag-empty"><ChartColumn size={28}/><p>אין הוצאות בתקופה הזו.</p></div>
   :<div className="r3-t"><div className="h"><span>לקוח</span><span>כתבות</span><span>פורסמו</span><span>חלק מההוצאה</span><span>הוצאה לפני מע״מ</span></div>
    {rows.map(r=>{const pct=total?Math.round(r.spend/total*100):0,c=r.id?colorFor(r.id):'#64748b';return <div key={r.id||'none'}><span className="c">{r.id?<Link ctx={ctx} to={RP+'/customers/'+encodeURIComponent(r.id)}><i style={{'--c':c} as React.CSSProperties}/>{r.name}</Link>:<><i style={{'--c':c} as React.CSSProperties}/>{r.name}</>}</span><span className="n">{r.count}</span><span className="n">{r.published}</span><span className="bar"><em style={{width:pct+'%','--c':c} as React.CSSProperties}/><small>{pct}%</small></span><b><bdi>{ils(r.spend)}</bdi></b></div>;})}
    <div className="tot"><span>סה״כ</span><span className="n">{count}</span><span className="n">{published}</span><span/><b><bdi>{ils(total)}</bdi></b></div></div>}
  <p className="r3-note">הדוח הזה לא נשלח ללקוחות. הסכומים הם מה ששילמת, לפני מע״מ. עוזר לדעת כמה לחייב כל לקוח.</p>
 </section>;
}

// ---------- settings (owner approved 01.12.2026) ----------
const SWATCHES=['#1467cf','#0f766e','#7c3aed','#be123c','#b45309','#0b2850'];
function AgencySettings({ctx}:{ctx:Ctx}){
 const state=useData(AP+'/settings',ctx.revision);
 const [v,setV]=useState<Row|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[saved,setSaved]=useState(false);
 useEffect(()=>{if(state.data&&!v)setV(state.data);},[state.data,v]);
 const logo=useLogo(ctx,v,s=>{setV(s);setSaved(false);});
 if(state.error)return <p className="ag-alert" role="alert">{state.error}</p>;
 if(!v)return <div className="ag-skel" style={{height:160}}/>;
 const set=(k:string,value:unknown)=>{setV({...v,[k]:value});setSaved(false);};
 const save=async(e:React.FormEvent)=>{e.preventDefault();if(busy)return;setBusy(true);setError('');try{await ctx.run(()=>api(AP+'/settings','PATCH',v),'ההגדרות נשמרו');setSaved(true);}catch(err){setError((err as Error).message);}finally{setBusy(false);}};
 const color=cleanColor(v.report_color),custom=!SWATCHES.includes(color.toLowerCase());
 return <form className="st" onSubmit={save}><div className="st-grid"><div className="st-col">
  <section className="st-card"><h3><span><FileText size={17}/></span>הדוח שהלקוחות שלך מקבלים</h3><p className="st-ex">כך הדוח ייראה כשתשלח אותו ללקוח. בלי השם של מגה לינקס.</p>
   <label className="st-f"><b>השם בראש הדוח</b><input value={v.report_name||''} maxLength={120} disabled={busy} placeholder="למשל שם העסק שלך" onChange={e=>set('report_name',e.target.value)}/></label>
   <div className="st-f"><b>הלוגו</b><div className="st-logo"><LogoPic url={v.logo_url} name={v.report_name} color={color}/><label className={'st-btn'+(logo.busy?' off':'')}>{logo.busy?<LoaderCircle size={16} className="animate-spin"/>:<Upload size={16}/>}{v.logo_url?'החלפת לוגו':'העלאת לוגו'}<input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" disabled={logo.busy} onChange={e=>{logo.upload(e.target.files?.[0]);e.target.value='';}}/></label>{v.logo_url&&<button type="button" className="st-btn ghost" disabled={logo.busy} onClick={logo.drop}>הסרה</button>}<small>PNG, JPG או WEBP, עד 1MB. זה אותו לוגו שמופיע במסך ״דוח ללקוח״. אם מחליפים אותו שם, הוא מתעדכן גם כאן.</small></div>{logo.error&&<p className="ag-alert" role="alert">{logo.error}</p>}</div>
   <div className="st-f"><b>הצבע של הדוח</b><div className="st-sw" role="radiogroup" aria-label="הצבע של הדוח">{SWATCHES.map(c=><button key={c} type="button" role="radio" aria-checked={color.toLowerCase()===c} aria-label={'צבע '+c} className={color.toLowerCase()===c?'on':''} style={{'--c':c} as React.CSSProperties} disabled={busy} onClick={()=>set('report_color',c)}>{color.toLowerCase()===c&&<Check size={14}/>}</button>)}<label className={'st-more'+(custom?' on':'')} style={custom?{'--c':color} as React.CSSProperties:undefined}>{custom&&<i/>}צבע אחר<input type="color" value={color} className="sr-only" disabled={busy} onChange={e=>set('report_color',e.target.value)}/></label></div></div>
   <button type="button" className="st-f st-row" role="switch" aria-checked={!!v.show_amounts} disabled={busy} onClick={()=>set('show_amounts',!v.show_amounts)}><span><b>להציג עלויות בדוח</b><small>ברירת המחדל. אפשר לשנות בכל דוח לפני שמפיקים</small></span><span className={'st-tog'+(v.show_amounts?'':' off')}><i/></span></button>
  </section>
  <section className="st-card"><h3><span><Users size={17}/></span>הגדרת תצוגת קטלוג לאתרים ששומשו עבור לקוח</h3>
   <div className="st-how"><div><span className="n">1</span><p>בתוך כרטיס הלקוח יש כפתור <b>״רכישה עבור הלקוח״</b>. הוא פותח את המחירון, וכל מה שנקנה משם נרשם ללקוח הזה.</p></div><div><span className="n">2</span><p>המערכת זוכרת באילו אתרים כבר פרסמת עבור הלקוח, כדי שלא תקנה בטעות שוב באותו אתר.</p></div><div><span className="n">3</span><p>כאן בוחרים מה קורה לאתרים האלה במחירון, כשקונים עבור הלקוח.</p></div></div>
   <div className="st-f"><b>איך להציג במחירון אתרים שכבר שומשו ללקוח?</b><div className="st-opts" role="radiogroup" aria-label="איך להציג במחירון אתרים שכבר שומשו ללקוח">
    {([['warn','להציג עם תווית ״שומש״','האתר נשאר במחירון, עם תווית שמזכירה שכבר פרסמת בו ללקוח הזה. מומלץ.',Eye],['hide','להסתיר מהמחירון','האתר לא יופיע בכלל כשקונים עבור הלקוח הזה.',EyeOff]] as const).map(([mode,title,text,Icon])=><button key={mode} type="button" role="radio" aria-checked={v.used_mode===mode} className={v.used_mode===mode?'on':''} disabled={busy} onClick={()=>set('used_mode',mode)}><span className="r"/><span><b><Icon size={16}/>{title}</b><small>{text}</small></span></button>)}
   </div><p className="st-ex">זו ברירת המחדל לכל לקוח חדש. אפשר לשנות לכל לקוח בנפרד, בלשונית ״אתרים ששומשו ללקוח זה״.</p></div>
  </section>
  {error&&<p className="ag-alert" role="alert">{error}</p>}{saved&&<p className="ag-ok" role="status">ההגדרות נשמרו</p>}
  <div className="st-save"><button type="submit" disabled={busy}>{busy?<LoaderCircle size={16} className="animate-spin"/>:<Check size={16}/>}שמירת הגדרות</button></div>
 </div>
 <aside className="st-prev" aria-label="כך ייראה הדוח ללקוח"><small className="st-pl">כך ייראה הדוח ללקוח (דוגמה)</small><div className="st-paper" style={{'--rc':color} as React.CSSProperties}><div className="st-ph"><LogoPic url={v.logo_url} name={v.report_name} color={color} size="sm"/><div><b>{v.report_name||'השם שלך'}</b><small>דוח פעילות חודשי · {monthLabel(lastMonthsList(2)[1])}</small></div></div><div className="st-pbar"/><p className="st-pd">שם הלקוח</p>
  <div className="st-pt"><div className="h"><span>תאריך</span><span>האתר</span><span>ביטוי מפתח</span></div><div><span>03</span><span>אתר לדוגמה</span><span>ביטוי לדוגמה</span></div><div><span>10</span><span>אתר נוסף</span><span>ביטוי נוסף</span></div><div><span>18</span><span>אתר שלישי</span><span>ביטוי שלישי</span></div></div><p className="st-tot">3 כתבות שפורסמו בחודש{v.show_amounts?' · ₪1,200 לפני מע״מ':''}</p></div></aside>
 </div></form>;
}
