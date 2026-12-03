'use client';
// Owner 03.12.2026: a visitor who is not signed in can fill the cart. The choices are kept in this browser
// (localStorage, sites and quantities only, nothing personal). Signing in is asked only on the way to payment,
// and right after it the choices move into the account's cart (app/workspace.tsx, mergeGuestCart).
import {useEffect,useState} from 'react';

// A package from "מבצעים וחבילות" is one item with bundle_id (website_id is then 'bundle:<id>'), always quantity 1.
export type GuestItem={website_id:string;bundle_id?:string;quantity:number;added:number};
const KEY='megalinks:guest-cart',EVENT='megalinks:guest-cart',MAX_ITEMS=60,MAX_QUANTITY=20;

const clean=(value:unknown):GuestItem[]=>{
 if(!Array.isArray(value))return [];
 const seen=new Set<string>(),out:GuestItem[]=[];
 for(const raw of value){
  const bundle=typeof raw?.bundle_id==='string'?raw.bundle_id.slice(0,80):'';
  const id=bundle?'bundle:'+bundle:typeof raw?.website_id==='string'?raw.website_id.slice(0,80):'';
  if(!id||seen.has(id))continue;seen.add(id);
  out.push({website_id:id,...(bundle?{bundle_id:bundle}:{}),quantity:bundle?1:Math.max(1,Math.min(MAX_QUANTITY,Math.floor(Number(raw.quantity)||1))),added:Number(raw.added)||Date.now()});
  if(out.length>=MAX_ITEMS)break;
 }
 return out;
};
export function readGuestCart():GuestItem[]{try{return clean(JSON.parse(localStorage.getItem(KEY)||'[]'));}catch{return [];}}
function write(items:GuestItem[]){try{if(items.length)localStorage.setItem(KEY,JSON.stringify(clean(items)));else localStorage.removeItem(KEY);}catch{}if(typeof window!=='undefined')window.dispatchEvent(new Event(EVENT));}
// A second add of the same site raises its quantity, like adding it again in the account's cart.
export function addGuestItem(websiteId:string){const items=readGuestCart(),hit=items.find(i=>i.website_id===websiteId);if(hit)hit.quantity=Math.min(MAX_QUANTITY,hit.quantity+1);else items.push({website_id:websiteId,quantity:1,added:Date.now()});write(items);}
export function addGuestBundle(bundleId:string){const items=readGuestCart();if(!items.some(i=>i.bundle_id===bundleId))items.push({website_id:'bundle:'+bundleId,bundle_id:bundleId,quantity:1,added:Date.now()});write(items);}
export function setGuestQuantity(websiteId:string,quantity:number){write(readGuestCart().map(i=>i.website_id===websiteId?{...i,quantity}:i));}
export function removeGuestItem(websiteId:string){write(readGuestCart().filter(i=>i.website_id!==websiteId));}
export const guestCartCount=(items:GuestItem[])=>items.reduce((sum,i)=>sum+i.quantity,0);
export function useGuestCart(){
 const [items,setItems]=useState<GuestItem[]>([]);
 useEffect(()=>{const read=()=>setItems(readGuestCart());read();const other=(e:StorageEvent)=>{if(e.key===KEY||e.key===null)read();};window.addEventListener(EVENT,read);window.addEventListener('storage',other);return()=>{window.removeEventListener(EVENT,read);window.removeEventListener('storage',other);};},[]);
 return items;
}
// Takes one item out before it is sent, so a second tab that signs in at the same moment does not send it again.
export function takeGuestItem(websiteId:string){const items=readGuestCart(),hit=items.find(i=>i.website_id===websiteId)||null;if(hit)write(items.filter(i=>i.website_id!==websiteId));return hit;}
export function returnGuestItem(item:GuestItem){const items=readGuestCart();if(!items.some(i=>i.website_id===item.website_id))write([...items,item]);}

// The catalog search and filters (owner 03.12.2026): kept for this tab, so leaving the catalog (to sign in, to the
// cart) and coming back shows the same search.
const CATALOG_KEY='megalinks:catalog-state';
export function readCatalogState():Record<string,unknown>{try{const v=JSON.parse(sessionStorage.getItem(CATALOG_KEY)||'{}');return v&&typeof v==='object'&&!Array.isArray(v)?v:{};}catch{return {};}}
export function saveCatalogState(state:Record<string,unknown>){try{sessionStorage.setItem(CATALOG_KEY,JSON.stringify(state));}catch{}}
