// The customer's article e-mails, one family (owner, 22.11.2026), in design A since 29.11.2026 (lib/mail-design.ts): a pill,
// the heading, labelled rows (site, article title, order), one highlighted box, one button, and a short service footer
// (why the mail came, the personal area, reply for questions; a service mail has no unsubscribe link).
// Three kinds: returned for a fix, cancelled, published. None of them says who asked for what (owner: "הוא לא אמור
// לדעת מי ביקש"); the box holds the admin's own words.
import {escapeHtml as esc,richLine} from './mail-template';
import {mailPage,mailHeading,mailDetails,mailNote,mailButton,serviceFooter,blue,type Tone} from './mail-design';

export type ArticleMailBase={origin:string;site:string;siteUrl?:string;title:string;orderNumber?:string;name?:string;url:string};
export type FixRequestMail=ArticleMailBase&{note:string};
export type CancelledMail=ArticleMailBase&{note:string;full:boolean;refund?:string};
export type PublishedMail=ArticleMailBase&{publishedUrl:string;publishedOn?:string};
const host=(url:string)=>{try{const u=new URL(url);return u.host.replace(/^www\./,'')+u.pathname.replace(/\/$/,'');}catch{return '';}};
const siteName=(site:string)=>site.trim()||'שהזמנת';
const hello=(name?:string)=>name?'שלום '+name+',':'';

export const fixRequestSubject=(site:string)=>'המאמר שלך לאתר '+siteName(site)+' דורש תיקון';
export const cancelledSubject=(site:string,full=true)=>(full?'המאמר שלך לאתר ':'פרסום המאמר שלך באתר ')+siteName(site)+' בוטל';
export const publishedSubject=(site:string)=>'המאמר שלך פורסם באתר '+siteName(site);

function rowsText(m:ArticleMailBase,extra:[string,string][]=[]){
 return ['אתר: '+m.site+(m.siteUrl&&host(m.siteUrl)?' · '+host(m.siteUrl):''),'כותרת המאמר: '+m.title,m.orderNumber?'מספר הזמנה: '+m.orderNumber:'',...extra.map(([l,v])=>l+': '+v)].filter(Boolean).join('\n');
}

type Layout={m:ArticleMailBase;tone:Tone;badge:string;heading:string;intro:string;extra?:[string,string][];boxLabel?:string;boxHtml?:string;button:{label:string;url:string};after?:string};
// Design A (owner, 29.11.2026): the pill names what happened, then the greeting, the article's details,
// the admin's words (when there are any), and the button last.
function layout(x:Layout){
 const {m}=x;
 const siteValue=esc(m.site)+(m.siteUrl&&host(m.siteUrl)?`<br><a href="${esc(m.siteUrl)}" dir="ltr" style="color:${blue};text-decoration:none;font-weight:400;font-size:14px;unicode-bidi:isolate;white-space:nowrap">${esc(host(m.siteUrl))}</a>`:'');
 const intro=(m.name?esc(hello(m.name))+' ':'')+esc(x.intro);
 return mailPage({origin:m.origin,title:x.heading,pill:x.badge,tone:x.tone,blocks:[
  mailHeading(esc(x.heading),intro),
  mailDetails([['אתר',siteValue],['כותרת המאמר',`<bdi>${esc(m.title)}</bdi>`],...(m.orderNumber?[['מספר הזמנה',`<bdi>${esc(m.orderNumber)}</bdi>`]] as [string,string][]:[]),...(x.extra||[]).map(([l,v])=>[l,`<bdi>${esc(v)}</bdi>`] as [string,string])]),
  x.boxHtml?mailNote(x.boxLabel||'',x.boxHtml,x.tone):'',
  mailButton(x.button.label,x.button.url,x.after?esc(x.after):''),
 ],footer:serviceFooter(m.origin)});
}
const noteHtml=(note:string)=>String(note||'').split('\n').map(l=>richLine(l)).join('<br>');

// (a) Returned for a fix.
const FIX_INTRO='בדקנו את המאמר ששלחת. לפני שהוא יוצא לפרסום צריך לתקן בו כמה דברים.',FIX_AFTER='אחרי התיקון לוחצים שוב על "שליחה לפרסום", והמאמר חוזר אלינו לבדיקה.';
export function fixRequestText(m:FixRequestMail){
 return [hello(m.name),FIX_INTRO,rowsText(m),'מה צריך לתקן:\n'+m.note,'פתיחת המאמר לתיקון: '+m.url,FIX_AFTER].filter(Boolean).join('\n\n');
}
export function fixRequestEmailHtml(m:FixRequestMail){
 return layout({m,tone:'amber',badge:'נדרש תיקון לפני הפרסום',heading:fixRequestSubject(m.site),intro:FIX_INTRO,boxLabel:'מה צריך לתקן',boxHtml:noteHtml(m.note),button:{label:'פתיחת המאמר לתיקון',url:m.url},after:FIX_AFTER});
}

// (b) Cancelled: the whole article, or only its publication (the writing stays).
const cancelIntro=(full:boolean)=>full?'המאמר בוטל ולא יפורסם.':'פרסום המאמר בוטל. שירות הכתיבה נשאר בהזמנה.';
export function cancelledText(m:CancelledMail){
 return [hello(m.name),cancelIntro(m.full),rowsText(m,m.refund?[['הזיכוי',m.refund]]:[]),'סיבת הביטול:\n'+m.note,'צפייה בפרטי המאמר: '+m.url].filter(Boolean).join('\n\n');
}
export function cancelledEmailHtml(m:CancelledMail){
 return layout({m,tone:'rose',badge:m.full?'המאמר בוטל':'הפרסום בוטל',heading:cancelledSubject(m.site,m.full),intro:cancelIntro(m.full),extra:m.refund?[['הזיכוי',m.refund]]:[],boxLabel:'סיבת הביטול',boxHtml:noteHtml(m.note),button:{label:'צפייה בפרטי המאמר',url:m.url}});
}

// (c) Published, with the live link.
const PUBLISHED_INTRO='המאמר שלך עלה לאוויר. אפשר לצפות בו ולשתף אותו.';
export function publishedText(m:PublishedMail){
 return [hello(m.name),PUBLISHED_INTRO,rowsText(m,m.publishedOn?[['תאריך הפרסום',m.publishedOn]]:[]),'הקישור לכתבה:\n'+m.publishedUrl,'פרטי המאמר באזור האישי: '+m.url].filter(Boolean).join('\n\n');
}
// Owner (29.11.2026): only the button leads to the article, the address is not written out as well.
export function publishedEmailHtml(m:PublishedMail){
 return layout({m,tone:'green',badge:'המאמר פורסם',heading:publishedSubject(m.site),intro:PUBLISHED_INTRO,extra:m.publishedOn?[['תאריך הפרסום',m.publishedOn]]:[],button:{label:'לצפייה בכתבה שפורסמה',url:m.publishedUrl},after:'כל הפרטים נשמרים גם באזור האישי, בכתבות שלי.'});
}

