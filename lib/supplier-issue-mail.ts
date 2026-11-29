import type {Row} from './shared';
import {mailPage,mailHeading,mailDetails,mailNote,mailButton,mailRaw,mailParagraph} from './mail-design';

// Owner decision (22.11.2026): under the main "send the published link" button the supplier gets one small link
// to the same page, opened on the fixes/rejection option (#issue). Kept apart from the article e-mail body so the
// reopen work (hold / update e-mails) and this one merge cleanly.
const esc=(v:unknown)=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
/** Only a personal token link gets it; the demo portal has no such page. */
export const supplierIssueUrl=(link:string)=>/\/supplier\/[^/#?]+$/.test(link)?link+'#issue':'';
export function supplierIssueLinkHtml(link:string){
 const url=supplierIssueUrl(link);if(!url)return '';
 return `<p dir="rtl" style="margin:16px 0 0;font-size:14px;line-height:1.6;color:#6a7d92;text-align:center;font-family:Heebo,Arial,Helvetica,sans-serif">יש בעיה בכתבה? <a href="${esc(url)}" style="color:#0579d7;font-weight:700;text-decoration:underline">בקשת תיקונים או דחיית הכתבה</a></p>`;
}
export const supplierIssueLinkText=(link:string)=>{const url=supplierIssueUrl(link);return url?'יש בעיה בכתבה? בקשת תיקונים או דחיית הכתבה: '+url:'';};

/** The admin's answer when the supplier's request is closed without changing the article: the supplier may publish. */
export function supplierAnswerEmailHtml(article:Row,websiteName:string,counterLabel:string,link:string,origin:string,type:string,note:string){
 // type 'link' (23.11.2026): the admin checked by hand a link the system could not read, and did not approve it.
 const isLink=type==='link';
 const title=isLink?'הקישור ששלחתם לא אושר':type==='reject'?'הכתבה נשארת לפרסום':'אפשר לפרסם את הכתבה כמו שהיא';
 const lead=isLink?'בדקנו בעצמנו את הקישור ששלחתם, ולא יכולנו לאשר אותו. ההסבר שלנו כאן. אחרי התיקון, שלחו את הקישור שוב.':type==='reject'?'בדקנו את בקשת הדחייה שלכם, והכתבה נשארת לפרסום. ההסבר שלנו כאן.':'בדקנו את בקשת התיקונים שלכם. הכתבה נשארת כמו שהיא, וההסבר שלנו כאן.';
 // Design A (owner, 29.11.2026).
 return mailPage({origin,title,pill:isLink?'בדיקת הקישור':'תשובה לבקשה שלכם',blocks:[
  mailHeading(title,lead),
  mailDetails([[counterLabel||websiteName||'כותרת הכתבה','<bdi>'+esc(article.title)+'</bdi>']]),
  mailNote('מה כתבנו לכם',`<span style="white-space:pre-wrap">${esc(note)}</span>`,'amber'),
  link?mailButton(isLink?'שליחת קישור מתוקן':'שליחת הקישור לכתבה שפורסמה',link):'',
  link?mailRaw(supplierIssueLinkHtml(link),0):'',
  mailParagraph('כל פרטי הכתבה והקבצים נמצאים במייל הראשון בשרשור הזה.',{center:true,small:true,top:14}),
 ]});
}
