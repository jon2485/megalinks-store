// E-mail preferences (owner, 03.12.2026). A customer can turn off some kinds of service e-mail in "פרטי החשבון",
// or from the e-mail itself with one click and no sign-in. Mails about money and orders are always sent.
// One record per user, 'mail-prefs:<user id>': {off:[kinds], token}. The token is random and personal; it is the only
// key of the unsubscribe link, so the link never carries the e-mail address.
// The marketing consent ("עדכונים ומבצעים") keeps its own record (lib/marketing-consent.ts); the store sends no
// marketing mail itself.
import {stmt,one,now,uid} from './server';
import {escapeHtml as esc} from './mail-template';
import {BRAND,F,blue,line} from './mail-design';
import type {Row} from './shared';

export const MAIL_KINDS=['articles','quotes','support'] as const;
export type MailKind=typeof MAIL_KINDS[number];
export const MAIL_KIND_LABELS:Record<MailKind,string>={articles:'עדכונים על הכתבות שלי',quotes:'תזכורות להצעות מחיר',support:'פניות לתמיכה'};
const isKind=(k:unknown):k is MailKind=>MAIL_KINDS.includes(k as MailKind);

// Which kind a queued e-mail is, from its job id. Only mails to the customer are listed; anything else has no kind.
const OPTIONAL:[string,MailKind][]=[
 ['email:published:','articles'],['email:revisions:','articles'],['email:cancelled:','articles'],['email:writing-ready:','articles'],['email:ai-drafts:','articles'],
 ['email:price-quote-reminder:','quotes'],
 ['email:ticket-reply:','support'],['email:ticket-closed:','support'],
];
// Customer mails about money and orders: always sent, and their footer says so.
const ALWAYS=['email:payment-approved:','email:invoice:','email:green-invoice:','email:gi-official:','email:cancel-approved:','email:cancel-rejected:','email:decision:','email:order-statement:','email:price-quote:'];
export function mailKindOf(jobId:string):MailKind|'always'|null{
 const id=String(jobId||'');
 for(const [prefix,kind] of OPTIONAL)if(id.startsWith(prefix))return kind;
 return ALWAYS.some(p=>id.startsWith(p))?'always':null;
}

const recordId=(userId:string)=>'mail-prefs:'+userId;
const readRow=async(userId:string)=>{const row=await one('SELECT data FROM records WHERE id=?',recordId(userId));try{return row?JSON.parse(row.data) as Row:null;}catch{return null;}};

export async function mailPrefs(userId:string){
 const data=await readRow(userId),off=new Set((data?.off||[]).filter(isKind));
 return Object.fromEntries(MAIL_KINDS.map(k=>[k,!off.has(k)])) as Record<MailKind,boolean>;
}

// Saves the kinds that are on/off. Unknown keys are ignored; a kind not given keeps its state.
export async function setMailPrefs(user:Row,changes:Record<string,unknown>,source:'account'|'link'){
 const data=await readRow(user.id),off=new Set<MailKind>((data?.off||[]).filter(isKind)),before=[...off].sort().join(',');
 for(const [k,v] of Object.entries(changes||{}))if(isKind(k)&&typeof v==='boolean'){if(v)off.delete(k);else off.add(k);}
 const after=[...off].sort().join(',');
 if(after!==before){
  const stamp=now(),next={...(data||{}),off:[...off],updated_at:stamp,history:[...(data?.history||[]),{off:[...off],at:stamp,source}].slice(-20)};
  await stmt('INSERT INTO records(id,kind,user_id,data,created,updated) VALUES (?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET data=excluded.data,updated=excluded.updated',recordId(user.id),'mail_prefs',user.id,JSON.stringify(next),stamp,stamp).run();
  await stmt('INSERT INTO activity(id,user_id,resource,action,data,created) VALUES (?,?,?,?,?,?)',uid(),user.id,recordId(user.id),'עדכון העדפות קבלת מיילים',JSON.stringify({off:[...off],source}),stamp).run();
 }
 return mailPrefs(user.id);
}

// The user's personal unsubscribe token, created the first time a mail needs it.
async function mailToken(userId:string){
 const data=await readRow(userId);if(data?.token)return String(data.token);
 const token=crypto.randomUUID().replace(/-/g,'')+crypto.randomUUID().replace(/-/g,''),stamp=now();
 await stmt("INSERT INTO records(id,kind,user_id,data,created,updated) VALUES (?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET data=json_set(data,'$.token',COALESCE(json_extract(data,'$.token'),?)),updated=excluded.updated",recordId(userId),'mail_prefs',userId,JSON.stringify({off:[],token}),stamp,stamp,token).run();
 return String((await readRow(userId))?.token||token);
}

// The user an unsubscribe link belongs to, or null when the token does not match.
export async function userByMailToken(userId:string,token:string){
 if(!/^[\w-]{1,80}$/.test(userId)||!/^[0-9a-f]{64}$/.test(token))return null;
 const data=await readRow(userId);if(!data?.token||String(data.token).length!==token.length)return null;
 let diff=0;for(let i=0;i<token.length;i++)diff|=token.charCodeAt(i)^String(data.token).charCodeAt(i);
 return diff?null:await one('SELECT * FROM users WHERE id=?',userId);
}

export const unsubscribeUrl=(origin:string,userId:string,kind:MailKind,token:string)=>origin+'/api/unsubscribe/'+encodeURIComponent(userId)+'/'+kind+'/'+token;

const footerLink=(href:string,label:string)=>`<a href="${esc(href)}" style="color:${blue};text-decoration:underline;white-space:nowrap">${label}</a>`;
const footerBlock=(inner:string)=>`<span style="display:block;margin:10px auto 0;padding-top:10px;border-top:1px solid ${line};max-width:440px;font-family:${F}">${inner}</span>`;
// The line above the brand at the bottom of the mail (mockup approved 03.12.2026). A mail without the standard
// footer (no BRAND in it) is left as it is.
function withFooterLine(html:string,block:string){
 const at=html.lastIndexOf(BRAND);if(at<0)return html;
 const br=html.lastIndexOf('<br>',at),cut=br>=0&&at-br===4?br:at;
 return html.slice(0,cut)+block+(cut===br?'':'<br>')+html.slice(cut);
}

// Called by sendQueuedMail for a customer mail. Returns skip:true when the customer turned this kind off; otherwise
// the footer line and, for a kind that can be turned off, the List-Unsubscribe headers (one click in Gmail).
export async function applyMailPrefs(jobId:string,to:unknown,origin:string,payload:Row):Promise<{skip:boolean}>{
 const kind=mailKindOf(jobId);if(!kind)return {skip:false};
 const address=String(to||'').trim().toLowerCase();if(!address||/[,;\s]/.test(address))return {skip:false};
 const user=await one('SELECT id FROM users WHERE lower(email)=? LIMIT 1',address);if(!user)return {skip:false};
 const manage=origin?origin+'/purchased/profile?tab=emails':'';
 if(kind==='always'){
  if(manage&&payload.html)payload.html=withFooterLine(String(payload.html),footerBlock('זה מייל על ההזמנה שלך, ולכן הוא נשלח תמיד. '+footerLink(manage,'ניהול העדפות קבלת מיילים')));
  return {skip:false};
 }
 if(!(await mailPrefs(String(user.id)))[kind])return {skip:true};
 if(!origin)return {skip:false};
 const link=unsubscribeUrl(origin,String(user.id),kind,await mailToken(String(user.id)));
 if(payload.html)payload.html=withFooterLine(String(payload.html),footerBlock('רוצה להפסיק לקבל מיילים מסוג זה? '+footerLink(link,'הסרה בלחיצה אחת')+' · '+footerLink(manage,'ניהול העדפות קבלת מיילים')));
 payload.text=[payload.text,'להפסקת מיילים מסוג זה: '+link].filter(Boolean).join('\n\n');
 payload.headers={...(payload.headers||{}),'List-Unsubscribe':'<'+link+'>','List-Unsubscribe-Post':'List-Unsubscribe=One-Click'};
 return {skip:false};
}

// The page the unsubscribe link opens. GET only shows it and posts back from the page (a mail scanner that opens
// links does not unsubscribe anyone); POST makes the change. Gmail's one-click button posts directly.
export function unsubscribePage(o:{state:'confirm'|'done'|'undone'|'invalid';kind?:MailKind;origin:string;action?:string}){
 const label=o.kind?MAIL_KIND_LABELS[o.kind]:'';
 const title=o.state==='invalid'?'הקישור אינו תקין':o.state==='undone'?'ההסרה בוטלה':o.state==='done'?'הוסרת מהמיילים מסוג זה':'להסיר אותך מהמיילים מסוג זה?';
 const body=o.state==='invalid'?'ייתכן שהקישור הועתק חלקית. אפשר לנהל את קבלת המיילים מהאזור האישי.':o.state==='undone'?`תמשיך לקבל מיילים מסוג "${esc(label)}".`:o.state==='done'?`לא נשלח לך יותר מיילים מסוג "${esc(label)}". מיילים על הזמנות, תשלומים וחשבוניות ימשיכו להגיע.`:`לחיצה על "הסרה" תפסיק את המיילים מסוג "${esc(label)}".`;
 const manage=esc(o.origin+'/purchased/profile?tab=emails');
 const btn='display:inline-flex;align-items:center;justify-content:center;box-sizing:border-box;min-height:46px;padding:10px 22px;border-radius:14px;font:700 16px/1.3 '+F+';cursor:pointer;text-decoration:none;margin:0';
 const action=o.action?esc(o.action):'';
 const actions=o.state==='invalid'?`<a href="${manage}" style="${btn};background:${blue};color:#fff;border:0">ניהול העדפות קבלת מיילים</a>`
  :o.state==='confirm'?`<form method="post" action="${action}" id="f"><input type="hidden" name="do" value="off"><button style="${btn};background:${blue};color:#fff;border:0">הסרה</button></form>`
  :`<form method="post" action="${action}" style="margin:0"><input type="hidden" name="do" value="${o.state==='done'?'on':'off'}"><button style="${btn};background:#fff;color:#071f4b;border:1px solid #b5dce7">${o.state==='done'?'ביטול ההסרה':'הסרה'}</button></form> <a href="${manage}" style="${btn};background:${blue};color:#fff;border:0;">ניהול העדפות קבלת מיילים</a>`;
 return `<!doctype html><html lang="he" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${esc(title)} · Mega Links</title></head>
<body style="margin:0;background:#eef3f8;font-family:${F};color:#071f4b">
<main style="max-width:560px;margin:48px auto;padding:0 16px">
<div style="background:#fff;border-radius:22px;box-shadow:0 8px 30px #13768a14;overflow:hidden">
<div style="height:6px;background:linear-gradient(90deg,#5b7cf0,#1cc6d8)"></div>
<div style="padding:28px 28px 32px;text-align:right">
<img src="${esc(o.origin)}/brand/megalinks-logo-dark.png" width="150" alt="MegaLinks" style="display:block;width:150px;height:auto;margin-bottom:24px">
<h1 style="margin:0 0 10px;font-size:24px;font-weight:700;line-height:1.4">${esc(title)}</h1>
<p style="margin:0 0 24px;font-size:16px;line-height:1.7;color:#425574">${body}</p>
<div style="display:flex;flex-wrap:wrap;gap:10px;align-items:center">${actions}</div>
</div></div></main>${o.state==='confirm'?'<script>document.getElementById("f").submit()</script>':''}</body></html>`;
}
