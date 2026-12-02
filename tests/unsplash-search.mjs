// Unsplash next to Pixabay (owner 02.12.2026). Every outgoing call goes to a local stub. Fictional data only.
import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {readFileSync,realpathSync,readdirSync} from 'node:fs';
import {createRequire} from 'node:module';
const require=createRequire(realpathSync('node_modules/wrangler')+'/package.json');
const {Miniflare}=require('miniflare');
const secret=randomBytes(32).toString('base64');
const JPEG=new Uint8Array([0xff,0xd8,0xff,0xe0,1,2,3,4,5,6,7,8,0xff,0xd9]);
const calls={pix:[],uns:[],track:[],img:[]};let unsBusy=false,pixBusy=false;
const uphoto=(id,q)=>({id,width:4000,height:2667,alt_description:q+' photo',urls:{small:'https://images.unsplash.com/photo-'+id+'?w=400',regular:'https://images.unsplash.com/photo-'+id+'?w=1080'},links:{html:'https://unsplash.com/photos/'+id,download_location:'https://api.unsplash.com/photos/'+id+'/download?ixid=x'},user:{name:'Photographer '+id,username:'p'+id,links:{html:'https://unsplash.com/@p'+id}}});
const phit=id=>({id,pageURL:'https://pixabay.com/photos/x-'+id+'/',previewURL:'https://cdn.pixabay.com/photo/x/'+id+'_150.jpg',webformatURL:'https://pixabay.com/get/w'+id+'_640.jpg',largeImageURL:'https://pixabay.com/get/large-'+id+'.jpg',user:'pixuser'});
const mf=new Miniflare({outboundService:async request=>{const url=new URL(request.url);
  if(url.hostname==='api.unsplash.com'){const auth=request.headers.get('authorization');if(auth!=='Client-ID uns-good')return Response.json({errors:['OAuth error: The access token is invalid']},{status:401});
   if(url.pathname==='/search/photos'){calls.uns.push(Object.fromEntries(url.searchParams));if(unsBusy)return new Response('Rate Limit Exceeded',{status:403});if(url.searchParams.get('query')==='test')return Response.json({results:[uphoto('Test1234','t')]});return Response.json({total:3,results:[uphoto('AbCd1234',url.searchParams.get('query')),uphoto('EfGh5678','x'),{id:'Bad0001',urls:{small:'https://evil.example/a.jpg',regular:'https://evil.example/b.jpg'}}]});}
   if(/^\/photos\/[A-Za-z0-9_-]+\/download$/.test(url.pathname)){calls.track.push(url.pathname);return Response.json({url:'x'});}
   if(/^\/photos\/[A-Za-z0-9_-]+$/.test(url.pathname)){const id=url.pathname.split('/')[2];return id==='Missing1'?new Response('nf',{status:404}):Response.json(uphoto(id,'single'));}}
  if(url.hostname==='images.unsplash.com'){calls.img.push(url.pathname);return new Response(JPEG,{headers:{'Content-Type':'image/jpeg','Content-Length':String(JPEG.length)}});}
  if(url.hostname==='pixabay.com'&&url.pathname==='/api/'){calls.pix.push(url.searchParams.get('q'));if(pixBusy)return new Response('Rate limit exceeded',{status:429,headers:{'X-RateLimit-Reset':'0.2'}});return Response.json({total:3,totalHits:3,hits:[phit(11),phit(12),phit(13)]});}
  return new Response('reachable',{status:200});},
 modules:[{type:'ESModule',path:'dist/server/index.js'},...readdirSync('dist/server',{recursive:true}).filter(p=>/\.(m?js)$/.test(p)&&p!=='index.js').map(p=>({type:'ESModule',path:'dist/server/'+p}))],compatibilityDate:'2026-05-15',compatibilityFlags:['nodejs_compat'],d1Databases:['DB'],r2Buckets:['BUCKET'],bindings:{SETTINGS_ENCRYPTION_KEY:secret,POSTFLOW_OWNER_EMAIL:'owner@example.test'},assets:{directory:'dist/client',binding:'ASSETS',routerConfig:{has_user_worker:true,invoke_user_worker_ahead_of_assets:true}},cf:false});
let checks=0;const check=(c,m)=>{assert(c,m);checks++;};
async function req(path,method='GET',body,user='owner',expected=200){const headers={};if(user){headers['oai-authenticated-user-id']=user;headers['oai-authenticated-user-email']=user+'@example.test';}if(body!==undefined)headers['Content-Type']='application/json';const res=await mf.dispatchFetch('https://postflow.test/api/'+path,{method,headers,body:body===undefined?undefined:JSON.stringify(body)});const text=await res.text();assert.equal(res.status,expected,path+' '+method+' → '+res.status+' '+text.slice(0,300));try{return JSON.parse(text);}catch{return text;}}
const search=(q,extra='',user='buyer',expected=200)=>req('image-search?query='+encodeURIComponent(q)+extra,'GET',undefined,user,expected);
try{
 const db=await mf.getD1Database('DB');for(const m of readdirSync('drizzle').filter(x=>x.endsWith('.sql')).sort())for(const part of readFileSync('drizzle/'+m,'utf8').split('--> statement-breakpoint').map(x=>x.trim()).filter(Boolean))await db.prepare(part).run();
 for(const u of ['owner','buyer'])await req('me','GET',undefined,u);
 // The connection: encrypted, never returned, tested.
 await req('admin/integration/unsplash','PATCH',{enabled:true,secret:'uns-bad',secret_storage:'encrypted_server'});
 let err=await req('admin/integration/unsplash/test','POST',{},'owner',502);check(/Unsplash/.test(JSON.stringify(err)),'a wrong key fails the test with an Unsplash message');
 await req('admin/integration/unsplash','PATCH',{enabled:true,secret:'uns-good',secret_storage:'encrypted_server'});
 await req('admin/integration/unsplash/test','POST',{});check(true,'the right key passes the test');
 const settings=await req('admin/settings');const c=settings.connections.unsplash;
 check(c&&c.enabled&&c.has_secret&&c.environment_key==='UNSPLASH_ACCESS_KEY','Unsplash row saved, env name shown');
 check(!JSON.stringify(settings).includes('uns-good'),'the key never comes back to the browser');
 // Unsplash alone.
 let r=await search('mountain lake');check(r.source==='unsplash'&&r.photos.length===2,'Unsplash alone: its photos, a foreign image host dropped');
 const first=r.photos[0];check(first.src.startsWith('https://images.unsplash.com/')&&/utm_source=megalinks/.test(first.photographer_url)&&first.photographer==='Photographer AbCd1234','preview hotlinked, photographer with UTM link');
 {const q=calls.uns.find(x=>x.query==='mountain lake');check(q.orientation==='landscape'&&q.content_filter==='high','landscape, safe content');}
 const before=calls.uns.length;r=await search('mountain lake');check(calls.uns.length===before,'the same search again comes from the 24h cache');
 // Both together: interleaved, Unsplash first.
 await req('admin/integration/pixabay','PATCH',{enabled:true,secret:'pix-good',secret_storage:'encrypted_server'});
 r=await search('city street');check(r.source==='mixed'&&r.photos.length===5&&r.photos[0].source==='unsplash'&&r.photos[1].source==='pixabay','both libraries: interleaved results');
 // One busy, the other still answers.
 pixBusy=true;r=await search('river bridge');check(r.photos.length===2&&r.photos.every(p=>p.source==='unsplash')&&r.source==='unsplash','Pixabay busy: Unsplash photos still come back');pixBusy=false;
 unsBusy=true;r=await search('forest path');check(r.photos.length===3&&r.source==='pixabay','Unsplash busy: Pixabay photos still come back');
 pixBusy=true;err=await search('desert dune','','buyer',429);check(/עמוס/.test(JSON.stringify(err)),'both busy: the calm "busy" message (client retries)');unsBusy=false;pixBusy=false;
 // Picking: copied into our storage, download tracked, credit.
 const pick=await req('image-import','POST',{photo_id:'AbCd1234',source:'unsplash'},'buyer');
 check(pick.id&&pick.credit==='צילום: Photographer AbCd1234 · מקור: Unsplash'&&/utm_source=megalinks/.test(pick.credit_url),'chosen photo saved with photographer and Unsplash credit');
 check(calls.track.includes('/photos/AbCd1234/download'),'Unsplash is told about the download');
 const file=await db.prepare('SELECT name,type FROM files WHERE id=?').bind(pick.id).first();check(file.name==='Unsplash-AbCd1234.jpg'&&file.type==='image/jpeg','file stored with an Unsplash name');
 await req('image-import','POST',{photo_id:'../etc',source:'unsplash'},'buyer',400);check(true,'a bad id is refused');
 await req('image-import','POST',{photo_id:'Missing1',source:'unsplash'},'buyer',404);check(true,'a missing photo: 404');
 check(!calls.img.some(p=>p.includes('evil')),'nothing fetched from a foreign host');
 console.log('UNSPLASH SEARCH PASSED:',checks,'checks: key private + test, Unsplash alone, cache, interleaved with Pixabay, one busy still works, both busy calm message, import with download tracking and credit, bad/missing ids. Local stubs only.');
}finally{await mf.dispose();}
