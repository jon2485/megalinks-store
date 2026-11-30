// Moving items between a customer's monthly orders (owner 30.11.2026). Same harness as official-documents.mjs.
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


 const sql=(q,...a)=>db.prepare(q).bind(...a);
 const order=async id=>(await sql('SELECT o.*,c.amount,c.month,c.settled FROM orders o JOIN monthly_charges c ON c.order_id=o.id WHERE o.id=?',id).first());
 const balance=async()=>(await sql('SELECT balance FROM credit_accounts WHERE user_id=?','client').first()).balance;
 await req('me','GET',undefined,'client');await req('admin/credit-accounts','PATCH',{user_id:'client',enabled:true,limit_ils:10000});
 const buy=async topic=>{await req('cart','POST',{website_id:site,topic},'client',201);const q=await req('quote','POST',{},'client');return req('checkout','POST',{payment:'monthly',phone:'0500000000',accepted:true,idempotency:randomUUID(),expected_total:q.total,pricing_token:q.pricing_token,company_id:'515000008'},'client',201);};
 // Two open orders for the same month: A is closed for purchases so B opens, then A is opened again (like a mistake).
 const A=(await buy('one')).id;await buy('two');await buy('three');
 await sql("UPDATE orders SET data=json_set(data,'$.purchase_closed_at','2026-11-01T00:00:00Z') WHERE id=?",A).run();
 const B=(await buy('four')).id;check(A!==B,'a second monthly order opened');
 await sql("UPDATE orders SET data=json_remove(data,'$.purchase_closed_at') WHERE id=?",A).run();
 const bal0=await balance(),a0=await order(A),b0=await order(B),sum0=a0.total+b0.total;
 let d=await req('orders/'+A+'/move-items');
 check(d.items.length===3&&d.items.every(x=>!x.block)&&!d.block,'the window lists the order items');
 check(d.targets.some(t=>t.id===B&&!t.block&&t.items===1),'the other open order of the month is a target');
 check(d.next_month&&!d.next_month.order_id&&d.next_month.month>d.current_month,'next month offered, no order yet');
 await req('orders/'+A+'/move-items','GET',undefined,'client',403);
 await req('orders/'+A+'/move-items','POST',{article_ids:[d.items[0].id],target:B},'client',403);
 await req('orders/'+A+'/move-items','POST',{article_ids:[d.items[0].id],target:B,expected_total:1},'owner',409);
 await req('orders/'+A+'/move-items','POST',{article_ids:[],target:B},'owner',400);
 // One item A -> B.
 let r=await req('orders/'+A+'/move-items','POST',{article_ids:[d.items[0].id],target:B,reason:'הזמנה כפולה',expected_total:a0.total,expected_target_total:b0.total});
 let a1=await order(A),b1=await order(B);const g=d.items[0].gross;
 check(r.ok&&r.moved===1&&r.target.id===B&&!r.target.created,'moved to B');
 check(a1.total===a0.total-g&&b1.total===b0.total+g&&a1.total+b1.total===sum0,'sums moved exactly');
 check(a1.amount===a1.total&&b1.amount===b1.total,'monthly charges follow the totals');
 check(a1.subtotal-a1.discount+a1.vat===a1.total&&b1.subtotal-b1.discount+b1.vat===b1.total,'net + VAT = total on both');
 check(await balance()===bal0,'the monthly balance does not change');
 check((await sql('SELECT order_id FROM articles WHERE id=?',d.items[0].id).first()).order_id===B,'the item belongs to B');
 const art=JSON.parse((await sql('SELECT data FROM articles WHERE id=?',d.items[0].id).first()).data);check(art.move_history?.[0]?.from===A&&art.supplier_id!==undefined&&art.paid_amount===g,'the item keeps its data and records the move');
 const actA=(await req('orders/'+A)).activity,actB=(await req('orders/'+B)).activity;
 check(actA.some(x=>/הועבר להזמנה/.test(x.action)&&x.action.includes('הזמנה כפולה'))&&actB.some(x=>/הועבר מהזמנה/.test(x.action)),'history on both orders');
 // Next month: a new order for the next billing month.
 d=await req('orders/'+A+'/move-items');
 r=await req('orders/'+A+'/move-items','POST',{article_ids:[d.items[0].id],target:'next_month',expected_total:d.order.total});
 const C=r.target.id,c1=await order(C);
 check(r.target.created&&c1.month===d.next_month.month&&c1.total===d.items[0].gross&&c1.amount===c1.total&&c1.status==='on_account'&&c1.paid===0,'next month order opened with the item');
 check(JSON.parse(c1.data).invoice_name==='חברת בדיקה בע״מ'&&JSON.parse(c1.data).company_id==='515000008','billing details carried over');
 check(!!(await sql('SELECT id FROM records WHERE id=?','monthly-order:client:'+c1.month+':0').first()),'next month is claimed like a purchase would claim it');
 check(await balance()===bal0,'balance still unchanged');
 // A purchase this month joins an open order of this month, not next month's.
 const p=await buy('five');const bal1=await balance();check(p.id!==C&&[A,B].includes(p.id),'a purchase now stays in this month');
 // Blocks: paid target, official document on target, payment report on source, cancelled item.
 d=await req('orders/'+A+'/move-items');
 check(d.next_month.order_id===C,'next month now points to the existing order');
 await sql("UPDATE orders SET data=json_set(data,'$.gi_invoice',json('{\"id\":\"x\",\"number\":\"1\"}')) WHERE id=?",B).run();
 d=await req('orders/'+A+'/move-items');check(d.targets.find(t=>t.id===B).block.includes('מסמך רשמי'),'a target with an official document is blocked');
 await req('orders/'+A+'/move-items','POST',{article_ids:[d.items[0].id],target:B},'owner',409);
 await sql("UPDATE orders SET data=json_remove(data,'$.gi_invoice') WHERE id=?",B).run();
 await sql("UPDATE articles SET data=json_set(data,'$.cancel_pending',1) WHERE id=?",d.items[0].id).run();
 d=await req('orders/'+A+'/move-items');check(d.items.find(x=>x.block),'an item with a cancel request is marked');
 await req('orders/'+A+'/move-items','POST',{article_ids:[d.items.find(x=>x.block).id],target:B},'owner',409);
 await sql("UPDATE articles SET data=json_remove(data,'$.cancel_pending') WHERE order_id=?",A).run();
 await sql("INSERT INTO records(id,kind,user_id,data,created,updated) VALUES (?,?,?,?,?,?)",'payment-report:'+B,'customer_payment_report','client',JSON.stringify({status:'pending'}),'2026-11-30','2026-11-30').run();
 d=await req('orders/'+B+'/move-items');check(d.block.includes('דיווח תשלום'),'a source with a payment report is blocked');
 await req('orders/'+B+'/move-items','POST',{article_ids:[d.items[0].id],target:A},'owner',409);
 await sql("DELETE FROM records WHERE id=?",'payment-report:'+B).run();
 // Everything left in A moves to C: A is empty and closed without a charge.
 d=await req('orders/'+A+'/move-items');const left=d.items.map(x=>x.id),before=(await order(C)).total;
 r=await req('orders/'+A+'/move-items','POST',{article_ids:left,target:'next_month'});
 const aEnd=await order(A),cEnd=await order(C);
 check(r.source.emptied&&aEnd.status==='cancelled'&&aEnd.total===0&&aEnd.amount===0&&aEnd.subtotal===0&&aEnd.vat===0,'an emptied order is closed at zero');
 check(r.target.id===C&&cEnd.total===before+d.items.reduce((n,x)=>n+x.gross,0),'joined the existing next month order');
 check(await balance()===bal1,'balance unchanged after all moves');
 // A paid order cannot give items.
 await sql('UPDATE orders SET paid=1 WHERE id=?',B).run();d=await req('orders/'+B+'/move-items');check(d.block.includes('שולמה'),'a paid order is blocked');
 console.log('PASS order move:',checks,'checks');
}finally{await mf.dispose();}
