const {chromium,webkit,devices}=require('playwright');const fs=require('fs');const path=require('path');
const os=process.argv[2];const out=path.join('shots',os);fs.mkdirSync(out,{recursive:true});
const names=fs.readdirSync('emails').map(f=>f.replace('.html',''));
const url=n=>'file://'+path.resolve('emails',n+'.html');
async function run(browser,label,ctxOpts){const ctx=await browser.newContext(ctxOpts);const p=await ctx.newPage();
 for(const n of names){await p.goto(url(n));await p.evaluate(()=>document.fonts.ready);await p.waitForTimeout(500);
  const fam=await p.evaluate(()=>{const e=document.querySelector('h1,td');return getComputedStyle(e).fontFamily});
  await p.screenshot({path:path.join(out,`${label}-${n}.png`),fullPage:true});console.log(label,n,fam);}
 await ctx.close();}
(async()=>{
 if(os==='windows'){const b=await chromium.launch({channel:'msedge'});await run(b,'desktop',{viewport:{width:900,height:800}});await b.close();}
 if(os==='mac'){const w=await webkit.launch();await run(w,'desktop-safari',{viewport:{width:900,height:800}});
  await run(w,'iphone',{...devices['iPhone 14']});await w.close();
  const c=await chromium.launch({channel:'chrome'});await run(c,'desktop-chrome',{viewport:{width:900,height:800}});await c.close();}
})().catch(e=>{console.error(e);process.exit(1)});
