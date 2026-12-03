import assert from 'node:assert/strict';
import {readFileSync,readdirSync,realpathSync} from 'node:fs';
import {createRequire} from 'node:module';
const require=createRequire(realpathSync('node_modules/wrangler')+'/package.json'),{build}=require('esbuild');
// E-mail preferences and one-click unsubscribe (owner 03.12.2026). The real lib/mail-prefs.ts on node:sqlite in place
// of D1, with the real mail design (serviceFooter). Fictional data only.
const server=`
import {DatabaseSync} from 'node:sqlite';
const sqlite=new DatabaseSync(':memory:');globalThis.__raw=sqlite;
class S{constructor(sql){this.sql=sql;this.args=[];}bind(...a){this.args=a.map(v=>v===undefined?null:typeof v==='boolean'?(v?1:0):v);return this;}
 async first(){const r=sqlite.prepare(this.sql).get(...this.args)??null;return r?{...r}:null;}
 async all(){return {results:sqlite.prepare(this.sql).all(...this.args).map(x=>({...x}))};}
 async run(){const r=sqlite.prepare(this.sql).run(...this.args);return {meta:{changes:Number(r.changes)}};}}
export const now=()=>new Date().toISOString();
export const uid=()=>crypto.randomUUID();
export const stmt=(sql,...args)=>new S(sql).bind(...args);
export async function one(sql,...args){return await stmt(sql,...args).first();}`;
const fakes={'./server':server};
const out=await build({entryPoints:['lib/mail-prefs.ts'],bundle:true,platform:'node',format:'esm',write:false,external:['node:sqlite'],plugins:[{name:'fakes',setup(b){b.onResolve({filter:/^\.\/server$/},a=>({path:a.path,namespace:'fake'}));b.onLoad({filter:/.*/,namespace:'fake'},a=>({contents:fakes[a.path],loader:'js',resolveDir:process.cwd()}));}}]});
const X=await import('data:text/javascript;base64,'+Buffer.from(out.outputFiles[0].text).toString('base64'));
const D=await build({entryPoints:['lib/mail-design.ts'],bundle:true,platform:'node',format:'esm',write:false});
const design=await import('data:text/javascript;base64,'+Buffer.from(D.outputFiles[0].text).toString('base64'));
const raw=globalThis.__raw;
for(const m of readdirSync('drizzle').filter(x=>x.endsWith('.sql')).sort())for(const part of readFileSync('drizzle/'+m,'utf8').split('--> statement-breakpoint').map(x=>x.trim()).filter(Boolean)){try{raw.exec(part);}catch{/* not supported here */}}
raw.prepare("INSERT INTO users(id,email,name,role,credits,created) VALUES ('c1','Dana@Example.test','דנה','customer',0,'2026-12-01')").run();
let checks=0;const ok=(v,m)=>{assert.ok(v,m);checks++;},eq=(a,b,m)=>{assert.deepEqual(a,b,m);checks++;};

// Kinds from the job id.
eq(X.mailKindOf('email:published:a:1:x@y'),'articles');eq(X.mailKindOf('email:ai-drafts:o1'),'articles');
eq(X.mailKindOf('email:price-quote-reminder:q:1'),'quotes');eq(X.mailKindOf('email:price-quote:q:1'),'always');
eq(X.mailKindOf('email:ticket-reply:t:1'),'support');eq(X.mailKindOf('email:ticket-closed:t:1'),'support');
eq(X.mailKindOf('email:ticket-customer:t:1:a@b'),null,'admin mail has no kind');
eq(X.mailKindOf('email:supplier:a1'),null,'supplier mail has no kind');eq(X.mailKindOf('email:exchange-earned:x'),null,'exchange row removed (owner)');
eq(X.mailKindOf('email:payment-approved:o1'),'always');eq(X.mailKindOf('email:auth-code:1'),null);

// Defaults: everything on.
eq(await X.mailPrefs('c1'),{articles:true,quotes:true,support:true});

const origin='https://shop.example.test',html=()=>design.mailPage({origin,title:'t',blocks:[],footer:design.serviceFooter(origin)});
// An optional kind: footer line, text line and the one-click headers.
let p={html:html(),text:'שלום'};
eq((await X.applyMailPrefs('email:published:a:1:x','dana@example.test',origin,p)).skip,false);
const token=JSON.parse(raw.prepare("SELECT data FROM records WHERE id='mail-prefs:c1'").get().data).token;
ok(/^[0-9a-f]{64}$/.test(token),'token created');
const link=origin+'/api/unsubscribe/c1/articles/'+token;
ok(p.html.includes('רוצה להפסיק לקבל מיילים מסוג זה?')&&p.html.includes(link)&&p.html.includes(origin+'/purchased/profile?tab=emails'),'footer line');
ok(p.html.indexOf('רוצה להפסיק')<p.html.lastIndexOf(design.BRAND),'line sits above the brand');
ok(p.text.endsWith(link),'text version has the link');
eq(p.headers,{'List-Unsubscribe':'<'+link+'>','List-Unsubscribe-Post':'List-Unsubscribe=One-Click'});
// Same token on the next mail.
p={html:html(),text:''};await X.applyMailPrefs('email:ticket-reply:t1:1','dana@example.test',origin,p);
ok(p.html.includes('/api/unsubscribe/c1/support/'+token),'same personal token, other kind');
// Always-sent mail: its own line, no unsubscribe.
p={html:html(),text:'x'};await X.applyMailPrefs('email:payment-approved:o1','dana@example.test',origin,p);
ok(p.html.includes('ולכן הוא נשלח תמיד')&&!p.html.includes('/api/unsubscribe/')&&!p.headers&&p.text==='x','always line');
// Unknown recipient, several recipients, or a mail without the standard footer: untouched.
p={html:html(),text:'x'};await X.applyMailPrefs('email:published:a:1:x','other@example.test',origin,p);ok(!p.html.includes('רוצה להפסיק')&&!p.headers,'unknown address untouched');
p={html:html(),text:'x'};await X.applyMailPrefs('email:published:a:1:x','dana@example.test, b@example.test',origin,p);ok(!p.headers,'list untouched');
p={html:'<p>no footer</p>',text:''};await X.applyMailPrefs('email:published:a:1:x','dana@example.test',origin,p);eq(p.html,'<p>no footer</p>');

// Token check.
eq((await X.userByMailToken('c1',token))?.id,'c1');
eq(await X.userByMailToken('c1','0'.repeat(64)),null);eq(await X.userByMailToken('c2',token),null);eq(await X.userByMailToken('c1','short'),null);

// Turning a kind off: the mail is skipped; others still go; marketing record is not touched.
const user={id:'c1',email:'Dana@Example.test'};
eq(await X.setMailPrefs(user,{articles:false,bogus:false,quotes:'no'},'link'),{articles:false,quotes:true,support:true});
eq((await X.applyMailPrefs('email:published:a:2:x','dana@example.test',origin,{html:html()})).skip,true);
eq((await X.applyMailPrefs('email:ticket-reply:t1:2','dana@example.test',origin,{html:html()})).skip,false);
eq((await X.applyMailPrefs('email:payment-approved:o2','dana@example.test',origin,{html:html()})).skip,false);
const rec=JSON.parse(raw.prepare("SELECT data FROM records WHERE id='mail-prefs:c1'").get().data);
eq(rec.token,token,'token kept');eq(rec.history.at(-1).source,'link');
eq(raw.prepare("SELECT COUNT(*) n FROM activity WHERE resource='mail-prefs:c1'").get().n,1);
await X.setMailPrefs(user,{articles:false},'account');eq(raw.prepare("SELECT COUNT(*) n FROM activity WHERE resource='mail-prefs:c1'").get().n,1,'same state writes nothing');
eq(await X.setMailPrefs(user,{articles:true},'account'),{articles:true,quotes:true,support:true});

// The page.
const confirm=X.unsubscribePage({state:'confirm',kind:'articles',origin,action:'/api/unsubscribe/c1/articles/'+token});
ok(confirm.includes('method="post"')&&confirm.includes('עדכונים על הכתבות שלי')&&confirm.includes('document.getElementById("f").submit()'),'confirm page posts back');
const {createHash}=await import('node:crypto');
eq('sha256-'+createHash('sha256').update('document.getElementById("f").submit()').digest('base64'),'sha256-YN8ofBZKEkRI6PvsgtRYSsMI/feRBhgfHL+HevHdSPQ=','CSP hash in the route matches the script');
const done=X.unsubscribePage({state:'done',kind:'quotes',origin,action:'/x'});ok(done.includes('ביטול ההסרה')&&done.includes('value="on"')&&!done.includes('<script'),'done page with undo');
ok(X.unsubscribePage({state:'invalid',origin}).includes('הקישור אינו תקין'),'invalid page');

// Gateway: the path passes signed out, nothing else does.
const {unsubscribePath}=await import('../scripts/railway-staging-gateway.mjs');
ok(unsubscribePath('/api/unsubscribe/c1/articles/'+token,'POST')&&unsubscribePath('/api/unsubscribe/g_ab-12/support/'+token,'GET'),'gateway allows');
ok(!unsubscribePath('/api/unsubscribe/c1/marketing/'+token,'POST')&&!unsubscribePath('/api/unsubscribe/c1/articles/'+token+'/x','GET')&&!unsubscribePath('/api/unsubscribe/c1/articles/'+token,'DELETE')&&!unsubscribePath('/api/me/mail-prefs','GET'),'gateway refuses others');
console.log('mail-prefs: '+checks+' checks passed');
