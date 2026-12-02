// Production gateway with Google on (owner 02.12.2026): Google sign-in page, an e-mail + password option, no "staging" wording.
import assert from 'node:assert/strict';
import http from 'node:http';
import {randomBytes} from 'node:crypto';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {createStagingGateway} from '../scripts/railway-staging-gateway.mjs';
const hash=randomBytes(64).toString('hex'),salt=randomBytes(16).toString('hex');
const accounts=[{id:'fixture-owner',email:'owner@gmail.com',name:'מנהל',salt,hash}];
const stateDir=mkdtempSync(tmpdir()+'/ml-prod-google-');
const upstream=http.createServer((req,res)=>{res.setHeader('Content-Type','application/json');res.end('{}');});
await new Promise(r=>upstream.listen(0,'127.0.0.1',r));
const gateway=createStagingGateway({accounts,sessionSecret:randomBytes(32).toString('base64'),origin:'https://www.example.test',upstreamPort:upstream.address().port,stateDir,production:true,
  automationKey:randomBytes(32).toString('hex'),google:{clientId:'c.apps.googleusercontent.com',clientSecret:'s'},adminEmails:['owner@gmail.com']});
await new Promise(r=>gateway.listen(0,'127.0.0.1',r));
const base='http://127.0.0.1:'+gateway.address().port;let checks=0;
try{
  let r=await fetch(base+'/signin-with-chatgpt?return_to=%2Fcart',{redirect:'manual'});let html=await r.text();
  assert.equal(r.status,200);checks++;
  assert.match(html,/__staging\/google\/start/,'Google button');checks++;
  assert.match(html,/כניסה או הרשמה עם דוא״ל/,'e-mail button next to Google');checks++;
  assert.match(html,/href="\/__staging\/email\?return_to=%2Fcart"/,'e-mail button keeps the return page');checks++;
  assert.doesNotMatch(html,/STAGING|חשבון בדיקה|בדיקת המערכת/,'no test wording on the real site');checks++;
  r=await fetch(base+'/__staging/password?return_to=%2F',{redirect:'manual'});
  assert.equal(r.status,303);assert.equal(r.headers.get('location'),'/__staging/email?return_to=%2F','old password link opens the e-mail page');checks++;
  r=await fetch(base+'/__staging/email?return_to=%2F',{redirect:'manual'});html=await r.text();
  assert.equal(r.status,200);checks++;
  assert.doesNotMatch(html,/STAGING|בדיקת המערכת|סביבת הבדיקות/,'e-mail page without test wording');checks++;
  assert.match(html,/type="password"/);checks++;
  r=await fetch(base+'/catalog',{redirect:'manual'});assert.equal(r.status,200,'catalog is public with sign-up on');checks++;
  console.log('PRODUCTION GOOGLE GATEWAY PASSED:',checks,'checks');
}finally{gateway.close();upstream.close();rmSync(stateDir,{recursive:true,force:true});}
