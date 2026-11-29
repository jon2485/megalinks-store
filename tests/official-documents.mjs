// Official documents issued by hand from a monthly order (owner 29.11.2026), built on the Green Invoice test setup.
// Green Invoice (owner 23.11.2026): a חשבונית מס/קבלה at once for a card payment (only the card part of a split), when the
// admin approves a bank transfer, and when a top-up is paid. A purchase from the balance gets none. Outgoing calls go to
// local stubs, never to morning. Fictional data only.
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
 await req('admin/integration/invoices','PATCH',{secret:'gi-secret',secret_storage:'encrypted_server'});


 // Monthly customer with an open order.
 await req('me','GET',undefined,'client');await req('admin/credit-accounts','PATCH',{user_id:'client',enabled:true,limit_ils:10000});
 const buy=async topic=>{await req('cart','POST',{website_id:site,topic},'client',201);const q=await req('quote','POST',{},'client');return req('checkout','POST',{payment:'monthly',phone:'0500000000',accepted:true,idempotency:randomUUID(),expected_total:q.total,pricing_token:q.pricing_token,company_id:'515000008'},'client',201);};
 const m1=await buy('official one');await buy('official two');
 let draft=await req('orders/'+m1.id+'/official-document');
 check(draft.state.allowed==='invoice'&&draft.state.reasons.receipt.includes('אחרי שהתשלום'),'unpaid monthly order: only a tax invoice is open');
 check(draft.defaults.client_name==='חברת בדיקה בע״מ'&&draft.defaults.tax_id==='515000008'&&draft.defaults.email==='client@example.test','filled from the order: invoice name, ח.פ and the customer e-mail');
 check(draft.defaults.lines.length===2&&draft.defaults.lines.every(l=>l.description.includes('gi-site.example.com'))&&draft.defaults.lines.reduce((s,l)=>s+l.amount_cents,0)===draft.order.net_cents,'one line per site before VAT, adding up to the order');
 await req('orders/'+m1.id+'/official-document','GET',undefined,'client',403);
 const lines=[{description:'פרסום כתבות נובמבר',amount_cents:draft.order.net_cents}];
 const net=draft.order.net_cents,total=net+Math.round(net*draft.vat_percent/100);
 const base={type:'invoice',confirmed:true,client_name:'שם אחר בע״מ',tax_id:'51-3999888',email:'billing@example.test',lines,expected_total_cents:total,remarks:'לתשלום עד 15.12'};
 const n0=docs.length;
 await req('orders/'+m1.id+'/official-document','POST',{...base,confirmed:false},'owner',400);
 await req('orders/'+m1.id+'/official-document','POST',{...base,type:'invoice_receipt'},'owner',409);
 await req('orders/'+m1.id+'/official-document','POST',{...base,expected_total_cents:total+1},'owner',409);
 await req('orders/'+m1.id+'/official-document','POST',{...base,tax_id:'12'},'owner',400);
 await req('orders/'+m1.id+'/official-document','POST',{...base,tax_id:'515000000'},'owner',400);
 check(docs.length===n0,'nothing is sent while the request is refused');
 let r1=await req('orders/'+m1.id+'/official-document','POST',base);
 let d=docs.at(-1).body;
 check(docs.length===n0+1&&d.type===305&&!d.payment&&d.client.name==='שם אחר בע״מ'&&d.client.taxId==='513999888'&&d.remarks==='לתשלום עד 15.12','a tax invoice (305) with the edited name, ח.פ and remark, no payment');
 check(d.income.length===1&&d.income[0].vatType===1&&Math.round(d.income[0].price*100)===total&&d.income[0].description==='פרסום כתבות נובמבר','the edited line, VAT included, equals the total the admin confirmed');
 check(r1.number===String(docNumber)&&r1.file_id,'the number comes back and the PDF is kept');
 let order=(await req('orders/'+m1.id)).order;check(order.gi_invoice?.number===String(docNumber)&&order.gi_invoice.amount_cents===total&&order.invoice_file_id===r1.file_id&&order.invoice_document_type==='invoice','the order keeps the invoice as its document');
 const mailRow=await db.prepare("SELECT data FROM jobs WHERE id LIKE 'email:gi-official:%'").first();check(mailRow&&JSON.parse(mailRow.data).to==='billing@example.test'&&JSON.parse(mailRow.data).attach_file_id===r1.file_id,'mailed to the address typed in the window, with the PDF');
 await req('orders/'+m1.id+'/official-document','POST',base,'owner',409);check(docs.length===n0+1,'a second click never issues a second invoice');
 draft=await req('orders/'+m1.id+'/official-document');check(draft.state.allowed===null&&draft.state.next.includes('אחרי שהתשלום'),'invoice issued, not paid: the receipt waits for the payment');

 // Paid: the receipt, linked to the invoice.
 const month=(await req('monthly-open','GET',undefined,'client')).month;
 await req('admin/monthly/settle','POST',{month,user_id:'client',confirmed:true,reference:'BANK-777',payment_method:'bank_transfer',payment_date:new Date().toISOString().slice(0,10)});
 check(docs.length===n0+1,'settling the month issues no automatic document');
 draft=await req('orders/'+m1.id+'/official-document');
 check(draft.state.allowed==='receipt'&&draft.defaults.payment.amount_cents===total&&draft.defaults.payment.method==='bank_transfer','paid: only the receipt, for the invoice amount');
 check(draft.defaults.client_name==='שם אחר בע״מ'&&draft.defaults.tax_id==='513999888'&&draft.defaults.email==='billing@example.test','the receipt starts from the details on the invoice');
 const rc={type:'receipt',confirmed:true,client_name:'שם אחר בע״מ',tax_id:'',email:'billing@example.test',lines:[],payment:{method:'bank_transfer',date:new Date().toISOString().slice(0,10),reference:'BANK-777',amount_cents:total},expected_total_cents:total};
 await req('orders/'+m1.id+'/official-document','POST',{...rc,payment:{...rc.payment,date:'2999-01-01'}},'owner',400);
 const invoiceId=docs.at(-1).body&&('doc-'+r1.number);
 await req('orders/'+m1.id+'/official-document','POST',rc);d=docs.at(-1).body;
 check(d.type===400&&!d.income&&d.linkedDocumentIds?.[0]===invoiceId&&d.payment[0].type===4&&Math.round(d.payment[0].price*100)===total&&d.payment[0].transactionId==='BANK-777','a receipt (400) linked to the invoice, paid by transfer with the reference');
 order=(await req('orders/'+m1.id)).order;check(order.gi_receipt&&order.gi_receipt.file_id&&order.invoice_file_id===r1.file_id,'the receipt is kept; the invoice stays the order document');
 await req('orders/'+m1.id+'/official-document','POST',rc,'owner',409);check((await req('orders/'+m1.id+'/official-document')).state.allowed===null,'invoice and receipt issued: nothing more');

 // Paid with no document yet: one tax invoice-receipt.
 const m2=await buy('official three');const month2=(await req('monthly-open','GET',undefined,'client')).month;
 await req('admin/monthly/settle','POST',{month:month2,user_id:'client',confirmed:true,reference:'BANK-888',payment_method:'bank_transfer',payment_date:new Date().toISOString().slice(0,10)});
 draft=await req('orders/'+m2.id+'/official-document');check(draft.state.allowed==='invoice_receipt','paid without a document: only the tax invoice-receipt');
 const t2=draft.order.net_cents+Math.round(draft.order.net_cents*draft.vat_percent/100);
 await req('orders/'+m2.id+'/official-document','POST',{type:'invoice_receipt',confirmed:true,client_name:draft.defaults.client_name,tax_id:draft.defaults.tax_id,email:draft.defaults.email,lines:draft.defaults.lines,payment:{...draft.defaults.payment,amount_cents:t2},expected_total_cents:t2});
 d=docs.at(-1).body;check(d.type===320&&Math.round(d.income.reduce((s,l)=>s+l.price,0)*100)===t2&&Math.round(d.payment[0].price*100)===t2&&d.payment[0].transactionId==='BANK-888','tax invoice-receipt (320): lines and payment equal');

 // A regular order gets its document automatically; nothing by hand.
 const o9=await req('checkout','POST',await prepare('buyer','invoice'),'buyer',201);check((await req('orders/'+o9.id+'/official-document')).state.allowed===null,'a regular order: no manual document');
 await req('orders/'+o9.id+'/official-document','POST',{...base,expected_total_cents:1},'owner',409);
 console.log('PASS official documents:',checks,'checks');
}finally{await mf.dispose();}
