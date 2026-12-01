import {cardReady} from './payment-gateway';
import {walletAvailable} from './split-payment';
import {cleanTaxId} from './green-invoice';
import {LEGAL_CONTENT} from './legal-content.generated';
import {writingCost} from './admin-month-report';
import {db,stmt,one,parse,assert,uid,now,hash,website,websitesById,mapIn,connection} from './server';
import {businessMonth} from './monthly';
import {openMonthlyOrder,monthlyOrderClosedSql,financialGuard,orderGuard} from './monthly-order';
import {validPhone,PHONE_ERROR} from './pr';
import type {Row} from './shared';
export async function createOrder(user:Row,actor:Row,q:Row,b:Row){
 // Only a manager ordering for someone else skips the cart; the flag in the request body is not trusted on its own.
 const adminOrder=!!b.admin_order&&actor.id!==user.id&&actor.role==='admin';
 const prior=await one("SELECT data FROM records WHERE id=?",'purchase:'+user.id+':'+b.idempotency);if(prior)return JSON.parse(prior.data);
 const demo=String(b.payment).startsWith('demo_'),monthly=['monthly','demo_monthly'].includes(b.payment),stamp=now();
 // An exchange order (owner 23.11.2026): an exchange supplier's free order, paid with an exchange; only lib/exchanges.ts makes it.
 const exchange=b.payment==='exchange'&&q.total===0;assert(b.payment!=='exchange'||exchange,'הזמנה בהחלפה אינה תקינה',409);
 // A free order (for example a 100% coupon) has nothing to pay. It is settled at once like a wallet purchase,
 // instead of waiting forever for a bank report of ₪0 that the system cannot accept.
 if(q.total===0&&!demo&&!monthly&&['invoice','card'].includes(b.payment))b={...b,payment:'credits'};
 const existing=monthly?await openMonthlyOrder(user.id,demo):null;
 if(b.monthly_order_id)assert(existing?.id===b.monthly_order_id,'ההזמנה החודשית השתנתה או נסגרה. רעננו את הסיכום',409);
 if(monthly){const account=await one('SELECT * FROM credit_accounts WHERE user_id=?',user.id);assert(account?.enabled,'החשבון אינו מאושר לחשבון חודשי',403);assert(Number(account[demo?'demo_balance':'balance'])+q.total<=account.credit_limit,'ההזמנה חורגת ממסגרת החשבון החודשי',409);assert(!await one('SELECT id FROM records WHERE id=?','monthly:'+businessMonth()+':'+user.id+':'+(demo?1:0)),'החשבון החודשי כבר נסגר',409);}
 const target=(await one('SELECT * FROM users WHERE id=?',user.id))!,id=existing?.id||uid();

 const available=await walletAvailable(target),walletAmount=b.payment==='credits'?Math.min(q.total,available):0,split=b.payment==='credits'&&walletAmount<q.total;
 if(split||b.payment==='card'){const c=await connection('payments');assert(cardReady(c),'נדרשת השלמה באשראי, אך חיבור הסליקה טרם הופעל. היתרה לא חויבה',503);}
 const payment=split?'credits_card':b.payment;
 const status=monthly?(demo?'demo_monthly':'on_account'):demo?'demo_paid':exchange||b.payment==='credits'&&!split?'paid':'pending';
 // The customer's approval of the terms at checkout is kept with the order: when it was given and which versions of
 // the terms and of the privacy policy were on the site then. An order the admin creates for a customer has none.
 const consent=actor.id===user.id&&b.accepted===true?{terms_accepted_at:stamp,terms_version:LEGAL_CONTENT.terms?.version||'',privacy_version:LEGAL_CONTENT.privacy?.version||''}:{};
 const billing={...(exchange||b.payment==='credits'&&!split?{paid_at:stamp}:{}),...(exchange?{exchange:1}:{}),...(split?{wallet_amount:walletAmount,card_amount:q.total-walletAmount}:{}),demo,on_account:monthly,invoice_name:String(b.invoice_name||user.company||user.name).slice(0,200),workflow:'editorial_v2',name:String(b.name||user.name).slice(0,100),phone:String(b.phone||user.phone||'').slice(0,30),company:String(b.company||user.company||'').slice(0,200),company_id:cleanTaxId(b.company_id),email:user.email,bank_reference:String(b.bank_reference||'').trim().slice(0,300),notes:String(b.notes||'').slice(0,1500),coupon:q.coupon?.code||'',...(q.coupon?{coupon_id:q.coupon.id}:{}),vat_percent:q.vatPercent,...(actor.id!==user.id?{created_by_admin:actor.id}: {}),...consent};
 assert(billing.phone,'יש להזין טלפון');assert(validPhone(billing.phone),PHONE_ERROR);assert(billing.invoice_name,'יש להזין שם לחשבונית');
 // Owner 29.11.2026: the ח.פ / ת.ז typed at checkout goes on this order's invoice. A number that is not valid is refused here,
 // instead of being dropped quietly and leaving the invoice without it.
 assert(!String(b.company_id??'').trim()||billing.company_id,'ח.פ / ת.ז לחשבונית צריך להכיל 5 עד 9 ספרות. תקנו או השאירו ריק');
 const ops:any[]=[financialGuard(target),...(actor.id===user.id?[stmt('UPDATE users SET phone=? WHERE id=?',billing.phone,user.id)]:[]),stmt('UPDATE pricing_state SET version=CASE WHEN version=? THEN version ELSE NULL END WHERE id=1',q.pricing_version)];
 if(existing){assert(!existing.purchase_closed_at,'ההזמנה נסגרה לרכישות נוספות',409);assert(!await one("SELECT id FROM records WHERE id=? AND json_extract(data,'$.status')='pending'",'payment-report:'+existing.id),'הזמנה '+existing.number+' נסגרה לרכישות נוספות. רעננו את סיכום הרכישה כדי לפתוח הזמנה חדשה',409);assert(Number(existing.vat_percent)===q.vatPercent,'שיעור המע״מ השתנה; לא ניתן לצרף להזמנה זו',409);ops.push(orderGuard(existing),stmt("UPDATE orders SET subtotal=subtotal+?,discount=discount+?,vat=vat+?,total=total+?,status=?,updated=? WHERE id=?",q.subtotal,q.discount,q.vat,q.total,status,stamp,id));}
 else ops.push(stmt('INSERT INTO order_numbers(order_id) VALUES (?)',id),stmt("INSERT INTO orders(id,user_id,number,status,subtotal,discount,vat,total,payment,paid,data,idempotency,created,updated) VALUES (?,?,(SELECT '#'||sequence FROM order_numbers WHERE order_id=?),?,?,?,?,?,?,?,?,?,?,?)",id,user.id,id,status,q.subtotal,q.discount,q.vat,q.total,payment,exchange||b.payment==='credits'&&!split?1:0,JSON.stringify(billing),b.idempotency,stamp,stamp));
 // One durable mapping prevents simultaneous first purchases creating two monthly orders.
 if(monthly){const key='monthly-order:'+user.id+':'+businessMonth()+':'+(demo?1:0);if(!existing)ops.push(stmt(`INSERT INTO records(id,kind,user_id,data,created,updated) VALUES (?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET data=CASE WHEN EXISTS(SELECT 1 FROM orders o WHERE o.id=json_extract(records.data,"$.order_id") AND (o.status='cancelled' OR ${monthlyOrderClosedSql()})) THEN excluded.data ELSE NULL END,updated=excluded.updated`,key,'monthly_order',user.id,JSON.stringify({order_id:id}),stamp,stamp));const col=demo?'demo_balance':'balance';ops.push(stmt(`UPDATE credit_accounts SET ${col}=CASE WHEN enabled=1 THEN ${col}+? ELSE -1 END WHERE user_id=?`,q.total,user.id));ops.push(existing?stmt('UPDATE monthly_charges SET amount=CASE WHEN settled=0 THEN amount+? ELSE NULL END WHERE order_id=?',q.total,id):stmt('INSERT INTO monthly_charges(order_id,user_id,month,amount,demo,settled) VALUES (?,?,?,?,?,0)',id,user.id,businessMonth(),q.total,demo?1:0));}
 if(b.payment==='credits'&&!split)ops.push(stmt('INSERT INTO ledger(id,user_id,amount,reason,reference,created) VALUES (?,?,?,?,?,?)',uid(),user.id,-q.total,'תשלום הזמנה','order:'+id,stamp),stmt('UPDATE users SET credits=credits-? WHERE id=?',q.total,user.id));
 if(q.coupon&&!demo)ops.push(stmt('UPDATE coupons SET uses=uses+1 WHERE id=?',q.coupon.id));
 const flat=q.items.flatMap((x:Row)=>Array.from({length:x.quantity},()=>x));let grossAllocated=0,discountAllocated=0,eligibleAllocated=0,netAllocated=0;const eligible=flat.reduce((n:number,x:Row)=>n+(x.bundle_applied?0:x.price_cents),0);
 // Sites and suppliers for all the order's lines in two queries (no query per line).
 const flatSites=await websitesById(flat.map((x:Row)=>x.website_id)),flatSuppliers=await mapIn('records','id',flatSites.map(w=>w.supplier_id),"kind='supplier'");
 for(let index=0;index<flat.length;index++){const x=flat[index],site=flatSites[index],supplier=site.supplier_id?parse(flatSuppliers.get(String(site.supplier_id))||null):null;
  if(!x.bundle_applied)eligibleAllocated+=x.price_cents;const discount=x.bundle_applied?0:Math.round(eligible?q.discount*eligibleAllocated/eligible:0)-discountAllocated;discountAllocated+=discount;const net=x.price_cents-discount;netAllocated+=net;const gross=Math.round(netAllocated*(1+q.vatPercent/100))-grossAllocated;grossAllocated+=gross;
  const writingNet=Math.round(x.price_cents?net*x.editorial_price/x.price_cents:0),writingGross=Math.round(x.price_cents?gross*x.editorial_price/x.price_cents:0);
  const data={...x.data,cost_cents:Number(site.cost_cents||0),cost_recorded:site.cost_cents!=null&&Number.isSafeInteger(site.cost_cents)&&site.cost_cents>=0,supplier_id:site.supplier_id||'',...(site.stock_mode==='exchange'?{supplier_exchange:1}:{}),...(exchange?{exchange_target:1}:{}),supplier_name:supplier?.name||'',supplier_email:String(site.supplier_email||supplier?.email||'').toLowerCase(),demo,on_account:monthly,workflow:'editorial_v2',editorial_price:x.editorial_price,publication_price:x.publication_price,website_name:x.name,website_url:site.url,purchased_at:stamp,unit_price:x.price_cents,paid_amount:gross,paid_net_amount:net,writing_net_amount:writingNet,writing_gross_amount:writingGross,vat_percent:q.vatPercent,...(x.editorial_price>0?{writing_cost_cents:writingCost({editorial_words:x.data?.editorial_words,editorial_price:x.editorial_price})}:{}),...(actor.id!==user.id?{created_by_admin:actor.id}: {}),
   // For the daily anomaly check (01.12.2026): where the price came from and the list price at the time of the order.
   price_source:x.price_source||'',list_price_cents:Number(x.regular_price??site.price??0),...(x.bundle_applied?{bundle_applied:1}:{}),...(x.quote_id?{quote_id:x.quote_id}:{})};
  // Owner 01.12.2026: a personal price that is now below the site's cost is not sent to the supplier until the owner approves it in the lobby.
  // The customer sees nothing different; the article waits before dispatch (lib/publication.ts).
  const lossCost=Number(site.cost_cents),pubNet=net-writingNet;
  if(!demo&&!exchange&&x.price_source==='personal'&&data.cost_recorded&&lossCost>0&&pubNet<lossCost)Object.assign(data,{loss_hold:1,loss_hold_cost:lossCost,loss_hold_price:pubNet});
  ops.push(stmt('INSERT INTO articles(id,order_id,user_id,website_id,status,title,content,version,published_url,data,updated) VALUES (?,?,?,?,?,?,?,?,?,?,?)',uid(),id,user.id,x.website_id,'draft',x.topic,'',1,'',JSON.stringify(data),stamp));
 }
 const claim='checkout:'+await hash(user.id+JSON.stringify(q.items.map((x:Row)=>({id:x.id,quantity:x.quantity,data:x.data})).sort((a:Row,b:Row)=>a.id.localeCompare(b.id))));
 const resultData=JSON.stringify({id,status,payment_required:split||payment==='card',card_amount:split?q.total-walletAmount:payment==='card'?q.total:0,wallet_amount:walletAmount,...consent});for(const key of ['purchase:'+user.id+':'+b.idempotency,...(adminOrder?[]:[claim])])ops.push(stmt("INSERT INTO records(id,kind,user_id,data,created,updated) VALUES (?,?,?,json_set(?,'$.number',(SELECT number FROM orders WHERE id=?)),?,?)",key,'checkout',user.id,resultData,id,stamp,stamp));
 if(!adminOrder)q.items.forEach((x:Row)=>ops.push(stmt('DELETE FROM cart WHERE id=? AND user_id=?',x.id,user.id)));
 ops.push(stmt('INSERT INTO activity(id,user_id,resource,action,data,created) VALUES (?,?,?,?,?,?)',uid(),actor.id,id,existing?'נוספו כתבות להזמנה חודשית':actor.id!==user.id?'נוצרה הזמנה בשם הלקוח':'נוצרה הזמנה',JSON.stringify({customer_id:user.id,total:q.total}),stamp));
 await db().batch(ops);return {id,number:(await one('SELECT number FROM orders WHERE id=?',id))!.number,status,payment_required:split||payment==='card',card_amount:split?q.total-walletAmount:payment==='card'?q.total:0,wallet_amount:walletAmount};
}
