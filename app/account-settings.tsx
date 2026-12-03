'use client';
import React,{useEffect,useState} from 'react';
import {Mail,UserRound,Save,LogOut,LoaderCircle,CheckCircle2,Megaphone,FileText,ReceiptText,MessagesSquare,ShieldCheck,Wallet,KeyRound,Lock} from 'lucide-react';
import './account-email-prefs.css';
import {Switch} from '@/components/ui/switch';
import {ACCOUNT_MARKETING_TITLE} from '@/lib/marketing-wording';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';
import {api} from '@/lib/client';
import {type Ctx,ErrorBox} from './workspace';
import PrivacyNote from './privacy-note';

// The newsletter consent: off unless the customer turns it on; turning it off removes them from the next list export.
// Drawn as a sibling of the account e-mail box above it: icon tile, title and status, and the switch at the end.
// 03.12.2026: it moved into the "העדפות קבלת מיילים" tab, as the last switch there; its state lives in EmailPrefs so
// "ביטול סימון של כולם" turns it off too.
function PrefRow({id,icon,title,status,on,busy,green,onChange}:{id:string;icon:React.ReactNode;title:string;status:React.ReactNode;on:boolean;busy:boolean;green?:boolean;onChange:(v:boolean)=>void}){
 return <div className="account-marketing" data-on={on} data-green={green?'true':undefined}>
  {icon}
  <div className="account-marketing-text"><label htmlFor={id}>{title}</label><small id={id+'-status'}>{status}</small></div>
  <Switch id={id} aria-describedby={id+'-status'} checked={on} disabled={busy} onCheckedChange={v=>onChange(v===true)}/>
 </div>;
}

// The service e-mails a customer can turn off (lib/mail-prefs.ts MAIL_KINDS); the rest are always sent (mockup approved
// 03.12.2026, without the link-exchanges row). Each switch saves at once, like the newsletter switch always did.
const KINDS:[string,React.ReactNode,string,string][]=[
 ['articles',<FileText key="i" size={20} aria-hidden="true"/>,'עדכונים על הכתבות שלי','כתבה פורסמה, בקשה לתיקון, כתבה בוטלה, טיוטות AI מוכנות'],
 ['quotes',<ReceiptText key="i" size={20} aria-hidden="true"/>,'תזכורות להצעות מחיר','תזכורת יום לפני שהצעת מחיר שקיבלתם פגה'],
 ['support',<MessagesSquare key="i" size={20} aria-hidden="true"/>,'פניות לתמיכה','תשובה חדשה לפנייה שלכם, ופנייה שטופלה'],
];
const ALWAYS:[React.ReactNode,string][]=[
 [<ShieldCheck key="i" size={20} aria-hidden="true"/>,'אישור הזמנה ותשלום'],
 [<ReceiptText key="i" size={20} aria-hidden="true"/>,'חשבוניות, קבלות ומסמכי הזמנה'],
 [<Wallet key="i" size={20} aria-hidden="true"/>,'יתרה, זיכויים והחזרים'],
 [<FileText key="i" size={20} aria-hidden="true"/>,'ביטול הזמנה (אישור או דחייה)'],
 [<KeyRound key="i" size={20} aria-hidden="true"/>,'קוד כניסה לחשבון'],
];
function EmailPrefs({ctx}:{ctx:Ctx}){
 const [prefs,setPrefs]=useState<Record<string,boolean>|null>(null),[marketing,setMarketing]=useState(!!ctx.user?.marketing?.subscribed),[since,setSince]=useState<string>(ctx.user?.marketing?.subscribed?ctx.user?.marketing?.at||'':''),[busy,setBusy]=useState(false),[error,setError]=useState('');
 useEffect(()=>{let live=true;api('me/mail-prefs').then((out:{prefs?:Record<string,boolean>})=>{if(live)setPrefs(out?.prefs||{});}).catch(e=>{if(live){setError((e as Error).message);setPrefs({});}});return ()=>{live=false;};},[]);
 const savePrefs=async(changes:Record<string,boolean>,note:string)=>{const out=await ctx.run(()=>api('me/mail-prefs','PATCH',{prefs:changes}),note);setPrefs(out?.prefs||{...prefs,...changes});};
 const saveMarketing=async(next:boolean,note:string)=>{const out=await ctx.run(()=>api('me/marketing','PATCH',{subscribed:next}),note);setMarketing(next);setSince(next?out?.marketing?.at||new Date().toISOString():'');};
 const act=async(fn:()=>Promise<void>)=>{if(busy)return;setBusy(true);setError('');try{await fn();}catch(e){setError((e as Error).message);}finally{setBusy(false);}};
 const allOff=()=>act(async()=>{const changes=Object.fromEntries(KINDS.map(([k])=>[k,false]));await savePrefs(changes,'כל המיילים שאפשר לכבות כובו');if(marketing)await saveMarketing(false,'');});
 const date=since?new Date(since).toLocaleDateString('he-IL'):'';
 const anyOn=marketing||KINDS.some(([k])=>prefs?.[k]!==false);
 return <div className="ep-panel" role="tabpanel" id="account-tab-emails" aria-labelledby="account-tab-emails-button">
  <p className="ep-intro">בחרו אילו מיילים תרצו לקבל מאיתנו. השינוי נשמר מיד.</p>
  <h3 className="ep-h">מיילים שאפשר לכבות</h3>
  {!prefs?<p className="ep-loading"><LoaderCircle size={18} className="animate-spin"/>טוען…</p>:<div className="ep-list">
   {KINDS.map(([k,icon,title,sub])=><PrefRow key={k} id={'mail-pref-'+k} icon={icon} title={title} status={sub} on={prefs[k]!==false} busy={busy} onChange={v=>act(()=>savePrefs({[k]:v},v?'תקבלו שוב מיילים מסוג זה':'לא נשלח לכם יותר מיילים מסוג זה'))}/>)}
   <PrefRow id="account-marketing" icon={<Megaphone size={20} aria-hidden="true"/>} title={ACCOUNT_MARKETING_TITLE} green status={marketing?<>רשומים{date&&<> מ-<bdi>{date}</bdi></>} · אפשר להסיר בכל עת</>:'לא חובה · אפשר להסיר בכל עת'} on={marketing} busy={busy} onChange={v=>act(()=>saveMarketing(v,v?'נרשמתם לעדכונים במייל':'הוסרתם מרשימת הדיוור'))}/>
  </div>}
  <ErrorBox error={error}/>
  <button type="button" className="ep-off" disabled={busy||!prefs||!anyOn} onClick={allOff}>ביטול סימון של כולם</button>
  <h3 className="ep-h">נשלחים תמיד</h3>
  <p className="ep-note">מיילים על כסף ועל ההזמנות שלכם. הם חלק מהשירות, ולכן אי אפשר לכבות אותם.</p>
  <ul className="ep-always">{ALWAYS.map(([icon,title])=><li key={title}>{icon}<span>{title}</span><em><Lock size={14} aria-hidden="true"/>תמיד נשלח</em></li>)}</ul>
 </div>;
}

export default function AccountSettings({ctx}:{ctx:Ctx}){
 const [values,setValues]=useState(()=>({name:ctx.user?.name||'',phone:ctx.user?.phone||'',company:ctx.user?.company||''}));
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[saved,setSaved]=useState(false);
 // 03.12.2026: two tabs inside the card (rendered only in the browser, after the account loads); ?tab=emails (the link at the bottom of every customer e-mail) opens the e-mail one.
 const [tab,setTab]=useState<'details'|'emails'>(()=>{try{return new URLSearchParams(window.location.search).get('tab')==='emails'?'emails':'details';}catch{return 'details';}});
 const pick=(key:'details'|'emails')=>{setTab(key);try{const u=new URL(window.location.href);if(key==='emails')u.searchParams.set('tab','emails');else u.searchParams.delete('tab');window.history.replaceState(window.history.state,'',u.toString());}catch{/* the tab still changes */}};
 const save=async(event:React.FormEvent)=>{event.preventDefault();if(busy)return;setBusy(true);setError('');setSaved(false);try{await ctx.run(()=>api('me','PATCH',{...values,name:values.name.trim()}),'פרטי החשבון נשמרו');setSaved(true);}catch(e){setError((e as Error).message);}finally{setBusy(false);}};
 return <section className="account-settings-page azure-page-theme" dir="rtl"><header className="account-settings-hero"><h1>הגדרות חשבון</h1><p>עדכון הפרטים שיופיעו בהזמנות שלכם.</p></header><div className="account-settings-card"><div className="account-settings-heading"><UserRound size={24} aria-hidden="true"/><div><h2>פרטי החשבון</h2><p>{ctx.user?.name}</p></div></div><div className="ep-tabs" role="tablist" aria-label="פרטי החשבון">{([['details','פרטים אישיים',<UserRound key="i" size={18} aria-hidden="true"/>],['emails','העדפות קבלת מיילים',<Mail key="i" size={18} aria-hidden="true"/>]] as const).map(([key,label,icon])=><button key={key} type="button" role="tab" id={'account-tab-'+key+'-button'} aria-controls={'account-tab-'+key} aria-selected={tab===key} onClick={()=>pick(key)}>{icon}{label}</button>)}</div>{tab==='emails'?<EmailPrefs ctx={ctx}/>:<div role="tabpanel" id="account-tab-details" aria-labelledby="account-tab-details-button"><div className="account-settings-email"><Mail size={21} aria-hidden="true"/><div><span>החשבון המחובר</span><bdi>{ctx.user?.email}</bdi></div></div><form onSubmit={save}><div className="account-settings-fields">{[['name','שם מלא','text'],['phone','טלפון','tel'],['company','שם חברה','text']].map(([key,label,type])=><label key={key} htmlFor={'account-'+key}><span>{label}</span><Input id={'account-'+key} autoComplete={key==='name'?'name':key==='phone'?'tel':key==='company'?'organization':undefined} type={type} dir={type==='tel'?'ltr':'rtl'} className="text-right" style={type==='tel'?{textAlign:'right'}:undefined} required={key==='name'} maxLength={key==='phone'?50:200} disabled={busy} value={values[key as keyof typeof values]} onChange={e=>{setValues(v=>({...v,[key]:e.target.value}));setSaved(false);}}/></label>)}</div><ErrorBox error={error}/>{saved&&<p className="account-settings-success" role="status"><CheckCircle2 size={18}/>השינויים נשמרו בהצלחה</p>}<div className="account-settings-actions"><Button type="submit" disabled={busy} className="account-settings-save">{busy?<LoaderCircle size={18} className="animate-spin"/>:<Save size={18}/>} {busy?'שומר…':'שמירת שינויים'}</Button><Button asChild type="button" variant="outline" className="account-settings-signout"><a href="/signout-with-chatgpt?return_to=/" target="_top"><LogOut size={18} style={{transform:'scaleX(-1)'}}/>יציאה מהחשבון</a></Button></div><PrivacyNote>השם, הטלפון ושם החברה משמשים לקשר איתכם בענייני השירות, ומוצגים בחשבון ובמסמכי ההזמנה.</PrivacyNote></form></div>}</div></section>;
}
