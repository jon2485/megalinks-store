import type {Row} from './shared';
import {one,all,parse} from './server';
import {queueMail} from './mail';
import {mailPage,mailHeading,mailDetails,mailParagraph,mailButton} from './mail-design';
const esc=(v:any)=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
export function readyWritingEmail(a:Row,customer:Row,number:string,origin:string){const url=origin+'/article/'+encodeURIComponent(a.id),title=a.title||'הכתבה שלכם';return {to:customer.email,subject:'המאמר שלכם מוכן לבדיקה · הזמנה '+number,text:'שלום '+customer.name+',\nהמאמר '+title+' מוכן לבדיקה. ניתן לערוך בעצמכם, לבקש תיקונים מהמנהל או לשלוח לפרסום.\n'+url,button:{label:'פתיחת הכתבה המוכנה',url},article_id:a.id,origin,html:mailPage({origin,title:'המאמר שלכם מוכן לבדיקה',pill:number?'הזמנה '+number:'',blocks:[
 mailHeading('המאמר שלכם מוכן לבדיקה',esc('שלום '+customer.name+', הכתבה שהזמנתם מוכנה וממתינה לכם בעורך התוכן.')),
 mailDetails([['הזמנה','<bdi>'+esc(number)+'</bdi>'],['כותרת המאמר','<bdi>'+esc(title)+'</bdi>']]),
 mailParagraph('אפשר לערוך ולשמור את הטקסט בעצמכם, לבקש תיקונים מהמנהל או לשלוח לפרסום.',{top:20}),
 mailButton('פתיחת הכתבה המוכנה',url,'תודה שבחרתם במגה לינקס',18),
]})};}
export async function writingReadyMail(a:Row,origin:string){const customer=await one('SELECT name,email FROM users WHERE id=?',a.user_id),o=parse(await one('SELECT * FROM orders WHERE id=?',a.order_id));return queueMail('email:writing-ready:'+a.id+':'+a.version,a.user_id,{...readyWritingEmail(a,customer!,String(o?.number||''),origin),demo:!!o?.demo});}
export async function writingRevisionMail(a:Row,origin:string){const d=JSON.parse(a.data),customer=await one('SELECT name FROM users WHERE id=?',a.user_id),o=parse(await one('SELECT * FROM orders WHERE id=?',a.order_id));let result:Row={};for(const user of await all("SELECT email FROM users WHERE role='admin'"))result=await queueMail('email:writing-revision:'+a.id+':'+a.version+':'+user.email,a.user_id,{to:user.email,subject:'בקשת תיקונים לכתבה · '+a.title,text:customer?.name+' · הזמנה '+o?.number+'\n'+d.writing_revision_note+'\nמסלול לאחר התיקונים: '+(d.publish_without_review?'פרסום ללא החזרה ללקוח':'החזרה ללקוח לבדיקה ומייל חדש'),button:{label:'פתיחת הכתבה לתיקון',url:origin+'/admin-article/'+encodeURIComponent(a.id)},demo:!!o?.demo,article_id:a.id,attach_writing_brief:a.id,origin});return result;}
