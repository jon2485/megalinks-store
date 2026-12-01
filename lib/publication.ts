import {canWorkOrder} from './payment-state';
import {assertNoCancelRequest} from './cancel-request';
import {articleGuard} from './monthly-order';
import {sendQueuedMail} from './mail';
import {emailList} from './catalog-fields';
import {one,stmt,parse,db,now,assert,audit,uid,hash} from './server';
import {Row} from './shared';
import {dispatchDue} from './scheduled-approval';
import {freeSlotSql} from './supplier-stock';
import {poolFreeSlotSql,poolUsedSql,poolEndedError,sitePoolOf} from './supplier-pool';
import {DEFAULT_SUPPLIER_EMAIL} from './supplier-presentation';
import {supplierFollowUp} from './article-reopen';
export function supplierSequenceLabel(sequence:number,total:number|null){return total===null?`כתבה מספר ${sequence}`:`כתבה ${sequence} מתוך ${total}`;}
// Allocate a number, consume capacity and create the portal/email jobs in one
// transaction. The article is the idempotency key; reminders never allocate.
/** An article bought at a personal price below cost, not yet approved by the owner. */
export function lossHeld(article:Row){const d=typeof article?.data==='string'?JSON.parse(article.data||'{}'):(article?.data||{});return !!(article?.loss_hold||d.loss_hold)&&!(article?.loss_hold_ok||d.loss_hold_ok);}
export async function dispatchArticle(article:Row,actor:Row,origin:string){
 assert(dispatchDue(article),'הכתבה תישלח לספק ביום שנבחר, ב־7:00 בבוקר',409);
 assert(!article.cancel_pending&&!article.publication_refunded&&article.status!=='cancelled','הכתבה בביטול ואינה זמינה לפרסום',409);
 await assertNoCancelRequest(article.order_id,article.id);
 // Owner 01.12.2026: a personal price below cost waits for the owner's approval in the lobby ("מה חשוב היום") before it reaches the supplier.
 if(lossHeld(article))return {status:'loss_hold',article_id:article.id};
 const held=await resumeHeldArticle(article,actor);if(held)return held;
 const id='publication:'+article.id;
 let job=await one('SELECT * FROM jobs WHERE id=?',id);
 if(job&&['succeeded','demo','writing','completed','demo_completed'].includes(job.status))return parse(job);
 const order=parse(await one('SELECT * FROM orders WHERE id=?',article.order_id))!;
 assert(canWorkOrder(order),'ההזמנה אינה זמינה לפרסום');
 const w=parse(await one('SELECT * FROM websites WHERE id=?',article.website_id))!;
 const supplier=w.supplier_id?parse(await one('SELECT * FROM records WHERE id=? AND kind=?',w.supplier_id,'supplier')):null;
 const email=String(w.supplier_email||supplier?.email||DEFAULT_SUPPLIER_EMAIL).trim().toLowerCase(),demo=order.demo?1:0;
 const sellerOwner=await one('SELECT user_id FROM seller_profiles WHERE supplier_id=?',supplier?.id||w.supplier_id||'');
 const data:Row={owner_user_id:sellerOwner?.user_id||'',article_id:article.id,website_id:w.id,website_name:w.name,title:article.title,supplier_id:supplier?.id||w.supplier_id||'',supplier_name:supplier?.name||email,recipient_email:email,demo:!!demo};
 const stamp=now();
 if(!job)await stmt('INSERT OR IGNORE INTO jobs(id,user_id,kind,status,data,created,updated) VALUES (?,?,?,?,?,?,?)',id,article.user_id,'supplier_publication','requested',JSON.stringify(data),stamp,stamp).run();
 const claim=await stmt("UPDATE jobs SET status='writing',data=?,updated=? WHERE id=? AND status IN ('requested','blocked','failed')",JSON.stringify(data),stamp,id).run();
 if(!claim.meta.changes)return parse(await one('SELECT * FROM jobs WHERE id=?',id));
 // Owner decision (16.11.2026): billing is per site. A site without stock is monthly even when the same supplier
 // has stock sites; a site with stock is capped by its packages below (allocation).
 // One supplier may have several addresses, kept as "a, b" (owner, 20.11.2026); each must be a valid address.
 const emails=emailList(email),emailOk=emails.length>0&&emails.join(', ')===email;
 if(!emailOk||(!demo&&!w.procurement_verified)){
  data.error=!email?'יש להזין מייל לספק':!demo&&!w.procurement_verified?'יש לאמת את הסכם הפרסום באתר':'מייל הספק אינו תקין';
  await stmt("UPDATE jobs SET status='blocked',data=?,updated=? WHERE id=?",JSON.stringify(data),now(),id).run();return {...data,status:'blocked'};
 }
 const token=demo?'':uid()+uid(),link=demo?origin+'/supplier-workspace':origin+'/supplier/'+token;
 const mailId='email:supplier:'+article.id,mail={to:email,subject:'',text:'',button:{label:'החזרת קישור הכתבה שפורסמה',url:link},attach_article:article.id,attach_images:true,demo:!!demo};
 // Supplier stock pool (owner, 23.11.2026): a site of a supplier with a pool takes a place in the supplier's pool
 // instead of the site's own stock. The site allocation is still written (site numbering and history), with the
 // pool size as its stock snapshot, so the article is never billed monthly.
 const pool=sitePoolOf(supplier,w);
 try{
  const seqFrom=pool?'supplier_pool_allocations':'supplier_dispatch_allocations',totalCol=pool?'pool_total':'stock_total';
  const statements=[articleGuard(article),
   // Existing deliveries seed the counter once, so adding this feature does
   // not restart a site's previously sent article count at zero.
   stmt(`INSERT OR IGNORE INTO supplier_dispatch_counters(website_id,demo,sent_count) SELECT ?,?,COUNT(*) FROM jobs j JOIN articles a ON a.id=json_extract(j.data,'$.article_id') WHERE j.kind='supplier_publication' AND j.status IN ('succeeded','demo','completed','demo_completed') AND a.website_id=? AND COALESCE(json_extract(j.data,'$.demo'),0)=?`,w.id,demo,w.id,demo),
   ...(pool?[stmt(`INSERT OR IGNORE INTO supplier_pool_allocations(article_id,supplier_id,demo,sequence,pool_total,created) SELECT a.id,s.id,${demo},${poolFreeSlotSql('s.id',demo)},CAST(json_extract(s.data,'$.stock_pool') AS INTEGER),? FROM records s JOIN articles a ON a.id=? WHERE s.id=? AND s.kind='supplier' AND a.status='approved' AND json_extract(s.data,'$.stock_pool') IS NOT NULL AND ${poolUsedSql('s.id',demo)}<CAST(json_extract(s.data,'$.stock_pool') AS INTEGER)`,stamp,article.id,supplier!.id)]:[]),
   pool
    ?stmt(`INSERT OR IGNORE INTO supplier_dispatch_allocations(article_id,website_id,demo,sequence,stock_total,supplier_email,created) SELECT ?,c.website_id,c.demo,${freeSlotSql('c.website_id','c.demo')},p.pool_total,?,? FROM supplier_dispatch_counters c JOIN supplier_pool_allocations p ON p.article_id=? AND p.created=? WHERE c.website_id=? AND c.demo=?`,article.id,email,stamp,article.id,stamp,w.id,demo)
    :stmt(`INSERT OR IGNORE INTO supplier_dispatch_allocations(article_id,website_id,demo,sequence,stock_total,supplier_email,created) SELECT ?,c.website_id,c.demo,${freeSlotSql('c.website_id','c.demo')},json_extract(w.data,'$.stock_total'),?,? FROM supplier_dispatch_counters c JOIN websites w ON w.id=c.website_id JOIN articles a ON a.website_id=w.id WHERE a.id=? AND a.status='approved' AND c.website_id=? AND c.demo=? AND (json_extract(w.data,'$.stock_total') IS NULL OR c.sent_count<CAST(json_extract(w.data,'$.stock_total') AS INTEGER))`,article.id,email,stamp,article.id,w.id,demo),
   stmt('UPDATE supplier_dispatch_counters SET sent_count=sent_count+1 WHERE website_id=? AND demo=? AND EXISTS(SELECT 1 FROM supplier_dispatch_allocations a WHERE a.article_id=? AND a.created=?)',w.id,demo,article.id,stamp),
   // The number the supplier sees: the pool place ("3 מתוך 100") for a pool site, else the site's stock place.
   stmt(`UPDATE jobs SET status=?,data=json_set(?,'$.delivery','supplier_portal','$.supplier_sequence',(SELECT sequence FROM ${seqFrom} WHERE article_id=?),'$.supplier_stock_total',(SELECT ${totalCol} FROM ${seqFrom} WHERE article_id=?),'$.supplier_pool',${pool?1:0}),updated=? WHERE id=? AND EXISTS(SELECT 1 FROM supplier_dispatch_allocations WHERE article_id=?)`,demo?'demo':'succeeded',JSON.stringify(data),article.id,article.id,stamp,id,article.id),
   stmt(`UPDATE articles SET status='sent',version=version+1,updated=?,data=json_set(data,'$.supplier_sent_at',COALESCE(json_extract(data,'$.supplier_sent_at'),(SELECT created FROM supplier_dispatch_allocations WHERE article_id=articles.id)),'$.supplier_id',?,'$.supplier_name',?,'$.supplier_email',?,'$.supplier_sequence',(SELECT sequence FROM ${seqFrom} WHERE article_id=?),'$.supplier_stock_total',(SELECT ${totalCol} FROM ${seqFrom} WHERE article_id=?),'$.supplier_pool',${pool?1:0}) WHERE id=? AND status='approved' AND EXISTS(SELECT 1 FROM supplier_dispatch_allocations WHERE article_id=?)`,stamp,data.supplier_id,data.supplier_name,email,article.id,article.id,article.id,article.id),
   stmt(`INSERT OR IGNORE INTO jobs(id,user_id,kind,status,data,created,updated) SELECT ?,?,'email','requested',json_set(?,'$.subject',?,'$.text',?),?,? FROM supplier_dispatch_allocations WHERE article_id=?`,mailId,article.user_id,JSON.stringify(mail),'מאמר חדש לפרסום: '+article.title,article.title+'\nאתר: '+w.name+(sellerOwner?'\n\nאפשר לעקוב אחרי כל הכתבות, היתרות והמלאי באזור שלכם באתר: '+origin+'/purchased/selling':''),stamp,stamp,article.id)
  ];
  if(!demo)statements.push(stmt(`INSERT INTO tokens(id,hash,kind,user_id,resource,expires,used) SELECT ?,?,'supplier',?,?,?,0 WHERE EXISTS(SELECT 1 FROM supplier_dispatch_allocations WHERE article_id=?)`,uid(),await hash(token),actor.id,article.id,new Date(Date.now()+30*86400000).toISOString(),article.id));
  await db().batch(statements);
 }catch(e){await stmt("UPDATE jobs SET status='failed',data=json_set(data,'$.error',?),updated=? WHERE id=? AND status='writing'",'המסירה לא הושלמה; אפשר לנסות שוב',now(),id).run();throw e;}
 const allocation=await one('SELECT * FROM supplier_dispatch_allocations WHERE article_id=?',article.id);
 if(!allocation){data.error=pool?poolEndedError(supplier?.name||''):'מלאי הפרסומים באתר הסתיים, או שהכתבה אינה מאושרת. הגדילו את סה״כ המלאי ונסו שוב.';await stmt("UPDATE jobs SET status='blocked',data=?,updated=? WHERE id=?",JSON.stringify(data),now(),id).run();return {...data,status:'blocked'};}
 await sendQueuedMail(mailId);
 await audit(actor,article.id,demo?'הכתבה הועברה לתור הדגמה של הספק':'הכתבה הועברה אוטומטית לפורטל הספק',{supplier_name:data.supplier_name,supplier_sequence:allocation.sequence,stock_total:allocation.stock_total,supplier_pool:pool});
 return parse(await one('SELECT * FROM jobs WHERE id=?',id));
}

// An article returned for editing while it was with the supplier (owner, 22.11.2026): it keeps its stock slot and
// its supplier link, so approving it again only reopens that link for 30 more days and sends the updated version
// in the same e-mail thread. Returns null for every other article.
async function resumeHeldArticle(article:Row,actor:Row){
 const d=typeof article.data==='string'?JSON.parse(article.data||'{}'):article.data||{};
 if(!d.supplier_hold_at)return null;
 const stamp=now();
 const moved=await stmt("UPDATE articles SET status='sent',version=version+1,updated=?,data=json_remove(json_set(data,'$.supplier_updated_at',?),'$.supplier_hold_at','$.dispatch_at','$.dispatch_attempted_at') WHERE id=? AND status='approved' AND json_extract(data,'$.supplier_hold_at') IS NOT NULL",stamp,stamp,article.id).run();
 if(!moved.meta.changes)return parse(await one('SELECT * FROM jobs WHERE id=?','publication:'+article.id));
 await stmt("UPDATE tokens SET expires=? WHERE kind='supplier' AND resource=? AND used=0",new Date(Date.now()+30*86400000).toISOString(),article.id).run();
 const fresh=await one('SELECT * FROM articles WHERE id=?',article.id);
 const mail=await supplierFollowUp(fresh!,'update');
 await audit(actor,article.id,'הגרסה המעודכנת נשלחה לספק',{supplier_mail:mail});
 return {...(parse(await one('SELECT * FROM jobs WHERE id=?','publication:'+article.id))||{}),status:'succeeded',supplier_update:mail};
}
// The admin article page: the customer's name and the supplier delivery's stored reason in one read.
// The reason is shown only while the delivery is stuck (blocked or failed); a later success clears it.
export async function adminArticleExtras(article:Row){
 const r=await one(`SELECT u.name AS user_name,j.status AS delivery_status,CASE WHEN j.status IN ('blocked','failed') THEN json_extract(j.data,'$.error') END AS delivery_error FROM users u LEFT JOIN jobs j ON j.id=? WHERE u.id=?`,'publication:'+article.id,article.user_id);
 return {user_name:r?.user_name,delivery_status:r?.delivery_status||'',delivery_error:r?.delivery_error||''};
}
