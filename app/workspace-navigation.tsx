'use client';

import React,{useEffect,useRef,useState} from 'react';
import {Globe,FileText,Wallet,LayoutDashboard,Settings,ShoppingCart,LifeBuoy,Code2,Building2,ShieldCheck,Menu,X,ChevronLeft,BookOpen,Home,Users,FolderOpen,Bell,MessageCircle,Newspaper} from 'lucide-react';
import {Button} from '@/components/ui/button';
import {Sheet,SheetTrigger,SheetContent,SheetTitle,SheetDescription,SheetClose} from '@/components/ui/sheet';
import {NavigationMenu,NavigationMenuList,NavigationMenuItem,NavigationMenuTrigger,NavigationMenuContent,NavigationMenuLink} from '@/components/ui/navigation-menu';
import BrandLogo from './brand-logo';
import {clientHubTabs,personalDestinationActive} from '@/lib/client-hub-navigation';
import './account-navigation-refinements.css';
import './mobile-signout.css';
import {MobileSignout} from './mobile-signout';
import './workspace-header-compact.css';
import './workspace-mobile-glass.css';
import './apple-feedback.css';
import './header-apple.css';
import {WorkspaceAccountControls} from './workspace-account-controls';
import {navClient,navAdmin,type Ctx} from './workspace';

/** Cart icon that gives a short spring bump whenever an item is added. */
function CartIcon({count,size}:{count:number;size:number}){
 const previous=useRef(count),[bump,setBump]=useState(0);
 useEffect(()=>{if(count>previous.current)setBump(b=>b+1);previous.current=count;},[count]);
 return <ShoppingCart key={bump} size={size} className={bump?'cart-bump':undefined} aria-hidden="true"/>;
}
import {type Row} from '@/lib/shared';
import {adminAreas,adminArea} from '@/lib/admin-navigation';

type Entry=readonly [string,string,React.ElementType];
const mobileDescriptions:Record<string,string>={catalog:'כל האתרים לפרסום במקום אחד',offers:'חבילות פרסום במחירים משתלמים',pr:'כתבה עליכם באתרי החדשות הגדולים',purchased:'הכתבות, ההזמנות והעדכונים שלך'};
type Group={id:string;label:string;icon:React.ElementType;items:Entry[]};
export function navigationGroups(ctx:Ctx):Group[]{
 if(ctx.adminMode&&ctx.user?.role==='admin')return [
  {id:'knowledge-admin',label:'מדריכים וידע',icon:BookOpen,items:[['admin-knowledge','מדריכים וידע',BookOpen]]},
  {id:'work',label:'סביבת הניהול',icon:LayoutDashboard,items:adminAreas.map(a=>[a.id==='admin-approvals'?'admin-articles':a.id,a.label,navAdmin.find(n=>n[0]===a.id)?.[2]||Settings] as Entry)},
  {id:'account',label:'סביבת הלקוח',icon:Globe,items:[['catalog','מעבר לקטלוג הלקוח',Globe],['purchased','אזור הלקוח',FileText]]}
 ];
 const account:Entry[]=[];
 if(ctx.user?.role==='admin')account.push(['admin','מעבר לניהול המערכת',ShieldCheck]);
 const work:Entry[]=navClient.filter(([page])=>page==='purchased').map(([page,label,Icon])=>[page,label,Icon]);
 if(ctx.user?.role==='supplier')work.push(['supplier-workspace','פורטל ספקים',Building2]);
 return [{id:'sites',label:'אתרים ומבצעים',icon:Globe,items:navClient.slice(0,2)},{id:'pr',label:'כתבות יח״צ',icon:Newspaper,items:[['pr','כתבות יח״צ',Newspaper] as Entry]},{id:'knowledge',label:'מדריכים וידע',icon:BookOpen,items:[['knowledge','מדריכים וידע',BookOpen]]},{id:'work',label:'אזור אישי',icon:FileText,items:work},...(account.length?[{id:'account',label:'ניהול',icon:ShieldCheck,items:account}]:[])];
}
export function activeNavigation(page:string,view:string){
 if(page===view)return true;
 if(page==='admin-knowledge')return view.startsWith('admin-knowledge/');
 if(page.startsWith('admin')&&adminArea(view)?.id===page)return true;
 if(page==='purchased')return view.startsWith('purchased/')||['orders','articles','links','bulk','files'].includes(view)||view.startsWith('article/');
 if(page==='admin-articles')return view.startsWith('admin-article/');
 return false;
}
export function desktopNavigationGroups(ctx:Ctx):Group[]{
 const icons={lobby:Home,articles:FileText,orders:ShoppingCart,payments:Wallet,customers:Users,selling:Globe,profile:Settings};
 return navigationGroups(ctx).map(group=>!ctx.adminMode&&group.id==='work'?{...group,items:[...clientHubTabs.map(tab=>[tab.path,tab.label,icons[tab.id]] as Entry),['purchased/support','תמיכה',LifeBuoy],['purchased/selling','האתרים שלי',Globe],...group.items.filter(([path])=>path!=='purchased')]}:group);
}
export function WorkspaceTopNavigation({ctx,view,counts}:{ctx:Ctx;view:string;counts:Row}){
 const [open,setOpen]=useState('');const groups=desktopNavigationGroups(ctx);
 useEffect(()=>setOpen(''),[view,ctx.adminMode]);
 // Only one header menu is open at a time (the account menu listens for the same event)
 useEffect(()=>{const close=(e:Event)=>{if((e as CustomEvent).detail!=='nav')setOpen('');};window.addEventListener('header-menu-open',close);return()=>window.removeEventListener('header-menu-open',close);},[]);
 const change=(value:string)=>{setOpen(value);if(value)window.dispatchEvent(new CustomEvent('header-menu-open',{detail:'nav'}));};
 const select=(page:string)=>{setOpen('');ctx.go(page);};
 return <NavigationMenu dir="rtl" viewport={false} value={open} onValueChange={change} delayDuration={120} skipDelayDuration={200} aria-label={ctx.adminMode?'תפריט ניהול ראשי':'תפריט האתר'} className="workspace-top-navigation"><NavigationMenuList className="workspace-top-navigation-list">{!ctx.adminMode&&<NavigationMenuItem key="home"><a href="/" className="workspace-top-navigation-trigger workspace-home-link"><span className="workspace-top-navigation-icon-badge"><Home size={21} aria-hidden="true"/></span><span>דף הבית</span></a></NavigationMenuItem>}{groups.map(({id,label,icon:Icon,items})=>{
  const active=items.some(([page])=>activeNavigation(page,view));
  if(items.length===1){const [page,itemLabel,ItemIcon]=items[0];return <NavigationMenuItem key={id}><button type="button" className={'workspace-top-navigation-trigger'+(active?' is-current':'')} aria-current={active?'page':undefined} aria-label={label!==itemLabel?itemLabel:undefined} onClick={()=>select(page)}><span className="workspace-top-navigation-icon-badge"><ItemIcon size={21}/></span><span>{label}</span></button></NavigationMenuItem>;}
  return <NavigationMenuItem value={id} key={id} className="workspace-top-navigation-group"><NavigationMenuTrigger className={'workspace-top-navigation-trigger'+(active?' is-current':'')}><span className="workspace-top-navigation-icon-badge"><Icon size={21} className="workspace-top-navigation-icon" aria-hidden="true"/></span><span>{label}</span></NavigationMenuTrigger><NavigationMenuContent className={'workspace-top-navigation-panel'+(id==='work'&&!ctx.adminMode?' personal-glass-menu':items.length>8?' workspace-top-navigation-panel-wide':'')}><p className="workspace-top-navigation-caption">{label}</p><ul className="workspace-top-navigation-links">{items.map(([page,itemLabel,ItemIcon])=>{const selected=page.startsWith('purchased')?personalDestinationActive(page,view):activeNavigation(page,view);return <li key={page}><NavigationMenuLink asChild active={selected}><button type="button" data-page={page} className={"workspace-top-navigation-link"+(page==='purchased/selling'?' personal-sites-link':'')} aria-current={selected?'page':undefined} onClick={()=>select(page)}><span className="workspace-top-navigation-link-icon"><ItemIcon size={19} aria-hidden="true"/></span><span className="workspace-top-navigation-link-copy"><span>{itemLabel}</span>{id==='sites'&&mobileDescriptions[page]&&<small>{mobileDescriptions[page]}</small>}</span>{page==='offers'&&<span className="header-saving-chip">חיסכון</span>}{page==='purchased'&&counts.orders>0&&<span className="workspace-top-navigation-count">{counts.orders}</span>}</button></NavigationMenuLink></li>;})}</ul>{id==='sites'&&<p className="workspace-top-navigation-footer"><span>אין לכם זמן לבחור?</span><a href="https://wa.me/972507508850" target="_blank" rel="noreferrer"><MessageCircle size={15} aria-hidden="true"/>ייעוץ בוואטסאפ</a></p>}</NavigationMenuContent></NavigationMenuItem>;
 })}</NavigationMenuList></NavigationMenu>;
}
/** Phone menu: the personal area comes right after "דף הבית"; the other groups keep their order. Desktop is unchanged. */
function mobileNavigationGroups(ctx:Ctx):Group[]{
 const groups=navigationGroups(ctx);
 if(ctx.adminMode)return groups;
 return [...groups.filter(group=>group.id==='work'),...groups.filter(group=>group.id!=='work')];
}
export function WorkspaceMobileNavigation({ctx,view,counts}:{ctx:Ctx;view:string;counts:Row}){
 const [open,setOpen]=useState(false);
 useEffect(()=>setOpen(false),[view,ctx.adminMode]);
 useEffect(()=>{const media=window.matchMedia('(min-width: 1024px)');const close=()=>{if(media.matches)setOpen(false);};media.addEventListener('change',close);return()=>media.removeEventListener('change',close);},[]);
 const select=(page:string)=>{setOpen(false);ctx.go(page);};
 const drawerCtx={...ctx,go:select};
 return <div className="workspace-mobile-header" dir="rtl"><Sheet open={open} onOpenChange={setOpen}><SheetTrigger asChild><Button variant="ghost" size="icon" className="workspace-mobile-menu-button" aria-label="פתיחת תפריט האתר"><Menu size={25}/></Button></SheetTrigger><SheetContent side="bottom" showCloseButton={false} className="workspace-mobile-drawer header-apple-sheet" dir="rtl"><div className="workspace-mobile-drawer-top"><div className="workspace-mobile-drawer-brand"><SheetTitle className="workspace-mobile-drawer-title"><span className="sr-only">תפריט האתר</span><span aria-hidden="true"><BrandLogo className="brand-logo-drawer"/></span></SheetTitle><SheetClose asChild><Button variant="ghost" size="icon" className="workspace-mobile-close" aria-label="סגירת התפריט"><X size={23}/></Button></SheetClose></div><SheetDescription className="sr-only">תפריט האתר לפי קבוצות. בחירת עמוד תסגור את התפריט.</SheetDescription>{ctx.user?<WorkspaceAccountControls ctx={drawerCtx} compactGreeting/>:<div className="workspace-guest-welcome"><p className="workspace-guest-text"><strong>שלום</strong><small>התחברו כדי לעקוב אחרי ההזמנות, הכתבות והיתרה</small></p><a className="workspace-signin" href="/signin-with-chatgpt?return_to=/catalog" target="_top">כניסה למערכת</a></div>}</div><nav className="workspace-mobile-drawer-links" aria-label={ctx.adminMode?'תפריט ניהול':'תפריט האתר'}>{!ctx.adminMode&&<a href="/" className="workspace-mobile-drawer-link workspace-home-link"><span className="mobile-glass-icon"><Home size={21} aria-hidden="true"/></span><span className="mobile-glass-copy"><span>דף הבית</span></span><ChevronLeft className="mobile-glass-chevron" size={18} aria-hidden="true"/></a>}{mobileNavigationGroups(ctx).map(group=><section key={group.id} className="workspace-mobile-drawer-group" aria-labelledby={'mobile-nav-'+group.id}><h2 id={'mobile-nav-'+group.id}>{group.label}</h2>{group.items.filter(([page])=>page!=='support').map(([page,label,Icon])=><button type="button" key={page} data-page={page} className={'workspace-mobile-drawer-link'+(activeNavigation(page,view)?' is-current':'')} aria-current={activeNavigation(page,view)?'page':undefined} onClick={()=>select(page)}><span className="mobile-glass-icon"><Icon size={21} aria-hidden="true"/></span><span className="mobile-glass-copy"><span>{label}</span>{mobileDescriptions[page]&&<small>{mobileDescriptions[page]}</small>}</span>{page==='offers'?<span className="header-saving-chip">חיסכון</span>:page==='purchased'&&counts.orders>0?<span className="workspace-top-navigation-count">{counts.orders}</span>:<ChevronLeft className="mobile-glass-chevron" size={18} aria-hidden="true"/>}</button>)}</section>)}</nav><div className="workspace-mobile-drawer-bottom"><button type="button" className="workspace-mobile-drawer-link" onClick={()=>select(ctx.adminMode?'admin-support':'support')}><span className="mobile-glass-icon"><LifeBuoy size={21} aria-hidden="true"/></span><span className="mobile-glass-copy"><span>תמיכה</span><small>אנחנו כאן לעזור</small></span><ChevronLeft className="mobile-glass-chevron" size={18} aria-hidden="true"/></button>{ctx.user&&<MobileSignout name={ctx.user.name||ctx.user.email}/>}</div></SheetContent></Sheet><button type="button" className="workspace-mobile-brand" onClick={()=>ctx.adminMode?ctx.go('admin'):window.location.assign('/')} aria-label="MegaLinks — לדף הבית"><BrandLogo light className="brand-logo-mobile"/></button><Button className="workspace-mobile-cart" aria-label={'סל פרסום, '+(counts.cart||0)+' פריטים'} onClick={()=>ctx.go('cart')}><CartIcon count={counts.cart||0} size={18}/><span className="header-cart-count">{counts.cart||0}</span></Button></div>;
}
export default function WorkspaceHeader({ctx,view,counts,brand}:{ctx:Ctx;view:string;counts:Row;brand:string}){
 return <header className="workspace-site-header workspace-site-header-compact" dir="rtl"><WorkspaceMobileNavigation ctx={ctx} view={view} counts={counts}/><div className="workspace-desktop-header"><div className="workspace-site-header-main"><button type="button" className="workspace-site-brand" onClick={()=>ctx.adminMode?ctx.go('admin'):window.location.assign('/')} aria-label="Mega Links — לדף הבית"><BrandLogo light className="brand-logo-desktop"/></button><WorkspaceTopNavigation ctx={ctx} view={view} counts={counts}/><div className="workspace-site-header-actions">{ctx.user?<><WorkspaceAccountControls ctx={ctx} counts={counts} menu={ctx.adminMode?[]:[['purchased','כניסה לאיזור האישי',LayoutDashboard] as Entry,...(desktopNavigationGroups(ctx).find(group=>group.id==='work')?.items||[]).filter(([page])=>page==='purchased/profile')]}/></>:<a className="workspace-signin" href="/signin-with-chatgpt?return_to=/catalog" target="_top">כניסה למערכת</a>}<Button className="workspace-header-cart workspace-site-cart" onClick={()=>ctx.go('cart')}><CartIcon count={counts.cart||0} size={19}/><span>סל פרסום</span><span className="header-cart-count" aria-label={(counts.cart||0)+' פריטים'}>{counts.cart||0}</span></Button></div></div></div></header>;
}
