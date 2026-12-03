import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {realpathSync} from 'node:fs';
const require=createRequire(realpathSync('node_modules/wrangler')+'/package.json'),{build}=require('esbuild');
// Daily anomaly check (owner 01.12.2026): the real module with fake rows. The numbers are computed in code; Claude only
// explains and orders, and an answer that names unknown ids or tries to change numbers changes nothing but the wording.
const fakes={
 './server':`
  export const T=globalThis.__an={settings:{}};
  export class ApiError extends Error{constructor(status,message){super(message);this.status=status;}}
  export function assert(ok,message,status=400){if(!ok)throw new ApiError(status,message);}
  export const now=()=>new Date().toISOString();
  export const parse=r=>r?{...(r.data?JSON.parse(r.data):{}),...r,...(r.data?{data:JSON.parse(r.data)}:{})}:null;
  export const setting=async(k,f)=>k in T.settings?JSON.parse(JSON.stringify(T.settings[k])):f;export const saveSetting=async(k,v)=>{T.settings[k]=JSON.parse(JSON.stringify(v));};
  export async function all(sql){
   if(sql.includes('FROM orders o LEFT JOIN users'))return T.orders;
   if(sql.includes('FROM articles a JOIN orders'))return T.lines;
   if(sql.includes('AVG(total)'))return T.history;
   if(sql.includes("status='published'"))return T.published;
   if(sql.includes('AS at FROM articles'))return T.recent;
   throw new Error('unexpected query '+sql.slice(0,60));}
  export async function allIn(table){return table==='pricing_overrides'?T.overrides:[];}
  export async function mapIn(table,col){const rows=T.tables[table]||[];return new Map(rows.map(r=>[String(r[col]),r]));}`,
 './admin-order-buckets':`export const israelDate=v=>v?new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Jerusalem'}).format(new Date(v)):'';`,
};
const out=await build({entryPoints:['lib/admin-anomalies.ts'],bundle:true,platform:'node',format:'esm',write:false,plugins:[{name:'fakes',setup(b){b.onResolve({filter:/^\.\//},a=>fakes[a.path]?{path:a.path,namespace:'fake'}:null);b.onLoad({filter:/.*/,namespace:'fake'},a=>({contents:fakes[a.path],loader:'js'}));}}]});
const m=await import('data:text/javascript;base64,'+Buffer.from(out.outputFiles[0].text).toString('base64'));
const T=globalThis.__an,at=new Date(),h=n=>new Date(at.getTime()-n*3600000).toISOString();
const order=(id,number,user,o)=>({id,number,user_id:user,status:'paid',payment:'invoice',paid:1,created:h(3),user_name:user==='u1'?'אשר':'דנה',subtotal:o.subtotal,discount:o.discount||0,vat:o.vat,total:o.total,data:JSON.stringify({vat_percent:18,invoice_name:'אשר בע"מ',...o.data})});
const line=(id,order_id,user,site,d)=>({id,order_id,user_id:user,website_id:site,status:'draft',data:JSON.stringify({purchased_at:h(3),website_name:site==='s1'?'גלובס':'ביז פורטל',cost_recorded:true,...d})});
T.orders=[
 order('o1','#1024','u1',{subtotal:260000,vat:46800,total:306800}),                 // personal price below cost
 order('o2','#1026','u2',{subtotal:99000,vat:17820,total:116820}),                  // payment reported before VAT
 order('o3','#1023','u2',{subtotal:290000,vat:52200,total:342200}),                 // far from the list, nothing explains it
 order('o4','#1027','u2',{subtotal:100000,vat:9999,total:109999}),                  // totals do not add up
];
T.lines=[
 line('a1','o1','u1','s1',{paid_net_amount:260000,unit_price:260000,cost_cents:280000,price_source:'personal',list_price_cents:450000}),
 line('a2','o2','u2','s2',{paid_net_amount:99000,unit_price:99000,cost_cents:50000,price_source:'regular',list_price_cents:99000}),
 line('a3','o3','u2','s1',{paid_net_amount:290000,unit_price:290000,cost_cents:200000,price_source:'regular',list_price_cents:450000}),
 line('a4','o4','u2','s2',{paid_net_amount:100000,unit_price:100000,cost_cents:90000,price_source:'regular',list_price_cents:100000}),
];
T.history=[{user_id:'u1',n:3,avg:300000},{user_id:'u2',n:5,avg:200000}];T.published=[];T.recent=[];T.overrides=[{owner_id:'u1',website_id:'s1',price:260000}];
T.tables={users:[{id:'u1',name:'אשר',company:''},{id:'u2',name:'דנה',company:''}],websites:[{id:'s1',name:'גלובס',price:450000,active:1,data:'{}'},{id:'s2',name:'ביז פורטל',price:99000,active:1,data:'{}'}],
 records:[{id:'payment-report:o2',data:JSON.stringify({amount_cents:99000})}],credit_accounts:[],coupons:[]};

const r=await m.findAnomalies(h(24),at.toISOString());
const by=c=>r.items.filter(x=>x.check===c);
assert.equal(r.checked,4);
assert.equal(by(1).length,1);assert.equal(by(1)[0].order_number,'#1024');assert.equal(by(1)[0].tone,'red');
assert.deepEqual(by(1)[0].chips.map(c=>c.value.replace(/‏/g,'')),['2,600 ₪','2,800 ₪','200 ₪']);
assert.match(by(1)[0].line,/200 ₪ מתחת לעלות/);
assert.equal(by(5).length,1);assert.match(by(5)[0].why,/מע"מ/);assert.match(by(5)[0].chips[2].value,/178\.20/);
assert.equal(by(2).length,1,'only the unexplained gap');assert.equal(by(2)[0].order_number,'#1023');assert.equal(by(2)[0].chips[2].value,'36%');
assert.ok(!by(2).some(x=>x.order_number==='#1024'),'a personal price explains the gap');
assert.equal(by(6).length,1);assert.equal(by(6)[0].order_number,'#1027');
assert.equal(r.items[0].tone,'red','losses and missing money first');

// Claude may reword and reorder, never invent findings or numbers.
const run=await m.runAnomalyCheck(async()=>JSON.stringify({items:[{id:by(5)[0].id,why:'כנראה שולם לפני מע"מ <b>'},{id:'nope',why:'x'}]}),at);
assert.equal(run.source,'claude');assert.equal(run.items[0].id,by(5)[0].id);assert.equal(run.items[0].why,'כנראה שולם לפני מע"מ b');
assert.equal(run.items.length,r.items.length);assert.deepEqual(run.items[0].chips,by(5)[0].chips);
const bad=await m.runAnomalyCheck(async()=>'not json',at);assert.equal(bad.source,'rules');assert.equal(bad.items.length,r.items.length);

// "בדקתי, תקין" hides a finding (with undo); the view keeps the rest.
let view=await m.dismissAnomaly(by(1)[0].id);assert.equal(view.items.length,r.items.length-1);assert.equal(view.dismissed,1);
view=await m.dismissAnomaly(by(1)[0].id,true);assert.equal(view.items.length,r.items.length);

// Two articles on the same site in one order (order #1028 on 03.12.2026): one finding with "2 פריטים", not the same line twice.
const keep={orders:T.orders,lines:T.lines};
T.orders=[order('o5','#1028','u1',{subtotal:200000,vat:36000,total:236000})];
T.lines=[line('a5','o5','u1','s2',{paid_net_amount:100000,unit_price:100000,cost_cents:88000,price_source:'regular',list_price_cents:100000}),
 line('a6','o5','u1','s2',{paid_net_amount:100000,unit_price:100000,cost_cents:88000,price_source:'regular',list_price_cents:100000})];
const two=await m.findAnomalies(h(24),at.toISOString());
const low=two.items.filter(x=>x.check===3);
assert.equal(low.length,1,'one low-margin finding for the two articles');
assert.match(low[0].line,/ביז פורטל \(2 פריטים\) הוא \*\*רק 12%/);
assert.deepEqual(low[0].chips.map(c=>c.value.replace(/‏/g,'')),['2','2,000 ₪','1,760 ₪','12%']);
// The same site in two different orders stays two separate findings (owner, 03.12.2026).
T.orders=[...T.orders,order('o6','#1029','u1',{subtotal:100000,vat:18000,total:118000})];
T.lines=[...T.lines,line('a7','o6','u1','s2',{paid_net_amount:100000,unit_price:100000,cost_cents:88000,price_source:'regular',list_price_cents:100000})];
const apart=(await m.findAnomalies(h(24),at.toISOString())).items.filter(x=>x.check===3);
assert.deepEqual(apart.map(x=>x.order_number).sort(),['#1028','#1029'],'one finding per order');
assert.doesNotMatch(apart.find(x=>x.order_number==='#1029').line,/פריטים/);
// A run saved before the fix holds both copies: the card shows it once, and "בדקתי, תקין" hides both.
const old={...low[0],chips:low[0].chips.slice(1),line:'בהזמנה **#1028** הרווח בביז פורטל הוא **רק 12%**'};
T.settings.admin_anomalies={date:'2026-12-03',ran_at:at.toISOString(),checked:1,source:'claude',items:[{...old,id:'3:a5'},{...old,id:'3:a6'}],dismissed:[]};
assert.equal((await m.anomalyView()).items.length,1);
assert.equal((await m.dismissAnomaly('3:a5')).items.length,0);
Object.assign(T,keep);

// Once a day from 17:00 Israel time.
const hour=Number(new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Jerusalem',hour:'2-digit',hour12:false}).format(new Date()))%24;
T.settings={};const first=await m.maybeRunAnomalyCheck(async()=>null);
if(hour>=17){assert.ok(first);assert.equal(await m.maybeRunAnomalyCheck(async()=>null),null,'second run the same day is skipped');}
else assert.equal(first,null,'before 17:00 nothing runs');
console.log('ADMIN ANOMALIES PASS',r.items.map(x=>x.check+':'+x.order_number).join(' '));
