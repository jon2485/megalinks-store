import {env} from 'cloudflare:workers';
import type {Row} from './shared';
import {all,connection,mapIn,now,parse} from './server';
import {queueMail} from './mail';
import {supplierLateSql} from './writing-workflow';

// Owner 01.12.2026: an article that has waited with its supplier for more than SUPPLIER_LATE_DAYS (2) days without a
// publication link gets the same reminder the admin's "שליחת תזכורת" button sends, automatically. It repeats every
// REPEAT_DAYS, counted from the last reminder of any kind (a manual reminder counts too), at most MAX_AUTO times per
// article. Only on working days, Sunday to Thursday 09:00-18:00 Israel time; a reminder that falls due at night or on a
// weekend goes out on the next working morning. Articles waiting for a cancellation, refunded, or whose link waits for
// the admin's manual check are left out (supplierLateSql), and so are demo orders.
export const AUTO_REMINDER_REPEAT_DAYS=2;
export const AUTO_REMINDER_MAX=5;
const PER_RUN=20;

/** A reminder job id is 'reminder:<article id>:<YYYY-MM-DD>'. Its rows sit between these two keys, so the primary-key
 *  index finds them without LIKE (D1 refuses LIKE patterns longer than 50 bytes). */
export const reminderRange=(a:string)=>`j.kind='email' AND j.id>'reminder:'||${a}||':' AND j.id<'reminder:'||${a}||';'`;

export function israelWorkingHours(at=new Date()){
 const parts=Object.fromEntries(new Intl.DateTimeFormat('en-US',{timeZone:'Asia/Jerusalem',weekday:'short',hour:'2-digit',hourCycle:'h23'}).formatToParts(at).map(p=>[p.type,p.value]));
 const hour=Number(parts.hour);
 return ['Sun','Mon','Tue','Wed','Thu'].includes(String(parts.weekday))&&hour>=9&&hour<18;
}

/** The last reminder (manual or automatic) of each article, read once for a page of articles. */
export async function lastReminders(ids:string[]){
 if(!ids.length)return new Map<string,Row>();
 const rows=await all(`SELECT v.value AS id,(SELECT j.created FROM jobs j WHERE ${reminderRange('v.value')} ORDER BY j.created DESC LIMIT 1) AS at,(SELECT COALESCE(json_extract(j.data,'$.auto_reminder'),0) FROM jobs j WHERE ${reminderRange('v.value')} ORDER BY j.created DESC LIMIT 1) AS auto FROM json_each(?) v`,JSON.stringify([...new Set(ids)]));
 return new Map(rows.filter(r=>r.at).map(r=>[String(r.id),{at:r.at,auto:Number(r.auto)?1:0}]));
}

export async function autoSupplierReminders(at=new Date()){
 if(!israelWorkingHours(at))return {auto_reminders:0};
 // Staging sends real e-mail. There an automatic reminder goes out only while the test inbox is set, so a trial never
 // reaches a real supplier.
 if(String((env as unknown as Record<string,unknown>).POSTFLOW_DEPLOYMENT_ENV||'')==='staging'&&!String((await connection('email'))?.test_to||'').trim())return {auto_reminders:0};
 const since=new Date(at.getTime()-AUTO_REMINDER_REPEAT_DAYS*86400000).toISOString();
 const due=await all(`SELECT * FROM (SELECT a.id,a.user_id,a.title,
   (SELECT MAX(j.created) FROM jobs j WHERE ${reminderRange('a.id')}) AS last_at,
   (SELECT COUNT(*) FROM jobs j WHERE ${reminderRange('a.id')} AND COALESCE(json_extract(j.data,'$.auto_reminder'),0)=1) AS autos
  FROM articles a JOIN orders o ON o.id=a.order_id
  WHERE ${supplierLateSql('a')} AND COALESCE(json_extract(o.data,'$.demo'),0)=0 AND COALESCE(json_extract(a.data,'$.demo'),0)=0)
  WHERE (last_at IS NULL OR last_at<?) AND autos<? ORDER BY COALESCE(last_at,'') LIMIT ?`,since,AUTO_REMINDER_MAX,PER_RUN);
 if(!due.length)return {auto_reminders:0};
 const originals=await mapIn('jobs','id',due.map(a=>'email:supplier:'+a.id),"kind='email'"),day=now().slice(0,10);
 let sent=0;
 for(const a of due){const original=parse(originals.get('email:supplier:'+a.id)||null);if(!original)continue;
  await queueMail('reminder:'+a.id+':'+day,a.user_id,{...original.data,subject:'תזכורת לפרסום: '+a.title,auto_reminder:1});sent++;}
 return {auto_reminders:sent};
}
