import type {Row} from './shared';
import {customerPrice,minimumWarning} from './pricing-rules';
import {all,one,stmt,db,admin,assert,ApiError,parse,now,uid,publicWebsite,mapIn} from './server';
export async function pricingSetup(){await db().batch([stmt("INSERT OR IGNORE INTO pricing_tiers(id,name,discount_bps) VALUES ('regular','לקוחות רגילים',0),('vip','לקוחות VIP',0)"),stmt('INSERT OR IGNORE INTO pricing_state(id,version) VALUES (1,0)')]);}
export async function pricingContext(userId?:string){await pricingSetup();const tier=await one('SELECT * FROM pricing_tiers WHERE id=COALESCE((SELECT tier_id FROM pricing_members WHERE user_id=?),?)',userId||'','regular');const rows=await all("SELECT * FROM pricing_overrides WHERE (scope='tier' AND owner_id=?) OR (scope='user' AND owner_id=?)",tier!.id,userId||'');return {tier:tier!,overrides:rows};}
export function pricedSite(w:Row,context:Awaited<ReturnType<typeof pricingContext>>,internal=false){const site=parse(w)!;const personal=context.overrides.find(x=>x.scope==='user'&&x.website_id===w.id),fixed=context.overrides.find(x=>x.scope==='tier'&&x.website_id===w.id);return {...(internal?site:publicWebsite(w)),...customerPrice(site,context.tier,personal?.price,fixed?.price)};}
export async function pricingVersion(){let row=await one('SELECT version FROM pricing_state WHERE id=1');if(!row){await pricingSetup();row=await one('SELECT version FROM pricing_state WHERE id=1');}return Number(row!.version);}
export function pricingGuard(version:number){return stmt('UPDATE pricing_state SET version=CASE WHEN version=? THEN version+1 ELSE NULL END WHERE id=1',version);}
export async function pricingCommit(user:Row,version:number,statements:any[],action:string,data:Row){assert(version===await pricingVersion(),'התמחור עודכן במקביל. רעננו לפני שמירה; הטיוטה נשמרה',409);try{await db().batch([pricingGuard(version),...statements,stmt('INSERT INTO activity(id,user_id,resource,action,data,created) VALUES (?,?,?,?,?,?)',uid(),user.id,'pricing',action,JSON.stringify(data),now())]);}catch(e){if(String(e).includes('pricing_state.version'))throw new ApiError(409,'התמחור עודכן במקביל. השמירה נעצרה ללא שינוי');throw e;}}
export function warnPricing(warnings:string[],ack:any,personal:Row[]=[]){const unique=[...new Set(warnings.filter(Boolean))];if(unique.length&&ack!==true){const e=new ApiError(422,'אזהרת תמחור ('+unique.length+' ממצאים): '+unique.slice(0,12).join('\n'));(e as any).warnings=unique;if(personal.length)(e as any).personal=personal;throw e;}}
/** Owner 01.12.2026: when a site's cost goes up, the customers whose personal price is now below cost + 30 ₪.
 *  One query for all the sites. `warnings` are plain lines for the existing dialog; `personal` feeds its "לקוחות" section. */
export async function personalLosses(sites:{id:string;name:string;cost:any;before?:any}[]){
 const list=sites.filter(x=>x.id&&x.cost!==undefined&&x.cost!==null&&Number.isFinite(Number(x.cost)));
 if(!list.length)return {warnings:[] as string[],personal:[] as Row[]};
 const rows=await all("SELECT o.owner_id,o.website_id,o.price,u.name,u.email FROM pricing_overrides o JOIN users u ON u.id=o.owner_id WHERE o.scope='user' AND o.website_id IN (SELECT value FROM json_each(?)) ORDER BY o.price",JSON.stringify(list.map(x=>x.id)));
 const ils=(c:number)=>(c/100).toLocaleString('he-IL',{maximumFractionDigits:2});
 const warnings:string[]=[],personal:Row[]=[];
 for(const site of list){const cost=Number(site.cost),minimum=cost+3000;
  const customers=rows.filter(r=>r.website_id===site.id&&Number(r.price)<minimum).map(r=>({user_id:r.owner_id,name:r.name||r.email,price:Number(r.price),loss:Math.max(0,cost-Number(r.price))}));
  if(!customers.length)continue;
  personal.push({website_id:site.id,website_name:site.name,cost,before_cost:site.before==null?null:Number(site.before),minimum,customers});
  for(const c of customers)warnings.push(site.name+' / '+c.name+': המחיר האישי '+ils(c.price)+' ₪ נמוך מעלות + 30 ₪ (מינימום '+ils(minimum)+' ₪)');}
 return {warnings,personal};
}
export async function catalogPricingMeta(){await pricingSetup();return {pricing_alert_count:Number((await one("SELECT COUNT(*) AS n FROM pricing_overrides o JOIN websites w ON w.id=o.website_id WHERE json_extract(w.data,'$.archived_at') IS NULL AND json_extract(w.data,'$.cost_cents') IS NOT NULL AND (o.checked_cost IS NULL OR json_extract(w.data,'$.cost_cents')>o.checked_cost)"))!.n),pricing_tiers:await all('SELECT * FROM pricing_tiers ORDER BY id'),pricing_overrides:await all("SELECT * FROM pricing_overrides WHERE scope='tier'"),pricing_version:await pricingVersion()};}
export async function pricingRoutes(r:Request,p:string[],user:Row,json:(r:Request)=>Promise<Row>){
 if(p[0]!=='admin'||p[1]!=='pricing')return null;admin(user);await pricingSetup();
 const respond=(v:any)=>Response.json(v,{headers:{'Cache-Control':'no-store'}});
 const readVersion=r.method==='GET'?await pricingVersion():null;
 const tierRows=await all('SELECT * FROM pricing_tiers ORDER BY id');
 if(r.method==='GET'){
  const websites=(await all("SELECT * FROM websites WHERE json_extract(data,'$.archived_at') IS NULL ORDER BY name")).map(parse) as Row[],overrides=await all('SELECT * FROM pricing_overrides');
  const customers=await all("SELECT u.id,u.name,u.email,u.company,COALESCE(m.tier_id,'regular') AS tier_id FROM users u LEFT JOIN pricing_members m ON m.user_id=u.id ORDER BY u.name");
  const alerts:Row[]=overrides.flatMap(o=>{const w=websites.find(w=>w.id===o.website_id);if(!w)return [];const cost=w.cost_cents;return cost!=null&&(o.checked_cost==null||cost>o.checked_cost)?[{...o,website_name:w.name,cost_cents:cost,minimum_cents:cost+3000,owner_name:o.scope==='tier'?tierRows.find(t=>t.id===o.owner_id)?.name:customers.find(c=>c.id===o.owner_id)?.name}]:[];});
  const id=p[2];if(id){const customer=customers.find(c=>c.id===id);assert(customer,'הלקוח לא נמצא',404);const tier=tierRows.find(t=>t.id===customer.tier_id)!;return respond({customer,tiers:tierRows,version:readVersion,websites:websites.map(w=>{const personal=overrides.find(o=>o.scope==='user'&&o.owner_id===id&&o.website_id===w.id),fixed=overrides.find(o=>o.scope==='tier'&&o.owner_id===tier.id&&o.website_id===w.id);return {...w,id:w.id,name:w.name,url:w.url,active:w.active,cost_cents:w.cost_cents,base_price:w.price,tier_price:customerPrice(w,tier,undefined,fixed?.price).price_cents,personal_price:personal?.price,personal_updated:personal?.updated,review:alerts.some(a=>a.scope==='user'&&a.owner_id===id&&a.website_id===w.id),...customerPrice(w,tier,personal?.price,fixed?.price)};}),history:(await all("SELECT * FROM activity WHERE resource='pricing' ORDER BY created DESC LIMIT 300")).map(parse).filter(a=>a?.owner_id===id).slice(0,50)});}
  return respond({tiers:tierRows,customers,version:readVersion,alerts,history:(await all("SELECT * FROM activity WHERE resource='pricing' ORDER BY created DESC LIMIT 100")).map(parse)});
 }
 const b=await json(r),version=Number(b.version);assert(Number.isSafeInteger(version),'יש לרענן את נתוני התמחור');
 if(p[2]==='tier'){
  const id=String(b.id||uid()),prior=tierRows.find(t=>t.id===id);assert(String(b.name||'').trim().length>0&&String(b.name).length<=80,'שם רמה הוא חובה');const discount=Math.round(Number(b.discount_percent)*100);assert(b.discount_percent!==''&&Number.isFinite(discount)&&discount>=0&&discount<=10000,'אחוז הנחה לא תקין');
  const overrides=await all("SELECT website_id,price FROM pricing_overrides WHERE scope='tier' AND owner_id=?",id),warnings=[];
  if(!prior||discount!==prior.discount_bps)for(const row of await all('SELECT * FROM websites WHERE active=1')){const w=parse(row)!;if(!overrides.some(o=>o.website_id===w.id))warnings.push(minimumWarning(w.name,Math.round(w.price*(10000-discount)/10000),w.cost_cents));}
  warnPricing(warnings,b.acknowledge);await pricingCommit(user,version,[stmt('INSERT INTO pricing_tiers(id,name,discount_bps) VALUES (?,?,?) ON CONFLICT(id) DO UPDATE SET name=excluded.name,discount_bps=excluded.discount_bps',id,b.name.trim(),discount)],'עדכון רמת מחיר',{tier_id:id,before:prior,after:{name:b.name,discount_bps:discount},warnings});return respond({ok:true});
 }
 if(p[2]==='membership'){
  assert(await one('SELECT id FROM users WHERE id=?',b.user_id),'המשתמש לא נמצא');assert(tierRows.some(t=>t.id===b.tier_id),'הרמה לא נמצאה');const before=await one('SELECT * FROM pricing_members WHERE user_id=?',b.user_id);await pricingCommit(user,version,[stmt('INSERT INTO pricing_members(user_id,tier_id) VALUES (?,?) ON CONFLICT(user_id) DO UPDATE SET tier_id=excluded.tier_id',b.user_id,b.tier_id)],'שיוך משתמש לרמת מחיר',{owner_id:b.user_id,before,after:b.tier_id});return respond({ok:true});
 }
 if(p[2]==='delete-tier'){
  assert(b.tier_id!=='regular'&&tierRows.some(t=>t.id===b.tier_id),'לא ניתן למחוק רמת ברירת מחדל');const members=await all('SELECT user_id FROM pricing_members WHERE tier_id=?',b.tier_id);assert(!members.length||(b.transfer_to!==b.tier_id&&tierRows.some(t=>t.id===b.transfer_to)),'הרמה בשימוש. בחרו רמה להעברת הלקוחות');const statements=[];if(members.length)statements.push(stmt('UPDATE pricing_members SET tier_id=? WHERE tier_id=?',b.transfer_to,b.tier_id));statements.push(stmt("DELETE FROM pricing_overrides WHERE scope='tier' AND owner_id=?",b.tier_id),stmt('DELETE FROM pricing_tiers WHERE id=?',b.tier_id));await pricingCommit(user,version,statements,'מחיקת רמת מחיר',{tier_id:b.tier_id,transfer_to:b.transfer_to});return respond({ok:true});
 }
 if(p[2]==='overrides'){
  assert(['tier','user'].includes(b.scope),'סוג מחירון לא תקין');assert(b.scope==='tier'?tierRows.some(t=>t.id===b.owner_id):await one('SELECT id FROM users WHERE id=?',b.owner_id),'בעל המחירון לא נמצא');assert(Array.isArray(b.rows)&&b.rows.length>0&&b.rows.length<=100,'עד 100 שורות בכל שמירה');const seen=new Set(),statements=[],warnings=[],history=[];
  // The sites and their current overrides for all rows in two queries (no query per row).
  const rowSites=await mapIn('websites','id',b.rows.map((item:Row)=>item.website_id)),rowPriors=await mapIn('pricing_overrides','website_id',b.rows.map((item:Row)=>item.website_id),'scope=? AND owner_id=?',b.scope,b.owner_id);
  for(const item of b.rows){assert(!seen.has(item.website_id),'מזהה אתר כפול');seen.add(item.website_id);const w=parse(rowSites.get(String(item.website_id))||null);assert(w,'האתר לא נמצא');const prior=rowPriors.get(String(w.id))||null;
   // Blank imports preserve prices; removing is an explicit operation.
   if(item.action==='remove'){statements.push(stmt('DELETE FROM pricing_overrides WHERE scope=? AND owner_id=? AND website_id=?',b.scope,b.owner_id,w.id));history.push({website_id:w.id,website_name:w.name,before:prior?.price,after:null});continue;}
   if(item.action==='review'){assert(prior,'אין מחיר קבוע לבדיקה');warnings.push(minimumWarning(w.name,prior.price,w.cost_cents));statements.push(stmt('UPDATE pricing_overrides SET checked_cost=?,updated=? WHERE scope=? AND owner_id=? AND website_id=?',w.cost_cents??null,now(),b.scope,b.owner_id,w.id));history.push({website_id:w.id,website_name:w.name,reviewed_cost:w.cost_cents});continue;}
   if(item.price_ils===undefined||item.price_ils==='')continue;
   const price=Math.round(Number(item.price_ils)*100);assert(typeof item.price_ils!=='boolean'&&Number.isSafeInteger(price)&&price>=0&&price<=100000000,'מחיר לא תקין');warnings.push(minimumWarning(w.name,price,w.cost_cents));statements.push(stmt('INSERT INTO pricing_overrides(scope,owner_id,website_id,price,checked_cost,updated) VALUES (?,?,?,?,?,?) ON CONFLICT(scope,owner_id,website_id) DO UPDATE SET price=excluded.price,checked_cost=excluded.checked_cost,updated=excluded.updated',b.scope,b.owner_id,w.id,price,w.cost_cents??null,now()));history.push({website_id:w.id,website_name:w.name,before:prior?.price,after:price,cost:w.cost_cents});
  }warnPricing(warnings,b.acknowledge);await pricingCommit(user,version,statements,'עדכון מחירים קבועים',{scope:b.scope,owner_id:b.owner_id,rows:history,warnings});return respond({ok:true,saved:history.length,version:version+1});
 }
 throw new ApiError(404,'פעולת תמחור לא נמצאה');
}
