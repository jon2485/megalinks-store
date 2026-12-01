import assert from 'node:assert/strict';
import {randomBytes,createCipheriv} from 'node:crypto';
import {readFileSync,readdirSync,realpathSync} from 'node:fs';
import {createRequire} from 'node:module';
// Security audit 01.12.2026 (fingerprint app/api/route.ts:site-match:ai-call-without-claimAiBudget):
// "מצא לי אתרים" must count against the customer's hourly AI limit like every other AI feature.
// A customer gets 30 AI calls an hour; the 31st is refused with 429 and makes no AI call.
// The refine round sent by the browser cannot reset it. Needs `npm run build` first.
const require=createRequire(realpathSync('node_modules/wrangler')+'/package.json'),{Miniflare}=require('miniflare');
const master=randomBytes(32),iv=randomBytes(12),gemini='fixture-only-gemini-secret';
const cipher=createCipheriv('aes-256-gcm',master,iv),wrapped=Buffer.concat([iv,cipher.update(gemini),cipher.final(),cipher.getAuthTag()]).toString('base64');
let aiCalls=0;
const picks=JSON.stringify({picks:[{id:'w1',reason:'מתאים',anchor:'נעלי ריצה',anchor_type:'partial',target_url:'https://run-shop.example/',alternatives:[]}],note:'בדיקה'});
const mf=new Miniflare({modules:[{type:'ESModule',path:'dist/server/index.js'},...readdirSync('dist/server',{recursive:true}).filter(p=>/\.(m?js)$/.test(p)&&p!=='index.js').map(p=>({type:'ESModule',path:'dist/server/'+p}))],compatibilityDate:'2026-05-15',compatibilityFlags:['nodejs_compat'],d1Databases:['DB'],r2Buckets:['BUCKET'],bindings:{SETTINGS_ENCRYPTION_KEY:master.toString('base64'),GEMINI_API_KEY_ENCRYPTED:wrapped,POSTFLOW_OWNER_EMAIL:'owner@example.test'},assets:{directory:'dist/client',binding:'ASSETS',routerConfig:{has_user_worker:true,invoke_user_worker_ahead_of_assets:true}},cf:false,outboundService:async request=>{const url=new URL(request.url);if(url.hostname==='generativelanguage.googleapis.com'){aiCalls++;if(request.method==='GET')return Response.json({supportedGenerationMethods:['generateContent']});return Response.json({candidates:[{content:{parts:[{text:picks}]}}]});}throw new Error('Unexpected fixture fetch '+request.url);}});
async function match(user,body,status){const r=await mf.dispatchFetch('https://postflow.test/api/site-match',{method:'POST',headers:{'Content-Type':'application/json','oai-authenticated-user-id':user,'oai-authenticated-user-email':user+'@example.test'},body:JSON.stringify(body)});const text=await r.text();assert.equal(r.status,status,user+' '+text);return text;}
try{
 const db=await mf.getD1Database('DB');for(const migration of readdirSync('drizzle').filter(p=>p.endsWith('.sql')).sort())for(const part of readFileSync('drizzle/'+migration,'utf8').split('--> statement-breakpoint').map(p=>p.trim()).filter(Boolean))await db.prepare(part).run();
 await db.prepare('INSERT INTO settings(key,value) VALUES (?,?)').bind('integration_ai',JSON.stringify({provider:'gemini',model:'gemini-2.5-flash',enabled:true,secret_storage:'encrypted_server',secret:wrapped})).run();
 for(const [id,price] of [['w1',20000],['w2',25000]])await db.prepare("INSERT INTO websites(id,name,url,category,price,dr,active,data,updated) VALUES (?,?,?,'sport',?,40,1,'{}',?)").bind(id,'אתר '+id,'https://'+id+'.example',price,new Date().toISOString()).run();
 const base={target_url:'run-shop.example',business:'חנות נעלי ריצה',budget_ils:2000,count:1,keywords:['נעלי ריצה']};
 const refine={...base,refine:{request:'משהו אחר',round:1,current:[{id:'w1'}],excluded:[]}};
 // a request the server refuses before any AI call does not use the limit
 await match('client',{...base,business:''},400);
 const before=aiCalls;
 for(let i=0;i<15;i++)await match('client',base,200);
 for(let i=0;i<15;i++)await match('client',refine,200); // round:1 every time, as a script would send
 assert.equal(aiCalls-before,30,'every accepted search made one AI call');
 const blocked=aiCalls;
 await match('client',base,429);
 await match('client',refine,429);
 assert.equal(aiCalls,blocked,'no AI call after the limit');
 const row=await db.prepare("SELECT data FROM records WHERE kind='security_rate' AND user_id='client' AND id LIKE 'security:ai:match:%'").first();
 assert.equal(JSON.parse(row.data).count,30);
 // the limit is per customer: another customer still gets an answer
 await match('client-2',base,200);
 console.log('ai-budget-site-match: ok (30 allowed, 31st refused, no extra AI call, per customer)');
}finally{await mf.dispose();}
