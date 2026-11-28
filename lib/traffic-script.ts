// "תנועה באתר" (owner 28.11.2026): the same counter as app/traffic-beacon.ts, as a plain script for pages that are served
// as a standalone document (the homepage). What is stored: lib/traffic.ts.
export const TRAFFIC_SCRIPT=`<script>(function(){
var id=null,shown=0,since=document.visibilityState==='visible'?Date.now():0,gone=false;
function post(b){return fetch('/api/track',{method:'POST',keepalive:true,headers:{'Content-Type':'application/json'},body:JSON.stringify(b)}).then(function(r){return r.ok?r.json():null}).catch(function(){return null})}
function secs(){return Math.round((shown+(since?Date.now()-since:0))/1000)}
function send(){if(id&&secs()>0)post({id:id,seconds:secs()})}
var q=new URLSearchParams(location.search);
post({path:location.pathname.slice(0,900),entry:true,referrer:document.referrer.slice(0,300),campaign:(q.get('utm_source')||q.get('utm_campaign')||'').slice(0,80)}).then(function(r){id=r&&r.id||null;if(gone)send()});
document.addEventListener('visibilitychange',function(){if(document.visibilityState==='visible'){since=Date.now()}else{if(since)shown+=Date.now()-since;since=0;send()}});
addEventListener('pagehide',function(){gone=true;send()});
})();</script>`;
