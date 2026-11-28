'use client';
import type {ReactNode} from 'react';
import {useData} from '@/lib/client';
import {useEffect,useState} from 'react';
import {useTrafficBeacon} from './traffic-beacon';
import type {Ctx} from './workspace';
import WorkspaceHeader from './workspace-navigation';
import WorkspaceFooter from './workspace-footer';
import {Toaster} from 'sonner';
export default function KnowledgeShell({children,preview=false}:{children:ReactNode;preview?:boolean}){
 const {data,loading}=useData('me',0,!preview);
 // "תנועה באתר" (owner 28.11.2026): the guides are counted too, under their own address.
 const [path,setPath]=useState('');useEffect(()=>setPath(window.location.pathname.replace(/^\//,'')),[]);
 useTrafficBeacon(path,data?.user?.role,!preview&&!!path&&!loading);
const go=(page:string)=>window.location.assign('/'+page);
 const ctx:Ctx={user:data?.user||null,revision:0,refresh:()=>{},go,open:()=>{},run:fn=>fn(),catalog:[],adminMode:false};
 return <div className="knowledge-site workspace-page-shell premium-catalog-shell megalinks-azure-shell" dir="rtl"><a className="ml-skip-link" href="#knowledge-content">דילוג לתוכן הראשי</a><WorkspaceHeader ctx={ctx} view="knowledge" brand="MegaLinks" counts={data?.counts||{}}/>{children}<WorkspaceFooter go={go}/><Toaster dir="rtl" position="bottom-left" richColors containerAriaLabel="התראות"/></div>;
}
