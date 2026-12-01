import assert from 'node:assert/strict';
import {readFileSync,readdirSync,realpathSync} from 'node:fs';
import {createRequire} from 'node:module';
const require=createRequire(realpathSync('node_modules/wrangler')+'/package.json'),{build}=require('esbuild');
// Security audit 01.12.2026 (fingerprint lib/exchanges.ts:syncExchanges:stale-snapshot-unconditional-transitions-double-spend).
// One valid publication at an exchange supplier's site earns exactly one free article in return. Two requests running
// at the same moment (a "take" and the background sync, or two syncs) must never turn it into two free articles.
// The real module runs on a real SQLite database (node:sqlite) in place of D1, a batch is one transaction as in D1, and
// gates hold each request at a fixed point so the bad interleaving happens every run. Fictional data only.
const server=`
import {DatabaseSync} from 'node:sqlite';
import {AsyncLocalStorage} from 'node:async_hooks';
const als=new AsyncLocalStorage(),hooks={before:async()=>{},after:async()=>{}},sqlite=new DatabaseSync(':memory:');
globalThis.__x={raw:sqlite,hooks,als};
const tick=()=>new Promise(r=>setImmediate(r));
class S{constructor(sql){this.sql=sql;this.args=[];}bind(...a){this.args=a.map(v=>v===undefined?null:typeof v==='boolean'?(v?1:0):v);return this;}
 _exec(){return sqlite.prepare(this.sql);}
 async first(){await hooks.before(this.sql,als.getStore());await tick();const r=this._exec().get(...this.args)??null;await hooks.after(this.sql,als.getStore());return r?{...r}:null;}
 async all(){await hooks.before(this.sql,als.getStore());await tick();const r=this._exec().all(...this.args).map(x=>({...x}));await hooks.after(this.sql,als.getStore());return {results:r};}
 async run(){await hooks.before(this.sql,als.getStore());await tick();const r=this._exec().run(...this.args);await hooks.after(this.sql,als.getStore());return {meta:{changes:Number(r.changes)}};}}
const D={prepare:sql=>new S(sql),async batch(list){const tag=als.getStore(),key='BATCH:'+list.map(s=>s.sql).join(' ;; ');await hooks.before(key,tag);await tick();sqlite.exec('BEGIN');let out;try{out=list.map(s=>({meta:{changes:Number(s._exec().run(...s.args).changes)}}));sqlite.exec('COMMIT');}catch(e){sqlite.exec('ROLLBACK');throw e;}await hooks.after(key,tag);return out;}};
export const now=()=>new Date().toISOString();
export const uid=()=>crypto.randomUUID();
export class ApiError extends Error{constructor(status,message){super(message);this.status=status;}}
export function db(){return D;}
export const stmt=(sql,...args)=>db().prepare(sql).bind(...args);
export async function one(sql,...args){return await stmt(sql,...args).first();}
export async function all(sql,...args){return (await stmt(sql,...args).all()).results;}
export function parse(row){if(!row)return null;return {...(row.data?JSON.parse(row.data):{}),...row,...(row.data?{data:JSON.parse(row.data)}:{})};}
export function assert(ok,message,status=400){if(!ok)throw new ApiError(status,message);}
export function admin(u){assert(u.role==='admin','admin only',403);}
export async function setting(key,fallback=null){const r=await one('SELECT value FROM settings WHERE key=?',key);return r?JSON.parse(r.value):fallback;}
export async function saveSetting(key,value){await stmt('INSERT INTO settings(key,value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value',key,JSON.stringify(value)).run();}
export async function audit(u,resource,action,data={}){await stmt('INSERT INTO activity(id,user_id,resource,action,data,created) VALUES (?,?,?,?,?,?)',uid(),u.id,resource,action,JSON.stringify(data),now()).run();}
export async function websitesById(ids){const out=[];for(const id of ids){const w=parse(await one('SELECT * FROM websites WHERE id=?',String(id)));assert(w&&w.active,'site unavailable',404);out.push(w);}return out;}`;
const fakes={'./server':server,'./mail':'export async function queueMail(){}'};
const out=await build({entryPoints:['lib/exchanges.ts'],bundle:true,platform:'node',format:'esm',write:false,external:['node:sqlite','node:async_hooks'],plugins:[{name:'fakes',setup(b){b.onResolve({filter:/^\.\//},a=>fakes[a.path]?{path:a.path,namespace:'fake'}:null);b.onLoad({filter:/.*/,namespace:'fake'},a=>({contents:fakes[a.path],loader:'js',resolveDir:process.cwd()}));}}]});
const X=await import('data:text/javascript;base64,'+Buffer.from(out.outputFiles[0].text).toString('base64'));
const {raw,hooks,als}=globalThis.__x;
for(const m of readdirSync('drizzle').filter(x=>x.endsWith('.sql')).sort())for(const part of readFileSync('drizzle/'+m,'utf8').split('--> statement-breakpoint').map(x=>x.trim()).filter(Boolean)){try{raw.exec(part);}catch{/* a statement node:sqlite does not support */}}
const t=new Date().toISOString(),q=(sql,...a)=>raw.prepare(sql).run(...a),g=(sql,...a)=>raw.prepare(sql).all(...a);
q("INSERT INTO settings(key,value) VALUES ('exchange_started_at',?)",JSON.stringify('2000-01-01T00:00:00.000Z'));
q("INSERT INTO users(id,email,name,role,created) VALUES ('xsup','xsup@example.test','Xsup','customer',?),('buyer','buyer@example.test','Buyer','customer',?)",t,t);
q("INSERT INTO records(id,kind,user_id,data,created,updated) VALUES ('sup-x','supplier','xsup',?,?,?)",JSON.stringify({name:'X'}),t,t);
q("INSERT INTO seller_profiles(user_id,supplier_id,created) VALUES ('xsup','sup-x',?)",t);
const site=(id,data)=>q("INSERT INTO websites(id,name,url,category,price,dr,active,data,updated) VALUES (?,?,?,'general',30000,0,1,?,?)",id,id,'https://'+id+'.example.com',JSON.stringify(data),t);
site('E',{stock_mode:'exchange',supplier_id:'sup-x',cost_cents:0});site('T1',{exchange_available:1,cost_cents:8000});site('T2',{exchange_available:1,cost_cents:4000});
const order=(id,user,data={})=>q("INSERT INTO orders(id,user_id,number,status,subtotal,discount,vat,total,payment,paid,data,idempotency,created,updated) VALUES (?,?,?,'paid',0,0,0,0,'card',1,?,?,?,?)",id,user,'#'+id,JSON.stringify({paid_at:t,...data}),id,t,t);
const article=(id,o,user,w,status,data={})=>q("INSERT INTO articles(id,order_id,user_id,website_id,status,title,content,version,published_url,data,updated) VALUES (?,?,?,?,?,?,'',1,'',?,?)",id,o,user,w,status,'title '+id,JSON.stringify(data),t);
let n=0;const makeOrder=async qq=>{const id='XO'+(++n);order(id,'xsup',{exchange:1});article('XA'+n,id,'xsup',qq.items[0].website_id,'draft');return {id,number:'#'+id};};
const xsup={id:'xsup',email:'xsup@example.test',name:'Xsup',role:'customer'};
const take=(r,w='T1')=>X.takeExchange(xsup,{request_id:r,website_id:w,phone:'0501234567'},makeOrder).catch(e=>({error:e.status}));
const reset=()=>{hooks.before=async()=>{};hooks.after=async()=>{};for(const s of ['exchange_adjustments','exchanges','articles','orders','activity'])q('DELETE FROM '+s);n=0;};
// Free articles the supplier holds (not cancelled) against valid publications at the supplier's site.
const freeArticles=()=>g("SELECT DISTINCT order_id FROM articles WHERE user_id='xsup' AND status<>'cancelled'").length;
const sources=()=>g("SELECT id FROM articles WHERE website_id='E' AND status='published'").length;
const debts=()=>g("SELECT id FROM exchanges WHERE status='debt'").length;
const gate=()=>{let open;const p=new Promise(r=>open=r);return {p,open};};

// Race 1: the sync covers a debt with a new exchange while the supplier is taking that same new exchange.
async function race1(gated){
 reset();order('O1','buyer');article('A1','O1','buyer','E','published',{published_at:t});
 await X.syncExchanges();assert(!(await take('req-first-0001')).error,'first take works');
 q("UPDATE articles SET status='cancelled' WHERE id='A1'");await X.syncExchanges(); // the free article is now owed back (debt)
 order('O2','buyer');article('P','O2','buyer','E','sent');
 const publishP=()=>q("UPDATE articles SET status='published',data=json_set(data,'$.published_at',?) WHERE id='P'",new Date(Date.now()+1000).toISOString());
 let second;
 if(!gated){publishP();await X.syncExchanges();second=await take('req-second-002','T2');}
 else{
  const atClaim=gate(),synced=gate(),claimed=gate(),claimSql="UPDATE exchanges SET status='claiming'";
  hooks.before=async(sql,tag)=>{if(tag==='T'&&sql.startsWith(claimSql)){atClaim.open();await synced.p;}if(tag==='S'&&sql.startsWith('BATCH:')&&sql.includes('ההחלפה עברה'))await claimed.p;};
  hooks.after=async(sql,tag)=>{if(tag==='S'&&sql.startsWith("SELECT * FROM exchanges WHERE status IN ('open','debt')"))synced.open();if(tag==='T'&&sql.startsWith(claimSql))claimed.open();};
  const T=als.run('T',()=>take('req-second-002','T2'));await atClaim.p;publishP();
  const S=als.run('S',()=>X.syncExchanges());[second]=await Promise.all([T,S]);
  hooks.before=async()=>{};hooks.after=async()=>{};
 }
 await X.syncExchanges();
 return {second,free:freeArticles(),sources:sources(),debts:debts(),view:await X.supplierExchanges('sup-x')};
}
// Race 2: two syncs see the same cancelled free article; the slower one reverts it again after the supplier re-took it.
async function race2(gated){
 reset();order('O1','buyer');article('A1','O1','buyer','E','published',{published_at:t});
 await X.syncExchanges();assert(!(await take('req-first-0001')).error,'first take works');
 q("UPDATE articles SET status='cancelled' WHERE id='XA1'"); // the supplier's free article is cancelled: the exchange is free again
 let second;
 if(!gated){await X.syncExchanges();await X.syncExchanges();second=await take('req-second-002');}
 else{
  const read=gate(),claimed=gate(),reverted=gate(),revertSql="SET status='open',target_order_id=NULL";
  hooks.before=async(sql,tag)=>{if(tag==='B'&&sql.startsWith('BATCH:')&&sql.includes(revertSql))await claimed.p;if(tag==='T'&&sql.startsWith('BATCH:')&&sql.includes("SET status='taken'"))await reverted.p;};
  hooks.after=async(sql,tag)=>{if(tag==='B'&&sql.startsWith('SELECT x.*,(SELECT COALESCE(SUM(j.amount_cents)'))read.open();if(tag==='B'&&sql.startsWith('BATCH:')&&sql.includes(revertSql))reverted.open();if(tag==='T'&&sql.startsWith("UPDATE exchanges SET status='claiming'"))claimed.open();};
  const B=als.run('B',()=>X.syncExchanges());await read.p;await als.run('A',()=>X.syncExchanges());
  const T=als.run('T',()=>take('req-second-002'));[second]=await Promise.all([T,B]);
  hooks.before=async()=>{};hooks.after=async()=>{};
 }
 const third=await take('req-third-0003');
 return {second,third,free:freeArticles(),sources:sources(),debts:debts()};
}

// Without the race both flows are correct, and with the fix the race ends the same way.
const s1=await race1(false);assert.equal(s1.second.error,409,'no second free article in the normal flow');assert.equal(s1.free,1);assert.equal(s1.sources,1);
const r1=await race1(true);
// The take may win the race, but then the old debt stays on the books: every free article is backed by a valid
// publication or still owed back, and the balance the supplier sees says so.
assert.equal(r1.free,r1.sources+r1.debts,`race 1: ${r1.free} free articles for ${r1.sources} valid publication(s) and ${r1.debts} recorded debt(s)`);
assert.equal(r1.view.balance,r1.sources-r1.free,'race 1: the balance counts the debt');
const s2=await race2(false);assert(!s2.second.error,'re-taking after a cancelled free article works');assert.equal(s2.third.error,409);assert.equal(s2.free,1);
const r2=await race2(true);
assert.equal(r2.free,r2.sources+r2.debts,`race 2: ${r2.free} free articles for ${r2.sources} valid publication(s) and ${r2.debts} recorded debt(s)`);
assert.equal(r2.third.error,409,'race 2: no third free article');
console.log('exchanges-race: ok (debt cover vs take, and a stale second sync, both end with one free article per valid publication)');
