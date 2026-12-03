// Railway staging only. The Worker listens on loopback; this is the only ingress.
import http from 'node:http';
import {randomBytes, randomInt, createHash, createHmac, timingSafeEqual, scrypt as scryptCallback} from 'node:crypto';
import {promisify} from 'node:util';
import {readFileSync, writeFileSync, renameSync, mkdirSync} from 'node:fs';
import {googleLoginPage,termsPage,emailPage,forgotPage,codePage,PAGE_CSP as SIGNUP_CSP} from './google-signup-pages.mjs';
const scrypt=promisify(scryptCallback);
const TTL=8*60*60*1000;
// Owner decision (24.11.2026): Google sign-in. A customer stays signed in 30 days, an administrator 8 hours.
const CUSTOMER_TTL=30*24*60*60*1000;
const GOOGLE_START='/__staging/google/start',GOOGLE_CALLBACK='/__staging/google/callback',GOOGLE_TERMS='/__staging/google/terms',PASSWORD_PAGE='/__staging/password';
// 02.12.2026 (owner approved mockup): e-mail + password accounts with a code sent by mail.
const EMAIL_PATHS={email:'/__staging/email',login:'/__staging/email/login',signup:'/__staging/email/signup',forgot:'/__staging/email/forgot',verify:'/__staging/email/verify',resend:'/__staging/email/resend'};
const CODE_TTL=15*60*1000,RESEND_GAP=45*1000,SENDS_PER_HOUR=5,CODE_TRIES=5;
// 02.12.2026 (owner said yes): an administrator gets a one-time code by mail on every sign-in, whatever the way in.
const ADMIN_CODE_PATHS={verify:'/__staging/admin-code',resend:'/__staging/admin-code/resend'};
// With open sign-up (owner decision 25.11.2026) these are readable without signing in: the public pages (catalog,
// legal, guides), the built files they need and reading the API. They reach the app with no identity and no cookies,
// and the app itself decides what an anonymous visitor may read. Everything else, and every write, needs a session.
// 27.11.2026: /homepage/* too (the home page's scroll effects, logos and photos); without it a signed-out visitor got
// the home page without its scroll script and styles, so the opening text stayed over the next section.
// Owner 03.12.2026: /offers and /cart too, so a signed-out visitor sees the cart kept in the browser (app/guest-cart.tsx); its data
// API stays locked, and /checkout still asks to sign in.
export const signupPublicPath=pathname=>/^\/(?:|catalog|offers|cart|terms|privacy|accessibility|cookies|cancellation|knowledge(?:\/[^?#]*)?)$/.test(pathname)||/^\/(?:_next|assets|brand|homepage)\/[^?#]+$/.test(pathname)||/^\/[\w.-]+\.(?:ico|png|svg|webp|txt|xml|json)$/.test(pathname)||/^\/api\/[^?#]*$/.test(pathname);
const sha=value=>createHash('sha256').update(value).digest('hex');
// Owner decision (28.11.2026): signed-out visitors' page views are counted too. One narrow write passes without signing
// in, only when the public pages are open (signup): POST /api/track, small body, with these caps per minute and per day.
export const TRACK_LIMITS={body:2048,perVisitor:120,all:1000,perDay:50000};
const escape=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function safeReturn(value='/') {
  try {const url=new URL(value,'https://staging.invalid');return url.origin==='https://staging.invalid'&&!['/signin-with-chatgpt','/signout-with-chatgpt','/callback','/__staging/login',GOOGLE_START,GOOGLE_CALLBACK,GOOGLE_TERMS,PASSWORD_PAGE,...Object.values(EMAIL_PATHS),...Object.values(ADMIN_CODE_PATHS)].includes(url.pathname)?url.pathname+url.search:'/';}catch{return '/';}
}
function loginPage(returnTo,error='',email='',production=false,google=false) {
  return `<!doctype html><html lang="he" dir="rtl"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>כניסה ל${production?'מגה לינקס':'סביבת הבדיקות'} | Mega Links</title><style>:root{--primary:#071f4b;--background:#f7f8fa;--foreground:#172b32;--card:#fff;--border:#c5d4df;--accent:#e8f8fb;--danger:#a02020}*{box-sizing:border-box}body{margin:0;background:var(--background);color:var(--foreground);font:16px Arial,Helvetica,sans-serif;min-height:100svh;display:grid;place-items:center;padding:24px}main{width:min(100%,440px);background:var(--card);padding:clamp(24px,6vw,40px);border:1px solid var(--border);border-radius:12px;border-top:5px solid var(--primary)}small{color:var(--primary)}h1{font-size:28px;line-height:1.3;margin:14px 0}p{line-height:1.6}label{display:block;margin:20px 0 8px}input,button{font:inherit;min-height:48px;border-radius:8px}input{width:100%;padding:12px;border:1px solid var(--border);background:white;color:var(--foreground)}button{cursor:pointer;border:1px solid var(--primary);padding:10px 16px;background:var(--primary);color:white}.password{display:flex;gap:8px}.password input{min-width:0}.password button{background:var(--accent);color:var(--primary);white-space:nowrap}.submit{width:100%;margin-top:24px;font-weight:bold}button:disabled{opacity:.7;cursor:wait}:focus-visible{outline:3px solid #087b9f;outline-offset:3px}.error{color:var(--danger)}.google{display:flex;align-items:center;justify-content:center;gap:10px;min-height:48px;margin-top:20px;border:1px solid var(--border);border-radius:8px;background:white;color:var(--foreground);font-weight:bold;text-decoration:none}.google:hover{background:var(--accent)}.or{display:flex;align-items:center;gap:12px;margin:24px 0 0;color:#5b6b72}.or:before,.or:after{content:'';flex:1;border-top:1px solid var(--border)}[hidden]{display:none}</style><main><small lang="en" dir="ltr">MEGA LINKS${production?'':' · STAGING'}</small><h1>כניסה ל${production?'מגה לינקס':'סביבת הבדיקות'}</h1><p>${production?'כניסה עם הדוא״ל והסיסמה של החשבון.':'הגישה זמינה למשתמשים שהוגדרו לבדיקת המערכת.'}</p><p id="error" role="alert" class="error" ${error?'':'hidden'}>${escape(error)}</p>${google?`<a class="google" href="${GOOGLE_START}?return_to=${encodeURIComponent(safeReturn(returnTo))}"><svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true"><path fill="#4285F4" d="M45.1 24.5c0-1.6-.1-3.1-.4-4.5H24v8.5h11.8c-.5 2.7-2.1 5-4.4 6.6v5.5h7.1c4.2-3.8 6.6-9.5 6.6-16.1z"/><path fill="#34A853" d="M24 46c5.9 0 10.9-2 14.5-5.3l-7.1-5.5c-2 1.3-4.5 2.1-7.4 2.1-5.7 0-10.6-3.9-12.3-9.1H4.4v5.7C8 41.1 15.4 46 24 46z"/><path fill="#FBBC05" d="M11.7 28.2c-.4-1.3-.7-2.7-.7-4.2s.3-2.9.7-4.2v-5.7H4.4C2.9 17.1 2 20.4 2 24s.9 6.9 2.4 9.9l7.3-5.7z"/><path fill="#EA4335" d="M24 10.7c3.2 0 6.1 1.1 8.4 3.3l6.3-6.3C34.9 4.2 29.9 2 24 2 15.4 2 8 6.9 4.4 14.1l7.3 5.7c1.7-5.2 6.6-9.1 12.3-9.1z"/></svg>כניסה עם Google</a><p class="or">או עם דוא״ל וסיסמה</p>`:''}<form method="post" action="/__staging/login" novalidate><input type="hidden" name="return_to" value="${escape(safeReturn(returnTo))}"><label for="email">דוא״ל</label><input id="email" name="email" type="email" dir="ltr" autocomplete="username" maxlength="254" value="${escape(email)}" aria-describedby="error"><label for="password">סיסמה</label><div class="password"><input id="password" name="password" type="password" dir="ltr" autocomplete="current-password" maxlength="256" aria-describedby="error"><button type="button" id="show" aria-label="הצגת סיסמה" aria-pressed="false">הצגה</button></div><button class="submit" type="submit">כניסה</button></form></main><script>const form=document.querySelector('form'),password=document.querySelector('#password'),show=document.querySelector('#show');show.onclick=()=>{const visible=password.type==='password';password.type=visible?'text':'password';show.textContent=visible?'הסתרה':'הצגה';show.setAttribute('aria-label',visible?'הסתרת סיסמה':'הצגת סיסמה');show.setAttribute('aria-pressed',String(visible))};form.onsubmit=e=>{const email=document.querySelector('#email'),error=document.querySelector('#error');if(!email.value.trim()||!password.value){e.preventDefault();error.hidden=false;error.textContent='יש להזין דוא״ל וסיסמה כדי להיכנס.';const field=!email.value.trim()?email:password;field.setAttribute('aria-invalid','true');field.focus();return}const button=form.querySelector('.submit');button.disabled=true;button.textContent='מתחבר…';form.setAttribute('aria-busy','true')};</script></html>`;
}
// Owner decision (16.11.2026): emails sent from Staging must show the logo, and the mail service must be able
// to fetch the files of an email in order to attach them. Only these exact addresses pass without signing in:
// the two logo images and a file address that carries the personal token of one email. GET and HEAD only,
// no query string, and the request reaches the app with no identity and no cookies. Everything else stays locked.
// A supplier's personal link from the article e-mail (owner 30.11.2026: the "send the published link" button sent a
// signed-out supplier to the sign-in page). The page and its token API calls (read, send the link / ask for fixes) pass
// without a session (the built files are already open with sign-up); the app checks the token itself and gives no identity.
// The unsubscribe link of a customer e-mail (owner 03.12.2026): its personal token is the key. GET shows the page, POST
// makes the change; Gmail's one-click button posts it from Google's servers with no Origin header.
export const unsubscribePath=(pathname,method)=>['GET','HEAD','POST'].includes(method)&&/^\/api\/unsubscribe\/[\w%-]{1,120}\/(?:articles|quotes|support)\/[0-9a-f]{64}$/.test(pathname);
export const supplierTokenPath=(pathname,method)=>{
  if(['GET','HEAD'].includes(method)&&/^\/supplier(?:-invoice)?\/[\w-]{20,120}$/.test(pathname))return true;
  return ['GET','HEAD','POST'].includes(method)&&/^\/api\/supplier(?:-invoice)?\/[\w-]{20,120}$/.test(pathname);
};
export const publicMailPath=pathname=>/^\/(?:brand\/megalinks-logo(?:-dark)?\.png|api\/mail-file\/[0-9a-f]{48}\/\d\/[^\/]{1,200})$/.test(pathname);
// production: the same gateway for the real environment (own cookie name, no "test environment" wording).
// adminCode: true = an administrator (POSTFLOW_OWNER_EMAIL / POSTFLOW_ADMIN_EMAILS, or role admin in the app) gets a
// 6-digit code by mail on every sign-in (Google, e-mail + password, Railway password) before the session opens. Off by
// default; the start scripts read ADMIN_LOGIN_CODE so the owner can turn it off in Railway if mail ever stops working.
// google: {clientId, clientSecret, fetch?}. Only accounts already configured here may sign in with Google, and only with an
// email Google verified (Gmail, or a Workspace domain). Omit it and the gateway behaves exactly as before.
export function createStagingGateway({accounts,sessionSecret,origin,upstreamPort=8787,stateDir,production=false,exportToken='',google=null,adminEmails=[],automationKey='',trackLimits=TRACK_LIMITS,adminCode=false}) {
  // 24.11.2026 Staging only: read-only /api/export/* for the real site's one-time import, with its own token (checked here and in the app).
  const exportAllowed=(req,path)=>{const given=String(req.headers['x-export-token']||'');return !!exportToken&&exportToken.length>=32&&req.method==='GET'&&path.startsWith('/api/export/')&&given.length===exportToken.length&&timingSafeEqual(Buffer.from(sha(given)),Buffer.from(sha(exportToken)));};
  const COOKIE=production?'__Host-megalinks_session':'__Host-megalinks_staging';
  if(google&&(typeof google.clientId!=='string'||!google.clientId||typeof google.clientSecret!=='string'||!google.clientSecret))throw new Error('Google sign-in needs a client id and a client secret');
  const admins=new Set(adminEmails.map(e=>String(e).trim().toLowerCase()).filter(Boolean));
  const FLOW=production?'__Host-megalinks_google':'__Host-megalinks_staging_google';
  const signup=!!(google&&automationKey&&automationKey.length>=32);
  const formPage=(returnTo,error='',email='')=>loginPage(returnTo,error,email,production,!!google&&!signup);
  const startHref=returnTo=>GOOGLE_START+'?return_to='+encodeURIComponent(safeReturn(returnTo));
  // With open sign-up the Google screen is the sign-in page; the password form stays for the test accounts only.
  const signinPage=(returnTo,error='')=>signup?googleLoginPage({startHref:startHref(returnTo),error,emailHref:EMAIL_PATHS.email+'?return_to='+encodeURIComponent(safeReturn(returnTo))}):formPage(returnTo,error);
  const SIGNUP_COOKIE=production?'__Host-megalinks_signup':'__Host-megalinks_staging_signup';
  const signupCookie=value=>`${SIGNUP_COOKIE}=${value}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${value?1800:0}`;
  async function callApp(action,body,provider='google'){
    const response=await fetch(`http://127.0.0.1:${upstreamPort}/api/auth/${provider}/${action}`,{method:'POST',headers:{authorization:'Bearer '+automationKey,'content-type':'application/json',host:new URL(publicOrigin).host},body:JSON.stringify(body),signal:AbortSignal.timeout(15000)});
    const data=await response.json().catch(()=>({}));
    if(!response.ok||data?.status!=='ok'&&data?.status!=='new')throw new Error('app refused');
    return data;
  }
  // An app account (Google or e-mail): what the session keeps, how long it lasts, and whether it is an administrator.
  function userEntry(user,via){
    const role=String(user.role||'customer'),email=String(user.email||'').toLowerCase(),admin=isAdmin(email,role);
    return {entry:{user:{id:String(user.id),email,name:String(user.name||email)},via},email,admin,ttl:admin?TTL:CUSTOMER_TTL};
  }
  // Every sign-in ends here. A customer gets the session at once; an administrator (when adminCode is on) gets a code by
  // mail first. The pending sign-in waits in memory only (15 minutes), behind a random id in a short cookie.
  const isAdmin=(email,role)=>role==='admin'||admins.has(String(email||'').toLowerCase());
  const ADMIN_FLOW=production?'__Host-megalinks_admin_code':'__Host-megalinks_staging_admin_code';
  const adminFlowCookie=value=>`${ADMIN_FLOW}=${value}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${value?Math.floor(CODE_TTL/1000):0}`;
  const adminPending=new Map();
  function openSession(entry,ttl){const id=randomBytes(32).toString('base64url');sessions.set(sha(id),{...entry,expires:Date.now()+ttl});persist();return cookie(id+'.'+sign(id),ttl);}
  async function signIn(req,{entry,email,admin,ttl,returnTo,cookies=[]}){
    if(!adminCode||!admin)return {status:303,body:'',headers:{'Set-Cookie':[openSession(entry,ttl),...cookies],Location:returnTo}};
    const id=randomBytes(32).toString('base64url');const item={email:String(email).toLowerCase(),entry,ttl,returnTo,exp:Date.now()+CODE_TTL,tries:0,sentAt:0,hash:''};
    const sent=await sendAdminCode(req,item);
    if(sent.error)return {status:503,body:signinPage(returnTo,sent.error),headers:{'Set-Cookie':cookies,'Content-Security-Policy':PAGE_CSP}};
    adminPending.set(sha(id),item);
    return {status:303,body:'',headers:{'Set-Cookie':[adminFlowCookie(id+'.'+sign('admin.'+id)),...cookies],Location:ADMIN_CODE_PATHS.verify}};
  }
  async function sendAdminCode(req,item){
    if(item.sentAt&&Date.now()-item.sentAt<RESEND_GAP)return {wait:true};
    const ip=String(req.headers['x-real-ip']||req.socket.remoteAddress||'').slice(0,64);
    if(!sendAllowed('admin:'+item.email,SENDS_PER_HOUR)||!sendAllowed('ip:'+ip,20))return {error:'נשלחו כבר כמה קודים. נסו שוב בעוד שעה.'};
    const code=String(randomInt(0,1000000)).padStart(6,'0');
    let result;try{result=await callApp('send-code',{email:item.email,code,purpose:'admin'},'email');}catch{result=null;}
    if(!result?.sent)return {error:'לא הצלחנו לשלוח את קוד הכניסה לניהול. נסו שוב בעוד רגע.'};
    Object.assign(item,{hash:sign('admin-code.'+item.email+'.'+code),sentAt:Date.now(),tries:0,exp:Date.now()+CODE_TTL});
    return {ok:true};
  }
  function readAdminFlow(req){
    const raw=readCookie(req,ADMIN_FLOW);const [id,signature]=raw.split('.');
    if(!id||raw.length>200||!same(signature,sign('admin.'+id)))return null;
    const item=adminPending.get(sha(id));if(!item||item.exp<=Date.now()){adminPending.delete(sha(id));return null;}
    return {key:sha(id),item};
  }
  async function adminCodeRoute(req,url){
    for(const [k,v] of adminPending)if(v.exp<=Date.now())adminPending.delete(k);
    const flow=readAdminFlow(req);
    const restart=()=>({status:303,body:'',headers:{'Set-Cookie':adminFlowCookie(''),Location:'/signin-with-chatgpt'}});
    if(!flow)return restart();
    const {key,item}=flow;const back='/signin-with-chatgpt?return_to='+encodeURIComponent(item.returnTo);
    const page=(status,{error='',notice=''}={})=>({status,body:codePage({email:item.email,purpose:'admin',returnTo:item.returnTo,error,notice,backHref:back,
      wait:(RESEND_GAP-(Date.now()-item.sentAt))/1000,paths:ADMIN_CODE_PATHS}),headers:{'Content-Security-Policy':PAGE_CSP}});
    if(req.method==='GET'&&url.pathname===ADMIN_CODE_PATHS.verify)return page(200);
    if(req.method!=='POST')return {status:405,body:'',headers:{Allow:'GET, POST'}};
    const form=await readForm(req);if(!form)return {status:413,body:'הבקשה גדולה מדי.'};
    if(url.pathname===ADMIN_CODE_PATHS.resend){const sent=await sendAdminCode(req,item);return page(sent.error?503:200,{error:sent.error||'',notice:sent.ok?'שלחנו קוד חדש. הקוד הקודם כבר לא תקף.':''});}
    if(url.pathname!==ADMIN_CODE_PATHS.verify)return {status:404,body:''};
    const typed=[1,2,3,4,5,6].map(n=>String(form.get('d'+n)||'')).join('').replace(/\D/g,'').slice(0,6);
    if(typed.length!==6)return page(400,{error:'יש להזין את 6 הספרות מהמייל.'});
    item.tries++;
    if(!same(sign('admin-code.'+item.email+'.'+typed),item.hash)){
      if(item.tries>=CODE_TRIES){adminPending.delete(key);return {status:429,body:signinPage(item.returnTo,'הקוד הוזן לא נכון כמה פעמים. היכנסו שוב כדי לקבל קוד חדש.'),headers:{'Set-Cookie':adminFlowCookie(''),'Content-Security-Policy':PAGE_CSP}};}
      return page(400,{error:'הקוד לא נכון. בדקו את המייל ונסו שוב.'});
    }
    adminPending.delete(key);
    return {status:303,body:'',headers:{'Set-Cookie':[openSession(item.entry,item.ttl),adminFlowCookie('')],Location:item.returnTo}};
  }
  function readSignup(req){
    const raw=readCookie(req,SIGNUP_COOKIE);const [payload,signature]=raw.split('.');
    if(!payload||raw.length>3000||!same(signature,sign('signup.'+payload)))return null;
    try{const data=JSON.parse(Buffer.from(payload,'base64url').toString('utf8'));return data&&data.exp>Date.now()?data:null;}catch{return null;}
  }
  const PAGE_CSP=SIGNUP_CSP;
  const publicOrigin=new URL(origin).origin;
  if(new URL(publicOrigin).protocol!=='https:'||Buffer.from(sessionSecret||'','base64').length!==32)throw new Error('Staging requires HTTPS and a 32-byte session secret');
  if(!Array.isArray(accounts)||!accounts.length)throw new Error('No staging accounts configured');
  for(const a of accounts)if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(a.email)||typeof a.id!=='string'||!a.id||!a.salt||!/^[a-f0-9]{128}$/.test(a.hash)||/[\r\n]/.test(a.id))throw new Error('Invalid staging account configuration');
  const dummy={salt:randomBytes(16).toString('hex'),hash:randomBytes(64).toString('hex')};
  const sessions=new Map();const attempts=new Map();let pending=0;
  // Signed-out counting: a fixed one-minute window and a daily total, in memory. The per-visitor map is emptied every
  // minute and can never hold more than `all` entries.
  let guestMinute={start:0,all:0,visitors:new Map()},guestDay={start:0,all:0};
  function guestAllowed(visitor){
    const now=Date.now();
    if(now-guestMinute.start>=60000)guestMinute={start:now,all:0,visitors:new Map()};
    if(now-guestDay.start>=86400000)guestDay={start:now,all:0};
    const mine=guestMinute.visitors.get(visitor)||0;
    if(mine>=trackLimits.perVisitor||guestMinute.all>=trackLimits.all||guestDay.all>=trackLimits.perDay)return false;
    guestMinute.visitors.set(visitor,mine+1);guestMinute.all++;guestDay.all++;return true;
  }
  const path=stateDir+'/sessions.json';mkdirSync(stateDir,{recursive:true,mode:0o700});
  try{for(const [id,s] of JSON.parse(readFileSync(path,'utf8')))if(s.expires>Date.now())sessions.set(id,s);}catch(e){if(e.code!=='ENOENT')throw new Error('Cannot load staging sessions');}
  // Security audit 01.12.2026: removing an account from the configured list revokes it everywhere. The gateway remembers
  // every account id it was ever configured with (and the ids of saved password sessions); an id that is no longer in
  // the list may not come back through Google sign-up, and its saved Google sessions stop working at once.
  const removed=new Set();
  if(signup){
    const knownPath=stateDir+'/provisioned.json';let known=[];
    try{known=JSON.parse(readFileSync(knownPath,'utf8'));if(!Array.isArray(known))known=[];}catch(e){if(e.code!=='ENOENT')throw new Error('Cannot load staging accounts history');}
    const current=new Set(accounts.map(a=>a.id));
    for(const id of [...known,...[...sessions.values()].map(s=>s.id).filter(Boolean)])if(!current.has(String(id)))removed.add(String(id));
    const tmp=knownPath+'.tmp';writeFileSync(tmp,JSON.stringify([...new Set([...current,...removed])]),{mode:0o600});renameSync(tmp,knownPath);
  }
  const revoked=user=>removed.has(String(user?.id||''));
  function persist(){const tmp=path+'.tmp';writeFileSync(tmp,JSON.stringify([...sessions]),{mode:0o600});renameSync(tmp,path);}
  function prune(){for(const [id,s] of sessions)if(s.expires<=Date.now())sessions.delete(id);for(const [id,s] of attempts)if(s.until<=Date.now())attempts.delete(id);}
  function sign(value){return createHmac('sha256',Buffer.from(sessionSecret,'base64')).update(value).digest('base64url');}
  function cookieSession(req){try{const cookie=(req.headers.cookie||'').split(';').map(s=>s.trim()).find(s=>s.startsWith(COOKIE+'='))?.slice(COOKIE.length+1);if(!cookie||cookie.length>200)return null;const [id,signature]=cookie.split('.');const expected=sign(id);if(!signature||signature.length!==expected.length||!timingSafeEqual(Buffer.from(signature),Buffer.from(expected)))return null;const session=sessions.get(sha(id));if(!session||session.expires<=Date.now())return null;if(session.user)return revoked(session.user)?null:{account:session.user,key:sha(id)};const account=accounts.find(a=>a.id===session.id&&sha(a.hash)===session.version);return account?{account,key:sha(id)}:null;}catch{return null;}}
  const cookie=(value,ttl=TTL)=>`${COOKIE}=${value}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${value?Math.floor(ttl/1000):0}`;
  const readCookie=(req,name)=>(req.headers.cookie||'').split(';').map(s=>s.trim()).find(s=>s.startsWith(name+'='))?.slice(name.length+1)||'';
  const flowCookie=value=>`${FLOW}=${value}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${value?600:0}`;
  const redirectUri=publicOrigin+GOOGLE_CALLBACK;
  const same=(a,b)=>typeof a==='string'&&typeof b==='string'&&a.length===b.length&&timingSafeEqual(Buffer.from(a),Buffer.from(b));
  async function googleCallback(req,url){
    const fail=(status,message)=>({status,body:signinPage('/',message),headers:{'Set-Cookie':flowCookie(''),'Content-Security-Policy':PAGE_CSP}});
    const raw=readCookie(req,FLOW);const [payload,signature]=raw.split('.');
    if(!payload||raw.length>2000||!same(signature,sign('google.'+payload)))return fail(400,'פג הזמן של הכניסה עם Google. נסו שוב.');
    let flow;try{flow=JSON.parse(Buffer.from(payload,'base64url').toString('utf8'));}catch{return fail(400,'פג הזמן של הכניסה עם Google. נסו שוב.');}
    if(!flow||flow.exp<=Date.now()||!same(url.searchParams.get('state')||'',flow.state))return fail(400,'פג הזמן של הכניסה עם Google. נסו שוב.');
    if(url.searchParams.get('error'))return fail(400,'הכניסה עם Google בוטלה.');
    const code=url.searchParams.get('code')||'';if(!code||code.length>2048)return fail(400,'Google לא החזירה אישור כניסה. נסו שוב.');
    if(pending>=4)return fail(429,'בוצעו ניסיונות רבים. נסו שוב בעוד רגע.');
    let claims;pending++;
    try{
      const response=await(google.fetch||fetch)('https://oauth2.googleapis.com/token',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},
        body:new URLSearchParams({code,client_id:google.clientId,client_secret:google.clientSecret,redirect_uri:redirectUri,grant_type:'authorization_code',code_verifier:flow.verifier}),signal:AbortSignal.timeout(10000)});
      if(!response.ok)return fail(502,'Google לא אישרה את הכניסה. נסו שוב.');
      // The id_token comes straight from Google's token endpoint over TLS, authenticated with our client secret,
      // so its claims are trusted without a separate signature check (OpenID Connect Core 3.1.3.7).
      const token=String((await response.json()).id_token||'');claims=JSON.parse(Buffer.from(token.split('.')[1]||'','base64url').toString('utf8'));
    }catch{return fail(502,'אין כרגע חיבור ל-Google. נסו שוב בעוד רגע.');}finally{pending--;}
    const email=String(claims?.email||'').trim().toLowerCase();
    if(!['https://accounts.google.com','accounts.google.com'].includes(claims?.iss)||claims.aud!==google.clientId||!(Number(claims.exp)*1000>Date.now())||!same(String(claims.nonce||''),flow.nonce)||typeof claims.sub!=='string'||!claims.sub)
      return fail(400,'לא ניתן לאמת את הכניסה עם Google. נסו שוב.');
    // A verified flag alone does not prove a non-Google address is still owned by the person; accept Gmail or a Workspace domain only.
    if(!(claims.email_verified===true||claims.email_verified==='true')||!(email.endsWith('@gmail.com')||(typeof claims.hd==='string'&&email.endsWith('@'+claims.hd.toLowerCase()))))
      return fail(403,'Google לא אישרה את כתובת הדוא״ל הזו. נסו חשבון Google אחר.');
    const account=accounts.find(a=>a.email.toLowerCase()===email);
    const returnTo=safeReturn(flow.returnTo||'/');
    if(!account&&signup){
      // Anyone may open an account: a known identity or an existing account with this verified email enters at once,
      // anyone else confirms the terms first. Nothing is created until they do.
      const identity={sub:claims.sub,email,name:String(claims.name||'').slice(0,120)};let known;
      try{known=await callApp('resolve',identity);}catch{return fail(503,'החשבון לא זמין כרגע. נסו שוב בעוד רגע.');}
      if(known.status==='ok'&&revoked(known.user))return fail(403,'החשבון הזה הוסר מהמערכת. לשאלות פנו למנהל האתר.');
      if(known.status==='ok')return signIn(req,{...userEntry(known.user,'google'),returnTo,cookies:[flowCookie('')]});
      const payload=Buffer.from(JSON.stringify({...identity,returnTo,exp:Date.now()+1800000})).toString('base64url');
      return {status:303,body:'',headers:{'Set-Cookie':[signupCookie(payload+'.'+sign('signup.'+payload)),flowCookie('')],Location:GOOGLE_TERMS}};
    }
    if(!account)return fail(403,'החשבון '+email+' עדיין לא מורשה להיכנס כאן.');
    return signIn(req,{entry:{id:account.id,version:sha(account.hash),via:'google'},email,admin:isAdmin(email),ttl:admins.has(email)?TTL:CUSTOMER_TTL,returnTo,cookies:[flowCookie('')]});
  }
  // ---- E-mail + password accounts (02.12.2026, owner approved mockup) ----
  // Accounts live next to the sessions (stateDir/email-accounts.json): e-mail, salt and scrypt hash, name. The app
  // only learns the person once the address is proven with a code, through the same resolve/accept steps as Google
  // (provider 'email'). Codes: 6 digits, kept as an HMAC in memory, 15 minutes, 5 tries, mailed by the app.
  const emailPath=stateDir+'/email-accounts.json';let emailAccounts={};
  if(signup){try{const loaded=JSON.parse(readFileSync(emailPath,'utf8'));if(loaded&&typeof loaded==='object'&&!Array.isArray(loaded))emailAccounts=loaded;}catch(e){if(e.code!=='ENOENT')throw new Error('Cannot load e-mail accounts');}}
  const saveEmailAccounts=()=>{const tmp=emailPath+'.tmp';writeFileSync(tmp,JSON.stringify(emailAccounts),{mode:0o600});renameSync(tmp,emailPath);};
  const codes=new Map(),sendLog=new Map();
  const EMAIL_FLOW=production?'__Host-megalinks_email':'__Host-megalinks_staging_email';
  const emailFlowCookie=value=>`${EMAIL_FLOW}=${value}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${value?1800:0}`;
  const readEmailFlow=req=>{const raw=readCookie(req,EMAIL_FLOW);const [payload,signature]=raw.split('.');if(!payload||raw.length>1500||!same(signature,sign('email.'+payload)))return null;try{const d=JSON.parse(Buffer.from(payload,'base64url').toString('utf8'));return d&&d.exp>Date.now()?d:null;}catch{return null;}};
  const makeEmailFlow=data=>{const payload=Buffer.from(JSON.stringify({...data,exp:Date.now()+1800000})).toString('base64url');return emailFlowCookie(payload+'.'+sign('email.'+payload));};
  const codeHash=(email,code)=>sign('code.'+email+'.'+code);
  const validEmail=e=>/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)&&e.length<=254;
  const emailSub=email=>'em_'+sha(email).replace(/[^A-Za-z0-9_-]/g,'').slice(0,40);
  async function hashPassword(password,salt){pending++;try{return (await scrypt(password,salt,64,{N:32768,r:8,p:1,maxmem:64*1024*1024})).toString('hex');}finally{pending--;}}
  function sendAllowed(key,limit){const now=Date.now();const list=(sendLog.get(key)||[]).filter(t=>now-t<3600000);if(list.length>=limit)return false;list.push(now);sendLog.set(key,list);return true;}
  function pruneCodes(){const now=Date.now();for(const [k,v] of codes)if(v.exp<=now)codes.delete(k);for(const [k,v] of sendLog){const keep=v.filter(t=>now-t<3600000);if(keep.length)sendLog.set(k,keep);else sendLog.delete(k);}}
  async function sendCode(req,email,purpose,extra={}){
    const prev=codes.get(email);
    if(prev&&Date.now()-prev.sentAt<RESEND_GAP)return {wait:RESEND_GAP-(Date.now()-prev.sentAt)};
    const ip=String(req.headers['x-real-ip']||req.socket.remoteAddress||'').slice(0,64);
    if(!sendAllowed('email:'+email,SENDS_PER_HOUR)||!sendAllowed('ip:'+ip,20))return {error:'נשלחו כבר כמה קודים. נסו שוב בעוד שעה.'};
    const code=String(randomInt(0,1000000)).padStart(6,'0');
    let result;try{result=await callApp('send-code',{email,code,purpose},'email');}catch{return {error:'שליחת המייל לא זמינה כרגע. נסו שוב בעוד רגע, או היכנסו עם Google.'};}
    if(!result.sent)return {error:'שליחת המייל לא זמינה כרגע. נסו שוב בעוד רגע, או היכנסו עם Google.'};
    codes.set(email,{purpose,hash:codeHash(email,code),exp:Date.now()+CODE_TTL,tries:0,sentAt:Date.now(),...extra});
    return {ok:true};
  }
  // After the address or the password is proven: a known account enters, a new one confirms the terms first.
  async function enterWithEmail(email,name,returnTo,extraCookies=[],req=null){
    const identity={sub:emailSub(email),email,name:String(name||'').slice(0,120)};let known;
    try{known=await callApp('resolve',identity,'email');}catch{return {status:503,body:signinPage(returnTo,'החשבון לא זמין כרגע. נסו שוב בעוד רגע.'),headers:{'Content-Security-Policy':PAGE_CSP}};}
    if(known.status==='ok'&&revoked(known.user))return {status:403,body:signinPage(returnTo,'החשבון הזה הוסר מהמערכת. לשאלות פנו למנהל האתר.'),headers:{'Content-Security-Policy':PAGE_CSP}};
    if(known.status==='ok')return signIn(req,{...userEntry(known.user,'email'),returnTo,cookies:extraCookies});
    const payload=Buffer.from(JSON.stringify({...identity,provider:'email',returnTo,exp:Date.now()+1800000})).toString('base64url');
    return {status:303,headers:{'Set-Cookie':[signupCookie(payload+'.'+sign('signup.'+payload)),...extraCookies],Location:GOOGLE_TERMS}};
  }
  async function readForm(req,limit=4096){let body='';for await(const chunk of req){body+=chunk.toString();if(Buffer.byteLength(body)>limit)return null;}return new URLSearchParams(body);}
  async function emailRoute(req,url){
    pruneCodes();
    const html=(body,status=200,cookies=[])=>({status,body,headers:{'Content-Security-Policy':PAGE_CSP,...(cookies.length?{'Set-Cookie':cookies}:{})}});
    const back=r=>'/signin-with-chatgpt?return_to='+encodeURIComponent(r);
    if(req.method==='GET'){
      const returnTo=safeReturn(url.searchParams.get('return_to')||'/');
      if(url.pathname===EMAIL_PATHS.email)return html(emailPage({tab:url.searchParams.get('tab')==='signup'?'signup':'login',returnTo,backHref:back(returnTo),paths:EMAIL_PATHS}));
      if(url.pathname===EMAIL_PATHS.forgot)return html(forgotPage({returnTo,paths:EMAIL_PATHS}));
      if(url.pathname===EMAIL_PATHS.verify){const flow=readEmailFlow(req);if(!flow)return {status:303,headers:{Location:EMAIL_PATHS.email}};const c=codes.get(flow.email);
        return html(codePage({email:flow.email,purpose:flow.purpose,returnTo:flow.returnTo,wait:c?(RESEND_GAP-(Date.now()-c.sentAt))/1000:0,paths:EMAIL_PATHS}));}
      return {status:303,headers:{Location:EMAIL_PATHS.email}};
    }
    if(req.method!=='POST')return {status:405,body:'',headers:{Allow:'GET, POST'}};
    const form=await readForm(req);if(!form)return {status:413,body:'הבקשה גדולה מדי.'};
    const returnTo=safeReturn(form.get('return_to')||'/');
    const email=String(form.get('email')||'').trim().toLowerCase(),password=String(form.get('password')||''),name=String(form.get('name')||'').trim().slice(0,120);
    if(url.pathname===EMAIL_PATHS.login){
      const page=(error,status)=>html(emailPage({tab:'login',error,email,returnTo,backHref:back(returnTo),paths:EMAIL_PATHS}),status);
      const ip=req.socket.remoteAddress||'unknown';const bucket=attempts.get(ip)||{count:0,until:Date.now()+300000};
      if(bucket.count>=20||pending>=4)return page('בוצעו ניסיונות רבים. נסו שוב בעוד חמש דקות.',429);
      bucket.count++;attempts.set(ip,bucket);
      if(!validEmail(email)||!password||password.length>256)return page('יש להזין דוא״ל וסיסמה.',400);
      // Accounts set up in Railway (owner, test accounts) keep working from the same form.
      const account=accounts.find(a=>a.email.toLowerCase()===email);
      if(account){const hashed=await hashPassword(password,account.salt);
        if(!timingSafeEqual(Buffer.from(hashed,'hex'),Buffer.from(account.hash,'hex')))return page('הדוא״ל או הסיסמה אינם נכונים.',401);
        return signIn(req,{entry:{id:account.id,version:sha(account.hash)},email,admin:isAdmin(email),ttl:TTL,returnTo});}
      const stored=emailAccounts[email];const hashed=await hashPassword(password,(stored||dummy).salt);
      if(!stored||!timingSafeEqual(Buffer.from(hashed,'hex'),Buffer.from(stored.hash,'hex')))return page('הדוא״ל או הסיסמה אינם נכונים.',401);
      return enterWithEmail(email,stored.name,returnTo,[],req);
    }
    if(url.pathname===EMAIL_PATHS.signup||url.pathname===EMAIL_PATHS.forgot){
      const reset=url.pathname===EMAIL_PATHS.forgot;
      const page=(error,status)=>html(reset?forgotPage({error,email,returnTo,paths:EMAIL_PATHS}):emailPage({tab:'signup',error,email,name,returnTo,backHref:back(returnTo),paths:EMAIL_PATHS}),status);
      if(!validEmail(email))return page('יש להזין כתובת דוא״ל תקינה.',400);
      if(!reset&&!name)return page('יש להזין שם מלא.',400);
      if(!reset&&(password.length<8||password.length>256))return page('הסיסמה צריכה להכיל 8 תווים לפחות.',400);
      // Administrators (and accounts set up in Railway) do not get a self-service password: they sign in with Google
      // or the password set up for them.
      if(admins.has(email)||accounts.some(a=>a.email.toLowerCase()===email))return page('לחשבון הזה יש כניסה משלו. היכנסו עם Google או עם הסיסמה שקיבלתם.',403);
      let extra={};
      if(!reset){const salt=randomBytes(16).toString('hex');extra={name,pwSalt:salt,pwHash:await hashPassword(password,salt)};}
      const sent=await sendCode(req,email,reset?'reset':'signup',extra);
      if(sent.error)return page(sent.error,503);
      if(!sent.ok&&!sent.wait)return page('שליחת המייל לא זמינה כרגע.',503);
      if(sent.wait&&!reset){const c=codes.get(email);if(c&&c.purpose==='signup')Object.assign(c,extra);}
      return {status:303,headers:{'Set-Cookie':makeEmailFlow({email,purpose:reset?'reset':'signup',returnTo}),Location:EMAIL_PATHS.verify}};
    }
    const flow=readEmailFlow(req);
    if(!flow)return {status:303,headers:{Location:EMAIL_PATHS.email}};
    if(url.pathname===EMAIL_PATHS.resend){
      const c=codes.get(flow.email);const extra=c&&c.purpose==='signup'?{name:c.name,pwSalt:c.pwSalt,pwHash:c.pwHash}:{};
      if(flow.purpose==='signup'&&!extra.pwHash)return html(emailPage({tab:'signup',error:'פג הזמן. מלאו שוב את הפרטים.',email:flow.email,returnTo:flow.returnTo,backHref:back(flow.returnTo),paths:EMAIL_PATHS}),400);
      const sent=await sendCode(req,flow.email,flow.purpose,extra);const now=codes.get(flow.email);
      return html(codePage({email:flow.email,purpose:flow.purpose,returnTo:flow.returnTo,error:sent.error||'',notice:sent.ok?'שלחנו קוד חדש. הקוד הקודם כבר לא תקף.':'',wait:now?(RESEND_GAP-(Date.now()-now.sentAt))/1000:0,paths:EMAIL_PATHS}),sent.error?503:200);
    }
    if(url.pathname===EMAIL_PATHS.verify){
      const typed=[1,2,3,4,5,6].map(n=>String(form.get('d'+n)||'')).join('').replace(/\D/g,'').slice(0,6);
      const c=codes.get(flow.email);
      const page=(error,status)=>html(codePage({email:flow.email,purpose:flow.purpose,returnTo:flow.returnTo,error,wait:c?(RESEND_GAP-(Date.now()-c.sentAt))/1000:0,paths:EMAIL_PATHS}),status);
      if(!c||c.purpose!==flow.purpose)return page('הקוד פג. לחצו "שליחה מחדש" לקבלת קוד חדש.',400);
      if(typed.length!==6)return page('יש להזין את 6 הספרות מהמייל.',400);
      if(flow.purpose==='reset'&&(password.length<8||password.length>256))return page('הסיסמה החדשה צריכה להכיל 8 תווים לפחות.',400);
      c.tries++;
      if(!same(codeHash(flow.email,typed),c.hash)){if(c.tries>=CODE_TRIES){codes.delete(flow.email);return page('הקוד הוזן לא נכון כמה פעמים. בקשו קוד חדש.',429);}return page('הקוד לא נכון. בדקו את המייל ונסו שוב.',400);}
      codes.delete(flow.email);
      const previous=emailAccounts[flow.email];let nameNow=c.name||previous?.name||'';
      if(flow.purpose==='reset'){const salt=randomBytes(16).toString('hex');emailAccounts[flow.email]={name:nameNow,salt,hash:await hashPassword(password,salt),created:previous?.created||new Date().toISOString(),updated:new Date().toISOString()};}
      else emailAccounts[flow.email]={name:nameNow,salt:c.pwSalt,hash:c.pwHash,created:previous?.created||new Date().toISOString(),updated:new Date().toISOString()};
      saveEmailAccounts();
      // A new password ends the person's other e-mail sessions.
      for(const [k,v] of sessions)if(v.user&&v.via==='email'&&String(v.user.email).toLowerCase()===flow.email)sessions.delete(k);persist();
      return enterWithEmail(flow.email,nameNow,safeReturn(flow.returnTo||'/'),[emailFlowCookie('')],req);
    }
    return {status:404,body:''};
  }
  const server=http.createServer(async(req,res)=>{
    const finish=(status,body,extra={})=>{res.writeHead(status,{'Cache-Control':'private, no-store','X-Robots-Tag':'noindex, nofollow, noarchive','X-Content-Type-Options':'nosniff','Referrer-Policy':'same-origin','Strict-Transport-Security':'max-age=31536000','Content-Type':'text/html; charset=utf-8',...extra});res.end(body);};
    try{
      prune();const url=new URL(req.url,publicOrigin);
      if(url.origin!==publicOrigin)return finish(400,'Invalid request');
      if(url.pathname==='/healthz'&&req.method==='GET'){
        const health=await fetch(`http://127.0.0.1:${upstreamPort}/`,{signal:AbortSignal.timeout(5000)});await health.body?.cancel();return finish(health.ok?200:503,health.ok?'OK':'Unavailable',{'Content-Type':'text/plain'});
      }
      if(google&&url.pathname===GOOGLE_START&&req.method==='GET'){
        const state=randomBytes(24).toString('base64url'),nonce=randomBytes(24).toString('base64url'),verifier=randomBytes(48).toString('base64url');
        const payload=Buffer.from(JSON.stringify({state,nonce,verifier,returnTo:safeReturn(url.searchParams.get('return_to')||'/'),exp:Date.now()+600000})).toString('base64url');
        const auth=new URL('https://accounts.google.com/o/oauth2/v2/auth');
        auth.search=new URLSearchParams({client_id:google.clientId,redirect_uri:redirectUri,response_type:'code',scope:'openid email profile',state,nonce,
          code_challenge:createHash('sha256').update(verifier).digest('base64url'),code_challenge_method:'S256',prompt:'select_account'}).toString();
        return finish(303,'',{'Set-Cookie':flowCookie(payload+'.'+sign('google.'+payload)),Location:auth.href});
      }
      if(google&&url.pathname===GOOGLE_CALLBACK&&req.method==='GET'){const out=await googleCallback(req,url);return finish(out.status,out.body,out.headers);}
      if(signup&&url.pathname===GOOGLE_TERMS&&['GET','POST'].includes(req.method)){
        const pendingSignup=readSignup(req);
        if(!pendingSignup)return finish(303,'',{'Set-Cookie':signupCookie(''),Location:'/signin-with-chatgpt'});
        const page=(status,error='')=>finish(status,termsPage({name:pendingSignup.name,email:pendingSignup.email,switchHref:pendingSignup.provider==='email'?'/signin-with-chatgpt?return_to='+encodeURIComponent(safeReturn(pendingSignup.returnTo||'/')):startHref(pendingSignup.returnTo),error}),{'Content-Security-Policy':PAGE_CSP});
        if(req.method==='GET')return page(200);
        if(req.headers.origin!==publicOrigin||req.headers['sec-fetch-site']==='cross-site')return finish(403,'הבקשה אינה מורשית.');
        let body='';for await(const chunk of req){body+=chunk.toString();if(Buffer.byteLength(body)>2048)return finish(413,'הבקשה גדולה מדי.');}
        const form=new URLSearchParams(body);
        // Checked here, not only on the screen: the box starts empty and only an explicit tick opens the account.
        if(form.get('accepted')!=='1')return page(400,'כדי לפתוח חשבון יש לסמן את אישור תנאי השימוש ומדיניות הפרטיות.');
        const provider=pendingSignup.provider==='email'?'email':'google';
        let opened;try{opened=await callApp('accept',{sub:pendingSignup.sub,email:pendingSignup.email,name:pendingSignup.name,accepted:true,marketing:form.get('marketing')==='1'},provider);}catch{return page(503,'פתיחת החשבון לא הושלמה. נסו שוב בעוד רגע.');}
        if(opened.status!=='ok')return page(503,'פתיחת החשבון לא הושלמה. נסו שוב בעוד רגע.');
        if(revoked(opened.user))return page(403,'החשבון הזה הוסר מהמערכת. לשאלות פנו למנהל האתר.');
        const out=await signIn(req,{...userEntry(opened.user,provider),returnTo:safeReturn(pendingSignup.returnTo||'/'),cookies:[signupCookie('')]});return finish(out.status,out.body,out.headers);
      }
      if(signup&&url.pathname===PASSWORD_PAGE&&req.method==='GET')return finish(303,'',{Location:EMAIL_PATHS.email+'?return_to='+encodeURIComponent(safeReturn(url.searchParams.get('return_to')||'/'))});
      // 27.11.2026 (owner approved): PayPlus's server reports a card payment to this one address. It is not a signed-in
      // browser, so only POST /api/payplus/callback from PayPlus's user-agent passes to the app, which checks the hash with
      // the secret key and looks the transaction up again at PayPlus before anything is marked paid.
      const payplusCallback=url.pathname==='/api/payplus/callback'&&req.method==='POST'&&!url.search&&String(req.headers['user-agent']||'').trim()==='PayPlus';
      const oneClick=req.method==='POST'&&!req.headers.origin&&!url.search&&unsubscribePath(url.pathname,req.method);
      if(!payplusCallback&&!oneClick&&!['GET','HEAD','OPTIONS'].includes(req.method)&&(req.headers.origin!==publicOrigin||req.headers['sec-fetch-site']==='cross-site'))return finish(403,'הבקשה אינה מורשית.');
      const session=cookieSession(req);
      if(url.pathname==='/signout-with-chatgpt'){
        if(req.headers['sec-fetch-site']==='cross-site')return finish(403,'הבקשה אינה מורשית.');
        if(session){sessions.delete(session.key);persist();}return finish(303,'',{'Set-Cookie':cookie(''),Location:'/signin-with-chatgpt'});
      }
      if(adminCode&&Object.values(ADMIN_CODE_PATHS).includes(url.pathname)){const out=await adminCodeRoute(req,url);return finish(out.status,out.body||'',out.headers||{});}
      if(signup&&Object.values(EMAIL_PATHS).includes(url.pathname)){const out=await emailRoute(req,url);return finish(out.status,out.body||'',out.headers||{});}
      if(url.pathname==='/__staging/login'&&req.method==='POST'){
        // The socket address cannot be spoofed with X-Forwarded-For. Global + per-account limits
        // also apply because Railway's reverse proxy can share one socket address.
        const ip=req.socket.remoteAddress||'unknown';const bucket=attempts.get(ip)||{count:0,until:Date.now()+300000};
        if(bucket.count>=20||pending>=4)return finish(429,formPage('/','בוצעו ניסיונות רבים. נסו שוב בעוד חמש דקות.'),{'Retry-After':'300'});
        bucket.count++;attempts.set(ip,bucket);
        let body='';for await(const chunk of req){body+=chunk.toString();if(Buffer.byteLength(body)>4096)return finish(413,'הבקשה גדולה מדי.');}
        const form=new URLSearchParams(body);const email=(form.get('email')||'').trim().toLowerCase();const password=form.get('password')||'';const returnTo=safeReturn(form.get('return_to')||'/');
        if(password.length>256||email.length>254)return finish(400,formPage(returnTo,'יש להזין דוא״ל וסיסמה תקינים.'));
        const account=accounts.find(a=>a.email.toLowerCase()===email);const credential=account||dummy;
        pending++;let hashed;try{hashed=await scrypt(password,credential.salt,64,{N:32768,r:8,p:1,maxmem:64*1024*1024});}finally{pending--;}
        if(!account||!password||!timingSafeEqual(hashed,Buffer.from(credential.hash,'hex')))return finish(401,formPage(returnTo,'הדוא״ל או הסיסמה אינם נכונים.',email));
        const out=await signIn(req,{entry:{id:account.id,version:sha(account.hash)},email,admin:isAdmin(email),ttl:TTL,returnTo});return finish(out.status,out.body,out.headers);
      }
      if(['/signin-with-chatgpt','/callback'].includes(url.pathname))return finish(200,signinPage(url.searchParams.get('return_to')||'/'),{'Content-Security-Policy':PAGE_CSP});
      // A signed-out page view (see TRACK_LIMITS). It reaches the app with no identity and no cookies, like every other
      // signed-out request; the Origin check above applies to it.
      const guestCount=signup&&!session&&url.pathname==='/api/track'&&req.method==='POST'&&!url.search;
      if(guestCount){
        const length=req.headers['content-length'];
        if(!length||!(Number(length)<=trackLimits.body))return finish(413,JSON.stringify({error:'הבקשה גדולה מדי.'}),{'Content-Type':'application/json'});
        // X-Real-IP is set by Railway's edge. The socket address is shared between visitors, so it is not used here.
        if(!guestAllowed(String(req.headers['x-real-ip']||'').slice(0,64)))return finish(429,JSON.stringify({error:'יותר מדי בקשות.'}),{'Content-Type':'application/json','Retry-After':'60'});
      }
      const open=payplusCallback||guestCount||!session&&(['GET','HEAD'].includes(req.method)&&!url.search&&publicMailPath(url.pathname)||!url.search&&supplierTokenPath(url.pathname,req.method)||!url.search&&unsubscribePath(url.pathname,req.method)||signup&&['GET','HEAD'].includes(req.method)&&signupPublicPath(url.pathname)||exportAllowed(req,url.pathname));
      if(!session&&!open){
        if(url.pathname.startsWith('/api/')||url.pathname==='/mcp')return finish(401,JSON.stringify({error:'יש להתחבר כדי להמשיך'}),{'Content-Type':'application/json'});
        return finish(303,'',{Location:'/signin-with-chatgpt?return_to='+encodeURIComponent(safeReturn(url.pathname+url.search))});
      }
      const headers={...req.headers};
      for(const key of Object.keys(headers))if(key.startsWith('oai-')||key.startsWith('x-forwarded-')||['forwarded','authorization','connection','host','upgrade','proxy-authorization','proxy-connection'].includes(key))delete headers[key];
      headers.host=new URL(publicOrigin).host;headers['x-forwarded-proto']='https';
      // Traffic count only (28.11.2026): the app sits on loopback, so without this every visitor with the same browser would
      // count as one. X-Real-IP is set by Railway's edge. The app hashes it and never stores it; a client's own copy of
      // this header is always dropped.
      delete headers['x-megalinks-visitor-ip'];
      if(url.pathname==='/api/track')headers['x-megalinks-visitor-ip']=String(req.headers['x-real-ip']||req.socket.remoteAddress||'').slice(0,64);
      if(session){
        headers['oai-authenticated-user-id']=session.account.id;headers['oai-authenticated-user-email']=session.account.email.toLowerCase();
        headers['oai-authenticated-user-full-name']=encodeURIComponent(session.account.name||session.account.email);headers['oai-authenticated-user-full-name-encoding']='percent-encoded-utf-8';
        headers.cookie=(headers.cookie||'').split(';').filter(s=>!s.trim().startsWith(COOKIE+'=')).join(';');
      }else delete headers.cookie;
      const upstream=http.request({hostname:'127.0.0.1',port:upstreamPort,path:url.pathname+url.search,method:req.method,headers},response=>{
        const out={...response.headers,'cache-control':'private, no-store','x-robots-tag':'noindex, nofollow, noarchive','x-content-type-options':'nosniff','referrer-policy':'no-referrer','strict-transport-security':'max-age=31536000'};
        delete out.connection;res.writeHead(response.statusCode||502,out);response.pipe(res);
      });upstream.setTimeout(120000,()=>upstream.destroy());upstream.on('error',()=>{if(!res.headersSent)finish(502,'השירות אינו זמין כרגע. נסו שוב בעוד רגע.');else res.destroy();});req.on('aborted',()=>upstream.destroy());req.pipe(upstream);
    }catch{if(!res.headersSent)finish(503,'השירות אינו זמין כרגע. נסו שוב בעוד רגע.');else res.destroy();}
  });server.headersTimeout=10000;server.requestTimeout=30000;server.maxHeadersCount=100;return server;
}
