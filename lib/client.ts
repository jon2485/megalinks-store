'use client';
import { useEffect, useState } from 'react';
import {beginPendingRequest} from './loading-state';
export async function api(path: string, method = 'GET', body?: any, options?: {background?: boolean;signal?:AbortSignal}) {
    const finish = typeof window !== 'undefined' && !options?.background ? beginPendingRequest() : () => {};
    try {
        const res = await fetch('/api/' + path, { method, cache:'no-store', ...(options?.signal?{signal:options.signal}:{}), headers: body instanceof FormData ? undefined : { 'Content-Type': 'application/json' }, body: body === undefined ? undefined : body instanceof FormData ? body : JSON.stringify(body) });
        const data: any = await res.json().catch(() => ({ error: 'תשובת שרת לא תקינה' }));
        if (!res.ok) { const error=new Error(data.error || 'הפעולה נכשלה');Object.assign(error,{status:res.status,warnings:data.warnings,personal:data.personal});throw error; }
        return data;
    } finally { finish(); }
}
export function useData(path: string, revision = 0, enabled = true, pollMs=0) { const [data, setData] = useState<any>(null), [error, setError] = useState(''), [loading, setLoading] = useState(true); useEffect(() => { if (!enabled) {
    setLoading(false);
    return;
} let active = true; setLoading(true); setError(''); api(path).then(d => { if (active)
    setData(d); }).catch(e => { if (active)
    setError(e.message); }).finally(() => { if (active)
    setLoading(false); }); return () => { active = false; }; }, [path, revision, enabled]); useEffect(()=>{if(!enabled||!pollMs)return;let active=true,running=false;const poll=async()=>{if(running||document.hidden)return;running=true;try{const result=await api(path,'GET',undefined,{background:true});if(active){setData(result);setError('');}}catch(e){if(active)setError((e as Error).message);}finally{running=false;}};const interval=setInterval(poll,pollMs);const visible=()=>{if(!document.hidden)void poll();};document.addEventListener('visibilitychange',visible);return()=>{active=false;clearInterval(interval);document.removeEventListener('visibilitychange',visible);};},[path,revision,enabled,pollMs]);return { data, error, loading, setData }; }
export function download(filename: string, contents: string, type = 'text/plain') { const blob = new Blob([contents], { type }), url = URL.createObjectURL(blob); const link = document.createElement('a'); link.href = url; link.download = filename; link.click(); setTimeout(() => URL.revokeObjectURL(url), 5000); }
export function csv(rows: any[], keys: string[]) { const cell = (x: any) => { let v = String(x ?? ''); if (/^[=+@-]/.test(v))
    v = "'" + v; return '"' + v.replaceAll('"', '""') + '"'; }; return '\uFEFF' + [keys, ...rows.map(r => keys.map(k => r[k]))].map(row => row.map(cell).join(',')).join('\r\n'); }
export function decodeHtml(html: string) { if (typeof document === 'undefined')
    return html; const doc = new DOMParser().parseFromString(html.replace(/<\/p>/g, '</p>\n\n').replace(/<br\s*\/?\s*>/g, '\n'), 'text/html'); return doc.body.textContent || ''; }

type PersonalUpdate={owner_id:string;website_id:string;price_ils:number};
async function confirmPricing(warnings:string[],message:string,personal:any[]=[]){return new Promise<{allow:boolean;updates:PersonalUpdate[]}>(resolve=>{const detail={warnings,personal,resolve:(allow:boolean,updates:PersonalUpdate[]=[])=>resolve({allow,updates}),handled:false};window.dispatchEvent(new CustomEvent('megalinks:pricing-warning',{detail}));if(!detail.handled)resolve({allow:window.confirm(message+'\n\nשמירה בכל זאת? פעולה זו עלולה ליצור מחיר הפסדי.'),updates:[]});});}
// Owner 01.12.2026: personal prices the owner chose to raise in the warning are saved right after the change that caused them.
async function applyPersonalUpdates(updates:PersonalUpdate[]){const byOwner=new Map<string,PersonalUpdate[]>();for(const u of updates)byOwner.set(u.owner_id,[...(byOwner.get(u.owner_id)||[]),u]);
 for(const [owner,rows] of byOwner){const {version}=await api('admin/pricing/'+encodeURIComponent(owner),'GET');await api('admin/pricing/overrides','POST',{scope:'user',owner_id:owner,version,acknowledge:true,rows:rows.map(r=>({website_id:r.website_id,price_ils:r.price_ils}))});}}
export async function pricingApi(path:string,method:string,body:any){try{return await api(path,method,body);}catch(e){if(!(e as any).warnings?.length)throw e;const choice=await confirmPricing((e as any).warnings,(e as Error).message,(e as any).personal||[]);if(!choice.allow)throw e;const result=await api(path,method,{...body,acknowledge:true});if(choice.updates.length)await applyPersonalUpdates(choice.updates);return result;}}
