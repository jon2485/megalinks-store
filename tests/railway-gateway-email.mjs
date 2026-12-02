// E-mail + password accounts on the gateway (owner approved mockup 02.12.2026): sign up with a code by mail,
// terms step, sign in, wrong code limits, password reset. Fake app, fictional data, no mail leaves the test.
import assert from 'node:assert/strict';
import http from 'node:http';
import {randomBytes} from 'node:crypto';
import {mkdtempSync,rmSync,readFileSync,readdirSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {createStagingGateway} from '../scripts/railway-staging-gateway.mjs';
const hash=randomBytes(64).toString('hex'),salt=randomBytes(16).toString('hex');
const accounts=[{id:'fixture-owner',email:'owner@gmail.com',name:'מנהל',salt,hash}];
const stateDir=mkdtempSync(tmpdir()+'/ml-email-');const origin='https://staging.example.test',automationKey=randomBytes(32).toString('hex');
const known={},mails=[];let mailUp=true;
const upstream=http.createServer(async(req,res)=>{let body='';for await(const c of req)body+=c;res.setHeader('Content-Type','application/json');
  if(req.url.startsWith('/api/auth/email/')){const b=JSON.parse(body),action=req.url.split('/').pop();
    if(req.headers.authorization!=='Bearer '+automationKey){res.statusCode=403;return res.end('{}');}
    if(action==='send-code'){if(!mailUp)return res.end(JSON.stringify({status:'ok',sent:false}));mails.push(b);return res.end(JSON.stringify({status:'ok',sent:true}));}
    if(known[b.email])return res.end(JSON.stringify({status:'ok',user:known[b.email]}));
    if(action==='accept'){if(b.accepted!==true){res.statusCode=400;return res.end('{}');}known[b.email]={id:'e_'+b.sub,email:b.email,name:b.name,role:'customer'};return res.end(JSON.stringify({status:'ok',user:known[b.email]}));}
    return res.end(JSON.stringify({status:'new'}));}
  res.end(JSON.stringify({headers:req.headers,url:req.url}));});
await new Promise(r=>upstream.listen(0,'127.0.0.1',r));
const gateway=createStagingGateway({accounts,sessionSecret:randomBytes(32).toString('base64'),origin,upstreamPort:upstream.address().port,stateDir,automationKey,
  google:{clientId:'c.apps.googleusercontent.com',clientSecret:'s',fetch:async()=>new Response('{}')},adminEmails:['owner@gmail.com','boss@gmail.com']});
await new Promise(r=>gateway.listen(0,'127.0.0.1',r));
const base='http://127.0.0.1:'+gateway.address().port;let checks=0;const check=(v,m)=>{assert(v,m);checks++;};
const req=(p,o={})=>fetch(base+p,{redirect:'manual',...o});
const cookieOf=(r,name)=>(r.headers.getSetCookie().find(c=>c.startsWith(name+'='))||'').split(';')[0];
const post=(p,fields,cookie='',o=origin)=>req(p,{method:'POST',headers:{Origin:o,'Content-Type':'application/x-www-form-urlencoded',...(cookie?{Cookie:cookie}:{})},body:new URLSearchParams(fields)});
const FLOW='__Host-megalinks_staging_email',SIGNUP='__Host-megalinks_staging_signup',SESSION='__Host-megalinks_staging';
const digits=code=>Object.fromEntries([...code].map((d,i)=>['d'+(i+1),d]));
try{
  let r=await req('/__staging/email?return_to=%2Fcart');let page=await r.text();
  check(r.status===200&&page.includes('יש לי חשבון')&&page.includes('חשבון חדש')&&page.includes('type="password"'),'e-mail page with both tabs');
  r=await req('/__staging/email?tab=signup');page=await r.text();check(page.includes('שליחת קוד אימות למייל'),'sign-up tab');
  // sign-up checks on the server
  r=await post('/__staging/email/signup',{name:'',email:'dana@example.test',password:'12345678'});check(r.status===400,'name required');
  r=await post('/__staging/email/signup',{name:'דנה',email:'dana@example.test',password:'short'});check(r.status===400&&(await r.text()).includes('8 תווים'),'password 8+');
  r=await post('/__staging/email/signup',{name:'דנה',email:'not-mail',password:'12345678'});check(r.status===400,'valid address required');
  r=await post('/__staging/email/signup',{name:'מנהלת',email:'boss@gmail.com',password:'12345678'});check(r.status===403&&!mails.length,'administrators cannot open a password account');
  r=await post('/__staging/email/signup',{name:'דנה',email:'dana@example.test',password:'12345678'},'','https://attacker.test');check(r.status===403,'cross-site sign-up refused');
  // mail service down: clear message, no code kept
  mailUp=false;r=await post('/__staging/email/signup',{name:'דנה',email:'dana@example.test',password:'12345678'});check(r.status===503&&(await r.text()).includes('שליחת המייל לא זמינה'),'mail down is said plainly');mailUp=true;
  // sign up
  r=await post('/__staging/email/signup',{name:'דנה כהן',email:'Dana@Example.test',password:'correct horse 1',return_to:'/cart'});
  check(r.status===303&&r.headers.get('location')==='/__staging/email/verify'&&!cookieOf(r,SESSION),'code sent, no session yet');
  let flow=cookieOf(r,FLOW);check(flow,'flow remembered in a signed cookie');
  check(mails.length===1&&mails[0].email==='dana@example.test'&&/^\d{6}$/.test(mails[0].code)&&mails[0].purpose==='signup','app asked to mail a 6-digit code');
  check(!readdirSync(stateDir).some(f=>readFileSync(stateDir+'/'+f,'utf8').includes(mails[0].code)),'code never written to disk');
  r=await req('/__staging/email/verify',{headers:{Cookie:flow}});page=await r.text();check(page.includes('dana@example.test')&&page.includes('name="d1"'),'code page shows the address');
  r=await post('/__staging/email/resend',{},flow);check(r.status===200&&mails.length===1,'resend waits 45 seconds');
  // wrong code, then right one
  const right=mails[0].code,wrong=right==='000000'?'111111':'000000';
  r=await post('/__staging/email/verify',digits(wrong),flow);check(r.status===400&&(await r.text()).includes('הקוד לא נכון'),'wrong code refused');
  r=await post('/__staging/email/verify',{d1:right},flow+'x');check(r.status===303&&r.headers.get('location')==='/__staging/email','tampered flow refused');
  r=await post('/__staging/email/verify',{d1:right},flow);check(r.status===303&&r.headers.get('location')==='/__staging/google/terms','pasted code accepted, terms next');
  const pending=cookieOf(r,SIGNUP);check(pending&&!cookieOf(r,SESSION),'no account before the terms');
  r=await post('/__staging/email/verify',{d1:right},flow);check(r.status===400,'a code works once');
  r=await req('/__staging/google/terms',{headers:{Cookie:pending}});page=await r.text();check(page.includes('dana@example.test')&&page.includes('דנה כהן'),'terms step shows the person');
  r=await post('/__staging/google/terms',{accepted:'1'},pending);check(r.status===303&&r.headers.get('location')==='/cart','account opened, back to the cart');
  let s=cookieOf(r,SESSION);r=await req('/api/me',{headers:{Cookie:s}});let d=await r.json();check(d.headers['oai-authenticated-user-email']==='dana@example.test'&&d.headers['oai-authenticated-user-id'].startsWith('e_'),'new e-mail account reaches the app');
  const stored=JSON.parse(readFileSync(stateDir+'/email-accounts.json','utf8'));check(stored['dana@example.test']&&!JSON.stringify(stored).includes('correct horse'),'password stored only as a hash');
  // sign in
  r=await post('/__staging/email/login',{email:'dana@example.test',password:'wrong pass 1'});check(r.status===401&&(await r.text()).includes('אינם נכונים'),'wrong password refused');
  r=await post('/__staging/email/login',{email:'nobody@example.test',password:'whatever1'});check(r.status===401,'unknown address gets the same answer');
  r=await post('/__staging/email/login',{email:'DANA@example.test',password:'correct horse 1',return_to:'/catalog'});check(r.status===303&&r.headers.get('location')==='/catalog'&&cookieOf(r,SESSION),'sign in with e-mail and password');
  const old=cookieOf(r,SESSION);
  // Railway accounts still sign in from the same form
  r=await post('/__staging/email/login',{email:'owner@gmail.com',password:'nope'});check(r.status===401,'Railway account checked against its own password');
  // reset
  r=await post('/__staging/email/forgot',{email:'owner@gmail.com'});check(r.status===403,'no reset for Railway/admin accounts');
  r=await post('/__staging/email/forgot',{email:'dana@example.test'});check(r.status===303&&mails.length===2&&mails[1].purpose==='reset','reset code mailed');
  flow=cookieOf(r,FLOW);const code=mails[1].code,bad=code==='000000'?'111111':'000000';
  r=await post('/__staging/email/verify',{...digits(code),password:'short'},flow);check(r.status===400,'new password 8+');
  for(let i=0;i<4;i++)await post('/__staging/email/verify',{...digits(bad),password:'new password 2'},flow);
  r=await post('/__staging/email/verify',{...digits(bad),password:'new password 2'},flow);check(r.status===429,'5 wrong codes end the code');
  r=await post('/__staging/email/verify',{...digits(code),password:'new password 2'},flow);check(r.status===400,'the right code no longer works after 5 misses');
  r=await post('/__staging/email/forgot',{email:'dana@example.test'});check(r.status===303&&mails.length===3&&mails[2].code,'after 5 misses a fresh code can be asked for');
  r=await post('/__staging/email/verify',{...digits(mails[2].code),password:'new password 2'},cookieOf(r,FLOW));check(r.status===303&&cookieOf(r,SESSION),'reset done and signed in');
  r=await post('/__staging/email/login',{email:'dana@example.test',password:'correct horse 1'});check(r.status===401,'old password no longer works');
  r=await req('/api/me',{headers:{Cookie:old}});d=await r.json();check(!d.headers['oai-authenticated-user-email'],'a reset ends the older e-mail sessions');
  console.log('GATEWAY EMAIL PASSED:',checks,'checks');
}finally{gateway.close();upstream.close();rmSync(stateDir,{recursive:true,force:true});}
