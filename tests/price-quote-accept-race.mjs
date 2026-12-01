import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {realpathSync} from 'node:fs';
const require=createRequire(realpathSync('node_modules/wrangler')+'/package.json'),{build}=require('esbuild');
// Security audit 01.12.2026 (fingerprint lib/price-quotes.ts:acceptQuote:stale-snapshot-status-overwrite).
// A one-time quote price must stay one-time: an "accept" that read the quote before checkout closed it (or before the
// admin cancelled it) and finishes afterwards must be refused, the quote must stay closed and no quote line may come
// back to the cart. The real module runs on a real SQLite database (node:sqlite) in place of D1; a batch is one
// transaction, as in D1.
const fakes={
 './server':`
  import {DatabaseSync} from 'node:sqlite';
  const sql=new DatabaseSync(':memory:');globalThis.__race={sql};
  sql.exec("CREATE TABLE records(id TEXT PRIMARY KEY,kind TEXT NOT NULL,user_id TEXT NOT NULL,data TEXT NOT NULL,created TEXT NOT NULL,updated TEXT NOT NULL);CREATE TABLE cart(id TEXT PRIMARY KEY,user_id TEXT NOT NULL,website_id TEXT NOT NULL,quantity INTEGER NOT NULL,data TEXT NOT NULL,created TEXT NOT NULL);CREATE TABLE websites(id TEXT PRIMARY KEY,name TEXT,url TEXT,category TEXT,price INTEGER,dr INTEGER,active INTEGER,data TEXT);CREATE TABLE users(id TEXT PRIMARY KEY,name TEXT,email TEXT,company TEXT,role TEXT);INSERT INTO users VALUES ('cust','לקוח','cust@example.test','','customer');");
  export class ApiError extends Error{constructor(status,message){super(message);this.status=status;}}
  export function assert(ok,message,status=400){if(!ok)throw new ApiError(status,message);}
  let tick=0;export const now=()=>new Date(Date.UTC(2026,11,1,12,0,0,++tick)).toISOString();export const uid=()=>crypto.randomUUID();
  export const parse=row=>row?{...row,...JSON.parse(row.data||'{}'),data:JSON.parse(row.data||'{}')}:null;
  export const admin=u=>assert(u.role==='admin','admin only',403);
  export const stmt=(q,...a)=>({q,a,run:async()=>{const r=sql.prepare(q).run(...a);return {meta:{changes:Number(r.changes)}};},first:async()=>sql.prepare(q).get(...a)||null});
  export const one=async(q,...a)=>sql.prepare(q).get(...a)||null;
  export const all=async(q,...a)=>sql.prepare(q).all(...a);
  export async function mapIn(table,column,ids,where,arg){const out=new Map();for(const id of ids){const row=sql.prepare('SELECT * FROM '+table+' WHERE '+column+'=?'+(where?' AND '+where:'')).get(String(id),...(where?[arg]:[]));if(row)out.set(String(id),{...row});}return out;}
  export const db=()=>({batch:async list=>{sql.exec('BEGIN');try{const out=[];for(const s of list)out.push(await s.run());sql.exec('COMMIT');return out;}catch(e){sql.exec('ROLLBACK');throw e;}}});
  export const setting=async(k,f)=>f;export const saveSetting=async()=>{};export const audit=async()=>{};export const connection=async()=>({});export const externalFetch=async()=>{throw new Error('no network in tests');};`,
 'cloudflare:workers':`export const env={};`,
 './pricing':`export const pricingContext=async()=>({});export const pricedSite=row=>({...row,price_cents:row.price,regular_price_cents:row.price});`,
 './mail':`export const queueMail=async()=>{};`,
 './site-match':`export const domainHistory=async()=>({used:[],anchors:[]});`,
 './anthropic-request':`export const anthropicClient=()=>{throw new Error('no Claude in tests');};export const anthropicFailure=e=>e;`,
 './anthropic-model':`export const aiProvider=()=>'anthropic';`
};
const out=await build({entryPoints:['lib/price-quotes.ts'],bundle:true,platform:'node',format:'esm',write:false,external:['node:sqlite'],plugins:[{name:'fakes',setup(b){b.onResolve({filter:/^(\.\/|cloudflare:)/},a=>fakes[a.path]?{path:a.path,namespace:'fake'}:null);b.onLoad({filter:/.*/,namespace:'fake'},a=>({contents:fakes[a.path],loader:'js',resolveDir:process.cwd()}));}}]});
const m=await import('data:text/javascript;base64,'+Buffer.from(out.outputFiles[0].text).toString('base64'));
const {sql}=globalThis.__race;
const cust={id:'cust',role:'customer'},owner={id:'owner',role:'admin'};
for(const id of ['a','b'])sql.prepare("INSERT INTO websites VALUES (?,?,?,'sport',100000,40,1,'{}')").run(id,'אתר '+id,'https://'+id+'.example');
const future=new Date(Date.now()+7*86400000).toISOString();
const quote=id=>sql.prepare("INSERT INTO records VALUES (?,'price_quote','cust',?,'2026-12-01T10:00:00.000Z','2026-12-01T10:00:00.000Z')").run(id,JSON.stringify({number:1,status:'sent',expires:future,target_url:'shop.example',items:[{website_id:'a',price_cents:20000},{website_id:'b',price_cents:20000}]}));
const status=id=>JSON.parse(sql.prepare('SELECT data FROM records WHERE id=?').get(id).data).status;
const quoteLines=id=>sql.prepare("SELECT * FROM cart WHERE json_extract(data,'$.quote_id')=?").all(id);
const call=(path,user,brief)=>m.priceQuoteRoutes(new Request('https://shop.test/api/'+path,{method:'POST'}),path.split('/'),user,async()=>({}),brief);
const brief=async()=>({topic:'כתבה'});
// A gate: the accept stops inside its first brief, after it has read the quote and before it writes.
function gated(){let open,hit;const opened=new Promise(r=>open=r),reached=new Promise(r=>hit=r);let first=true;return {open,reached,brief:async()=>{if(first){first=false;hit();await opened;}return {topic:'כתבה'};}};}
// What checkout does with the cart: price it, empty it, then close the quotes whose prices were used.
async function checkout(){const rows=sql.prepare("SELECT * FROM cart WHERE user_id='cust'").all().map(r=>({...r,...JSON.parse(r.data),active:1,publication_price:100000,editorial_price:0}));
 const priced=await m.applyQuotePrices(cust,rows);assert(priced.every(l=>l.quote_applied),'the quote price applies at checkout');
 sql.prepare("DELETE FROM cart WHERE user_id='cust'").run();await m.quotesOrdered(priced,'order-1');return priced;}

// 1. accept read the quote before checkout, finishes after it: refused, the quote stays ordered, no quote lines in the cart
quote('qA');
await call('quotes/qA/accept',cust,brief);assert.equal(status('qA'),'accepted');assert.equal(quoteLines('qA').length,2);
const g=gated();const late=call('quotes/qA/accept',cust,g.brief).then(()=>null,e=>e);
await g.reached;await checkout();assert.equal(status('qA'),'ordered');assert.equal(quoteLines('qA').length,0);
g.open();const err=await late;
assert(err&&err.status===409,'the late accept is refused with 409, got '+(err&&err.status));
assert.equal(status('qA'),'ordered','the quote stays ordered');
assert.equal(quoteLines('qA').length,0,'no quote line comes back to the cart');
// and an accept after the order is refused as before
await assert.rejects(call('quotes/qA/accept',cust,brief),e=>e.status===409);

// 2. the admin cancels while an accept is half way: the cancel wins
quote('qB');
const g2=gated();const late2=call('quotes/qB/accept',cust,g2.brief).then(()=>null,e=>e);
await g2.reached;await m.priceQuoteRoutes(new Request('https://shop.test/api/admin/quotes/qB/cancel',{method:'POST'}),['admin','quotes','qB','cancel'],owner,async()=>({}),brief);
assert.equal(status('qB'),'cancelled');g2.open();
const err2=await late2;assert(err2&&err2.status===409,'accept after a cancel is refused');assert.equal(status('qB'),'cancelled');assert.equal(quoteLines('qB').length,0);

// 3. "ordered" is closed only from "accepted": a cancelled quote is not turned into ordered
await m.quotesOrdered([{quote_id:'qB',quote_applied:true}],'order-2');assert.equal(status('qB'),'cancelled');

// 4. the normal path still works: accept once, then again (the cart lines are replaced, not doubled)
quote('qC');await call('quotes/qC/accept',cust,brief);await call('quotes/qC/accept',cust,brief);
assert.equal(status('qC'),'accepted');assert.equal(quoteLines('qC').length,2);
console.log('price-quote-accept-race: ok (late accept refused after checkout and after cancel; quote stays closed; no lines back in the cart)');
