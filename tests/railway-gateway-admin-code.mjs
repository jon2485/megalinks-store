// Administrators get a code by mail on every sign-in (owner said yes, 02.12.2026). Customers do not. Fake app, fictional
// data, no mail leaves the test.
import assert from 'node:assert/strict';
import http from 'node:http';
import {randomBytes,scryptSync} from 'node:crypto';
import {mkdtempSync,rmSync,readdirSync,readFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {createStagingGateway} from '../scripts/railway-staging-gateway.mjs';
const salt=randomBytes(16).toString('hex'),password='owner pass 123';
const hash=scryptSync(password,salt,64,{N:32768,r:8,p:1,maxmem:64*1024*1024}).toString('hex');
const accounts=[{id:'fixture-owner',email:'owner@gmail.com',name:'מנהל',salt,hash}];
const origin='https://staging.example.test',automationKey=randomBytes(32).toString('hex');
const users={'helper@gmail.com':{id:'g_helper',email:'helper@gmail.com',name:'עוזר',role:'admin'},'dana@gmail.com':{id:'g_dana',email:'dana@gmail.com',name:'דנה',role:'customer'}};
const mails=[];let mailUp=true;
const upstream=http.createServer(async(req,res)=>{let body='';for await(const c of req)body+=c;res.setHeader('Content-Type','application/json');
  if(req.url.startsWith('/api/auth/')){const b=JSON.parse(body),action=req.url.split('/').pop();
    if(req.headers.authorization!=='Bearer '+automationKey){res.statusCode=403;return res.end('{}');}
    if(action==='send-code'){if(!mailUp)return res.end(JSON.stringify({status:'ok',sent:false}));mails.push(b);return res.end(JSON.stringify({status:'ok',sent:true}));}
    return res.end(JSON.stringify(users[b.email]?{status:'ok',user:users[b.email]}:{status:'new'}));}
  res.end(JSON.stringify({headers:req.headers}));});
await new Promise(r=>upstream.listen(0,'127.0.0.1',r));
let googleEmail='';
const googleFetch=async()=>{const claims={iss:'https://accounts.google.com',aud:'c.apps.googleusercontent.com',exp:Math.floor(Date.now()/1000)+600,nonce:googleNonce,sub:'sub-'+googleEmail,email:googleEmail,email_verified:true,name:'x'};
  return new Response(JSON.stringify({id_token:'h.'+Buffer.from(JSON.stringify(claims)).toString('base64url')+'.s'}));};
let googleNonce='';
function start(adminCode,dir){
  const g=createStagingGateway({accounts,sessionSecret:randomBytes(32).toString('base64'),origin,upstreamPort:upstream.address().port,stateDir:dir,automationKey,adminCode,
    google:{clientId:'c.apps.googleusercontent.com',clientSecret:'s',fetch:googleFetch},adminEmails:['owner@gmail.com']});
  return new Promise(r=>g.listen(0,'127.0.0.1',()=>r(g)));
}
const dirs=[mkdtempSync(tmpdir()+'/ml-admin-code-'),mkdtempSync(tmpdir()+'/ml-admin-code-off-')];
const gateway=await start(true,dirs[0]),off=await start(false,dirs[1]);
let checks=0;const check=(v,m)=>{assert(v,m);checks++;};
const SESSION='__Host-megalinks_staging',ADMIN='__Host-megalinks_staging_admin_code',FLOW='__Host-megalinks_staging_google';
const cookieOf=(r,name)=>(r.headers.getSetCookie().find(c=>c.startsWith(name+'='))||'').split(';')[0];
const hasSession=r=>{const c=cookieOf(r,SESSION);return !!c&&c!==SESSION+'=';};
const at=g=>'http://127.0.0.1:'+g.address().port;
const req=(g,p,o={})=>fetch(at(g)+p,{redirect:'manual',...o});
const post=(g,p,fields,cookie='')=>req(g,p,{method:'POST',headers:{Origin:origin,'Content-Type':'application/x-www-form-urlencoded',...(cookie?{Cookie:cookie}:{})},body:new URLSearchParams(fields)});
const digits=code=>Object.fromEntries([...code].map((d,i)=>['d'+(i+1),d]));
async function google(g,email,returnTo='/admin'){
  let r=await req(g,'/__staging/google/start?return_to='+encodeURIComponent(returnTo));const flow=cookieOf(r,FLOW);const auth=new URL(r.headers.get('location'));
  googleNonce=auth.searchParams.get('nonce');googleEmail=email;
  return req(g,'/__staging/google/callback?state='+auth.searchParams.get('state')+'&code=abc',{headers:{Cookie:flow}});
}
try{
  // Owner, password (same form as e-mail accounts): a code first, no session.
  let r=await post(gateway,'/__staging/email/login',{email:'owner@gmail.com',password,return_to:'/admin/orders'});
  check(r.status===303&&r.headers.get('location')==='/__staging/admin-code'&&!hasSession(r),'owner password: code first, no session');
  let flow=cookieOf(r,ADMIN);check(flow,'pending sign-in in a short cookie');
  check(mails.length===1&&mails[0].email==='owner@gmail.com'&&mails[0].purpose==='admin'&&/^\d{6}$/.test(mails[0].code),'code mailed to the owner');
  check(!readdirSync(dirs[0]).some(f=>readFileSync(dirs[0]+'/'+f,'utf8').includes(mails[0].code)),'code never written to disk');
  r=await req(gateway,'/__staging/admin-code',{headers:{Cookie:flow}});let page=await r.text();
  check(r.status===200&&page.includes('קוד כניסה לניהול')&&page.includes('owner@gmail.com')&&page.includes('כניסה לניהול')&&page.includes('חזרה לכניסה'),'admin code page');
  r=await req(gateway,'/admin',{headers:{Cookie:flow}});check(r.status===303&&r.headers.get('location').startsWith('/signin-with-chatgpt'),'pending cookie is not a session');
  r=await post(gateway,'/__staging/admin-code/resend',{},flow);check(r.status===200&&mails.length===1,'resend waits 45 seconds');
  const right=mails[0].code,wrong=right==='000000'?'111111':'000000';
  r=await post(gateway,'/__staging/admin-code',digits(wrong),flow);check(r.status===400&&(await r.text()).includes('הקוד לא נכון')&&!hasSession(r),'wrong code refused');
  r=await post(gateway,'/__staging/admin-code',{d1:right},flow+'x');check(r.status===303&&!hasSession(r),'tampered cookie refused');
  r=await req(gateway,'/__staging/admin-code',{method:'POST',headers:{Origin:'https://attacker.test','Content-Type':'application/x-www-form-urlencoded',Cookie:flow},body:new URLSearchParams({d1:right})});check(r.status===403,'cross-site refused');
  r=await post(gateway,'/__staging/admin-code',{d1:right},flow);check(r.status===303&&r.headers.get('location')==='/admin/orders'&&hasSession(r),'right code opens the session, back to the page');
  let s=cookieOf(r,SESSION);r=await req(gateway,'/api/me',{headers:{Cookie:s}});let d=await r.json();check(d.headers['oai-authenticated-user-email']==='owner@gmail.com','owner reaches the app');
  r=await post(gateway,'/__staging/admin-code',{d1:right},flow);check(r.status===303&&!hasSession(r),'a code works once');
  // Old password form too.
  r=await post(gateway,'/__staging/login',{email:'owner@gmail.com',password});check(r.status===303&&r.headers.get('location')==='/__staging/admin-code'&&!hasSession(r)&&mails.length===2,'old password form: code too');
  // Five wrong codes end the pending sign-in.
  flow=cookieOf(r,ADMIN);const c2=mails[1].code,bad=c2==='000000'?'111111':'000000';
  for(let i=0;i<4;i++)await post(gateway,'/__staging/admin-code',digits(bad),flow);
  r=await post(gateway,'/__staging/admin-code',digits(bad),flow);check(r.status===429&&!hasSession(r),'5 wrong codes end it');
  r=await post(gateway,'/__staging/admin-code',digits(c2),flow);check(r.status===303&&r.headers.get('location')==='/signin-with-chatgpt'&&!hasSession(r),'right code no longer works after 5 misses');
  // Google: the owner (Railway account) and an administrator by role in the app.
  r=await google(gateway,'owner@gmail.com');check(r.status===303&&r.headers.get('location')==='/__staging/admin-code'&&!hasSession(r)&&mails.length===3,'Google owner: code too');
  r=await post(gateway,'/__staging/admin-code',digits(mails[2].code),cookieOf(r,ADMIN));check(hasSession(r)&&r.headers.get('location')==='/admin','Google owner in after the code');
  r=await google(gateway,'helper@gmail.com');check(r.status===303&&r.headers.get('location')==='/__staging/admin-code'&&!hasSession(r)&&mails[3].email==='helper@gmail.com','role admin in the app: code too');
  // A customer is not asked.
  r=await google(gateway,'dana@gmail.com','/cart');check(r.status===303&&r.headers.get('location')==='/cart'&&hasSession(r)&&mails.length===4,'customer enters at once');
  // Mail down: plain message, no session, no code.
  mailUp=false;r=await post(gateway,'/__staging/email/login',{email:'owner@gmail.com',password});page=await r.text();
  check(r.status===503&&page.includes('לא הצלחנו לשלוח את קוד הכניסה')&&!hasSession(r),'mail down: no way in without the code');mailUp=true;
  // Switched off (ADMIN_LOGIN_CODE=off): exactly as before.
  r=await post(off,'/__staging/email/login',{email:'owner@gmail.com',password});check(r.status===303&&hasSession(r)&&mails.length===4,'switched off: owner enters as before');
  r=await req(off,'/__staging/admin-code');check(r.status===303,'switched off: no code page');
  console.log('GATEWAY ADMIN CODE PASSED:',checks,'checks');
}finally{gateway.close();off.close();upstream.close();for(const d of dirs)rmSync(d,{recursive:true,force:true});}
