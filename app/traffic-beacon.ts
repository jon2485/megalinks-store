'use client';
import {useEffect,useRef} from 'react';
import type {Row} from '@/lib/shared';

// "תנועה באתר" (owner 28.11.2026): the page counter of the app's own screens and of the guides. The homepage has its own
// copy as a plain script (lib/traffic-script.ts). What is stored: lib/traffic.ts.
/** Counts the page the visitor is on, and how long it stayed in view. Admins and admin screens are not counted. */
export function useTrafficBeacon(view:string,role:string|undefined,ready:boolean){
 const entry=useRef(true);
 useEffect(()=>{
  if(!ready||role==='admin'||view.startsWith('admin')||typeof window==='undefined')return;
  let id:number|null=null,shownMs=0,since=document.visibilityState==='visible'?Date.now():0,gone=false;
  const post=(body:Row)=>fetch('/api/track',{method:'POST',keepalive:true,headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}).then(r=>r.ok?r.json() as Promise<Row>:null).catch(()=>null as Row|null);
  const first=entry.current;entry.current=false;
  const params=new URLSearchParams(window.location.search);
  // Short enough for the gate's limit on a signed-out request, whatever the referring address is.
  void post({path:('/'+view).slice(0,900),entry:first,...(first?{referrer:document.referrer.slice(0,300),campaign:(params.get('utm_source')||params.get('utm_campaign')||'').slice(0,80)}:{})}).then((r:Row|null)=>{id=r?.id||null;if(gone)send();});
  const seconds=()=>Math.round((shownMs+(since?Date.now()-since:0))/1000);
  const send=()=>{if(id&&seconds()>0)void post({id,seconds:seconds()});};
  const visible=()=>{if(document.visibilityState==='visible'){since=Date.now();}else{if(since)shownMs+=Date.now()-since;since=0;send();}};
  document.addEventListener('visibilitychange',visible);window.addEventListener('pagehide',send);
  return()=>{gone=true;document.removeEventListener('visibilitychange',visible);window.removeEventListener('pagehide',send);send();};
 },[view,role,ready]);
}
