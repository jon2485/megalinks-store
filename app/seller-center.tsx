'use client';
/* eslint-disable react/no-unescaped-entities -- Hebrew copy uses plain quotes, as in the approved mockups. */
// "האתרים שלי" as a full management area (owner approved the mockups one by one, 03.12.2026,
// /mnt/project-files/my-sites-area/mockups/): the agency frame (menu on the right, title on top, one white panel),
// with the seller's screens. Owner rule: wherever a site appears, its URL is shown as a blue clickable link.
// Every action uses the existing seller routes (lib/customer-sellers.ts). A seller with no sites still gets the
// old landing page (SellerWorkspace).
import React,{useEffect,useLayoutEffect,useMemo,useRef,useState} from 'react';
import {ArrowRight,ArrowLeft,ArrowLeftRight,Plus,Globe,FileText,Wallet,Bell,CircleHelp,LayoutDashboard,ChartColumn,Settings as SettingsIcon,Check,Upload,Clock,ChevronLeft,ChevronDown,Landmark,Link2,Search,MoreHorizontal,ExternalLink,Pencil,Info,Eye,Download,X,Image as ImageIcon,CalendarDays,Printer,FileSpreadsheet,CircleAlert,Tag,Pause,Play,Send,Mail,ShieldCheck,MessageCircle,Menu,RotateCcw} from 'lucide-react';
import {api,useData} from '@/lib/client';
import type {Row} from '@/lib/shared';
import type {Ctx} from './workspace';
import SellerWorkspace,{labels,Action,value,Field,upload,PayoutForm,payoutFields} from './seller-workspace';
import SiteForm from './seller-site-form';
import {ReportPublication} from './seller-articles';
import {SellerExchanges} from './seller-exchanges';
import {Textarea} from '@/components/ui/textarea';
import {exportSpreadsheet} from '@/lib/office';
import {safeCell} from '@/lib/agency-shared';
import './agency-center.css';
import './agency-full.css';
import './seller-dash.css';
import './seller-center.css';

const COLORS=['#0369a1','#16a34a','#db2777','#b45309','#7c3aed','#0f9f8f','#ea580c','#1467cf','#be185d','#65a30d'];
const colorFor=(id:string)=>COLORS[[...String(id)].reduce((s,c)=>s+c.charCodeAt(0),0)%COLORS.length];
const ils=(cents:unknown)=>'₪'+(Math.round(Number(cents||0))/100).toLocaleString('en-US',{maximumFractionDigits:2});
const host=(u:unknown)=>String(u||'').replace(/^https?:\/\/(www\.)?/i,'').replace(/\/$/,'');
const href=(u:unknown)=>{const t=String(u||'').trim();return !t?'':/^https?:\/\//i.test(t)?t:'https://'+t;};
const plain=(e:React.MouseEvent)=>e.button===0&&!e.metaKey&&!e.ctrlKey&&!e.shiftKey&&!e.altKey;
const MONTHS=['ינואר','פברואר','מרץ','אפריל','מאי','יוני','יולי','אוגוסט','ספטמבר','אוקטובר','נובמבר','דצמבר'];
const MONTH_SHORT=['ינו׳','פבר׳','מרץ','אפר׳','מאי','יוני','יולי','אוג׳','ספט׳','אוק׳','נוב׳','דצמ׳'];
const monthName=(ym:string)=>MONTHS[Number(ym.slice(5,7))-1]||'';
const monthLabel=(ym:string)=>monthName(ym)+' '+ym.slice(0,4);
const fmt=(iso:unknown,o:Intl.DateTimeFormatOptions)=>{const d=new Date(String(iso||''));return Number.isFinite(d.getTime())?new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Jerusalem',...o}).format(d).replace(/\//g,'.'):'—';};
const day=(iso:unknown)=>fmt(iso,{day:'2-digit',month:'2-digit',year:'numeric'});
const ddmm=(iso:unknown)=>fmt(iso,{day:'2-digit',month:'2-digit'});
const israelMonth=(d=new Date())=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Jerusalem',year:'numeric',month:'2-digit'}).format(d).slice(0,7);
const shift=(ym:string,n:number)=>{const[y,m]=ym.split('-').map(Number);return new Date(Date.UTC(y,m-1+n,1)).toISOString().slice(0,7);};
const daysSince=(iso:unknown)=>{const t=new Date(String(iso||'')).getTime();return Number.isFinite(t)?Math.max(0,Math.floor((Date.now()-t)/86400000)):0;};
const waitText=(n:number)=>n<=0?'הגיעה היום':n===1?'ממתינה יום אחד':n===2?'ממתינה יומיים':`ממתינה ${n} ימים`;
const norm=(v:unknown)=>String(v||'').trim().toLocaleLowerCase();
const csvCell=(v:unknown)=>{const t=safeCell(v);return /[",\n]/.test(t)?'"'+t.replace(/"/g,'""')+'"':t;};
function saveCsv(name:string,lines:unknown[][]){const blob=new Blob(['﻿'+lines.map(l=>l.map(csvCell).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),4000);}

const BASE='purchased/selling';
function Link({ctx,to,className,children,style,current,label}:{ctx:Ctx;to:string;className?:string;children:React.ReactNode;style?:React.CSSProperties;current?:boolean;label?:string}){
 return <a href={'/'+to} className={className} style={style} aria-label={label} aria-current={current?'page':undefined} onClick={e=>{if(!plain(e))return;e.preventDefault();ctx.go(to);}}>{children}</a>;
}
// The owner's rule: a site is shown by its URL, a blue link that opens the site.
function UrlFull({url,className}:{url:unknown;className?:string}){const t=String(url||'').trim();if(!t)return null;return <a className={'xs-url'+(className?' '+className:'')} href={href(t)} target="_blank" rel="noopener noreferrer" dir="ltr">{host(t)}</a>;}
function Chip({t,children}:{t:string;children:React.ReactNode}){return <span className="xs-chip" data-t={t}>{t==='ok'&&<Check size={12} aria-hidden="true"/>}{children}</span>;}

type Site=Row;
const siteState=(s:Site)=>{const pending=s.request?.status==='pending'&&(!s.website_id||s.request?.kind==='create'),rejected=!s.website_id&&['rejected','cancelled'].includes(s.request?.status),live=!!(s.website_id&&s.active);
 return {pending,rejected,live,paused:!!s.website_id&&!s.active,tone:pending?'wait':rejected?'fix':live?'ok':'rev',label:pending?'בבדיקת מנהל':rejected?'נדרש תיקון':live?'פעיל בקטלוג':s.website_id?'מושהה':'טרם אושר'};};
const siteFee=(s:Site)=>s.unit_fee??s.request?.proposal?.unit_fee;
function SiteAv({site,size=36}:{site:Site;size?:number}){const [failed,setFailed]=useState(false);const logo=site.logo_id||site.request?.proposal?.logo_id;const src=logo?(site.website_id&&site.active&&!site.managed?'/api/selling/logo/'+site.id:'/api/files/'+logo):'';
 return <span className="ag-av" aria-hidden="true" style={{background:colorFor(site.id),width:size,height:size,fontSize:Math.round(size*.42)}}>{src&&!failed?<img src={src} alt="" onError={()=>setFailed(true)}/>:String(site.name||host(site.url)||'?').trim().charAt(0)}</span>;}

// ---------- the frame ----------
const NAV:[string,string,React.ElementType][]=[['overview','ראשי',LayoutDashboard],['new','הוספת אתר',Plus],['sites','האתרים שלי',Globe],['articles','כתבות לפרסום',FileText],['reports','דוחות חודשיים',ChartColumn],['payments','תשלומים',Wallet],['exchanges','החלפות',ArrowLeftRight],['requests','בקשות ועדכונים',Bell]];
const TITLES:Record<string,[string,React.ElementType,string]>={overview:['ראשי',LayoutDashboard,'כל מה שקורה באתרים שלך: כתבות שמחכות לך, הכנסות ותשלומים'],sites:['האתרים שלי',Globe,'כל האתרים שלך, המצב שלהם בקטלוג וכמה הם מכניסים'],articles:['כתבות לפרסום',FileText,'הכתבות מגיעות למייל. אחרי הפרסום, מדווחים כאן את הקישור לכתבה'],reports:['דוחות חודשיים',ChartColumn,'מה פורסם וכמה הרווחת, לפי חודש ולפי שנה. לשימוש שלך ולרואה החשבון'],payments:['תשלומים',Wallet,'בסוף כל חודש מעלים חשבונית, ואחרי אישור התשלום מועבר עד ה־10 בחודש הבא'],exchanges:['החלפות',ArrowLeftRight,'הפרסומים שלך במסגרת החלפה'],requests:['בקשות ועדכונים',Bell,'שני דברים במקום אחד: מה שביקשת מאיתנו, ומה שקרה באתרים שלך'],settings:['הגדרות',SettingsIcon,'הפרטים שלך כספק: לאן מעבירים לך כסף, ומה כתוב בחשבונית'],help:['עזרה ושאלות נפוצות',CircleHelp,'כל מה שצריך לדעת כדי לפרסם, לדווח ולקבל תשלום בזמן']};

// Supplier terms (owner 04.12.2026): the version the seller still has to accept, or '' when accepted / not required.
export const termsDue=(data:Row|null|undefined)=>{const p=data?.profile;return p?.terms_required&&p.terms_version!==p.terms_required?String(p.terms_required):'';};
function TermsCard({ctx,version}:{ctx:Ctx;version:string}){
 const [agree,setAgree]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const accept=async()=>{if(busy)return;if(!agree){setError('יש לסמן את תיבת האישור');return;}setBusy(true);setError('');try{await ctx.run(()=>api('selling/terms','POST',{version}),'תקנון הספקים אושר');}catch(e){setError((e as Error).message);}finally{setBusy(false);}};
 return <section className="mn-card sx-terms" role="region" aria-labelledby="sx-terms-t"><span className="sx-terms-ic" aria-hidden="true"><FileText size={22}/></span><div className="sx-terms-tx">
  <b id="sx-terms-t">תקנון הספקים פורסם, נשמח לאישורך</b>
  <small>התקנון נועד לעבודה תקינה, שקופה ומשותפת בינך לבין מגה לינקס: מה מתחייבים בפרסום, איך שומרים על הכתבות והקישורים ומתי מקבלים תשלום. <a href="/supplier-terms" target="_blank" rel="noopener">לקריאת התקנון המלא</a></small>
  <label className="sx-terms-ok"><input type="checkbox" checked={agree} onChange={e=>{setAgree(e.target.checked);if(e.target.checked)setError('');}} disabled={busy}/><span>אני מסכים/ה לתקנון הספקים ותנאי ההתקשרות של Mega Links, גרסה <bdi>{version}</bdi>, לרבות תנאי הפרסום, שמירת הכתבות והקישורים לשנה לפחות, התשלום, הקיזוז ואי־העקיפה. אני מוסמך/ת להתחייב בשם הספק.</span></label>
  {error&&<p className="sx-terms-err" role="alert">{error}</p>}
 </div><button type="button" className="xq-btn p" onClick={accept} disabled={busy}>{busy?'שומר…':'אישור התקנון'}</button></section>;
}
type Shared={ctx:Ctx;data:Row;sites:Site[];pending:Row[];pendingLoaded:boolean;thisMonth:string;siteForm:(title:string,site?:Site)=>void;openSite:(s:Site)=>string;updates:Update[];seen:number;markSeen:()=>void;managedOnly:boolean;exchange:boolean};

export default function SellerCenter({ctx,view}:{ctx:Ctx;view:string}){
 const rest=view.split('/').slice(2),section=rest[0]||'overview';
 const thisMonth=israelMonth();
 const state=useData('selling?'+new URLSearchParams({month:thisMonth}),ctx.revision,true,30000),data=state.data;
 const pendingState=useData('selling/articles?'+new URLSearchParams({filter:'pending',page:'1'}),ctx.revision,true,30000);
 const exState=useData('selling/exchanges',ctx.revision,true),exchange=!!exState.data?.exchange_account;
 const sites:Site[]=data?.sites||[],hasSites=sites.length>0;
 const [menu,setMenu]=useState(false);
 const full=!!data&&hasSites;
 useEffect(()=>{if(!full)return;const root=document.documentElement;root.classList.add('ag-full');return()=>root.classList.remove('ag-full');},[full]);
 useEffect(()=>{setMenu(false);},[view]);
 useEffect(()=>{if(!menu)return;const key=(e:KeyboardEvent)=>{if(e.key==='Escape')setMenu(false);};document.addEventListener('keydown',key);return()=>document.removeEventListener('keydown',key);},[menu]);
 const siteForm=(title:string,site?:Site)=>{const modal:Row={title,description:'פרטי האתר והפרסום',kind:'seller'};const register=(guard:(()=>boolean)|null)=>{modal.beforeClose=guard;};modal.render=(close:()=>void)=><SiteForm ctx={ctx} site={site} close={close} onDismissGuard={register} terms={termsDue(data)}/>;ctx.open(modal);};
 useEffect(()=>{if(section==='new'&&data){ctx.go(BASE);siteForm('הוספת אתר');}},[section,!!data]);// eslint-disable-line react-hooks/exhaustive-deps
 const seenKey='sx-seen-'+(ctx.user?.id||''),[seen,setSeen]=useState(0);
 useEffect(()=>{let v=0;try{v=Number(localStorage.getItem(seenKey)||0);}catch{}setSeen(v||Date.now()-7*86400000);},[seenKey]);
 const markSeen=()=>{const t=Date.now();setSeen(t);try{localStorage.setItem(seenKey,String(t));}catch{}};
 const pending:Row[]=pendingState.data?.articles||[];
 const updates=useMemo(()=>data?buildUpdates(data,pending,sites):[],[data,pendingState.data]);// eslint-disable-line react-hooks/exhaustive-deps
 if(state.error&&!data)return <section className="ag" dir="rtl"><p className="ag-alert" role="alert">{state.error}</p></section>;
 if(!data)return <section className="seller-space" dir="rtl"><div className="ag-skel" style={{height:160}}/></section>;
 if(!hasSites)return <section dir="rtl" className="standalone-customer-sites"><SellerWorkspace ctx={ctx}/></section>;
 const managedOnly=sites.every(s=>s.managed);
 const openSite=(s:Site)=>BASE+'/sites/'+encodeURIComponent(s.id);
 const hidden=new Set<string>([exchange?'payments':'exchanges',...(managedOnly?['payments','reports','requests','exchanges']:[])]);
 const key=TITLES[section]?section:'overview';
 const [title,TitleIcon,sub]=TITLES[key];
 const activeCount=sites.filter(s=>siteState(s).live).length;
 const waiting=pending.filter(r=>!r.cancel_pending&&!r.link_review).length;
 const reqPending=(data.requests||[]).filter((r:Row)=>r.status==='pending').length;
 const newUpdates=updates.filter(u=>u.at>seen&&u.tone).length;
 const counts:Record<string,[number,string?]>={sites:[sites.length],articles:[waiting,'#c2410c'],requests:[reqPending+newUpdates,'#c2410c']};
 const missingInvoice=(data.statements||[]).filter((s:Row)=>['awaiting_invoice','rejected'].includes(s.status)).length;
 const badge=key==='sites'?activeCount?<span className="xs-badge">{activeCount} פעילים</span>:null
  :key==='articles'?waiting?<span className="xs-badge xs-badge-o">{waiting===1?'אחת מחכה לך':waiting+' מחכות לך'}</span>:null
  :key==='payments'?missingInvoice?<span className="xs-badge xs-badge-o">{missingInvoice===1?'חשבונית אחת חסרה':missingInvoice+' חשבוניות חסרות'}</span>:null
  :key==='requests'?reqPending?<span className="xs-badge">{reqPending} בבדיקה</span>:null:null;
 const sh:Shared={ctx,data,sites,pending,pendingLoaded:!!pendingState.data,thisMonth,siteForm,openSite,updates,seen,markSeen,managedOnly,exchange};
 const who=ctx.user;
 return <div className={'ax sx'+(menu?' ax-menu':'')} dir="rtl">
  <aside className={'ax-side'+(menu?' open':'')} id="ax-side" aria-label="האתרים שלי">
   <div className="ax-brand"><img src="/brand/megalinks-logo-dark.png" alt="Mega Links" width={132} height={28}/><button type="button" className="ax-close" aria-label="סגירת התפריט" onClick={()=>setMenu(false)}><X size={20}/></button></div>
   <Link ctx={ctx} to="purchased" className="ax-home"><ArrowRight size={18} aria-hidden="true"/><span>חזרה לאזור האישי</span></Link>
   <SideNav ctx={ctx} current={key} hidden={hidden} counts={counts} onNew={()=>{setMenu(false);siteForm('הוספת אתר');}}/>
   <p className="ax-ver"><bdi>{who?.company||who?.name}</bdi>{who?.email&&<> · <bdi dir="ltr">{who.email}</bdi></>}</p>
  </aside>
  {menu&&<button type="button" className="ax-dim" aria-label="סגירת התפריט" onClick={()=>setMenu(false)}/>}
  <div className="ax-main">
   <header className="ax-top">
    <button type="button" className="ax-burger" aria-label="תפריט" aria-expanded={menu} aria-controls="ax-side" onClick={()=>setMenu(true)}><Menu size={22}/></button>
    <div className="ax-title"><span className="ax-title-ic" aria-hidden="true"><TitleIcon size={20}/></span><h1 id="ag-title">{title}</h1>{badge}</div>
    <Link ctx={ctx} to="purchased" className="ax-home-m"><ArrowRight size={17} aria-hidden="true"/><span>לאזור האישי</span></Link>
    <div className="ax-actions"><button type="button" className="ax-btn" onClick={()=>siteForm('הוספת אתר')}><Plus size={19}/>הוספת אתר</button></div>
   </header>
   <p className="ax-sub">{sub}</p>
   {termsDue(data)&&<TermsCard ctx={ctx} version={termsDue(data)}/>}
   <div className="ax-glow"><section className="ag ax-body" key={key+(key==='sites'&&rest[1]?'-site':'')} aria-labelledby="ag-title">
    {key==='overview'?<Overview sh={sh}/>
     :key==='sites'?(rest[1]?<SitePage sh={sh} siteId={decodeURIComponent(rest[1])} tab={rest[2]||''}/>:<SitesList sh={sh}/>)
     :key==='articles'?<ArticlesScreen sh={sh}/>
     :key==='reports'?<Reports sh={sh} tab={rest[1]==='year'?'year':'month'}/>
     :key==='payments'?<Payments sh={sh}/>
     :key==='exchanges'?<div className="mn"><SellerExchanges ctx={ctx} data={exState.data||{}}/></div>
     :key==='requests'?<Requests sh={sh} tab={rest[1]==='updates'?'upd':'req'}/>
     :key==='settings'?<SettingsScreen sh={sh}/>
     :<Help sh={sh}/>}
   </section></div>
  </div>
 </div>;
}

function SideNav({ctx,current,hidden,counts,onNew}:{ctx:Ctx;current:string;hidden:Set<string>;counts:Record<string,[number,string?]>;onNew:()=>void}){
 const ref=useRef<HTMLElement>(null),[pill,setPill]=useState<{y:number;h:number}|null>(null);
 useLayoutEffect(()=>{const nav=ref.current,on=nav?.querySelector<HTMLElement>('.ax-item.on');if(!nav||!on){setPill(null);return;}
  const place=()=>setPill({y:on.offsetTop,h:on.offsetHeight});place();const ro=new ResizeObserver(place);ro.observe(nav);return()=>ro.disconnect();},[current,hidden.size]);
 const count=(k:string)=>{const c=counts[k];return c&&c[0]?<i className="ax-count" style={c[1]?{color:c[1],fontWeight:800}:undefined}>{c[0]}</i>:null;};
 const item=(k:string,label:string,Icon:React.ElementType)=>k==='new'?<button key={k} type="button" className="ax-item" onClick={onNew}><Icon size={20} aria-hidden="true"/><span>{label}</span></button>
  :<Link key={k} ctx={ctx} to={k==='overview'?BASE:BASE+'/'+k} current={current===k} className={'ax-item'+(current===k?' on':'')}><Icon size={20} aria-hidden="true"/><span>{label}</span>{count(k)}</Link>;
 return <nav className="ax-nav" ref={ref} aria-label="תפריט האתרים שלי">
  {pill&&<span className="ax-ind" aria-hidden="true" style={{transform:`translateY(${pill.y}px)`,height:pill.h}}/>}
  {NAV.filter(([k])=>!hidden.has(k)).map(([k,l,I])=>item(k,l,I))}
  <div className="ax-sep"/>
  {item('settings','הגדרות',SettingsIcon)}
  {item('help','עזרה ושאלות נפוצות',CircleHelp)}
 </nav>;
}

// ---------- updates (derived from requests, statements, publications and link reviews) ----------
type Update={key:string;group:'sites'|'links'|'pay';at:number;title:React.ReactNode;site?:unknown;why?:string;tone?:'bad'|'warn';btn?:{label:string;primary?:boolean;to?:string;url?:string;run?:()=>void}};
function buildUpdates(data:Row,pending:Row[],sites:Site[]):Update[]{
 const out:Update[]=[],t=(v:unknown)=>{const n=new Date(String(v||'')).getTime();return Number.isFinite(n)?n:0;},recent=Date.now()-75*86400000;
 for(const r of (data.requests||[]) as Row[]){if(!['approved','rejected'].includes(r.status)||t(r.updated)<recent||r.kind==='payout')continue;const s=sites.find(x=>x.id===r.site_id),url=r.proposal?.url||s?.url,to=s?BASE+'/sites/'+encodeURIComponent(s.id):BASE+'/requests';
  if(r.status==='approved')out.push({key:'r'+r.id,group:'sites',at:t(r.updated),site:url,title:r.kind==='create'?'האתר אושר ומופיע בקטלוג':r.kind==='edit'?(r.old_fee!=null&&r.proposal?.unit_fee!=null&&r.old_fee!==r.proposal.unit_fee?<>המחיר עודכן ל־<bdi>{ils(r.proposal.unit_fee)}</bdi> לכתבה</>:'פרטי האתר עודכנו'):r.kind==='pause'?'האתר הושהה':r.kind==='resume'?'האתר חזר לקטלוג':r.kind==='remove'?'האתר הוסר מהקטלוג':r.kind==='cancel_article'?'ביטול הפרסום אושר':labels[r.kind]+': אושר',btn:{label:'לעמוד האתר',to}});
  else out.push({key:'r'+r.id,group:'sites',at:t(r.updated),site:url,tone:'bad',why:r.note||'',title:(labels[r.kind]||'הבקשה')+': לא אושרה',btn:{label:'לפרטי הבקשה',primary:true,to:BASE+'/requests'}});}
 for(const a of pending){if(a.link_review?.status==='rejected')out.push({key:'l'+a.id,group:'links',at:t(a.link_review.at||a.updated_at),site:a.site_url,tone:'bad',why:a.link_review.note||'',title:<>הקישור לא אושר: {a.title||'כתבה'}</>,btn:{label:'תיקון הקישור',primary:true,to:BASE+'/articles'}});}
 const pubs:Row[]=[...(data.publications||[]),...((data.statements||[]) as Row[]).flatMap(s=>s.publications||[])];
 for(const p of pubs.filter(p=>t(p.date)>=recent).sort((a,b)=>t(b.date)-t(a.date)).slice(0,6)){const s=sites.find(x=>x.name===p.site_name);out.push({key:'p'+p.id,group:'links',at:t(p.date),site:s?.url,title:<>הקישור אומת: {p.title||'כתבה'}</>,btn:p.url?{label:'לצפייה בכתבה',url:p.url}:undefined});}
 for(const s of (data.statements||[]) as Row[]){const at=t(s.updated||s.created||s.month+'-28');if(at<recent&&s.status!=='awaiting_invoice')continue;const n=(s.publications||[]).length;
  if(s.status==='awaiting_invoice')out.push({key:'s'+s.id,group:'pay',at,tone:'warn',why:'צריך להעלות חשבונית כדי לקבל תשלום',title:<>{monthName(s.month)} נסגר: {n} פרסומים, <bdi>{ils(s.net)}</bdi></>,btn:{label:'העלאת חשבונית',primary:true,to:BASE+'/payments'}});
  else if(s.status==='rejected')out.push({key:'s'+s.id,group:'pay',at,tone:'bad',why:s.review_note||'',title:<>החשבונית על {monthName(s.month)} לא אושרה</>,btn:{label:'העלאת חשבונית מתוקנת',primary:true,to:BASE+'/payments'}});
  else if(s.status==='approved')out.push({key:'s'+s.id,group:'pay',at,title:<>החשבונית על {monthName(s.month)} אושרה</>,btn:{label:'לפירוט התשלום',to:BASE+'/payments'}});
  else if(s.status==='paid')out.push({key:'s'+s.id,group:'pay',at,title:<>התשלום על {monthName(s.month)} הועבר: <bdi>{ils(s.total??s.net)}</bdi></>,btn:{label:'לפירוט התשלום',to:BASE+'/payments'}});}
 return out.sort((a,b)=>b.at-a.at);
}
function pickUpdates(all:Update[]){const out:Update[]=[];for(const g of ['sites','links','pay'] as const){const u=all.find(x=>x.group===g);if(u)out.push(u);}for(const u of all){if(out.length>=4)break;if(!out.includes(u))out.push(u);}return out.sort((a,b)=>b.at-a.at);}
const relDay=(at:number)=>{const d=daysSince(new Date(at).toISOString());return d===0?'היום':d===1?'אתמול':ddmm(new Date(at).toISOString());};
function UpdateBtn({ctx,btn,className}:{ctx:Ctx;btn:NonNullable<Update['btn']>;className:string}){
 if(btn.url)return <a href={btn.url} target="_blank" rel="noopener noreferrer" className={className}>{btn.label}</a>;
 if(btn.to)return <Link ctx={ctx} to={btn.to} className={className}>{btn.label}</Link>;
 return <button type="button" className={className} onClick={btn.run}>{btn.label}</button>;
}

// ---------- overview ----------
function Overview({sh}:{sh:Shared}){
 const {ctx,data,sites,pending,thisMonth,updates}=sh;
 const [field,setField]=useState<'net'|'count'>('net');
 const pubs:Row[]=data.publications||[],monthNet=pubs.reduce((n,r)=>n+(Number(r.unit_fee)||0),0);
 const active=sites.filter(s=>siteState(s).live).length,inReview=sites.filter(s=>siteState(s).pending).length,fix=sites.filter(s=>siteState(s).rejected).length;
 const open=pending.filter(r=>!r.cancel_pending&&!r.link_review),bySite=new Set(open.map(r=>r.website_id)).size;
 const statements:Row[]=data.statements||[];
 type Task={bg:string;fg:string;Icon:React.ElementType;t:React.ReactNode;s:React.ReactNode;btn:string;to:string;tag?:string};
 const tasks:Task[]=[];
 const later:Task[]=[];
 for(const r of [...open].sort((a,b)=>String(a.sent_at).localeCompare(String(b.sent_at)))){const d=daysSince(r.sent_at),late=d>=2;(late?tasks:later).push({bg:late?'#fff4e5':'#eef5ff',fg:late?'#b45309':'#1467cf',Icon:late?Clock:FileText,t:late?`כתבה מחכה לפרסום כבר ${d} ימים`:'כתבה חדשה מחכה לפרסום',s:<>{r.site_name} · {r.title||'כתבה'}</>,btn:'דיווח פרסום',to:BASE+'/articles',tag:late?'מתעכבת':undefined});}
 for(const r of pending.filter(r=>r.link_review?.status==='rejected'))tasks.push({bg:'#fdecec',fg:'#c2262e',Icon:Link2,t:'הקישור לא אושר',s:<>{r.title||'כתבה'} · {r.link_review.note||'צריך לשלוח קישור מתוקן'}</>,btn:'שליחת קישור מתוקן',to:BASE+'/articles'});
 for(const s of statements.filter(s=>['awaiting_invoice','rejected'].includes(s.status)))tasks.push({bg:'#eef5ff',fg:'#1467cf',Icon:Upload,t:s.status==='rejected'?`החשבונית על ${monthName(s.month)} לא אושרה`:`${monthName(s.month)} נסגר. צריך להעלות חשבונית`,s:<><bdi>{ils(s.net)}</bdi> לפני מע״מ · {(s.publications||[]).length} פרסומים</>,btn:s.status==='rejected'?'העלאת חשבונית מתוקנת':'העלאת חשבונית',to:BASE+'/payments'});
 for(const s of sites.filter(s=>siteState(s).rejected))tasks.push({bg:'#fdecec',fg:'#c2262e',Icon:RotateCcw,t:'האתר חזר אליך לתיקון',s:<><bdi dir="ltr">{host(s.url)}</bdi>{s.request?.note?' · הערת המנהל: '+s.request.note:''}</>,btn:'שליחת תיקון',to:BASE+'/requests'});
 tasks.push(...later);
 const shown=tasks.slice(0,3),more=tasks.length-shown.length;
 // 12 months: closed months from the statements, the current month from this month's publications.
 const months=Array.from({length:12},(_,i)=>shift(thisMonth,i-11));
 const chart=months.map(m=>{if(m===thisMonth)return {m,net:monthNet,count:pubs.length};const s=statements.find(x=>x.month===m);return {m,net:Number(s?.net||0),count:(s?.publications||[]).length};});
 const max=Math.max(1,...chart.map(c=>c[field]));
 const first=String(ctx.user?.name||'').trim().split(/\s+/)[0];
 const closeDay=new Date(Date.UTC(Number(thisMonth.slice(0,4)),Number(thisMonth.slice(5,7)),0)).getUTCDate(),next=shift(thisMonth,1),payBy='10.'+next.slice(5)+'.'+next.slice(0,4);
 return <div className="mn">
  <div className="mn-hello"><h2>שלום{first?<> <bdi>{first}</bdi></>:''}</h2><p>{open.length?<>יש <b>{open.length===1?'כתבה אחת':open.length+' כתבות'}</b> {open.length===1?'שמחכה':'שמחכות'} לפרסום.</>:'אין כרגע כתבות שמחכות לפרסום.'}</p></div>
  <div className="mn-kpis xs-k4">
   <Link ctx={ctx} to={BASE+'/reports'}><small>הכנסה ב{monthName(thisMonth)}</small><b><bdi>{ils(monthNet)}</bdi></b><em>לפני מע״מ · {pubs.length===1?'פרסום מאומת אחד':pubs.length+' פרסומים מאומתים'}</em></Link>
   <Link ctx={ctx} to={BASE+'/articles'}><small>ממתינות לפרסום</small><b style={open.length?{color:'#c2410c'}:undefined}>{open.length}</b><em>{open.length?(bySite===1?'באתר אחד':`ב־${bySite} אתרים`)+' · הגיעו במייל':'אין כתבות שממתינות'}</em></Link>
   <Link ctx={ctx} to={BASE+'/reports'}><small>פורסמו החודש</small><b>{pubs.length}</b><em>{pubs.length?<><bdi>{ils(Math.round(monthNet/pubs.length))}</bdi> בממוצע לכתבה</>:'עדיין אין פרסומים החודש'}</em></Link>
   <Link ctx={ctx} to={BASE+'/sites'}><small>אתרים פעילים</small><b>{active}<small className="xs-of">/{sites.length}</small></b><em>{inReview?(inReview===1?'אחד בבדיקת מנהל':inReview+' בבדיקת מנהל'):fix?(fix===1?'אחד צריך תיקון':fix+' צריכים תיקון'):'כל האתרים שלך'}</em></Link>
  </div>
  <div className="mn-grid">
   <section className="mn-card"><header><h3>מה מחכה לך</h3>{tasks.length>1&&<Link ctx={ctx} to={BASE+'/articles'}>לכל {tasks.length} המשימות<ChevronLeft size={15}/></Link>}</header>
    {shown.length?shown.map((t,i)=><div key={i} className="mn-task"><span className="mn-ic" style={{background:t.bg,color:t.fg}}><t.Icon size={20}/></span><span className="mn-t"><b>{t.t}{t.tag&&<> <em className="xs-tag">{t.tag}</em></>}</b><small>{t.s}</small></span><Link ctx={ctx} to={t.to} className="mn-go">{t.btn}</Link></div>)
     :<div className="ag-empty" style={{padding:'20px 8px'}}><Check size={26}/><p>הכול מטופל. אין כרגע משימות פתוחות.</p></div>}
    {more>0&&<p className="mn-more">ועוד {more} משימות</p>}
   </section>
   <section className="mn-card"><header><h3>עדכונים אחרונים</h3><Link ctx={ctx} to={BASE+'/requests/updates'}>לכל העדכונים<ChevronLeft size={15}/></Link></header>
    {updates.length?pickUpdates(updates).map(u=><div key={u.key} className="mn-pub"><span className="mn-ok"><Check size={15}/></span><span className="mn-t"><b>{u.title}</b><small>{u.site?<><bdi dir="ltr">{host(u.site)}</bdi> · </>:null}{relDay(u.at)}</small></span>{u.btn&&(u.btn.url?<a href={u.btn.url} target="_blank" rel="noopener noreferrer">{u.btn.label}<ChevronLeft size={15}/></a>:<Link ctx={ctx} to={u.btn.to||BASE+'/requests/updates'}>{u.btn.label}<ChevronLeft size={15}/></Link>)}</div>):<p className="ag-muted">עדיין אין עדכונים.</p>}
   </section>
  </div>
  {!sh.managedOnly&&<section className="mn-card s8 xs-pay"><div className="sd-pay"><div><h3>התשלום הבא</h3><p className="xs-p">על הפרסומים של {monthName(thisMonth)}</p></div><div className="sd-pay-amt"><strong><bdi>{ils(monthNet)}</bdi></strong><span>עד {payBy}</span></div>
   <ol className="sd-steps"><li data-s={pubs.length?'done':'now'}><span className="sd-n">{pubs.length?<Check size={20}/>:1}</span><b>פרסומים מאומתים</b><small>{pubs.length===1?'פרסום אחד':pubs.length+' פרסומים'}</small></li><li data-s={pubs.length?'now':undefined}><span className="sd-n">2</span><b>סגירת החודש</b><small>ב־{closeDay}.{thisMonth.slice(5)}</small></li><li><span className="sd-n">3</span><b>העלאת חשבונית</b><small>אחרי סגירת החודש</small></li><li><span className="sd-n">4</span><b>תשלום</b><small>עד {payBy.slice(0,5)}</small></li></ol></div></section>}
  <section className="mn-card mn-chart"><header><h3>הכנסות בשנה האחרונה</h3><span className="ax-seg" role="group" aria-label="מה להציג בגרף"><button type="button" className={field==='net'?'on':''} aria-pressed={field==='net'} onClick={()=>setField('net')}>הכנסה</button><button type="button" className={field==='count'?'on':''} aria-pressed={field==='count'} onClick={()=>setField('count')}>כתבות</button></span></header>
   <div className="mn-bars" role="img" aria-label="הכנסה לפי חודש, 12 חודשים">{chart.map((c,i)=><div key={c.m}><i>{c[field]?field==='net'?ils(c.net):c.count:''}</i><span className={i===11?'now':''} style={{height:Math.max(c[field]?4:0,Math.round(c[field]/max*120))}}/><small>{MONTH_SHORT[Number(c.m.slice(5))-1]}</small></div>)}</div>
  </section>
 </div>;
}

// ---------- sites ----------
function SiteActions({sh,site}:{sh:Shared;site:Site}){
 const {ctx}=sh,st=siteState(site),editable=!!site.website_id&&!site.managed&&!st.pending;
 const ask=(kind:string)=>ctx.open({title:labels[kind],description:'',kind:'seller',render:(close:()=>void)=><Action ctx={ctx} label="שליחת בקשה לאישור" submit={async f=>{await api('selling/sites','POST',{site_id:site.id,kind,reason:value(f,'reason')});close();}}><p>הבקשה תיבדק על ידי המנהל. האתר נשאר במצבו הקיים עד לאישור.</p><Field label="סיבת הבקשה"><Textarea className="resize-none" name="reason" maxLength={1500}/></Field></Action>});
 const items:[string,()=>void,boolean?][]=[['ניהול האתר',()=>ctx.go(sh.openSite(site))],['צפייה בכתבות',()=>ctx.go(sh.openSite(site)+'/articles')]];
 if(editable)items.push(['עריכת פרטים / מחיר',()=>sh.siteForm('עדכון פרטי אתר',site)]);
 if(editable)items.push(st.live?['בקשת השהיה',()=>ask('pause')]:['בקשת חידוש',()=>ask('resume')]);
 if(editable)items.push(['בקשת הסרה',()=>ask('remove'),true]);
 return <MoreMenu items={items}/>;
}
function MoreMenu({items}:{items:[string,()=>void,boolean?][]}){
 const [open,setOpen]=useState(false),ref=useRef<HTMLSpanElement>(null);
 useEffect(()=>{if(!open)return;const out=(e:Event)=>{if(ref.current&&!ref.current.contains(e.target as Node))setOpen(false);},key=(e:KeyboardEvent)=>{if(e.key==='Escape')setOpen(false);};document.addEventListener('pointerdown',out);document.addEventListener('keydown',key);return()=>{document.removeEventListener('pointerdown',out);document.removeEventListener('keydown',key);};},[open]);
 return <span className="ax-pop" ref={ref}><button type="button" className="xs-more" aria-label="פעולות נוספות" aria-expanded={open} onClick={()=>setOpen(!open)}><MoreHorizontal size={18}/></button>{open&&<span className="ax-pop-menu" role="menu">{items.map(([l,run,danger])=><button key={l} type="button" role="menuitem" style={danger?{color:'#c2262e'}:undefined} onClick={()=>{setOpen(false);run();}}>{l}</button>)}</span>}</span>;
}
const sitePubsOf=(data:Row,s:Site)=>[...(data.publications||[]),...((data.statements||[]) as Row[]).flatMap(x=>x.publications||[])].filter((r:Row)=>r.site_name&&r.site_name===s.name).sort((a:Row,b:Row)=>String(b.date).localeCompare(String(a.date)));
function SitesList({sh}:{sh:Shared}){
 const {ctx,data,sites,pending,thisMonth}=sh;
 const [q,setQ]=useState(''),[f,setF]=useState('all');
 const pubs:Row[]=data.publications||[];
 const groups:[string,string,(s:Site)=>boolean][]=[['all','הכול',()=>true],['live','פעילים',s=>siteState(s).live],['review','בבדיקה',s=>siteState(s).pending],['fix','נדרש תיקון',s=>siteState(s).rejected],['paused','מושהים',s=>siteState(s).paused]];
 const test=groups.find(g=>g[0]===f)?.[2]||(()=>true);
 const rows=sites.filter(s=>test(s)&&(!q||[s.name,s.url].some(v=>norm(v).includes(norm(q)))));
 const mPubs=(s:Site)=>pubs.filter(r=>r.site_name===s.name),wait=(s:Site)=>pending.filter(r=>r.website_id&&r.website_id===s.website_id&&!r.cancel_pending&&!r.link_review).length;
 const total=pubs.reduce((n,r)=>n+(Number(r.unit_fee)||0),0),live=sites.filter(s=>siteState(s).live).length;
 return <div className="mn"><section className="mn-card xs-tbl"><div className="xs-tools"><label className="ag-search"><Search size={18} aria-hidden="true"/><input type="search" placeholder="חיפוש לפי שם אתר או כתובת" aria-label="חיפוש אתר" value={q} onChange={e=>setQ(e.target.value)}/></label>
  <span className="ax-seg" role="group" aria-label="סינון אתרים">{groups.map(([k,l,t])=><button key={k} type="button" className={f===k?'on':''} aria-pressed={f===k} onClick={()=>setF(k)}>{l} ({sites.filter(t).length})</button>)}</span></div>
  <div className="xs-th" role="row"><span>אתר</span><span>מצב</span><span>מחיר לכתבה</span><span>ממתינות</span><span>פורסמו ב{monthName(thisMonth)}</span><span>הכנסה ב{monthName(thisMonth)}</span><span/></div>
  {rows.map(s=>{const st=siteState(s),w=wait(s),mp=mPubs(s),inc=mp.reduce((n,r)=>n+(Number(r.unit_fee)||0),0),fee=siteFee(s);return <div key={s.id} className="xs-tr" role="row">
   <span className="xs-site"><SiteAv site={s} size={40}/><span><b>{s.name||host(s.url)}</b><UrlFull url={s.url}/></span></span>
   <span><Chip t={st.tone}>{st.label}</Chip></span><span className="xs-num">{fee!=null?ils(fee):'—'}</span>
   <span className="xs-num">{w?<em className="xs-wait">{w}</em>:<i className="xs-dim">0</i>}</span><span className="xs-num">{mp.length}</span><span className="xs-num"><b>{st.rejected||st.pending?'—':ils(inc)}</b></span>
   <span className="xs-act">{st.rejected&&!s.managed?<button type="button" className="mn-go" onClick={()=>sh.siteForm('בקשה מתוקנת',{...s,...s.request?.proposal,unit_fee:s.request?.proposal?.unit_fee})}>שליחת תיקון</button>:<Link ctx={ctx} to={sh.openSite(s)} className="xs-open">ניהול האתר<ChevronLeft size={15}/></Link>}<SiteActions sh={sh} site={s}/></span></div>;})}
  {!rows.length&&<p className="ag-muted" style={{padding:'18px'}}>לא נמצאו אתרים.</p>}
  <div className="xs-tf"><span>{sites.length===1?'אתר אחד':sites.length+' אתרים'} · {live} פעילים בקטלוג</span><span>סה״כ ב{monthName(thisMonth)}: <b>{pubs.length} פרסומים · {ils(total)}</b> לפני מע״מ</span></div></section>
  <p className="xs-note"><Info size={16}/> שינוי פרטים, מחיר, השהיה או הסרה עוברים לאישור מנהל. הזמנות קיימות נשארות במחיר הקודם.</p></div>;
}

function SitePage({sh,siteId,tab}:{sh:Shared;siteId:string;tab:string}){
 const {ctx,sites,pending}=sh;
 const [q,setQ]=useState(''),[f,setF]=useState<'all'|'live'>('all');
 const site=sites.find(s=>s.id===siteId);
 const rows=sites.filter(s=>(f==='all'||siteState(s).live)&&(!q||[s.name,s.url].some(v=>norm(v).includes(norm(q)))));
 const wait=(s:Site)=>pending.filter(r=>r.website_id&&r.website_id===s.website_id&&!r.cancel_pending&&!r.link_review).length;
 return <div className="ag-split ax-split" data-open="true">
  <section className="ag-card ag-list" aria-label="האתרים שלי">
   <div className="ag-list-top"><label className="ag-search"><Search size={17} aria-hidden="true"/><input type="search" placeholder="חיפוש לפי שם אתר או כתובת" aria-label="חיפוש אתר" value={q} onChange={e=>setQ(e.target.value)}/></label></div>
   <div className="ag-seg" role="group" aria-label="סינון אתרים">{([['all','הכול',sites.length],['live','פעילים',sites.filter(s=>siteState(s).live).length]] as const).map(([k,l,n])=><button key={k} type="button" aria-pressed={f===k} onClick={()=>setF(k)}>{l} (<bdi>{n}</bdi>)</button>)}</div>
   <div className="ag-list-items" role="list">{rows.map(s=>{const w=wait(s),st=siteState(s);return <div role="listitem" key={s.id}><Link ctx={ctx} to={sh.openSite(s)} current={s.id===siteId} className={'ag-cust'+(s.id===siteId?' on':'')}><SiteAv site={s}/><span className="t"><b>{s.name||host(s.url)}</b><small dir="ltr" style={{textAlign:'right'}}>{host(s.url)}</small></span>{w?<span className="ag-pending ls-wait">{w} ממתינות</span>:st.rejected?<span className="ag-pending xs-fixtag">נדרש תיקון</span>:null}</Link></div>;})}</div>
  </section>
  <section className="ag-card ag-main" aria-live="polite">
   {site?<SiteScreen key={site.id} sh={sh} site={site} tab={tab}/>:<div className="ag-empty"><Globe size={30}/><h3>האתר לא נמצא</h3><p>בחרו אתר מהרשימה.</p></div>}
  </section>
 </div>;
}
function SiteScreen({sh,site,tab}:{sh:Shared;site:Site;tab:string}){
 const {ctx,data,pending,thisMonth}=sh,st=siteState(site),fee=siteFee(site),base=sh.openSite(site);
 const current=tab==='articles'||tab==='details'?tab:'overview';
 const all=sitePubsOf(data,site),month=all.filter((r:Row)=>String(r.date||'').slice(0,7)===thisMonth||(data.publications||[]).some((p:Row)=>p.id===r.id));
 const monthSum=month.reduce((n:number,r:Row)=>n+(Number(r.unit_fee)||0),0),total=all.reduce((n:number,r:Row)=>n+(Number(r.unit_fee)||0),0);
 const mine=pending.filter(r=>r.website_id&&r.website_id===site.website_id),open=mine.filter(r=>!r.cancel_pending&&!r.link_review),late=open.filter(r=>daysSince(r.sent_at)>=2).length;
 const since=(data.requests||[]).filter((r:Row)=>r.site_id===site.id&&r.kind==='create').map((r:Row)=>r.created).sort()[0];
 const editable=!!site.website_id&&!site.managed&&!st.pending;
 return <>
  <Link ctx={ctx} to={BASE+'/sites'} className="tx-back-list"><ArrowRight size={16}/>כל האתרים</Link>
  <div className="tx-head"><SiteAv site={site} size={48}/><div className="tx-id"><h2>{site.name||host(site.url)} <Chip t={st.tone}>{st.label}</Chip></h2><p><UrlFull url={site.url}/>{since&&<> · <bdi>באתר מאז {fmt(since,{month:'2-digit',year:'numeric'})}</bdi></>}</p></div>
   <div className="tx-acts">{editable?<button type="button" className="tx-btn" onClick={()=>sh.siteForm('עדכון פרטי אתר',site)}><Pencil size={18}/>עריכת פרטים</button>:st.rejected&&!site.managed?<button type="button" className="tx-btn" onClick={()=>sh.siteForm('בקשה מתוקנת',{...site,...site.request?.proposal,unit_fee:site.request?.proposal?.unit_fee})}><Send size={18}/>שליחת תיקון</button>:null}{href(site.url)&&<a href={href(site.url)} target="_blank" rel="noopener noreferrer" className="tx-btn ghost"><ExternalLink size={18}/><span>לאתר</span></a>}</div></div>
  <div className="tx-strip">
   <div className="tx-s"><small>הכנסה מהאתר ב{monthName(thisMonth)}</small><b><bdi>{ils(monthSum)}</bdi></b><em>{month.length?<>{month.length} פרסומים × <bdi>{fee!=null?ils(fee):'—'}</bdi> לכתבה</>:'עדיין אין פרסומים החודש'}</em></div>
   <div className="tx-s"><small>פורסמו מאז ההצטרפות</small><b>{all.length}</b><em>סה״כ <bdi>{ils(total)}</bdi></em></div>
   <button type="button" className="tx-s tx-unused" onClick={()=>ctx.go(base+'/articles')}><FileText size={20} aria-hidden="true"/><span><b>{open.length?(open.length===1?'כתבה אחת מחכה לך':open.length+' כתבות מחכות לך'):'אין כתבות שמחכות'}</b><em>{late?(late===1?'אחת מתעכבת · ':late+' מתעכבות · '):''}ללשונית כתבות</em></span><ChevronLeft size={16} aria-hidden="true"/></button>
  </div>
  <div className="tx-tabs" role="tablist" aria-label={'האתר '+(site.name||'')}>{([['overview','סקירה'],['articles','כתבות'],['details','פרטים והגדרות']] as const).map(([k,l])=><button key={k} type="button" role="tab" aria-selected={current===k} className={current===k?'on':''} onClick={()=>ctx.go(k==='overview'?base:base+'/'+k)}>{l}{k==='articles'&&mine.length>0&&<i>{mine.length}</i>}</button>)}</div>
  <div role="tabpanel" className="tx-pane">
   {current==='articles'?<ArticleRows sh={sh} site={site}/>:current==='details'?<SiteDetails sh={sh} site={site}/>
    :<div className="xs-ov"><section className="mn-card"><header><h3>מחכה לך באתר הזה</h3><Link ctx={ctx} to={base+'/articles'}>ללשונית כתבות<ChevronLeft size={15}/></Link></header>
      {mine.length?mine.slice(0,4).map(r=>{const d=daysSince(r.sent_at),rej=r.link_review?.status==='rejected',rev=r.link_review?.status==='pending',lt=d>=2&&!rej&&!rev;return <div key={r.id} className="mn-task"><span className="mn-ic" style={{background:rej?'#fdecec':lt?'#fff4e5':'#eef5ff',color:rej?'#c2262e':lt?'#b45309':'#1467cf'}}><FileText size={20}/></span><span className="mn-t"><b>{r.title||'כתבה'}{lt&&<> <em className="xs-tag">מתעכבת</em></>}</b><small>{rej?<>הקישור לא אושר: {r.link_review.note||'צריך לשלוח קישור מתוקן'}</>:rev?'הקישור בבדיקת מנהל':<>נשלחה למייל ב־{day(r.sent_at)} · {waitText(d)}{r.unit_fee!=null&&<> · <bdi>{ils(r.unit_fee)}</bdi></>}</>}</small></span>{!rev&&<Link ctx={ctx} to={base+'/articles'} className="mn-go">{rej?'שליחת קישור מתוקן':'דיווח פרסום'}</Link>}</div>;})
       :<p className="ag-muted">אין כרגע כתבות שמחכות באתר הזה.</p>}</section>
     <section className="mn-card"><header><h3>פורסמו לאחרונה</h3><Link ctx={ctx} to={base+'/articles'}>לכל הכתבות של האתר<ChevronLeft size={15}/></Link></header>
      {all.length?all.slice(0,3).map((r:Row)=><div key={r.id} className="mn-pub"><span className="mn-ok"><Check size={15}/></span><span className="mn-t"><b>{r.title||'כתבה'}</b><small>פורסמה {day(r.date)} · אומתה{r.unit_fee!=null&&<> · <bdi>{ils(r.unit_fee)}</bdi></>}</small></span>{r.url&&<a href={r.url} target="_blank" rel="noopener noreferrer">לכתבה<ExternalLink size={14}/></a>}</div>):<p className="ag-muted">עדיין אין פרסומים באתר הזה.</p>}</section></div>}
  </div>
 </>;
}
function SiteDetails({sh,site}:{sh:Shared;site:Site}){
 const {ctx,data}=sh,st=siteState(site),fee=siteFee(site),editable=!!site.website_id&&!site.managed&&!st.pending;
 const ask=(kind:string)=>ctx.open({title:labels[kind],description:'',kind:'seller',render:(close:()=>void)=><Action ctx={ctx} label="שליחת בקשה לאישור" submit={async f=>{await api('selling/sites','POST',{site_id:site.id,kind,reason:value(f,'reason')});close();}}><p>הבקשה תיבדק על ידי המנהל. האתר נשאר במצבו הקיים עד לאישור.</p><Field label="סיבת הבקשה"><Textarea className="resize-none" name="reason" maxLength={1500}/></Field></Action>});
 const history=(data.requests||[]).filter((r:Row)=>r.site_id===site.id&&r.kind!=='cancel_article');
 const reqTitle=(r:Row)=>r.kind==='edit'&&r.old_fee!=null&&r.proposal?.unit_fee!=null&&r.old_fee!==r.proposal.unit_fee?<>שינוי מחיר: <bdi>{ils(r.old_fee)}</bdi> ← <bdi>{ils(r.proposal.unit_fee)}</bdi></>:labels[r.kind]||r.kind;
 return <div className="xs-set"><section className="mn-card"><header><h3>פרטי האתר והפרסום</h3>{editable&&<button type="button" className="tx-btn" onClick={()=>sh.siteForm('עדכון פרטי אתר',site)}><Pencil size={18}/>עריכה</button>}</header>
  {([['כתובת האתר',<UrlFull key="u" url={site.url}/>],['מחיר לכתבה',fee!=null?<><b>{ils(fee)}</b> לפני מע״מ</>:'—'],['מייל לקבלת כתבות',site.delivery_email?<bdi dir="ltr">{site.delivery_email}</bdi>:'—'],['הנחיות לכותבים',site.instructions||'ללא הנחיות'],['כתבה לדוגמה',site.example_url?<a className="xs-url" href={href(site.example_url)} target="_blank" rel="noopener noreferrer">צפייה בכתבה</a>:'לא צורפה'],['תמונת האתר',<SiteAv key="a" site={site} size={30}/>]] as [string,React.ReactNode][]).map(([k,v])=><div key={k} className="xs-kv"><span>{k}</span><span>{v}</span></div>)}
  <p className="xs-note"><Info size={16}/> {site.managed?'את פרטי האתר הזה מנהל מנהל המערכת. לשינוי, פנו לתמיכה.':'שינוי פרטים או מחיר עובר לאישור מנהל. הזמנות קיימות נשארות במחיר הקודם.'}</p></section>
  <div className="xs-col"><section className="mn-card"><header><h3>זמינות בקטלוג</h3></header><div className="xs-kv"><span>מצב</span><span><Chip t={st.tone}>{st.label}</Chip></span></div>
   {editable&&<div className="xs-avail">{st.live?<button type="button" className="xs-ghostbtn" onClick={()=>ask('pause')}>בקשת השהיה</button>:<button type="button" className="xs-ghostbtn" onClick={()=>ask('resume')}>בקשת חידוש</button>}<button type="button" className="xs-ghostbtn danger" onClick={()=>ask('remove')}>בקשת הסרה</button></div>}</section>
   {!site.managed&&<section className="mn-card"><header><h3>היסטוריית בקשות</h3></header>{history.length?history.map((r:Row)=><div key={r.id} className="xs-req"><span><b>{reqTitle(r)}</b><small>{day(r.created)}</small></span><Chip t={r.status==='approved'?'ok':r.status==='pending'?'wait':r.status==='rejected'?'fix':'rev'}>{r.status==='approved'?'אושר':r.status==='pending'?'בבדיקה':r.status==='rejected'?'נדחה':'בוטל'}</Chip></div>):<p className="ag-muted">אין בקשות.</p>}</section>}</div></div>;
}

// ---------- articles ----------
type ArtRow=Row;
function artState(r:ArtRow){if(r.status==='published')return {t:'ok',l:'אומתה'};if(r.cancel_pending)return {t:'rev',l:'ממתינה לבדיקת ביטול'};if(r.link_review?.status==='rejected')return {t:'fix',l:'קישור לא אושר'};if(r.link_review?.status==='pending')return {t:'rev',l:'קישור בבדיקה'};return daysSince(r.sent_at)>=2?{t:'late',l:'מתעכבת'}:{t:'wait',l:'ממתינה לפרסום'};}
function useArticles(ctx:Ctx,filter:string,site:string,month:string){
 const [page,setPage]=useState(1);useEffect(()=>setPage(1),[filter,site,month]);
 const qs=new URLSearchParams({filter,page:String(page)});if(site)qs.set('site',site);if(filter==='published'&&month)qs.set('month',month);
 const st=useData('selling/articles?'+qs,ctx.revision,true,30000);return {st,page,setPage};
}
function ArticlesScreen({sh}:{sh:Shared}){
 const {sites,thisMonth}=sh;
 const [filter,setFilter]=useState<'pending'|'published'>('pending'),[site,setSite]=useState(''),[month,setMonth]=useState(thisMonth),[q,setQ]=useState('');
 const {st,page,setPage}=useArticles(sh.ctx,filter,site,month);
 const pc=useData('selling/articles?'+new URLSearchParams({filter:'published',page:'1'}),sh.ctx.revision,true);
 const rows:ArtRow[]=st.data?.articles||[],shown=rows.filter(r=>!q||[r.title,r.site_name,r.site_url].some(v=>norm(v).includes(norm(q))));
 const pendCount=sh.pendingLoaded?sh.pending.length:null,pubCount=pc.data?.total??null;
 const months=Array.from({length:12},(_,i)=>shift(thisMonth,-i));
 let foot:React.ReactNode=null;
 if(filter==='pending'){const w=rows.filter(r=>artState(r).t==='wait'||artState(r).t==='late').length,fx=rows.filter(r=>artState(r).t==='fix').length,rv=rows.filter(r=>r.link_review?.status==='pending').length,val=rows.filter(r=>artState(r).t==='wait'||artState(r).t==='late').reduce((n,r)=>n+(Number(r.unit_fee)||0),0);
  foot=<><span>{rows.length} כתבות: {[w&&`${w} מחכות לפרסום`,fx&&`${fx} צריכות קישור מתוקן`,rv&&`${rv} קישור בבדיקת מנהל`].filter(Boolean).join(', ')||'אין כתבות פתוחות'}</span>{val>0&&<span>שווי הכתבות שמחכות: <b>{ils(val)}</b> לפני מע״מ</span>}</>;}
 else{const sum=rows.reduce((n,r)=>n+(Number(r.unit_fee)||0),0);foot=<><span>{st.data?.total??rows.length} כתבות פורסמו ב{monthName(month)}</span><span>סה״כ: <b>{ils(sum)}</b> לפני מע״מ</span></>;}
 return <div className="mn"><section className="mn-card xs-tbl"><div className="xs-tools">
   <span className="ax-seg" role="group" aria-label="מצב פרסום"><button type="button" className={filter==='pending'?'on':''} aria-pressed={filter==='pending'} onClick={()=>setFilter('pending')}><span>ממתינות לפרסום{pendCount!=null&&<> (<bdi>{pendCount}</bdi>)</>}</span></button><button type="button" className={filter==='published'?'on':''} aria-pressed={filter==='published'} onClick={()=>setFilter('published')}><span>פורסמו{pubCount!=null&&<> (<bdi>{pubCount}</bdi>)</>}</span></button></span>
   <label className="ax-select"><small>אתר</small><select value={site} onChange={e=>setSite(e.target.value)}><option value="">כל האתרים</option>{sites.filter(s=>s.website_id).map(s=><option key={s.id} value={s.website_id}>{host(s.url)||s.name}</option>)}</select></label>
   {filter==='published'&&<label className="ax-select"><small>חודש</small><select value={month} onChange={e=>setMonth(e.target.value)}>{months.map(m=><option key={m} value={m}>{monthLabel(m)}</option>)}</select></label>}
   <label className="ag-search"><Search size={18} aria-hidden="true"/><input type="search" placeholder="חיפוש לפי כותרת או אתר" aria-label="חיפוש כתבה" value={q} onChange={e=>setQ(e.target.value)}/></label></div>
  {st.error&&<p className="ag-alert" role="alert">{st.error}</p>}
  <div className="xs-arts xs-flat">{!st.data?<div className="ag-skel" style={{height:120,margin:16}}/>:shown.length?shown.map(r=><ArticleRow key={r.id} sh={sh} r={r} withSite/>):<p className="ag-muted" style={{padding:18}}>{q?'לא נמצאו כתבות.':filter==='pending'?'אין כתבות שממתינות לפרסום.':'אין כתבות שפורסמו בחודש הזה.'}</p>}</div>
  <div className="xs-tf">{foot}</div>
  {st.data?.pages>1&&<Pager page={page} pages={st.data.pages} setPage={setPage}/>}</section></div>;
}
function Pager({page,pages,setPage}:{page:number;pages:number;setPage:(n:number)=>void}){return <nav className="xs-tf" aria-label="עמודים"><button type="button" className="xs-ghostbtn" disabled={page<=1} onClick={()=>setPage(page-1)}>הקודם</button><span>עמוד {page} מתוך {pages}</span><button type="button" className="xs-ghostbtn" disabled={page>=pages} onClick={()=>setPage(page+1)}>הבא</button></nav>;}
function ArticleRows({sh,site}:{sh:Shared;site:Site}){
 const {thisMonth}=sh,[filter,setFilter]=useState<'pending'|'published'>('pending'),[month,setMonth]=useState(thisMonth);
 const {st,page,setPage}=useArticles(sh.ctx,filter,site.website_id||'-',month);
 const rows:ArtRow[]=st.data?.articles||[],months=Array.from({length:12},(_,i)=>shift(thisMonth,-i));
 const allPub=sitePubsOf(sh.data,site).length,pend=sh.pending.filter(r=>r.website_id===site.website_id).length;
 const sum=rows.reduce((n,r)=>n+(Number(r.unit_fee)||0),0);
 return <><p className="pb-lead">הכתבות של {site.name||host(site.url)} בלבד. הכתבה והתמונות מגיעות גם למייל, ואפשר לצפות ולהוריד אותן גם מכאן.</p>
  <div className="tx-filters"><span className="ax-seg" role="group"><button type="button" className={filter==='pending'?'on':''} onClick={()=>setFilter('pending')}><span>ממתינות לפרסום (<bdi>{pend}</bdi>)</span></button><button type="button" className={filter==='published'?'on':''} onClick={()=>setFilter('published')}><span>פורסמו (<bdi>{allPub}</bdi>)</span></button></span>
   {filter==='published'&&<label className="ax-select"><small>חודש</small><select value={month} onChange={e=>setMonth(e.target.value)}>{months.map(m=><option key={m} value={m}>{monthLabel(m)}</option>)}</select></label>}<span className="grow"/></div>
  <div className="xs-arts">{!st.data?<div className="ag-skel" style={{height:100}}/>:rows.length?rows.map(r=><ArticleRow key={r.id} sh={sh} r={r}/>):<p className="ag-muted">{filter==='pending'?'אין כתבות שממתינות לפרסום באתר הזה.':'אין כתבות שפורסמו בחודש הזה.'}</p>}</div>
  <div className="xs-tf">{filter==='published'?<><span>{rows.length} כתבות פורסמו ב{monthName(month)}</span><span>סה״כ: <b>{ils(sum)}</b> לפני מע״מ</span></>:<span>{rows.length} כתבות</span>}</div>
  {st.data?.pages>1&&<Pager page={page} pages={st.data.pages} setPage={setPage}/>}</>;
}
function ArticleRow({sh,r,withSite}:{sh:Shared;r:ArtRow;withSite?:boolean}){
 const {ctx}=sh,s=artState(r),site=sh.sites.find(x=>x.website_id&&x.website_id===r.website_id);
 const [viewing,setViewing]=useState(false),[reporting,setReporting]=useState(false);
 const published=r.status==='published',d=daysSince(r.sent_at);
 const cancel=()=>ctx.open({title:'יש בעיה בכתבה?',description:'',kind:'seller',render:(close:()=>void)=><Action ctx={ctx} label="שליחת בקשה לאישור" submit={async f=>{await api('selling/sites','POST',{kind:'cancel_article',article_id:r.article_id,reason:value(f,'reason')});close();}}><p>כתבו מה לא מתאים: בקשת תיקונים או ביטול הפרסום. אנחנו מטפלים מול הלקוח ומעדכנים אתכם. עד ההחלטה, הכתבה נשארת ממתינה לפרסום.</p><Field label="מה לא מתאים בכתבה"><Textarea className="resize-none" name="reason" maxLength={1500}/></Field></Action>});
 const iconBg=published?['#e9f8ef','#15803d']:s.t==='fix'?['#fdecec','#c2262e']:s.t==='late'?['#fff4e5','#b45309']:['#eef5ff','#1467cf'];
 const pubPath=published&&r.published_url?String(r.published_url):'';
 const meta=published?<>פורסמה {day(r.published_at||r.updated_at)}{pubPath&&<> · <UrlFull url={pubPath}/></>}</>
  :r.link_review?<>דיווחת קישור ב־{day(r.link_review.at||r.updated_at)}{r.link_review.status==='pending'&&r.link_review.url&&<> · <UrlFull url={r.link_review.url}/></>}</>
  :<>נשלחה למייל ב־{day(r.sent_at)} · {d>=2?<b className="xs-late">{waitText(d)}</b>:waitText(d)}</>;
 const canReport=!published&&!r.cancel_pending&&r.link_review?.status!=='pending';
 return <div className="xs-ar">{withSite&&site?<SiteAv site={site} size={40}/>:<span className="mn-ic" style={{background:iconBg[0],color:iconBg[1]}}>{published?<Check size={18}/>:r.link_review?.status==='pending'?<Clock size={18}/>:<FileText size={18}/>}</span>}
  <span className="mn-t"><b>{r.title||'כתבה ללא כותרת'}</b><small>{withSite&&<><span className="xs-sitel">{r.site_name} · <UrlFull url={r.site_url||site?.url}/></span> · </>}{meta}</small>{s.t==='fix'&&<small className="xs-rej">הקישור לא אושר: {r.link_review?.note||'הכתבה לא נמצאה בכתובת ששלחת'}</small>}
   <span className="xs-line"><Chip t={s.t}>{s.l}</Chip>{r.unit_fee!=null&&<b className="xs-amt"><bdi>{ils(r.unit_fee)}</bdi></b>}</span></span>
  <span className="xs-act">{published?(r.published_url&&<a href={href(r.published_url)} target="_blank" rel="noopener noreferrer" className="xs-open"><ExternalLink size={14}/>לכתבה</a>)
   :<><button type="button" className="xs-open" onClick={()=>setViewing(true)}><Eye size={15}/>צפייה בכתבה</button>{canReport&&<button type="button" className="mn-go" onClick={()=>setReporting(true)}>{s.t==='fix'?'שליחת קישור מתוקן':'דיווח פרסום'}</button>}{canReport&&r.article_id&&<MoreMenu items={[['יש בעיה בכתבה? (תיקונים או ביטול)',cancel]]}/>}</>}</span>
  {viewing&&<ArticleDrawer sh={sh} r={r} close={()=>setViewing(false)} onReport={canReport?()=>{setViewing(false);setReporting(true);}:undefined} onProblem={canReport&&r.article_id?()=>{setViewing(false);cancel();}:undefined}/>}
  {reporting&&<Dialog title="דיווח פרסום" sub={<>{r.title||'כתבה'} · {r.site_name}</>} close={()=>setReporting(false)}><ReportPublication ctx={ctx} row={r} onCancel={()=>setReporting(false)} onSaved={()=>{setReporting(false);ctx.refresh();}}/></Dialog>}
 </div>;
}
function useEscape(close:()=>void){useEffect(()=>{const key=(e:KeyboardEvent)=>{if(e.key==='Escape')close();};document.addEventListener('keydown',key);const body=document.body,before=body.style.overflow;body.style.overflow='hidden';return()=>{document.removeEventListener('keydown',key);body.style.overflow=before;};},[close]);}
function Dialog({title,sub,close,children,footer}:{title:React.ReactNode;sub?:React.ReactNode;close:()=>void;children:React.ReactNode;footer?:React.ReactNode}){
 useEscape(close);
 return <><div className="xs-scrim" onClick={close}/><div className="xp-dlg" role="dialog" aria-modal="true" aria-label={typeof title==='string'?title:undefined}><header><div><h2>{title}</h2>{sub&&<small>{sub}</small>}</div><button type="button" className="xs-x" aria-label="סגירה" onClick={close}><X size={20}/></button></header><div className="xp-body">{children}</div>{footer&&<footer>{footer}</footer>}</div></>;
}
function ArticleDrawer({sh,r,close,onReport,onProblem}:{sh:Shared;r:ArtRow;close:()=>void;onReport?:()=>void;onProblem?:()=>void}){
 useEscape(close);
 const st=useData('supplier-inbox/'+encodeURIComponent(r.id),sh.ctx.revision),a=st.data?.article;
 const base='/api/supplier-inbox/'+encodeURIComponent(r.id);
 return <><div className="xs-scrim" onClick={close}/><aside className="xs-drawer" role="dialog" aria-modal="true" aria-label="צפייה בכתבה"><header><div><small>{r.site_name} · נשלחה למייל ב־{day(r.sent_at)}</small><h2>{r.title||'כתבה'}</h2></div><button type="button" className="xs-x" aria-label="סגירה" onClick={close}><X size={20}/></button></header>
  {st.error&&<p className="ag-alert" role="alert">{st.error}</p>}
  {!a?!st.error&&<div className="ag-skel" style={{height:240,margin:20}}/>:<>
   <div className="xs-files"><a href={base+'?asset=word'} className="xs-file" download><FileText size={20}/><span><b>הכתבה כקובץ Word</b><small>DOCX</small></span><Download size={18}/></a>
    {a.image_id&&<a href={base+'?image=1'} className="xs-file" download><ImageIcon size={20}/><span><b>תמונה ראשית</b><small>{a.image_credit?'קרדיט: '+a.image_credit:'תמונה'}</small></span><Download size={18}/></a>}
    {a.secondary_image_id&&<a href={base+'?image=1&secondary=1'} className="xs-file" download><ImageIcon size={20}/><span><b>תמונה נוספת</b><small>{a.secondary_image_credit?'קרדיט: '+a.secondary_image_credit:'תמונה'}</small></span><Download size={18}/></a>}</div>
   {(a.client_notes||a.image_credit)&&<div className="xs-guide"><b>הנחיות פרסום</b><ul>{a.client_notes&&<li style={{whiteSpace:'pre-wrap'}}>{a.client_notes}</li>}{a.image_credit&&<li>קרדיט תמונה: {a.image_credit}</li>}<li>כל הקישורים בכתבה dofollow, בלי שינוי</li></ul></div>}
   <article className="xs-read">{a.image_id&&<img className="xs-hero" src={base+'?image=1'} alt=""/>}<div className="rich-body" dangerouslySetInnerHTML={{__html:a.content||''}}/></article></>}
  <footer>{onProblem&&<button type="button" className="xs-ghostbtn" onClick={onProblem}><MoreHorizontal size={16}/> בקשת תיקונים או ביטול</button>}{onReport&&<button type="button" className="mn-go" onClick={onReport}><Link2 size={16}/> דיווח פרסום</button>}</footer></aside></>;
}

// ---------- reports ----------
function Reports({sh,tab}:{sh:Shared;tab:'month'|'year'}){
 const {ctx}=sh;
 return <div className="r2"><div className="r3-tabs" role="tablist">
  <Link ctx={ctx} to={BASE+'/reports'} className={tab==='month'?'on b':''}><span className="ic b"><CalendarDays size={20}/></span><span><b>דוח חודשי</b><small>כל מה שפורסם בחודש אחד, כתבה אחר כתבה</small></span></Link>
  <Link ctx={ctx} to={BASE+'/reports/year'} className={tab==='year'?'on g':''}><span className="ic g"><ChartColumn size={20}/></span><span><b>סיכום שנתי</b><small>הכנסות לפי חודש ולפי אתר, לכל השנה</small></span></Link></div>
  <section className="r3-exp">{tab==='month'?<MonthReport sh={sh}/>:<YearReport sh={sh}/>}</section></div>;
}
const siteOfPub=(sites:Site[],p:Row)=>sites.find(s=>s.name===p.site_name);
function MonthReport({sh}:{sh:Shared}){
 const {ctx,sites,thisMonth}=sh,[month,setMonth]=useState(thisMonth),[site,setSite]=useState('');
 const st=useData('selling?'+new URLSearchParams({month}),ctx.revision,month!==thisMonth),d=month===thisMonth?sh.data:st.data;
 const months=Array.from({length:24},(_,i)=>shift(thisMonth,-i));
 const all:Row[]=(d?.statements||[]).find((s:Row)=>s.month===month)?.publications||d?.publications||[];
 const rows=all.filter(p=>!site||p.site_name===site).sort((a,b)=>String(b.date).localeCompare(String(a.date)));
 const sum=rows.reduce((n,r)=>n+(Number(r.unit_fee)||0),0),cnt:Record<string,number>={};rows.forEach(r=>{cnt[r.site_name]=(cnt[r.site_name]||0)+1;});
 const top=Object.entries(cnt).sort((a,b)=>b[1]-a[1])[0];
 const lines=()=>[['תאריך פרסום','אתר','כתובת האתר','כתבה','קישור לכתבה','סכום לפני מע״מ'],...rows.map(r=>[day(r.date),r.site_name,host(siteOfPub(sites,r)?.url),r.title,r.url||'',(Number(r.unit_fee)||0)/100]),['','','','סה״כ','',sum/100]];
 const closeDay=new Date(Date.UTC(Number(month.slice(0,4)),Number(month.slice(5,7)),0)).getUTCDate();
 return <><div className="r3-top xr-top"><label className="ax-select"><small>חודש</small><select value={month} onChange={e=>setMonth(e.target.value)}>{months.map(m=><option key={m} value={m}>{monthLabel(m)}</option>)}</select></label>
  <label className="ax-select"><small>אתר</small><select value={site} onChange={e=>setSite(e.target.value)}><option value="">כל האתרים</option>{sites.map(s=><option key={s.id} value={s.name}>{host(s.url)||s.name}</option>)}</select></label><span className="grow"/>
  <div className="r3-x"><button type="button" className="r2-ghost" onClick={()=>window.print()}><Printer size={16}/>הדפסה / PDF</button><button type="button" className="r2-ghost" onClick={()=>saveCsv('megalinks-'+month+'.csv',lines())}><Download size={16}/>ייצוא CSV</button><button type="button" className="r3-go" onClick={()=>exportSpreadsheet('megalinks-'+month+'.xlsx',lines(),monthLabel(month))}><FileSpreadsheet size={16}/>ייצוא לאקסל</button></div></div>
  {!d?<div className="ag-skel" style={{height:180}}/>:<>
  <div className="r3-sum"><div><small>הכנסה ב{monthName(month)}, לפני מע״מ</small><b><bdi>{ils(sum)}</bdi></b></div><div><small>פרסומים מאומתים</small><b>{rows.length}</b></div><div><small>ממוצע לכתבה</small><b><bdi>{rows.length?ils(Math.round(sum/rows.length)):'—'}</bdi></b></div><div><small>האתר עם הכי הרבה פרסומים</small><b className="xr-sm">{top?<>{host(sites.find(s=>s.name===top[0])?.url)||top[0]} · {top[1]}</>:'—'}</b></div></div>
  {month===thisMonth&&<p className="xr-open"><Info size={16}/> החודש עדיין פתוח. כתבות שיפורסמו עד {closeDay}.{month.slice(5)} ייכנסו לדוח הזה.</p>}
  <div className="xr-tbl"><div className="xr-th"><span>תאריך פרסום</span><span>אתר</span><span>כתבה</span><span>קישור לכתבה</span><span>סכום</span></div>
   {rows.map(r=>{const s=siteOfPub(sites,r);return <div key={r.id} className="xr-tr"><span className="xr-d">{day(r.date)}</span><span className="xr-site">{s?<SiteAv site={s} size={30}/>:null}<span><b>{r.site_name}</b>{s&&<UrlFull url={s.url}/>}</span></span><span className="xr-t">{r.title}</span><span>{r.url?<UrlFull url={r.url}/>:'—'}</span><b className="xr-a"><bdi>{r.unit_fee!=null?ils(r.unit_fee):'—'}</bdi></b></div>;})}
   {!rows.length&&<p className="ag-muted" style={{padding:16}}>אין פרסומים מאומתים בחודש הזה.</p>}
   <div className="xr-total"><span>סה״כ {monthName(month)} · {rows.length} פרסומים</span><b><bdi>{ils(sum)}</bdi> <small>לפני מע״מ</small></b></div></div>
  <p className="r3-note">הסכומים הם המחיר שלך לכתבה, לפני מע״מ. מצב התשלום על כל חודש מופיע ב"תשלומים".</p></>}</>;
}
function YearReport({sh}:{sh:Shared}){
 const {data,sites,thisMonth}=sh,statements:Row[]=data.statements||[];
 const years=[...new Set([thisMonth.slice(0,4),...statements.map(s=>s.month.slice(0,4))])].sort().reverse();
 const [year,setYear]=useState(thisMonth.slice(0,4));
 const months=Array.from({length:12},(_,i)=>year+'-'+String(i+1).padStart(2,'0')).filter(m=>m<=thisMonth);
 const rows=months.map(m=>{if(m===thisMonth){const p:Row[]=data.publications||[];return {m,pubs:p,net:p.reduce((n,r)=>n+(Number(r.unit_fee)||0),0),s:null as Row|null};}const s=statements.find(x=>x.month===m)||null;return {m,pubs:(s?.publications||[]) as Row[],net:Number(s?.net||0),s};});
 const tot=rows.reduce((n,r)=>n+r.net,0),c=rows.reduce((n,r)=>n+r.pubs.length,0),paid=rows.filter(r=>r.s?.status==='paid').reduce((n,r)=>n+r.net,0);
 const bySite=sites.map(s=>{const p=rows.flatMap(r=>r.pubs).filter(x=>x.site_name===s.name);return {s,n:p.length,v:p.reduce((n,r)=>n+(Number(r.unit_fee)||0),0)};}).sort((a,b)=>b.v-a.v);
 const status=(r:typeof rows[number])=>r.m===thisMonth?<Chip t="wait">החודש פתוח</Chip>:!r.s?<span className="xs-dim">—</span>:r.s.status==='paid'?<Chip t="ok">שולם{r.s.paid_at?' '+ddmm(r.s.paid_at):''}</Chip>:r.s.status==='awaiting_invoice'?<Chip t="late">ממתין לחשבונית</Chip>:r.s.status==='rejected'?<Chip t="fix">נדרשת חשבונית מתוקנת</Chip>:r.s.status==='invoice_review'?<Chip t="wait">חשבונית בבדיקה</Chip>:r.s.status==='approved'?<Chip t="wait">ממתין להעברה</Chip>:<Chip t="rev">{labels[r.s.status]||r.s.status}</Chip>;
 const lines=()=>[['חודש','פרסומים','הכנסה לפני מע״מ','מצב תשלום'],...rows.map(r=>[monthLabel(r.m),r.pubs.length,r.net/100,r.m===thisMonth?'החודש פתוח':labels[r.s?.status]||'']),['סה״כ',c,tot/100,'']];
 return <><div className="r3-top xr-top"><label className="ax-select"><small>שנה</small><select value={year} onChange={e=>setYear(e.target.value)}>{years.map(y=><option key={y}>{y}</option>)}</select></label><span className="grow"/><div className="r3-x"><button type="button" className="r2-ghost" onClick={()=>window.print()}><Printer size={16}/>הדפסה / PDF</button><button type="button" className="r3-go" onClick={()=>exportSpreadsheet('megalinks-'+year+'.xlsx',lines(),year)}><FileSpreadsheet size={16}/>ייצוא לאקסל</button></div></div>
  <div className="r3-sum"><div><small>הכנסה ב־{year}, לפני מע״מ</small><b><bdi>{ils(tot)}</bdi></b></div><div><small>פרסומים</small><b>{c}</b></div><div><small>שולם עד היום</small><b><bdi>{ils(paid)}</bdi></b></div><div><small>עוד לא שולם</small><b><bdi>{ils(tot-paid)}</bdi></b></div></div>
  <div className="xr-two"><section className="xr-tbl"><div className="xr-cap">לפי חודש</div><div className="xr-th xr-m"><span>חודש</span><span>פרסומים</span><span>הכנסה</span><span>תשלום</span></div>
   {rows.map(r=><div key={r.m} className="xr-tr xr-m"><span><b>{monthName(r.m)}</b></span><span>{r.pubs.length}</span><span className="xr-bar"><b><bdi>{ils(r.net)}</bdi></b></span><span>{status(r)}</span></div>)}
   <div className="xr-total"><span>סה״כ {year} · {c} פרסומים</span><b><bdi>{ils(tot)}</bdi></b></div></section>
  <section className="xr-tbl"><div className="xr-cap">לפי אתר</div><div className="xr-th xr-s"><span>אתר</span><span>פרסומים</span><span>הכנסה</span></div>
   {bySite.map(({s,n,v})=><div key={s.id} className="xr-tr xr-s"><span className="xr-site"><SiteAv site={s} size={30}/><span><b>{s.name}</b><UrlFull url={s.url}/></span></span><span>{n}</span><b><bdi>{ils(v)}</bdi></b></div>)}</section></div>
  <p className="r3-note">הסכומים לפני מע״מ. "שולם" מופיע אחרי שהמנהל סימן שההעברה בוצעה.</p></>;
}

// ---------- payments ----------
function Payments({sh}:{sh:Shared}){
 const {ctx,data,sites,thisMonth}=sh,statements:Row[]=data.statements||[];
 const [f,setF]=useState('all'),[open,setOpen]=useState<string>(()=>statements.find(s=>['awaiting_invoice','rejected'].includes(s.status))?.id||''),[invoiceFor,setInvoiceFor]=useState<Row|null>(null),[showAll,setShowAll]=useState('');
 const cur:Row={id:'open',month:thisMonth,net:(data.publications||[]).reduce((n:number,r:Row)=>n+(Number(r.unit_fee)||0),0),publications:data.publications||[],status:'open'};
 const all=[...(statements.some(s=>s.month===thisMonth)?[]:[cur]),...statements].sort((a,b)=>{const pri=(s:Row)=>['awaiting_invoice','rejected'].includes(s.status)?0:1;return pri(a)-pri(b)||b.month.localeCompare(a.month);});
 const needs=statements.filter(s=>['awaiting_invoice','rejected'].includes(s.status)),paidRows=statements.filter(s=>s.status==='paid');
 const unpaid=all.filter(s=>s.status!=='paid'&&s.status!=='cancelled');
 const year=thisMonth.slice(0,4),paidYear=paidRows.filter(s=>String(s.paid_at||s.month).slice(0,4)===year);
 const nextDue=statements.filter(s=>['approved','invoice_review'].includes(s.status)).map(s=>s.due_date).sort()[0];
 const filters:[string,string,(s:Row)=>boolean][]=[['all','הכול',()=>true],['inv','ממתינים לחשבונית',s=>['awaiting_invoice','rejected'].includes(s.status)],['paid','שולמו',s=>s.status==='paid']];
 const shown=all.filter(filters.find(x=>x[0]===f)![2]);
 const payout=String(data.profile?.payment_details||''),bank=payout.split('\n').find(l=>l.startsWith('שם הבנק: '))?.slice(9),acct=payout.split('\n').find(l=>l.startsWith('מספר חשבון: '))?.slice(11);
 const stepsFor=(s:Row)=>{const n=(s.publications||[]).length,due=s.due_date?ddmm(s.due_date):'10.'+shift(s.month,1).slice(5);const step=s.status==='awaiting_invoice'||s.status==='rejected'?2:s.status==='invoice_review'?2:s.status==='approved'?3:4;
  const inv=s.status==='invoice_review'?['חשבונית בבדיקה','אצל המנהל']:s.status==='rejected'?['חשבונית מתוקנת','עכשיו']:s.status==='awaiting_invoice'?['העלאת חשבונית','עכשיו']:['חשבונית','אושרה'];
  return <ol className="sd-steps xp-steps">{([['פרסומים מאומתים',n===1?'פרסום אחד':n+' פרסומים'],['החודש נסגר','01.'+shift(s.month,1).slice(5)],inv,['תשלום','עד '+due]] as string[][]).map(([t,sub],i)=><li key={i} data-s={step>i?'done':step===i?'now':undefined}><span className="sd-n">{step>i?<Check size={14}/>:i+1}</span><b>{t}</b><small>{sub}</small></li>)}</ol>;};
 const statusChip=(s:Row)=>s.status==='open'?<Chip t="wait">החודש פתוח</Chip>:s.status==='awaiting_invoice'?<Chip t="late">ממתין לחשבונית</Chip>:s.status==='invoice_review'?<Chip t="wait">חשבונית בבדיקה</Chip>:s.status==='rejected'?<Chip t="fix">נדרשת חשבונית מתוקנת</Chip>:s.status==='approved'?<Chip t="wait">החשבונית אושרה</Chip>:s.status==='paid'?<Chip t="ok">שולם</Chip>:<Chip t="rev">{labels[s.status]||'בוטל'}</Chip>;
 const subOf=(s:Row)=>{const n=(s.publications||[]).length,p=n===1?'פרסום אחד':n+' פרסומים';
  if(s.status==='open'){const closeDay=new Date(Date.UTC(Number(s.month.slice(0,4)),Number(s.month.slice(5,7)),0)).getUTCDate();return <>{p} עד עכשיו · ייסגר ב־{closeDay}.{s.month.slice(5)} · תשלום עד 10.{shift(s.month,1).slice(5)}</>;}
  if(s.status==='awaiting_invoice')return <>{p} · החודש נסגר · <b className="xs-late">יש להעלות חשבונית כדי לקבל תשלום</b></>;
  if(s.status==='invoice_review')return <>{p}{s.invoice_number?' · חשבונית '+s.invoice_number:''} · בבדיקת מנהל</>;
  if(s.status==='rejected')return <>{p}{s.invoice_number?' · חשבונית '+s.invoice_number:''}</>;
  if(s.status==='approved')return <>{p} · החשבונית אושרה · תשלום עד {s.due_date?ddmm(s.due_date):'10.'+shift(s.month,1).slice(5)}</>;
  if(s.status==='paid')return <>{p} · שולם{s.paid_at?' ב־'+ddmm(s.paid_at):''}{s.reference?' · אסמכתה '+s.reference:''}</>;
  return p;};
 return <div className="mn">
  <div className="r3-sum xp-sum"><div><small>ממתין לתשלום</small><b><bdi>{ils(unpaid.reduce((n,s)=>n+Number(s.net||0),0))}</bdi></b><em>{unpaid.map(s=>monthName(s.month)).join(' + ')||'אין'}</em></div><div><small>שולם ב־{year}</small><b><bdi>{ils(paidYear.reduce((n,s)=>n+Number(s.total??s.net??0),0))}</bdi></b><em>{paidYear.length===1?'חודש אחד':paidYear.length+' חודשים'}</em></div>
   <div className={needs.length?'xp-warn':''}><small>{needs.length?'חסרה חשבונית':'חשבוניות'}</small><b>{needs.length?needs.map(s=>monthName(s.month)).join(', '):'הכול הוגש'}</b><em>{needs.length?'בלי חשבונית אין תשלום':'אין חשבוניות חסרות'}</em></div>
   <div><small>התשלום הבא</small><b>{nextDue?day(nextDue):'10.'+shift(thisMonth,1).slice(5)+'.'+shift(thisMonth,1).slice(0,4)}</b><em>אחרי אישור החשבונית</em></div></div>
  <div className="xp-tools"><span className="ax-seg" role="group">{filters.map(([k,l,t])=><button key={k} type="button" className={f===k?'on':''} aria-pressed={f===k} onClick={()=>setF(k)}><span>{l} ({all.filter(t).length})</span></button>)}</span></div>
  {shown.map(s=>{const isOpen=open===s.id,pubs:Row[]=s.publications||[],canUpload=['awaiting_invoice','rejected'].includes(s.status);return <article key={s.id} className={'xp-row'+(isOpen?' open':'')}>
   <div className="xp-top"><span className="xp-ic"><CalendarDays size={20}/></span><span className="xp-nm"><b>{monthLabel(s.month)}</b><small>{subOf(s)}</small></span><span className="xp-amt"><b><bdi>{ils(s.status==='paid'||s.status==='approved'||s.status==='invoice_review'?s.total??s.net:s.net)}</bdi></b><small>{s.total!=null&&s.status!=='awaiting_invoice'&&s.status!=='rejected'?'כולל מע״מ':'לפני מע״מ'}</small></span>{statusChip(s)}
    <span className="xp-btns"><button type="button" className="xs-ghostbtn xp-tg" aria-expanded={isOpen} onClick={()=>setOpen(isOpen?'':s.id)}>פירוט<ChevronDown size={15}/></button>
     {canUpload&&<button type="button" className="mn-go xp-up" onClick={()=>setInvoiceFor(s)}><Upload size={16}/>{s.status==='rejected'?'העלאת חשבונית מתוקנת':'העלאת חשבונית'}</button>}
     {s.invoice_file_id&&!canUpload&&<a className="xs-open" href={'/api/selling/invoice?id='+encodeURIComponent(s.id)} target="_blank" rel="noopener noreferrer">צפייה בחשבונית</a>}</span></div>
   {s.status==='rejected'&&s.review_note&&<p className="xp-note"><CircleAlert size={16}/> הערת המנהל: {s.review_note}</p>}
   {isOpen&&<>{s.status!=='open'&&stepsFor(s)}{s.vat!=null&&s.total!=null&&<p className="xp-vat"><bdi>{ils(s.net)}</bdi> + מע״מ <bdi>{ils(s.vat)}</bdi> = <b><bdi>{ils(s.total)}</bdi></b></p>}
    <div className="xp-det"><div className="xp-dh"><span>פירוט הפרסומים ב{monthName(s.month)}</span><span>{pubs.length} פרסומים · {ils(s.net)} לפני מע״מ</span></div>
     {(showAll===s.id?pubs:pubs.slice(0,3)).map(p=>{const site=siteOfPub(sites,p);return <div key={p.id} className="xp-dr"><span><b>{p.title}</b>{site?<UrlFull url={site.url} className="xp-site"/>:<small>{p.site_name}</small>}</span>{p.url?<a className="xs-url" href={href(p.url)} target="_blank" rel="noopener noreferrer"><ExternalLink size={13}/> לכתבה</a>:<span/>}<span>{ddmm(p.date)}</span><b><bdi>{p.unit_fee!=null?ils(p.unit_fee):'—'}</bdi></b></div>;})}
     {pubs.length>3&&showAll!==s.id&&<p className="xp-more">ועוד {pubs.length-3} פרסומים · <button type="button" className="xs-url" onClick={()=>setShowAll(s.id)}>הצגת הכול</button></p>}
     {!pubs.length&&<p className="xp-more">אין פרסומים מאומתים בחודש הזה.</p>}</div></>}
  </article>;})}
  <section className="xp-bank"><span className="xp-ic"><Landmark size={20}/></span><span className="xp-nm"><b>{payout?<>התשלום יועבר ל: {bank?'בנק '+bank.replace(/^בנק\s*/,''):'החשבון שהגדרת'}{acct?<> · חשבון <bdi dir="ltr">••••{acct.slice(-3)}</bdi></>:null}</>:'עוד לא הוגדרו פרטי קבלת תשלום'}</b><small>{payout?(data.profile?.payout_approved?<Chip t="ok">אושר</Chip>:<Chip t="wait">בבדיקת מנהל</Chip>):'בלי פרטי חשבון אי אפשר להעביר תשלום'}</small></span><Link ctx={ctx} to={BASE+'/settings'} className="xs-url">{payout?'שינוי בהגדרות':'הגדרת פרטי תשלום'}</Link></section>
  {invoiceFor&&<InvoiceDialog sh={sh} s={invoiceFor} close={()=>setInvoiceFor(null)}/>}
 </div>;
}
function InvoiceDialog({sh,s,close}:{sh:Shared;s:Row;close:()=>void}){
 const {ctx,data}=sh,licensed=data.profile?.business_type==='licensed';
 const [file,setFile]=useState<File|null>(null),[number,setNumber]=useState(''),[vat,setVat]=useState(()=>licensed?String(Math.round(Number(s.net)*0.18)/100):'0'),[busy,setBusy]=useState(false),[error,setError]=useState(''),saved=useRef(''),input=useRef<HTMLInputElement>(null);
 const n=(s.publications||[]).length,vatCents=Math.round(Number(String(vat).replace(/,/g,''))*100)||0,due=s.due_date?ddmm(s.due_date):'10.'+shift(s.month,1).slice(5);
 const submit=async()=>{if(busy)return;if(!file){setError('יש לצרף חשבונית PDF');return;}if(!number.trim()){setError('יש למלא את מספר המסמך');return;}setBusy(true);setError('');try{await ctx.run(async()=>{const id=saved.current||(await upload(file)).id;saved.current=id;await api('selling/invoice','POST',{id:s.id,version:s.version,file_id:id,number:number.trim(),vat_ils:String(vatCents/100)});},'החשבונית נשלחה לבדיקה');close();}catch(e){setError((e as Error).message);}finally{setBusy(false);}};
 return <Dialog title={<>העלאת חשבונית · {monthLabel(s.month)}</>} sub={<>{n} פרסומים · {ils(s.net)} לפני מע״מ</>} close={close} footer={<><button type="button" className="xs-ghostbtn" onClick={close}>ביטול</button><button type="button" className="mn-go" disabled={busy} onClick={submit}><Upload size={16}/>{busy?'שולח…':'שליחת החשבונית לבדיקה'}</button></>}>
  <p className="xp-hint"><Info size={16}/> מוציאים חשבונית על {ils(s.net)} לפני מע״מ, על שם Mega Links. אחרי האישור, התשלום מועבר עד {due}.</p>
  {s.status==='rejected'&&s.review_note&&<p className="xp-note"><CircleAlert size={16}/> הערת המנהל: {s.review_note}</p>}
  <label className="xp-f"><span>חשבונית (PDF)</span><span className="xp-drop" onClick={()=>input.current?.click()} role="button" tabIndex={0} onKeyDown={e=>{if(e.key==='Enter'||e.key===' ')input.current?.click();}}><FileText size={22}/><b>{file?file.name:'בחירת קובץ PDF'}</b><small>{file?'נבחר · '+Math.max(1,Math.round(file.size/1024))+'KB':'עד 10MB'}</small>{file&&<span className="xs-url">החלפה</span>}</span><input ref={input} type="file" accept="application/pdf" hidden onChange={e=>{setFile(e.target.files?.[0]||null);saved.current='';}}/></label>
  <div className="xp-g"><label className="xp-f"><span>מספר מסמך</span><input value={number} maxLength={100} onChange={e=>setNumber(e.target.value)}/></label><label className="xp-f"><span>סכום המע״מ במסמך (0 לעוסק פטור)</span><input value={vat} dir="ltr" inputMode="decimal" onChange={e=>setVat(e.target.value)}/></label></div>
  <div className="xp-tot"><span>סה״כ במסמך</span><b>{ils(Number(s.net)+vatCents)}</b></div>
  {error&&<p className="ag-alert" role="alert">{error}</p>}
 </Dialog>;
}

// ---------- requests and updates ----------
const REQ_ICON:Record<string,React.ElementType>={create:Plus,edit:Tag,pause:Pause,resume:Play,remove:X,cancel_article:X,payout:Landmark};
function Requests({sh,tab}:{sh:Shared;tab:'req'|'upd'}){
 const {ctx,data,sites,updates,seen}=sh,reqs:Row[]=data.requests||[];
 const [f,setF]=useState('all');
 const newCount=updates.filter(u=>u.at>seen).length;
 const filters:[string,string,(r:Row)=>boolean][]=[['all','הכול',()=>true],['pending','בבדיקה',r=>r.status==='pending'],['approved','אושרו',r=>r.status==='approved'],['rejected','נדחו',r=>r.status==='rejected'||r.status==='cancelled']];
 const shown=reqs.filter(filters.find(x=>x[0]===f)![2]);
 const cancel=async(r:Row)=>{await ctx.run(()=>api('selling/requests/cancel','POST',{id:r.id}),'הבקשה בוטלה');};
 const what=(r:Row)=>{const p=r.proposal||{};if(r.kind==='payout'){const l=String(p.payment_details||'').split('\n'),b=l.find((x:string)=>x.startsWith('שם הבנק: '))?.slice(9),a=l.find((x:string)=>x.startsWith('מספר חשבון: '))?.slice(11);return <>{b?'בנק '+b.replace(/^בנק\s*/,''):'פרטי חשבון'}{a?<> · חשבון <bdi dir="ltr">••••{a.slice(-3)}</bdi></>:null}</>;}
  if(r.kind==='edit'&&r.old_fee!=null&&p.unit_fee!=null&&r.old_fee!==p.unit_fee)return <><bdi>{ils(r.old_fee)}</bdi> ← <bdi>{ils(p.unit_fee)}</bdi> לכתבה</>;
  if(r.kind==='create')return p.unit_fee!=null?<>מחיר מבוקש <bdi>{ils(p.unit_fee)}</bdi> לכתבה</>:'אתר חדש';
  return p.reason||p.title||labels[r.kind];};
 const titleOf=(r:Row)=>r.kind==='edit'&&r.old_fee!=null&&r.proposal?.unit_fee!=null&&r.old_fee!==r.proposal.unit_fee?'שינוי מחיר':labels[r.kind]||r.kind;
 const tone=(r:Row)=>r.status==='approved'?['#e9f8ef','#15803d']:r.status==='rejected'?['#fdecec','#c2262e']:r.status==='pending'?['#eef5ff','#1467cf']:['#f1f5f9','#475569'];
 const groups:[Update['group'],string,React.ElementType,string,string][]=[['sites','אתרים',Check,'#15803d','#e9f8ef'],['links','כתבות וקישורים',Link2,'#1467cf','#eef5ff'],['pay','תשלומים וחשבוניות',Wallet,'#b45309','#fff4e5']];
 return <div className="mn">
  <div className="xq-tabs"><Link ctx={ctx} to={BASE+'/requests'} className={'xq-tab'+(tab==='req'?' on':'')}><span className="xq-ti"><Send size={20}/></span><span className="xq-tt"><b>הבקשות שלי <em>{reqs.length}</em></b><small>מה שאתה ביקשת מאיתנו, ומה הוחלט</small></span></Link>
   <Link ctx={ctx} to={BASE+'/requests/updates'} className={'xq-tab'+(tab==='upd'?' on':'')}><span className="xq-ti"><Bell size={20}/></span><span className="xq-tt"><b>עדכונים מהמערכת {newCount?<em className="hot">{newCount===1?'חדש אחד':newCount+' חדשים'}</em>:<em>{updates.length}</em>}</b><small>מה שקרה באתרים שלך, בלי שביקשת</small></span></Link></div>
  {tab==='req'?<section className="mn-card xs-tbl"><div className="xs-tools"><span className="ax-seg" role="group">{filters.map(([k,l,t])=><button key={k} type="button" className={f===k?'on':''} aria-pressed={f===k} onClick={()=>setF(k)}><span>{l} ({reqs.filter(t).length})</span></button>)}</span></div>
   <div className="xs-arts xs-flat">{shown.map(r=>{const site=sites.find(s=>s.id===r.site_id),url=r.proposal?.url||site?.url,I=REQ_ICON[r.kind]||Tag,[bg,fg]=tone(r);
    const fixable=r.kind==='create'&&['rejected','cancelled'].includes(r.status)&&site&&!site.website_id&&site.request?.id===r.id;
    return <div key={r.id} className="xs-ar xq-r"><span className="mn-ic" style={{background:bg,color:fg}}><I size={19}/></span><span className="mn-t"><b>{titleOf(r)}{url&&<> · <UrlFull url={url} className="xp-site"/></>}</b><small>{what(r)}</small><small className="xq-d">נשלחה {day(r.created)}{r.status!=='pending'&&r.updated?<> · {r.status==='approved'?'אושרה':r.status==='cancelled'?'בוטלה':'נענתה'} {day(r.updated)}</>:null}</small>{r.note&&<span className="xq-note"><CircleAlert size={15}/><span><b>הערת המנהל:</b> {r.note}</span></span>}</span>
     <span className="xq-side">{r.status==='pending'?<Chip t="wait">בבדיקת מנהל</Chip>:r.status==='approved'?<Chip t="ok">אושרה</Chip>:r.status==='cancelled'?<Chip t="rev">בוטלה</Chip>:fixable?<Chip t="fix">נדחתה, אפשר לתקן</Chip>:<Chip t="rev">לא אושרה</Chip>}
      {r.status==='pending'&&<button type="button" className="xs-ghostbtn" onClick={()=>cancel(r)}>ביטול הבקשה</button>}
      {fixable&&<button type="button" className="mn-go" onClick={()=>sh.siteForm('בקשה מתוקנת',{...site,...r.proposal,unit_fee:r.proposal?.unit_fee})}>שליחת תיקון</button>}</span></div>;})}
    {!shown.length&&<p className="ag-muted" style={{padding:18}}>אין בקשות להצגה.</p>}</div>
   <div className="xs-tf"><span>כל בקשה עוברת לאישור מנהל. עד ההחלטה, האתר נשאר כמו שהוא.</span></div></section>
  :<><div className="xq-bar"><span>{newCount?(newCount===1?'עדכון חדש אחד':newCount+' עדכונים חדשים'):'אין עדכונים חדשים'}</span>{newCount>0&&<button type="button" className="xq-btn" onClick={sh.markSeen}>סימון הכול כנקרא</button>}</div>
   <div className="xq-gs">{groups.map(([g,t,I,fg,bg])=>{const items=updates.filter(u=>u.group===g);if(!items.length)return null;return <div key={g} className="xq-g"><div className="xq-gh"><span className="xq-gi" style={{background:bg,color:fg}}><I size={15}/></span><b>{t}</b><span className="xq-gc">{items.length}</span></div>
    {items.map(u=><div key={u.key} className={'xq-it'+(u.at>seen?' new':'')+(u.tone?' '+u.tone:'')}><span className="xq-dot"/><span className="xq-tx"><b>{u.title}</b>{u.site?<small><UrlFull url={u.site} className="xp-site"/></small>:null}{u.why&&<small className="xq-why">{u.why}</small>}</span><span className="xq-dt">{relDay(u.at)}</span><span className="xq-act">{u.btn&&<UpdateBtn ctx={ctx} btn={u.btn} className={'xq-btn'+(u.btn.primary?' p':'')}/>}</span></div>)}</div>;})}
    {!updates.length&&<p className="ag-muted">עדיין אין עדכונים.</p>}</div></>}
 </div>;
}

// ---------- settings ----------
function H({Icon,bg,fg,t,sub,tag}:{Icon:React.ElementType;bg:string;fg:string;t:string;sub:string;tag?:React.ReactNode}){return <header className="xt-h"><span className="xt-ic" style={{background:bg,color:fg}}><Icon size={20}/></span><span className="xt-ht"><b>{t}{tag}</b><small>{sub}</small></span></header>;}
function SettingsScreen({sh}:{sh:Shared}){
 const {ctx,data}=sh,p=data.profile||{},details=String(p.payment_details||''),lines=details.split('\n');
 const get=(label:string)=>lines.find(l=>l.startsWith(label+': '))?.slice(label.length+2)||'';
 const [name,setName]=useState(p.business_name||''),[num,setNum]=useState(p.business_number||''),[type,setType]=useState<string>(p.business_type||''),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const payout=()=>ctx.open({title:'פרטי קבלת תשלום',description:'החשבון שאליו יועבר התשלום על הפרסומים שלך',kind:'seller',render:(close:()=>void)=><PayoutForm ctx={ctx} details={details} close={close}/>});
 const save=async()=>{if(busy)return;setBusy(true);setError('');try{await ctx.run(()=>api('selling/settings','POST',{business_name:name.trim(),business_number:num.trim(),business_type:type}),'פרטי העסק נשמרו');}catch(e){setError((e as Error).message);}finally{setBusy(false);}};
 const pendingPayout=(data.requests||[]).some((r:Row)=>r.kind==='payout'&&r.status==='pending');
 return <div className="mn"><div className="xt-grid">
  <section className="mn-card xt"><H Icon={Landmark} bg="#e9f8ef" fg="#15803d" t="פרטי קבלת תשלום" sub="לכאן מעבירים לך את הכסף כל חודש" tag={details?(p.payout_approved&&!pendingPayout?<Chip t="ok">אושר</Chip>:<Chip t="wait">בבדיקת מנהל</Chip>):undefined}/>
   {details?<div className="xt-rows">{payoutFields.map(([k,label])=>{const v=get(label);return <div key={k} className="xt-r"><span>{label==='שם הבנק'?'בנק':label==='מספר סניף'?'סניף':label}</span><b>{k==='account'&&v?<bdi dir="ltr">••••{v.slice(-3)}</bdi>:v||'—'}</b></div>;})}</div>:<p className="xt-p">עוד לא הוגדרו פרטי חשבון. בלי פרטים אי אפשר להעביר תשלום.</p>}
   <div className="xt-note"><Info size={15}/><span>שינוי פרטים נשלח לאישור מנהל. עד האישור, התשלום עובר לחשבון הנוכחי.</span></div>
   <div className="xt-foot"><button type="button" className={'xq-btn'+(details?'':' p')} onClick={payout}>{details?'שינוי פרטים':'הגדרת פרטי תשלום'}</button></div></section>
  <section className="mn-card xt"><H Icon={FileText} bg="#eef5ff" fg="#1467cf" t="פרטי העסק לחשבונית" sub="מה צריך להופיע בחשבונית שאתה שולח לנו"/>
   <div className="xt-form"><label className="xt-f"><span>שם העסק</span><input value={name} maxLength={120} onChange={e=>setName(e.target.value)}/></label><label className="xt-f"><span>מספר עוסק</span><input value={num} dir="ltr" inputMode="numeric" maxLength={12} onChange={e=>setNum(e.target.value.replace(/\D/g,''))}/></label>
    <div className="xt-f"><span>סוג העסק</span><span className="ax-seg xt-seg" role="group">{([['exempt','עוסק פטור'],['licensed','עוסק מורשה']] as const).map(([k,l])=><button key={k} type="button" className={type===k?'on':''} aria-pressed={type===k} onClick={()=>setType(k)}><span>{l}</span></button>)}</span></div></div>
   <div className="xt-note"><Info size={15}/><span>{type==='exempt'?'עוסק פטור: החשבונית בלי מע״מ. בהעלאת חשבונית, סכום המע״מ יהיה 0.':'עוסק מורשה: החשבונית צריכה לכלול מע״מ. בהעלאת חשבונית, סכום המע״מ ימולא לבד.'}</span></div>
   {error&&<p className="ag-alert" role="alert">{error}</p>}
   <div className="xt-foot"><button type="button" className="xq-btn p" disabled={busy} onClick={save}>{busy?'שומר…':'שמירה'}</button></div></section>
  <section className="mn-card xt xt-wide"><H Icon={Mail} bg="#f1f5f9" fg="#475569" t="מיילים שאתה מקבל" sub="בקשת חשבונית, כתבות חדשות, תשלומים ועוד"/>
   <p className="xt-p">ההגדרות של המיילים נמצאות במקום אחד, בפרטי החשבון שלך, כדי שלא יהיו כפולות.</p>
   <div className="xt-foot"><a href="/purchased/profile?tab=emails" className="xq-btn" onClick={e=>{if(!plain(e))return;e.preventDefault();ctx.go('purchased/profile?tab=emails');}}>להעדפות המיילים <ExternalLink size={14}/></a></div></section>
 </div></div>;
}

// ---------- help ----------
type QA=[string,React.ReactNode,string];
function Help({sh}:{sh:Shared}){
 const {ctx}=sh,[q,setQ]=useState(''),[open,setOpen]=useState<Set<string>>(()=>new Set(['כמה זמן יש לי לפרסם כתבה?','מה מותר ומה אסור לשנות בכתבה?','מתי ואיך מקבלים תשלום?']));
 const go=(t:string,to:string)=><Link ctx={ctx} to={to} className="xh-go">{t} <ArrowLeft size={14}/></Link>;
 const ok=(t:string)=><li className="ok"><Check size={14}/><span>{t}</span></li>,no=(t:string)=><li className="no"><X size={14}/><span>{t}</span></li>;
 /* eslint-disable react/jsx-key -- static answers in a fixed list */
 const T:[string,string,React.ElementType,string,string,QA[]][]=[
  ['pub','כתבות ופרסום',FileText,'#eef5ff','#1467cf',[
   ['כמה זמן יש לי לפרסם כתבה?',<><p>כדאי לפרסם תוך <b>יומיים</b> מהרגע שהכתבה הגיעה. הלקוח מחכה לפרסום, וזמני הפרסום שלך משפיעים על כמה הזמנות האתר יקבל.</p><p>אחרי יומיים הכתבה מקבלת תגית כתומה <b>"מתעכבת"</b> ומופיעה ב"ראשי" תחת "מה מחכה לך". אם צפוי עיכוב, למשל בחג, כתוב לנו מראש.</p>{go('לכתבות שמחכות לפרסום',BASE+'/articles')}</>,'יומיים מתעכבת זמן'],
   ['מחקתי את המייל עם הכתבה. איפה אני מוצא אותה?',<><p>כל כתבה זמינה גם כאן. ב"כתבות לפרסום" לוחצים <b>"צפייה בכתבה"</b> ורואים את הטקסט המלא, את התמונות ואת ההנחיות. משם אפשר להוריד קובץ Word ואת כל התמונות.</p>{go('לכתבות לפרסום',BASE+'/articles')}</>,'מייל וורד word תמונות'],
   ['מה מותר ומה אסור לשנות בכתבה?',<ul className="xh-list">{ok('עריכה קלה כדי להתאים לסגנון האתר: כותרת משנה, עימוד, גודל תמונות')}{ok('הוספת קישורים פנימיים לעמודים אחרים באתר שלך')}{no('הסרה או שינוי של קישור שנמצא בכתבה')}{no('הוספת קישורים חיצוניים לאתרים אחרים')}{no('הפיכת קישור ל־nofollow, או חסימת הכתבה ממנועי חיפוש')}</ul>,'עריכה קישורים nofollow'],
   ['הכתבה לא מתאימה לאתר שלי. מה עושים?',<p>לפני הפרסום אפשר לבקש תיקונים או לסרב לכתבה. ב"כתבות לפרסום" לוחצים על <b>⋯</b>, בוחרים <b>"יש בעיה בכתבה?"</b> וכותבים מה לא מתאים. אנחנו מטפלים מול הלקוח ומעדכנים אותך.</p>,'סירוב תיקונים ביטול'],
   ['כמה זמן הכתבה צריכה להישאר באתר?',<p>לפחות <b>שנה</b> מיום הפרסום, באותה כתובת, פתוחה לכולם ולמנועי החיפוש, וכל הקישורים בה dofollow. זו התחייבות שלנו כלפי הלקוח, ולכן גם שלך כלפינו. הפרטים המלאים נמצאים בתקנון הספקים.</p>,'שנה dofollow תקנון']]],
  ['link','דיווח וקישורים',Link2,'#e9f8ef','#15803d',[
   ['איך מדווחים שהכתבה פורסמה?',<><ol className="xh-ol"><li>פותחים "כתבות לפרסום".</li><li>ליד הכתבה לוחצים <b>"דיווח פרסום"</b>.</li><li>מדביקים את הכתובת המלאה של הכתבה באתר ושולחים.</li></ol><p>הכתבה עוברת ללשונית "פורסמו", ואחרי הבדיקה היא נספרת לתשלום של אותו חודש.</p></>,'דיווח פרסום קישור'],
   ['מה נבדק אחרי שדיווחתי?',<p>אנחנו בודקים שהדף נפתח, שהכתבה נמצאת בו, שכל הקישורים במקומם ו־dofollow, ושהדף לא חסום למנועי חיפוש. רוב הבדיקה אוטומטית, ולפעמים יש גם בדיקה ידנית. התוצאה מופיעה ב"בקשות ועדכונים".</p>,'בדיקה אוטומטית ידנית'],
   ['הקישור שלי לא אושר. מה עכשיו?',<><p>ב"בקשות ועדכונים" יופיע עדכון עם <b>הסיבה</b>, למשל "הדף לא נמצא בכתובת ששלחת", וכפתור <b>"תיקון הקישור"</b>. מתקנים ושולחים שוב. עד התיקון הכתבה לא נספרת לתשלום.</p>{go('לבקשות ועדכונים',BASE+'/requests/updates')}</>,'קישור לא אושר תיקון']]],
  ['pay','תשלומים וחשבוניות',Wallet,'#fff4e5','#b45309',[
   ['מתי ואיך מקבלים תשלום?',<><div className="xh-tl"><span><b>1</b>סוף החודש<small>הסיכום נסגר לפי הפרסומים שאומתו</small></span><span><b>2</b>עד ה־3<small>מעלים חשבונית על הסכום</small></span><span><b>3</b>בדיקה<small>אנחנו מאשרים את החשבונית</small></span><span><b>4</b>עד ה־10<small>הכסף מועבר לחשבון הבנק</small></span></div>{go('לתשלומים',BASE+'/payments')}</>,'תשלום מתי העברה'],
   ['איך מעלים חשבונית?',<p>ב"תשלומים" פותחים את החודש שמחכה לחשבונית ולוחצים <b>"העלאת חשבונית"</b>. מצרפים קובץ PDF, ממלאים את מספר המסמך ואת הסכום. אם הגדרת שאתה עוסק מורשה, סכום המע״מ ימולא לבד.</p>,'העלאת חשבונית pdf'],
   ['החשבונית שלי נדחתה. למה?',<p>בדרך כלל בגלל סכום שלא תואם את הסיכום, פרטי עסק חסרים או מע״מ שגוי. הסיבה מופיעה ב"תשלומים" ליד החודש. מתקנים ומעלים שוב באותו מקום.</p>,'חשבונית נדחתה'],
   ['המחיר שלי כולל מע״מ?',<p>לא. המחיר שקבעת לכתבה הוא <b>לפני מע״מ</b>. עוסק מורשה מוסיף מע״מ בחשבונית, ועוסק פטור מגיש בלי מע״מ. את סוג העסק מגדירים ב"הגדרות".</p>,'מעמ פטור מורשה'],
   ['כמה זה עולה לי?',<p>כלום. אין דמי הצטרפות, אין דמי מנוי ואין עמלה. מקבלים את המחיר המלא שקבעת על כל כתבה שפורסמה ואומתה.</p>,'עמלה עלות']]],
  ['site','האתרים שלי',Globe,'#f3effe','#6d28d9',[
   ['איך משנים מחיר לכתבה?',<p>בעמוד האתר, בלשונית "פרטים והגדרות", שולחים בקשה לשינוי מחיר. אחרי אישור המחיר החדש מופיע בקטלוג. כתבות שכבר נמכרו משולמות לפי <b>המחיר הקודם</b>, גם אם יפורסמו אחר כך.</p>,'שינוי מחיר'],
   ['אפשר להשהות אתר לתקופה?',<p>כן. בעמוד האתר שולחים בקשת השהיה. האתר יורד מהקטלוג ולא מקבל הזמנות חדשות עד שמבקשים לחדש. כתבות שכבר הוזמנו עדיין צריך לפרסם.</p>,'השהיה חופשה'],
   ['איך יודעים אם האתר החדש אושר?',<p>אנחנו בודקים את האתר, את התוכן ואת המחיר. התשובה מגיעה במייל וב"בקשות ועדכונים". אם חסר משהו, תקבל הערה וכפתור "שליחת תיקון".</p>,'אישור אתר חדש'],
   ['אילו אתרים מתאימים?',<p>אתרי תוכן, חדשות, מגזינים ובלוגים בעברית שמתעדכנים באופן קבוע. כל אתר נבדק ידנית. אפשר להוסיף כמה אתרים, לכל אחד מחיר משלו, וכולם מנוהלים מכאן.</p>,'אתרים מתאימים']]]];
 /* eslint-enable react/jsx-key */
 const total=T.reduce((n,t)=>n+t[5].length,0),needle=norm(q);
 const match=(x:QA)=>!needle||norm(x[0]+' '+x[2]).includes(needle);
 const toggle=(k:string)=>setOpen(o=>{const n=new Set(o);if(n.has(k))n.delete(k);else n.add(k);return n;});
 const steps:[React.ElementType,string,string][]=[[Globe,'מוסיפים אתר','פרטים, מחיר ומייל להזמנות'],[ShieldCheck,'אנחנו מאשרים','נעדכן אותך במייל'],[Mail,'מקבלים כתבה','במייל וב"כתבות לפרסום"'],[Link2,'מפרסמים ומדווחים','מדביקים קישור לכתבה'],[Wallet,'מקבלים תשלום','פעם בחודש, עד ה־10']];
 const shortcuts:[string,()=>void][]=[['כתבות לפרסום',()=>ctx.go(BASE+'/articles')],['העלאת חשבונית',()=>ctx.go(BASE+'/payments')],['פרטי קבלת תשלום',()=>ctx.go(BASE+'/settings')],['הוספת אתר חדש',()=>sh.siteForm('הוספת אתר')]];
 const any=T.some(t=>t[5].some(match));
 return <div className="mn xh">
  <section className="xh-hero"><div className="xh-hc"><h2>איך אפשר לעזור?</h2><p>{total} תשובות לשאלות שספקים שואלים הכי הרבה</p><label className="xh-search"><Search size={18}/><input type="search" placeholder="למשל: חשבונית, קישור לא אושר, שינוי מחיר" aria-label="חיפוש בשאלות" value={q} onChange={e=>setQ(e.target.value)}/></label><div className="xh-pop"><span>חיפושים נפוצים:</span>{['העלאת חשבונית','דיווח פרסום','שינוי מחיר'].map(t=><a key={t} href="#" onClick={e=>{e.preventDefault();setQ(t);}}>{t}</a>)}</div></div></section>
  <div className="xh-tiles">{T.map(([k,t,I,bg,fg,qs])=><a key={k} href={'#xh-'+k} className="xh-tile" onClick={e=>{e.preventDefault();setQ('');document.getElementById('xh-'+k)?.scrollIntoView({behavior:'smooth',block:'start'});}}><span className="xh-ti" style={{background:bg,color:fg}}><I size={20}/></span><b>{t}</b><small>{qs.length} שאלות</small></a>)}</div>
  <section className="mn-card xh-how"><h3 className="xh-t">איך זה עובד, בחמישה שלבים</h3><ol className="xh-steps">{steps.map(([I,t,d],n)=><li key={t}><span className="xh-sic"><I size={20}/><i>{n+1}</i></span><b>{t}</b><small>{d}</small></li>)}</ol></section>
  <div className="xh-grid"><div className="mn-card xh-faq">{T.map(([k,t,I,bg,fg,qs])=>{const list=qs.filter(match);if(!list.length)return null;return <section key={k} id={'xh-'+k} className="xh-g"><header><span className="xh-ti s" style={{background:bg,color:fg}}><I size={16}/></span><h3>{t}</h3><em>{list.length}</em></header>
    {list.map(([qq,a])=>{const o=open.has(qq)||!!needle;return <div key={qq} className={'xh-q'+(o?' open':'')}><button type="button" className="xh-qs" aria-expanded={o} onClick={()=>toggle(qq)}><b>{qq}</b><span className="xh-chev"><ChevronDown size={18}/></span></button>{o&&<div className="xh-a">{a}</div>}</div>;})}</section>;})}
   {!any&&<p className="ag-muted" style={{padding:18}}>לא נמצאה תשובה. נסו מילה אחרת, או כתבו לנו.</p>}</div>
   <aside className="xh-side"><section className="mn-card xh-card xh-help"><span className="xh-ti"><MessageCircle size={22}/></span><b>לא מצאת תשובה?</b><small>כתוב לנו ונחזור אליך בהקדם, במייל ובמערכת.</small><Link ctx={ctx} to="purchased/support" className="xq-btn p">פנייה לתמיכה</Link></section>
    <section className="mn-card xh-card"><span className="xh-ti" style={{background:'#f1f5f9',color:'#475569'}}><FileText size={22}/></span><b>תקנון ספקים</b><small>מה מתחייבים כשמוסיפים אתר: זמני פרסום, שנה באוויר, קישורים dofollow ותשלום.</small><a href="/supplier-terms" target="_blank" rel="noopener" className="xq-btn">לקריאת התקנון <ExternalLink size={15}/></a></section>
    <section className="mn-card xh-card"><b className="xh-sm">קיצורי דרך</b><nav className="xh-links">{shortcuts.map(([t,run])=><a key={t} href="#" onClick={e=>{e.preventDefault();run();}}>{t}<ArrowLeft size={14}/></a>)}</nav></section></aside></div>
 </div>;
}
