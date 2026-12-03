// Invoice details saved in "פרטי החשבון" (owner 03.12.2026): validation, checkout defaults (saved first, then the last
// order), and a copy of every invoice e-mail to the extra invoice address. Built on the Green Invoice test harness of
// tests/official-documents.mjs; outgoing calls go to local stubs. Fictional data only.
import assert from 'node:assert/strict';
import {createHmac,randomBytes,randomUUID} from 'node:crypto';
import {readFileSync,realpathSync,readdirSync} from 'node:fs';
import {createRequire} from 'node:module';
const require=createRequire(realpathSync('node_modules/wrangler')+'/package.json');
const {Miniflare}=require('miniflare');
const secret=randomBytes(32).toString('base64');
const tokens=[],docs=[];let docNumber=1000,failNext=0,paymentRequest;
const PDF=new TextEncoder().encode('%PDF-1.4 test document'),pdfAsked=new Set();
const mf=new Miniflare({outboundService:async request=>{const url=new URL(request.url);
  if(url.hostname==='payments.example.test'){paymentRequest=await request.json();return Response.json({payment_url:'https://payments.example.test/checkout'});}
  if(url.hostname==='api.sandbox.morning.dev'&&url.pathname==='/idp/v1/oauth/token'){const b=await request.json();tokens.push(b);return b.client_secret==='gi-secret'?Response.json({accessToken:'tok-1',expiresAt:Math.floor(Date.now()/1000)+3600}):Response.json({error:'invalid_client'},{status:401});}
  if(url.hostname==='sandbox.d.greeninvoice.co.il'&&url.pathname==='/api/v1/account/token')return Response.json({errorMessage:'bad'},{status:401});
  if(url.hostname==='sandbox.d.greeninvoice.co.il'&&url.pathname==='/api/v1/documents'){const b=await request.json();docs.push({body:b,auth:request.headers.get('authorization'),key:request.headers.get('idempotency-key')});
   if(failNext){failNext--;return Response.json({errorMessage:'שירות לא זמין'},{status:503});}
   const n=++docNumber;return Response.json({id:'doc-'+n,number:n,url:{he:'https://sandbox.d.greeninvoice.co.il/files/doc-'+n+'.pdf',origin:'https://sandbox.d.greeninvoice.co.il/files/doc-'+n+'.pdf'}});}
  // Like the real sandbox on 29.11.2026: right after creation the link has no PDF yet; it is there on the next try.
  if(url.hostname==='sandbox.d.greeninvoice.co.il'&&url.pathname.startsWith('/files/')){if(!pdfAsked.has(url.pathname)){pdfAsked.add(url.pathname);return Response.json({errorMessage:'not ready'},{status:404});}return new Response(PDF,{headers:{'Content-Type':'application/pdf'}});}
  return new Response('reachable',{status:200});},
 modules:[{type:'ESModule',path:'dist/server/index.js'},...readdirSync('dist/server',{recursive:true}).filter(p=>/\.(m?js)$/.test(p)&&p!=='index.js').map(p=>({type:'ESModule',path:'dist/server/'+p}))],compatibilityDate:'2026-05-15',compatibilityFlags:['nodejs_compat'],d1Databases:['DB'],r2Buckets:['BUCKET'],bindings:{SETTINGS_ENCRYPTION_KEY:secret,POSTFLOW_OWNER_EMAIL:'owner@example.test'},assets:{directory:'dist/client',binding:'ASSETS',routerConfig:{has_user_worker:true,invoke_user_worker_ahead_of_assets:true}},cf:false});
let checks=0;const check=(c,m)=>{assert(c,m);checks++;};
async function req(path,method='GET',body,user='owner',expected=200){if(path==='checkout'&&body)body={invoice_name:'חברת בדיקה בע״מ',...body};const headers={};if(user){headers['oai-authenticated-user-id']=user;headers['oai-authenticated-user-email']=user+'@example.test';}if(body!==undefined)headers['Content-Type']='application/json';const res=await mf.dispatchFetch('https://postflow.test/api/'+path,{method,headers,body:body===undefined?undefined:JSON.stringify(body)});const ct=res.headers.get('Content-Type')||'';const out=ct.includes('json')?await res.json():new Uint8Array(await res.arrayBuffer());assert.equal(res.status,expected,`${method} ${path}: ${ct.includes('json')?JSON.stringify(out):''}`);checks++;return out;}
const gatewaySecret='gi-test-gateway';
const callback=async body=>{const raw=JSON.stringify(body);const res=await mf.dispatchFetch('https://postflow.test/api/payment-callback',{method:'POST',headers:{'Content-Type':'application/json','x-postflow-signature':createHmac('sha256',gatewaySecret).update(raw).digest('hex')},body:raw});assert.equal(res.status,200,await res.text());};
try{
 const db=await mf.getD1Database('DB');for(const m of readdirSync('drizzle').filter(x=>x.endsWith('.sql')).sort())for(const part of readFileSync('drizzle/'+m,'utf8').split('--> statement-breakpoint').map(x=>x.trim()).filter(Boolean))await db.prepare(part).run();
 for(const u of ['owner','buyer','banker','topper'])await req('me','GET',undefined,u);
 const site=(await req('admin/websites','POST',{name:'אתר בדיקה',url:'https://gi-site.example.com',category:'general',price_ils:200,cost_ils:100,procurement_verified:true})).id;
 await req('admin/integration/payments','PATCH',{enabled:true,url:'https://payments.example.test/create',secret:gatewaySecret});
 const prepare=async(user,payment,extra={})=>{await req('cart','POST',{website_id:site,topic:'נושא '+randomUUID().slice(0,6)},user,201);const q=await req('quote','POST',{},user);return {payment,phone:'0500000000',accepted:true,idempotency:randomUUID(),expected_total:q.total,pricing_token:q.pricing_token,...extra};};

 // Not connected yet: a card payment works and no document is attempted.
 let o0=await req('checkout','POST',await prepare('buyer','card'),'buyer',201);await req('orders/'+o0.id+'/payment-link','POST',{},'buyer');
 await callback({order_id:o0.id,status:'paid',currency:'ILS',event_id:'ev-off',amount_cents:paymentRequest.amount_cents});
 check(docs.length===0&&tokens.length===0,'no Green Invoice call while the connection is off');

 // Settings: id + secret, sandbox; the secret never comes back; enabling needs the id.
 await req('admin/integration/invoices','PATCH',{enabled:true,secret:'gi-secret',secret_storage:'encrypted_server',environment:'sandbox'},'owner',400);
 await req('admin/integration/invoices','PATCH',{enabled:true,username:'gi-id',secret:'gi-secret',secret_storage:'encrypted_server',environment:'sandbox'});
 const settings=await req('admin/settings');check(!JSON.stringify(settings).includes('gi-secret')&&settings.connections.invoices.environment==='sandbox'&&settings.connections.invoices.username==='gi-id','saved without exposing the secret');
 await req('admin/integration/invoices/test','POST',{});check(tokens.at(-1).grant_type==='client_credentials'&&tokens.at(-1).client_id==='gi-id','the test asks morning for a token with the API key');
 await req('admin/integration/invoices','PATCH',{secret:'wrong',secret_storage:'encrypted_server'});await req('admin/integration/invoices/test','POST',{},'owner',502);

 // Saving: ח.פ must be 5-9 digits, the extra e-mail must look like an address; nothing is saved when refused.
 await req('me','PATCH',{name:'קונה',phone:'0500000000',company:'',invoice_name:'קונה בע״מ',company_id:'12'},'buyer',400);
 await req('me','PATCH',{name:'קונה',phone:'0500000000',company:'',invoice_name:'קונה בע״מ',invoice_cc:'not-an-email'},'buyer',400);
 let b=(await req('me/billing','GET',undefined,'buyer')).billing;
 check(b.saved===false&&b.invoice_cc==='','nothing saved after a refused request');
 // Before anything is saved, the last order fills the defaults (owner 29.11.2026).
 const first=await req('checkout','POST',await prepare('buyer','invoice',{invoice_name:'מהזמנה קודמת',company_id:'515000008'}),'buyer',201);
 b=(await req('me/billing','GET',undefined,'buyer')).billing;
 check(b.invoice_name==='מהזמנה קודמת'&&b.company_id==='515000008'&&b.saved===false,'not saved yet: the account page shows the last order\'s details');
 await req('me','PATCH',{name:'קונה',phone:'0500000000',company:'',invoice_name:'קונה בע״מ',company_id:'51-3999888',invoice_cc:'accounts@example.test'},'buyer');
 b=(await req('me/billing','GET',undefined,'buyer')).billing;
 check(b.invoice_name==='קונה בע״מ'&&b.company_id==='513999888'&&b.invoice_cc==='accounts@example.test'&&b.saved===true,'saved: name, ח.פ (digits only) and the extra e-mail');
 const cart=await req('cart','GET',undefined,'buyer');
 check(cart.billing_defaults.invoice_name==='קונה בע״מ'&&cart.billing_defaults.company_id==='513999888','the checkout is filled from the saved details, before the last order');
 // A change at checkout applies to that order only.
 const other=await req('checkout','POST',await prepare('buyer','invoice',{invoice_name:'שם להזמנה הזו',company_id:''}),'buyer',201);
 b=(await req('me/billing','GET',undefined,'buyer')).billing;check(b.invoice_name==='קונה בע״מ'&&(await req('cart','GET',undefined,'buyer')).billing_defaults.invoice_name==='קונה בע״מ','an order with other details does not change the saved ones');
 // A PATCH with only the personal fields (no invoice keys) keeps the invoice details.
 await req('me','PATCH',{name:'קונה חדש',phone:'0500000000',company:''},'buyer');b=(await req('me/billing','GET',undefined,'buyer')).billing;check(b.invoice_cc==='accounts@example.test','personal-only save keeps the invoice details');

 // Invoice e-mail copy: the automatic document of an approved bank transfer goes to the account and to the extra address.
 await req('admin/integration/invoices','PATCH',{enabled:true,username:'gi-id',secret:'gi-secret',secret_storage:'encrypted_server',environment:'sandbox'});
 const paid=await req('checkout','POST',await prepare('buyer','card'),'buyer',201);await req('orders/'+paid.id+'/payment-link','POST',{},'buyer');
 await callback({order_id:paid.id,status:'paid',currency:'ILS',event_id:'ev-cc-1',amount_cents:paymentRequest.amount_cents});
 const db2=await mf.getD1Database('DB');
 const main=await db2.prepare("SELECT id,data FROM jobs WHERE id=?").bind('email:green-invoice:greeninvoice:payment:ev-cc-1').first();
 const copy=await db2.prepare("SELECT id,data FROM jobs WHERE id=?").bind('email:green-invoice:greeninvoice:payment:ev-cc-1:cc').first();
 check(main&&JSON.parse(main.data).to==='buyer@example.test','the invoice goes to the account e-mail');
 check(copy&&JSON.parse(copy.data).to==='accounts@example.test'&&JSON.parse(copy.data).attach_file_id===JSON.parse(main.data).attach_file_id&&JSON.parse(copy.data).subject===JSON.parse(main.data).subject,'and a copy, with the same PDF and subject, to the extra address');
 // Removing the extra address stops the copies.
 await req('me','PATCH',{name:'קונה',phone:'0500000000',company:'',invoice_name:'קונה בע״מ',company_id:'513999888',invoice_cc:''},'buyer');
 check((await req('me/billing','GET',undefined,'buyer')).billing.invoice_cc==='','extra address removed');
 console.log('PASS billing profile:',checks,'checks');
}finally{await mf.dispose();}
