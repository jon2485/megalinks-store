// Security audit 01.12.2026 (fingerprint scripts/railway-staging-gateway.mjs:googleCallback:signup-resolve-relinks-deprovisioned-account).
// Removing an account from the Staging accounts list must revoke it: the removed person may not come back to that same
// app user through "sign in with Google" (open sign-up links an existing user by e-mail), and a Google session already
// saved for that user stops working. Other customers are not affected. Fake Google, fake app, fictional data only.
import assert from 'node:assert/strict';
import http from 'node:http';
import {randomBytes,createHash,createHmac} from 'node:crypto';
import {mkdtempSync,rmSync,readFileSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {createStagingGateway} from '../scripts/railway-staging-gateway.mjs';
const salt=randomBytes(16).toString('hex'),hash=randomBytes(64).toString('hex');
const owner={id:'fixture-owner',email:'owner@gmail.com',name:'מנהל',salt,hash},tester={id:'fixture-tester',email:'tester@gmail.com',name:'בודק',salt,hash};
const origin='https://staging.example.test',clientId='client-123.apps.googleusercontent.com',automationKey=randomBytes(32).toString('hex'),secret=randomBytes(32).toString('base64');
let claims={};const fakeFetch=async()=>{const b64=o=>Buffer.from(JSON.stringify(o)).toString('base64url');return new Response(JSON.stringify({id_token:b64({alg:'RS256'})+'.'+b64(claims)+'.sig'}));};
// The fake app links by e-mail like lib/google-account.ts resolveGoogle: the tester's app user still exists after removal.
const users={'tester@gmail.com':{id:'fixture-tester',email:'tester@gmail.com',name:'בודק',role:'admin'},'existing@gmail.com':{id:'u-existing',email:'existing@gmail.com',name:'לקוח קיים',role:'customer'},'signed@gmail.com':{id:'g_signed',email:'signed@gmail.com',name:'נרשם',role:'customer'}};
const upstream=http.createServer(async(req,res)=>{let body='';for await(const c of req)body+=c;res.setHeader('Content-Type','application/json');
 if(req.url.startsWith('/api/auth/google/')){const b=JSON.parse(body);if(users[b.email])return res.end(JSON.stringify({status:'ok',user:users[b.email]}));return res.end(JSON.stringify({status:'new'}));}
 res.end(JSON.stringify({id:req.headers['oai-authenticated-user-id']||null}));});
await new Promise(r=>upstream.listen(0,'127.0.0.1',r));
const dirs=[];let gw=null,checks=0;const check=(v,m)=>{assert(v,m);checks++;};
async function start(accounts,dir){if(gw)await new Promise(r=>gw.close(r));gw=createStagingGateway({accounts,sessionSecret:secret,origin,upstreamPort:upstream.address().port,stateDir:dir,automationKey,google:{clientId,clientSecret:'test-secret',fetch:fakeFetch},adminEmails:['owner@gmail.com']});await new Promise(r=>gw.listen(0,'127.0.0.1',r));}
const req=(p,o={})=>fetch('http://127.0.0.1:'+gw.address().port+p,{redirect:'manual',...o});
const session=r=>(r.headers.getSetCookie().find(c=>c.startsWith('__Host-megalinks_staging='))||'').split(';')[0];
const who=async cookie=>(await (await req('/api/me',{headers:{Cookie:cookie}})).json()).id;
async function google(email){const s=await req('/__staging/google/start?return_to=/');const loc=new URL(s.headers.get('location'));
 claims={iss:'https://accounts.google.com',aud:clientId,exp:Math.floor(Date.now()/1000)+300,nonce:loc.searchParams.get('nonce'),sub:'sub-'+email.split('@')[0],email,email_verified:true,name:'x'};
 return req('/__staging/google/callback?code=abc&state='+loc.searchParams.get('state'),{headers:{Cookie:s.headers.get('set-cookie').split(';')[0]}});}
async function password(email){const r=await req('/__staging/login',{method:'POST',headers:{Origin:origin,'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({email,password:'x',return_to:'/'})});return r;}
// A Google session saved on disk the way startUserSession saves it (the password hash is random, so it is written directly).
function saveGoogleSession(dir,user){const id=randomBytes(32).toString('base64url'),file=dir+'/sessions.json';let list=[];try{list=JSON.parse(readFileSync(file,'utf8'));}catch{}
 list.push([createHash('sha256').update(id).digest('hex'),{user,expires:Date.now()+3600000,via:'google'}]);writeFileSync(file,JSON.stringify(list));
 return '__Host-megalinks_staging='+id+'.'+createHmac('sha256',Buffer.from(secret,'base64')).update(id).digest('base64url');}
try{
 // 1. The tester is configured: Google sign-in enters the tester's account.
 const dir=mkdtempSync(tmpdir()+'/ml-removed-');dirs.push(dir);
 await start([owner,tester],dir);
 let r=await google('tester@gmail.com');check(r.status===303&&await who(session(r))==='fixture-tester','configured tester signs in with Google');
 const before=saveGoogleSession(dir,{id:'fixture-tester',email:'tester@gmail.com',name:'בודק'}),other=saveGoogleSession(dir,{id:'g_signed',email:'signed@gmail.com',name:'נרשם'});
 // 2. The owner removes the tester and restarts.
 await start([owner],dir);
 check((await password('tester@gmail.com')).status===401,'password login of the removed account is refused');
 r=await google('tester@gmail.com');
 check(r.status===403&&!session(r),'Google sign-in of the removed account is refused, got '+r.status);
 check(await who(before)===null,'a saved Google session of the removed account no longer carries its identity');
 // Everyone else is unaffected.
 check(await who(other)==='g_signed','a sign-up customer\'s saved session still works');
 r=await google('existing@gmail.com');check(r.status===303&&await who(session(r))==='u-existing','an existing customer still enters with Google');
 r=await google('stranger@gmail.com');check(r.status===303&&r.headers.get('location')==='/__staging/google/terms'&&!session(r),'a new visitor still goes to the terms page');
 r=await google('owner@gmail.com');check(r.status===303&&await who(session(r))==='fixture-owner','the owner still enters');
 // 3. Putting the tester back in the list lets them in again.
 await start([owner,tester],dir);r=await google('tester@gmail.com');check(r.status===303&&await who(session(r))==='fixture-tester','re-added account signs in again');
 // 4. A gateway without the remembered list (first start after this fix) still knows an account from its saved password session.
 const dir2=mkdtempSync(tmpdir()+'/ml-removed-');dirs.push(dir2);
 await start([owner,tester],dir2);rmSync(dir2+'/provisioned.json',{force:true});
 let list=[];try{list=JSON.parse(readFileSync(dir2+'/sessions.json','utf8'));}catch{}list.push([createHash('sha256').update('p').digest('hex'),{id:'fixture-tester',version:'v',expires:Date.now()+3600000}]);writeFileSync(dir2+'/sessions.json',JSON.stringify(list));
 await start([owner],dir2);r=await google('tester@gmail.com');check(r.status===403&&!session(r),'removed account known from a saved password session is refused');
 console.log('railway-gateway-removed-account: ok ('+checks+' checks)');
}finally{if(gw)await new Promise(r=>gw.close(r));await new Promise(r=>upstream.close(r));for(const d of dirs)rmSync(d,{recursive:true,force:true});}
