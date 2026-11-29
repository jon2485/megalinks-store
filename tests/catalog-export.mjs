// Owner 29.11.2026: the catalog export must show the list price and, next to it, exactly the price this customer sees.
// Builds the file from the same /api/catalog rows the cards use, for customers with a tier discount, a fixed tier price,
// a personal price and a sale, and checks every row against the catalog and the cart.
import assert from 'node:assert/strict';
import {createHmac,randomBytes} from 'node:crypto';
import { readFileSync, realpathSync,readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
const require=createRequire(realpathSync('node_modules/wrangler')+'/package.json');
const {Miniflare}=require('miniflare');
const secret=randomBytes(32).toString('base64');
let capturedAIPrompt='';const deliveredMail=[];
const mf=new Miniflare({outboundService:async request=>{const url=new URL(request.url);if(url.hostname==='api.openai.com'&&url.pathname==='/v1/chat/completions'){const body=await request.json();capturedAIPrompt=body.messages[0].content;return Response.json({choices:[{message:{content:JSON.stringify({title:'טיוטת AI בבדיקה',content:'תוכן שנוצר מתשובת ספק מדומה לצורך בדיקה.',meta_description:'תיאור הבדיקה'})}}]});}if(url.hostname==='mailer.example.test'){deliveredMail.push(await request.json());return Response.json({ok:true});}if(url.pathname==='/broken')return new Response('not found',{status:404});if(url.pathname==='/redirect-private')return new Response(null,{status:302,headers:{location:'http://127.0.0.1/secret'}});return new Response('reachable',{status:200});},modules:[{type:'ESModule',path:'dist/server/index.js'},...readdirSync('dist/server',{recursive:true}).filter(p=>/\.(m?js)$/.test(p)&&p!=='index.js').map(p=>({type:'ESModule',path:'dist/server/'+p}))],compatibilityDate:'2026-05-15',compatibilityFlags:['nodejs_compat'],d1Databases:['DB'],r2Buckets:['BUCKET'],bindings:{SETTINGS_ENCRYPTION_KEY:secret,POSTFLOW_OWNER_EMAIL:'owner@example.test',POSTFLOW_ADMIN_EMAILS:'extra-admin@example.test'},assets:{directory:'dist/client',binding:'ASSETS',routerConfig:{has_user_worker:true,invoke_user_worker_ahead_of_assets:true}},cf:false});
import {unzipSync,strFromU8} from 'fflate';
await require('esbuild').build({entryPoints:['lib/catalog-export.ts'],outdir:'.sites-runtime/catalog-export',bundle:true,platform:'node',format:'esm'});
const {catalogExportBytes,catalogExportNotes}=await import('../.sites-runtime/catalog-export/catalog-export.js');
let checks=0;const check=(test,msg)=>{assert(test,msg);checks++};
async function req(path,method='GET',body,user='owner',expected=200){if(path==='checkout'&&body)body={invoice_name:'בדיקת חשבונית',...body};const headers={};if(user){headers['oai-authenticated-user-id']=user;headers['oai-authenticated-user-email']=user+'@example.test';}if(!(body instanceof FormData)&&body!==undefined)headers['Content-Type']='application/json';let payload=body===undefined?undefined:JSON.stringify(body);if(body instanceof FormData){const multipart=new Request('https://postflow.test/api/'+path,{method,headers,body});headers['Content-Type']=multipart.headers.get('Content-Type');payload=await multipart.arrayBuffer();}const res=await mf.dispatchFetch('https://postflow.test/api/'+path,{method,headers,body:payload});const contentType=res.headers.get('Content-Type')||'';const out=contentType.includes('json')?await res.json():await res.arrayBuffer();assert.equal(res.status,expected,`${method} ${path}: ${JSON.stringify(out)}`);checks++;return out;}

try{
const database=await mf.getD1Database('DB');
for(const migration of readdirSync('drizzle').filter(x=>x.endsWith('.sql')).sort())for(const part of readFileSync('drizzle/'+migration,'utf8').split('--> statement-breakpoint').map(x=>x.trim()).filter(Boolean))await database.prepare(part).run();
await req('me');await req('me','GET',undefined,'nimrod');await req('me','GET',undefined,'other');await req('catalog');
const version=async()=> (await req('admin/pricing')).version;
const liveVersion=async()=> (await req('pricing-version','GET',undefined,null)).pricing_version;
const write=async(path,body,expected=200)=>req('admin/pricing/'+path,'POST',{version:await version(),...body},'owner',expected);
const create=async(name,price,cost)=> (await req('admin/websites','POST',{name,url:'https://'+name+'.example.com',category:'general',price_ils:price,cost_ils:cost,procurement_verified:true})).id;
const a=await create('export-a',3000,2000),b=await create('export-b',1000,500),c=await create('export-c',1999.5,900);
await write('tier',{id:'regular',name:'רגילים',discount_percent:10,acknowledge:true});await write('tier',{id:'vip',name:'VIP',discount_percent:15,acknowledge:true});
await write('membership',{user_id:'nimrod',tier_id:'vip'});
await write('overrides',{scope:'tier',owner_id:'vip',rows:[{website_id:b,price_ils:820}]});
await write('overrides',{scope:'user',owner_id:'nimrod',rows:[{website_id:a,price_ils:2500}]});
await req('admin/websites/'+c,'PATCH',{is_on_sale:true,sale_price_ils:1500});
const sheetOf=sites=>{const xml=strFromU8(unzipSync(catalogExportBytes(sites,k=>k))['xl/worksheets/sheet1.xml']);const rows=[...xml.matchAll(/<row r="(\d+)"[^>]*>(.*?)<\/row>/g)].map(m=>Object.fromEntries([...m[2].matchAll(/<c r="([A-Z])\d+"[^>]*?(?:\/>|>(.*?)<\/c>)/g)].map(c=>[c[1],(c[2]||'').replace(/<[^>]+>/g,'').replace(/&quot;/g,'"').replace(/&apos;/g,"'").replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&amp;/g,'&')])));return rows;};
const expected={nimrod:{[a]:[3000,2500],[b]:[1000,820],[c]:[1999.5,1500]},other:{[a]:[3000,2700],[b]:[1000,900],[c]:[1999.5,1500]}};
for(const user of ['nimrod','other']){
 const catalog=(await req('catalog','GET',undefined,user)).websites,rows=sheetOf(catalog);
 check(['שם האתר','כתובת האתר','תחום','DR','UR'].every((h,i)=>rows[0]['ABCDE'[i]]===h)&&rows[0].H==='הערות','column order: DR and UR before prices, notes last');check(rows[0].F.startsWith('מחיר מחירון')&&rows[0].G.startsWith('המחיר שלך אחרי הנחה'),'two price headers');
 check(rows.length===catalog.length+1,'one row per catalog site');
 catalog.forEach((site,i)=>{const row=rows[i+1];check(row.A===String(site.name).trim(),'row order follows the catalog');check(Number(row.F)===site.regular_price_cents/100,'list price = card strike-through price: '+site.name);check(Number(row.G)===site.price_cents/100,'customer price = card price: '+site.name);check(String(row.D||'')===String(site.dr>0?site.dr:'')&&String(row.E||'')===String(site.ur>0?site.ur:''),'DR and UR: '+site.name);check((row.H||'')===catalogExportNotes(site),'notes: '+site.name);});
 for(const [id,[list,mine]] of Object.entries(expected[user])){const i=catalog.findIndex(w=>w.id===id);check(Number(rows[i+1].F)===list&&Number(rows[i+1].G)===mine,user+' '+id+' expected '+list+' / '+mine+', got '+rows[i+1].F+' / '+rows[i+1].G);}
 for(const id of [a,b,c]){await req('cart','POST',{website_id:id,topic:'export-check'},user,201);}
 const cart=(await req('cart','GET',undefined,user)).items;
 for(const item of cart){const i=catalog.findIndex(w=>w.id===item.website_id);check(Number(rows[i+1].G)*100===item.publication_price,'export price = cart price for '+user);}
 await database.prepare('DELETE FROM cart WHERE user_id=?').bind(user).run();
}
console.log('CATALOG EXPORT PRICES PASSED:',checks,'checks');
}finally{await mf.dispose();}
