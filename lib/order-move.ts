// Moving items between a customer's monthly orders (owner 30.11.2026, design v2 approved):
// one button at the top of the admin order page opens a window where the admin picks items and a target, either
// another open monthly order of the same customer or "next month" (the customer's monthly order for the next
// billing month, opened now if there is none yet). The item moves as it is: same stage, writer, supplier and price
// (including its share of the order's discount); only the two orders' sums change. Supplier payouts do not depend on
// the order (they follow the publication month), so nothing changes there.
// An order whose money is already fixed cannot give or take items: paid, a payment report waiting or approved,
// an official document or attached invoice, a closed month. The same rules guard the price edit.
import {one,all,allIn,stmt,db,parse,assert,uid,now} from './server';
import {businessMonth} from './monthly';
import {orderGuard,monthlyOrderClosedSql} from './monthly-order';
import {orderSummarySql} from './order-summary';
import {articleAmounts} from './order-finance';
import {officialDocs} from './official-document-state';
import {refreshOrderStatement} from './order-statement';
import type {Row} from './shared';

export const nextMonth=(month:string)=>{const [y,m]=month.split('-').map(Number);return m===12?`${y+1}-01`:`${y}-${String(m+1).padStart(2,'0')}`;};
const monthlyOrderSql=`SELECT o.*,${orderSummarySql()},c.month AS charge_month,c.settled AS charge_settled,c.demo AS charge_demo,c.amount AS charge_amount FROM orders o JOIN monthly_charges c ON c.order_id=o.id`;

// Why an order cannot take part in a move (as source or target), or '' when it can.
export function orderMoveBlock(o:Row){
 if(o.status==='cancelled')return 'ההזמנה בוטלה.';
 if(o.trashed_at)return 'ההזמנה בפח.';
 if(o.paid||Number(o.charge_settled))return 'ההזמנה שולמה.';
 if(['pending','approved'].includes(String(o.payment_report_status||'')))return 'יש להזמנה דיווח תשלום.';
 const docs=officialDocs(o);if(docs.invoice||docs.invoice_receipt||docs.receipt)return 'הופק להזמנה מסמך רשמי מחשבונית ירוקה.';
 if(o.invoice_file_id)return 'צורפה להזמנה חשבונית.';
 if(Number(o.monthly_closed))return 'החודש של ההזמנה כבר נסגר.';
 if(o.cancel_request_status==='pending')return 'יש להזמנה בקשת ביטול ממתינה.';
 return '';
}
export function itemMoveBlock(a:Row){
 if(a.publication_refunded||a.writing_refunded)return 'בוטל';
 if(a.cancel_pending)return 'יש בקשת ביטול';
 return '';
}
const sameKind=(a:Row,b:Row)=>a.user_id===b.user_id&&!!a.demo===!!b.demo&&Number(a.vat_percent??18)===Number(b.vat_percent??18);

async function monthlyOrder(id:string){return parse(await one(monthlyOrderSql+' WHERE o.id=?',id));}

// The customer's other monthly orders that could receive items, newest month first, each with why not when it cannot.
async function candidateTargets(source:Row){
 const rows=(await all(monthlyOrderSql+` WHERE o.user_id=? AND o.id<>? AND c.demo=? AND o.status<>'cancelled' AND COALESCE(json_extract(o.data,'$.trashed_at'),'')='' AND o.paid=0 AND c.settled=0 AND c.month>=? ORDER BY c.month DESC,o.created DESC LIMIT 20`,source.user_id,source.id,source.demo?1:0,businessMonth())).map(r=>parse(r)!);
 const counts=new Map((await all(`SELECT order_id,COUNT(*) AS n FROM articles WHERE order_id IN (SELECT value FROM json_each(?)) GROUP BY order_id`,JSON.stringify(rows.map(r=>r.id)))).map(r=>[String(r.order_id),Number(r.n)]));
 return rows.map(o=>({id:o.id,number:o.number,month:o.charge_month,total:Number(o.total),items:counts.get(o.id)||0,open_for_purchases:!o.purchase_closed_at,block:orderMoveBlock(o)||(o.purchase_closed_at?'ההזמנה נסגרה לרכישות.':'')||(!sameKind(o,source)?'שיעור המע״מ שונה.':'')}));
}

// What the window shows: the source order, its items (and which can move), the targets and "next month".
export async function moveDraft(orderId:string){
 const source=await monthlyOrder(orderId);assert(source,'העברת פריטים זמינה רק בהזמנה חודשית',409);
 const items=(await all(`SELECT a.*,w.name AS website_name,w.url AS website_url FROM articles a LEFT JOIN websites w ON w.id=a.website_id WHERE a.order_id=? ORDER BY json_extract(a.data,'$.purchased_at'),a.id`,orderId)).map(r=>parse(r)!).map(a=>{const x=articleAmounts(a);return {id:a.id,url:a.website_url||a.data?.website_url||'',status:a.status,net:x.publicationNet+x.writingNet,gross:Number(a.paid_amount??0),block:itemMoveBlock(a)};});
 const targets=await candidateTargets(source),month=businessMonth(),next=nextMonth(month);
 const nextOrder=targets.find(t=>t.month===next&&!t.block);
 return {order:{id:source.id,number:source.number,month:source.charge_month,total:Number(source.total),customer:source.invoice_name||source.name||'',user_id:source.user_id},block:orderMoveBlock(source),items,targets:targets.filter(t=>t.month!==next),next_month:String(source.charge_month)>=next?null:{month:next,order_id:nextOrder?.id||'',number:nextOrder?.number||'',total:nextOrder?.total||0,items:nextOrder?.items||0},current_month:month};
}


export async function moveItems(actor:Row,orderId:string,b:Row){
 const source=await monthlyOrder(orderId);assert(source,'העברת פריטים זמינה רק בהזמנה חודשית',409);
 const why=orderMoveBlock(source);assert(!why,'לא ניתן להעביר פריטים מההזמנה: '+why,409);
 assert(b.expected_total===undefined||Number(b.expected_total)===Number(source.total),'סכום ההזמנה השתנה. יש לרענן לפני ההעברה',409);
 const ids=[...new Set((Array.isArray(b.article_ids)?b.article_ids:[]).map(String))];assert(ids.length&&ids.length<=200,'יש לבחור לפחות פריט אחד');
 const articles=(await allIn('articles','id',ids)).map(r=>parse(r)!);assert(articles.length===ids.length&&articles.every(a=>a.order_id===source.id),'חלק מהפריטים אינם שייכים להזמנה הזו',409);
 for(const a of articles){const block=itemMoveBlock(a);assert(!block,'לא ניתן להעביר פריט ש'+(block==='בוטל'?'בוטל':'יש עליו בקשת ביטול'),409);}
 const reason=String(b.reason||'').trim().slice(0,300),stamp=now(),ops:ReturnType<typeof stmt>[]=[orderGuard(source)];
 // The target: an existing order of this customer, or the order for next month (made now if there is none).
 let target:Row|null=null,created=false;const month=businessMonth(),next=nextMonth(month);
 if(b.target==='next_month'){
  assert(String(source.charge_month)<next,'ההזמנה הזו כבר שייכת לחודש הבא',409);
  target=parse(await one(monthlyOrderSql+` WHERE o.user_id=? AND c.month=? AND c.demo=? AND c.settled=0 AND o.paid=0 AND o.status<>'cancelled' AND COALESCE(json_extract(o.data,'$.trashed_at'),'')='' AND NOT ${monthlyOrderClosedSql()} ORDER BY o.created LIMIT 1`,source.user_id,next,source.demo?1:0));
  if(target&&target.id===source.id)target=null;
  created=!target;
 }else{target=await monthlyOrder(String(b.target||''));assert(target&&target.id!==source.id,'הזמנת היעד לא נמצאה',404);}
 if(target){
  assert(sameKind(target,source),'אפשר להעביר רק להזמנה חודשית של אותו לקוח, עם אותו שיעור מע״מ',409);
  const block=orderMoveBlock(target)||(target.purchase_closed_at?'ההזמנה נסגרה לרכישות.':'');assert(!block,'לא ניתן להעביר להזמנה '+target.number+': '+block,409);
  assert(String(target.charge_month)>=month,'אפשר להעביר רק להזמנה של החודש הנוכחי או הבא',409);
  if(b.expected_target_total!==undefined)assert(Number(b.expected_target_total)===Number(target.total),'סכום הזמנת היעד השתנה. יש לרענן לפני ההעברה',409);
  ops.push(orderGuard(target));
 }
 // The money that moves: what each item adds to its order today (list price, discount share, VAT, total).
 const sum={subtotal:0,discount:0,vat:0,total:0};
 for(const a of articles){const net=Number(a.paid_net_amount??articleAmounts(a).publicationNet+articleAmounts(a).writingNet),gross=Number(a.paid_amount??0),unit=Number(a.unit_price??net);assert([net,gross,unit].every(Number.isSafeInteger),'סכומי הפריט אינם תקינים',409);sum.subtotal+=unit;sum.discount+=unit-net;sum.vat+=gross-net;sum.total+=gross;}
 const targetId=target?.id||uid(),leftAll=Number((await one('SELECT COUNT(*) AS n FROM articles WHERE order_id=?',source.id))?.n)===articles.length;
 if(created){
  // Next month's order, opened like a monthly purchase would open it, with the billing details of this order.
  const keep=['invoice_name','name','phone','company','company_id','email','demo','on_account','vat_percent','workflow'];
  const data={...Object.fromEntries(keep.filter(k=>source[k]!==undefined).map(k=>[k,source[k]])),created_by_admin:actor.id,opened_by_move_from:source.id};
  ops.push(stmt('INSERT INTO order_numbers(order_id) VALUES (?)',targetId),
   stmt("INSERT INTO orders(id,user_id,number,status,subtotal,discount,vat,total,payment,paid,data,idempotency,created,updated) VALUES (?,?,(SELECT '#'||sequence FROM order_numbers WHERE order_id=?),?,?,?,?,?,?,0,?,?,?,?)",targetId,source.user_id,targetId,source.status,sum.subtotal,sum.discount,sum.vat,sum.total,source.payment,JSON.stringify(data),'move:'+targetId,stamp,stamp),
   stmt('INSERT INTO monthly_charges(order_id,user_id,month,amount,demo,settled) VALUES (?,?,?,?,?,0)',targetId,source.user_id,next,sum.total,source.demo?1:0),
   // Same claim a purchase uses, so a purchase next month joins this order instead of opening another one.
   stmt(`INSERT INTO records(id,kind,user_id,data,created,updated) VALUES (?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET data=CASE WHEN EXISTS(SELECT 1 FROM orders o WHERE o.id=json_extract(records.data,"$.order_id") AND (o.status='cancelled' OR ${monthlyOrderClosedSql()})) THEN excluded.data ELSE NULL END,updated=excluded.updated`,'monthly-order:'+source.user_id+':'+next+':'+(source.demo?1:0),'monthly_order',source.user_id,JSON.stringify({order_id:targetId}),stamp,stamp));
 }else ops.push(stmt('UPDATE orders SET subtotal=subtotal+?,discount=discount+?,vat=vat+?,total=total+?,updated=? WHERE id=?',sum.subtotal,sum.discount,sum.vat,sum.total,stamp,targetId),stmt('UPDATE monthly_charges SET amount=CASE WHEN settled=0 THEN amount+? ELSE NULL END WHERE order_id=?',sum.total,targetId));
 // The source gives the same amounts back. An order left with no items is closed as cancelled, with nothing to pay.
 ops.push(stmt(`UPDATE orders SET subtotal=subtotal-?,discount=discount-?,vat=vat-?,total=total-?,status=CASE WHEN ? THEN 'cancelled' ELSE status END,data=CASE WHEN ? THEN json_set(data,'$.emptied_by_move_to',?,'$.emptied_at',?) ELSE data END,updated=? WHERE id=?`,sum.subtotal,sum.discount,sum.vat,sum.total,leftAll?1:0,leftAll?1:0,targetId,stamp,stamp,source.id),
  stmt('UPDATE monthly_charges SET amount=CASE WHEN settled=0 AND amount>=? THEN amount-? ELSE NULL END WHERE order_id=?',sum.total,sum.total,source.id));
 // Each item changes order and keeps everything else; its record of moves stays with it. The guard fails the whole
 // move if an item changed order meanwhile.
 for(const a of articles){const history=[...(Array.isArray(a.move_history)?a.move_history:[]),{at:stamp,from:source.id,from_number:source.number,to:targetId,actor_id:actor.id,reason}];
  ops.push(stmt("UPDATE articles SET order_id=CASE WHEN order_id=? THEN ? ELSE NULL END,data=json_set(data,'$.move_history',json(?)) WHERE id=?",source.id,targetId,JSON.stringify(history),a.id));}
 const sites=articles.map(a=>String(a.website_url||a.data?.website_url||a.website_name||'').replace(/^https?:\/\//,'').replace(/\/$/,'')).filter(Boolean);
 const what=articles.length===1?(sites[0]||'פריט'):articles.length+' פריטים',tail=reason?' ('+reason+')':'';
 ops.push(stmt('INSERT INTO activity(id,user_id,resource,action,data,created) VALUES (?,?,?,?,?,?)',uid(),actor.id,source.id,`${what} הועבר${articles.length===1?'':'ו'} להזמנה ${created?'חדשה לחודש '+next:target!.number}${tail}`,JSON.stringify({customer_id:source.user_id,to:targetId,article_ids:ids,amount:sum.total,reason}),stamp),
  stmt('INSERT INTO activity(id,user_id,resource,action,data,created) VALUES (?,?,?,?,?,?)',uid(),actor.id,targetId,`${what} הועבר${articles.length===1?'':'ו'} מהזמנה ${source.number}${tail}`,JSON.stringify({customer_id:source.user_id,from:source.id,article_ids:ids,amount:sum.total,reason}),stamp));
 await db().batch(ops);
 // A closed order keeps its PDF summary; it is rebuilt with the new items and total.
 await refreshOrderStatement(source.id).catch(()=>undefined);
 const after=await one('SELECT number,total FROM orders WHERE id=?',targetId);
 return {ok:true,moved:articles.length,amount:sum.total,target:{id:targetId,number:after?.number||'',total:Number(after?.total||0),created,month:created?next:target!.charge_month},source:{id:source.id,emptied:leftAll}};
}
