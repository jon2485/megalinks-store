// Unsplash next to Pixabay (owner 02.12.2026: "עוד מאגר שיעבוד במקביל אליו, עם תמונות איכותיות בחינם").
// API rules we follow (unsplash.com/documentation, API guidelines):
// - the Access Key goes in the Authorization header ("Client-ID <key>"), never to the browser;
// - previews in the picker load straight from images.unsplash.com (hotlinking, as Unsplash asks);
// - when someone picks a photo we call its download_location (Unsplash counts downloads that way);
// - credit: photographer and Unsplash, with links back carrying utm_source/utm_medium=referral.
// Searches are cached for 24 hours like Pixabay's, so a repeated search costs no request.
import {ApiError,externalFetch} from './server';
import {cacheGet,cachePut,cacheDrop} from './image-search';

export const UNSPLASH_API='https://api.unsplash.com';
const UTM='utm_source=megalinks&utm_medium=referral';
const withUtm=(href:string)=>{try{const u=new URL(href);u.searchParams.set('utm_source','megalinks');u.searchParams.set('utm_medium','referral');return u.href;}catch{return href;}};
export const unsplashImageHost=(href:string)=>{try{const u=new URL(href);return u.protocol==='https:'&&['images.unsplash.com','plus.unsplash.com'].includes(u.hostname);}catch{return false;}};
const validId=(id:string)=>/^[A-Za-z0-9_-]{4,40}$/.test(id);
const headers=(key:string)=>({Authorization:'Client-ID '+key,'Accept-Version':'v1'});

export type UnsplashPhoto={id:string;source:'unsplash';src:string;url:string;photographer:string;photographer_url:string;width?:number;height?:number;alt?:string};
type Stored={id:string;full:string;download_location:string;url:string;user:string;user_url:string};

async function unsplashFailure(res:Response):Promise<never>{
 const text=await res.text().catch(()=>'');
 console.warn('unsplash request failed',res.status,text.slice(0,200),'remaining='+(res.headers.get('X-Ratelimit-Remaining')??'?'));
 // Unsplash answers 403 "Rate Limit Exceeded" when the hourly limit is used up.
 const limited=res.status===429||(res.status===403&&/rate limit/i.test(text));
 throw new ApiError(limited?429:502,limited?'מאגר התמונות Unsplash עמוס כרגע. נסו שוב בעוד דקה.':'מאגר התמונות Unsplash אינו זמין כרגע.');
}

const toStored=(p:any):Stored=>({id:String(p.id),full:String(p.urls?.regular||p.urls?.full||''),download_location:String(p.links?.download_location||''),url:withUtm(String(p.links?.html||'https://unsplash.com/')),user:String(p.user?.name||p.user?.username||'Unsplash').slice(0,120),user_url:withUtm(String(p.user?.links?.html||'https://unsplash.com/'))});

export async function unsplashSearch(key:string,query:string):Promise<UnsplashPhoto[]>{
 const q=query.replace(/\s+/g,' ').trim().toLowerCase().slice(0,100);
 if(!q)return [];
 const cacheKey='unsplash:s1:'+q;
 const cached=await cacheGet(cacheKey);
 if(Array.isArray(cached))return cached;
 const res=await externalFetch(UNSPLASH_API+'/search/photos?'+new URLSearchParams({query:q,per_page:'18',orientation:'landscape',content_filter:'high'}).toString(),{headers:headers(key)});
 if(!res.ok)await unsplashFailure(res);
 const payload:any=await res.json().catch(()=>null);
 if(!payload||!Array.isArray(payload.results))throw new ApiError(502,'מאגר התמונות Unsplash אינו זמין כרגע.');
 const list=payload.results.filter((p:any)=>p&&validId(String(p.id))&&unsplashImageHost(String(p.urls?.small||''))&&unsplashImageHost(String(p.urls?.regular||'')));
 const photos:UnsplashPhoto[]=list.map((p:any)=>({id:String(p.id),source:'unsplash' as const,src:String(p.urls.small),url:withUtm(String(p.links?.html||'https://unsplash.com/')),photographer:String(p.user?.name||p.user?.username||'Unsplash').slice(0,120),photographer_url:withUtm(String(p.user?.links?.html||'https://unsplash.com/')),width:Number(p.width)||undefined,height:Number(p.height)||undefined,alt:String(p.alt_description||p.description||'').slice(0,200)}));
 await cachePut(cacheKey,photos);
 // Keep each result's download details so picking one needs no extra lookup.
 for(const p of list)await cachePut('unsplash:id:'+p.id,toStored(p));
 return photos;
}

export async function unsplashPhoto(key:string,id:string,fresh=false):Promise<{hit:Stored;cached:boolean}>{
 if(!validId(id))throw new ApiError(400,'תמונה לא תקינה');
 const cacheKey='unsplash:id:'+id;
 if(!fresh){const cached=await cacheGet(cacheKey);if(cached?.id===id)return {hit:cached,cached:true};}
 const res=await externalFetch(UNSPLASH_API+'/photos/'+encodeURIComponent(id),{headers:headers(key)});
 if(res.status===404)throw new ApiError(404,'התמונה לא נמצאה במאגר');
 if(!res.ok)await unsplashFailure(res);
 const hit=toStored(await res.json());
 await cachePut(cacheKey,hit);
 return {hit,cached:false};
}

// Unsplash's rule: tell it about each download. A failure here never stops the person's choice.
export async function unsplashTrackDownload(key:string,hit:Stored){
 try{const u=new URL(hit.download_location);if(u.origin!==UNSPLASH_API)return;await externalFetch(u.href,{headers:headers(key)});}catch{/* counted best effort */}
}

export async function unsplashKeyWorks(key:string){
 const res=await externalFetch(UNSPLASH_API+'/search/photos?query=test&per_page=1',{headers:headers(key)});
 return res.ok;
}
export {cacheDrop,UTM};
