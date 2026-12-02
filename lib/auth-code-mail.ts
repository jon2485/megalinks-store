// 02.12.2026 (owner approved the mockup): the one-time code for opening an account with e-mail + password, or for
// choosing a new password. The gateway makes the code, keeps only its hash, and asks the app (loopback + automation
// key) to mail it through the site's normal e-mail connection. The code is not kept after the mail is sent.
import {stmt,now,assert,uid} from './server';
import {queueMail} from './mail';

export async function sendAuthCode(body:any,origin:string){
 const email=String(body?.email||'').trim().toLowerCase(),code=String(body?.code||''),purpose=body?.purpose==='reset'?'reset':body?.purpose==='admin'?'admin':'signup';
 assert(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)&&email.length<=254,'כתובת דוא״ל לא תקינה');
 assert(/^\d{6}$/.test(code),'קוד לא תקין');
 const subject=purpose==='reset'?'קוד לבחירת סיסמה חדשה: '+code:purpose==='admin'?'קוד כניסה לניהול מגה לינקס: '+code:'קוד האימות שלך במגה לינקס: '+code;
 // 02.12.2026: an administrator gets a code on every sign-in. If they did not just sign in, someone has their password.
 const text=purpose==='admin'?'מישהו נכנס עכשיו לחשבון הניהול שלך במגה לינקס.\nהקוד שלך: '+code+'\nהקוד תקף ל-15 דקות. מזינים אותו במסך שנשאר פתוח אצלך.\nלא את/ה? אל תמסרו את הקוד לאף אחד, והחליפו מיד את הסיסמה של חשבון ה-Google או של הכניסה לניהול.':
  (purpose==='reset'?'ביקשת לבחור סיסמה חדשה במגה לינקס.':'כמעט סיימנו לפתוח לך חשבון במגה לינקס.')+
  '\nהקוד שלך: '+code+'\nהקוד תקף ל-15 דקות. מזינים אותו במסך שנשאר פתוח אצלך.\nלא ביקשת? אפשר להתעלם מהמייל הזה, ושום דבר לא ישתנה.';
 const id='email:auth-code:'+uid();
 const sent:any=await queueMail(id,'system',{to:email,subject,text,origin});
 const status=String(sent?.status||'');
 // The code must not stay in the mail queue. A mail that did not go out is removed (it must not go out later,
 // when the code is no longer valid); one that went out keeps only a note.
 if(status==='succeeded')await stmt("UPDATE jobs SET data=json_set(data,'$.text','(קוד חד־פעמי הוסר)','$.subject',?) WHERE id=?",purpose==='reset'?'קוד לבחירת סיסמה חדשה':purpose==='admin'?'קוד כניסה לניהול':'קוד אימות לפתיחת חשבון',id).run().catch(()=>{});
 else await stmt('DELETE FROM jobs WHERE id=?',id).run().catch(()=>{});
 return {status:'ok',sent:status==='succeeded',mail_status:status,at:now()};
}
