// Security regression (review 28.11.2026). Article HTML reaches the database three ways: the editor (HTML), the plain
// text form (text + the brief's links) and the AI draft (model HTML + the brief's links). Whatever goes in, what is
// stored holds only the allowed tags, with attributes the cleaner wrote itself. Every case below produced a live
// attribute such as onerror or onload before the fix.
// The outputs are checked twice: with the cleaner's own parser (workerd), and with a real browser parser (Chrome's
// DOMParser, when Chrome is installed), because a cleaner and a browser that read the same HTML differently is exactly
// how such a hole opens.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {realpathSync,existsSync,mkdtempSync,rmSync} from 'node:fs';
import {spawn} from 'node:child_process';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
const require=createRequire(realpathSync('node_modules/wrangler')+'/package.json'),{Miniflare}=require('miniflare'),{build}=require('esbuild');
const bundle=await build({stdin:{contents:`
import {aiArticleHtml} from './lib/ai-article-content';
import {sanitizeRichHtml} from './lib/rich-content';
import {contentHtml} from './lib/integrations';
async function audit(html){const seen=[];await new HTMLRewriter().on('*',{element(el){seen.push(el.tagName+'['+[...el.attributes].map(a=>a[0]).join(',')+']');}}).transform(new Response(html)).text();return seen;}
export default{async fetch(r){const b=await r.json();
 // "plain" is the save route's own order: text to HTML with the brief's links, then the cleaner.
 const html=b.kind==='ai'?await aiArticleHtml(b.content,b.brief||{}):await sanitizeRichHtml(b.kind==='plain'?contentHtml(b.content,b.brief||{}):b.content);
 return Response.json({html,elements:await audit(html),again:await sanitizeRichHtml(html)});}}`,resolveDir:process.cwd()},bundle:true,platform:'browser',format:'esm',write:false,external:['cloudflare:workers']});
const mf=new Miniflare({modules:true,script:bundle.outputFiles[0].text,compatibilityDate:'2026-05-15',compatibilityFlags:['nodejs_compat']});
const run=async(kind,content,brief)=>(await mf.dispatchFetch('https://test.example',{method:'POST',body:JSON.stringify({kind,content,brief})})).json();

const TAGS=new Set(['p','br','div','span','strong','b','em','i','u','s','h1','h2','h3','h4','h5','h6','ul','ol','li','blockquote','a','figure','figcaption','img','table','thead','tbody','tr','th','td']);
const ATTRS={a:['href','rel'],img:['src','data-credit','alt'],figure:['contenteditable']},ANYWHERE=['style','align'];
let checks=0;const outputs=[];
function allowed(name,elements){
 for(const item of elements){const [,tag,list]=/^([^\[]*)\[(.*)\]$/s.exec(item);
  assert(TAGS.has(tag),name+': tag '+tag+' in '+elements.join(' '));
  for(const attr of list?list.split(','):[])assert((ATTRS[tag]||[]).includes(attr)||ANYWHERE.includes(attr),name+': attribute '+attr+' on '+tag);checks++;}
}
async function safe(name,kind,content,brief){
 const r=await run(kind,content,brief);
 allowed(name,r.elements);
 assert(!/<!--|<!\[|<\?/.test(r.html),name+': a comment stayed: '+r.html);
 assert.equal(r.again,r.html,name+': cleaning the stored content again changes it');
 outputs.push({name,html:r.html});checks+=3;return r;
}
const img='<img src="/api/files/abc" data-credit="x" alt=';
const evil={anchor:'KEY',target_url:'https://example.com/onload=alert(document.domain)//',anchor_2:'body',target_url_2:'https://ok.example/'};
const evilLink='<a href="https://example.com/onload=alert(document.domain)//" rel="noopener noreferrer">KEY</a>';
try{
 // 1. AI draft: a "<p>" or a ">" kept inside an image's alt was read as a paragraph or a tag end, and the link went
 //    inside the attribute. The link now lands in the paragraph's text and the image keeps its three attributes.
 for(const [name,content] of [['<p> inside alt',img+'"<p>KEY</p>"><p>body text</p>'],['> inside alt','<p>x '+img+'"a > KEY"> and body</p>'],['alt in single quotes',"<p>body</p><img src='/api/files/abc' data-credit='x' alt='\"><p>KEY</p>'>"]]){
  const r=await safe('ai, '+name,'ai',content,evil);
  assert.equal(r.elements.filter(x=>x==='img[src,data-credit,alt]').length,1,name+': '+r.html);assert.equal(r.elements.filter(x=>x==='a[href,rel]').length,2,name+': '+r.html);
  assert(r.html.includes(evilLink)&&r.html.includes('<a href="https://ok.example/" rel="noopener noreferrer">body</a>'),name+': '+r.html);checks+=3;
 }
 {const r=await safe('ai, woven beside an alt that holds a paragraph','ai',img+'"<p>zzz</p>"><p>other</p>',{anchor:'NOTTHERE',target_url:'https://example.com/onload=alert(1)//'});
  assert(r.html.endsWith('<p>other למידע נוסף: <a href="https://example.com/onload=alert(1)//" rel="noopener noreferrer">NOTTHERE</a>.</p>'),r.html);checks++;}
 // 2. AI draft: an unfinished tag at the end was completed by the link appended after it.
 {const tail='<img src="/api/files/abc" onerror=alert(1) x="';
  let r=await safe('ai, unfinished tag and no paragraph','ai','<div>x</div>'+tail,{anchor:'KEY',target_url:'https://example.com/'});
  assert.equal(r.html,'<div>x</div><p><a href="https://example.com/" rel="noopener noreferrer">KEY</a></p>');
  r=await safe('ai, unfinished tag after a paragraph','ai','<p>KEY body</p>'+tail,{anchor:'KEY',target_url:'https://example.com/'});
  assert.equal(r.html,'<p><a href="https://example.com/" rel="noopener noreferrer">KEY</a> body</p>');checks+=2;}
 // 3. A link the customer ordered is never lost, also when the paragraphs are not closed.
 for(const content of ['<p>פתיחה<p>המשך בלי סגירה','<div><p>בתוך תיבה</div>','<p>רק פסקה אחת']){
  const r=await safe('ai, open paragraphs: '+content,'ai',content,{anchor:'ביטוי שלא נכתב',target_url:'https://shop.example/a',anchor_2:'בלי',target_url_2:'https://shop.example/b'});
  assert.equal(r.elements.filter(x=>x==='a[href,rel]').length,2,r.html);assert(r.html.includes('href="https://shop.example/a"')&&r.html.includes('href="https://shop.example/b"'),r.html);checks+=2;
 }
 // 4. The link goes into text only: not into a phrase that is already a link, and a piece of text is never read twice.
 {const r=await safe('ai, same phrase twice','ai','<p>מגה לינקס בפתיחה</p><p>ועוד <strong>מגה לינקס</strong> בהמשך</p><p>סיום</p>',{anchor:'מגה לינקס',target_url:'https://a.example/',anchor_2:'מגה לינקס',target_url_2:'https://b.example/'});
  assert.equal(r.html,'<p><a href="https://a.example/" rel="noopener noreferrer">מגה לינקס</a> בפתיחה</p><p>ועוד <strong><a href="https://b.example/" rel="noopener noreferrer">מגה לינקס</a></strong> בהמשך</p><p>סיום</p>');checks++;}
 {const r=await safe('ai, phrase with & and <','ai','<p>על Tom &amp; Jerry &lt;3 כאן</p>',{anchor:'Tom & Jerry <3',target_url:'https://a.example/?a=1&b=2'});
  assert.equal(r.html,'<p>על <a href="https://a.example/?a=1&amp;b=2" rel="noopener noreferrer">Tom &amp; Jerry &lt;3</a> כאן</p>');checks++;}

 // 5. Plain text form: the second phrase was replaced inside the first link's address, or on a tag name.
 {let r=await safe('plain, second phrase is in the first address','plain','x',{anchor:'first',target_url:'https://attacker.example/KEY',anchor_2:'KEY',target_url_2:'https://attacker.example/autofocus/onfocus=alert(1)//'});
  assert.equal(r.html,'<p>x</p><p><a href="https://attacker.example/KEY" rel="noopener noreferrer">first</a></p><p><a href="https://attacker.example/autofocus/onfocus=alert(1)//" rel="noopener noreferrer">KEY</a></p>');
  r=await safe('plain, phrase is a tag name','plain','some p text',{anchor:'p',target_url:'https://example.com/a'});
  assert.equal(r.html,'<p>some <a href="https://example.com/a" rel="noopener noreferrer">p</a> text</p>');
  r=await safe('plain, phrase is an attribute name','plain','x',{anchor:'first',target_url:'https://example.com/a',anchor_2:'href',target_url_2:'https://example.com/onmouseover=alert(1)//'});
  assert.deepEqual(r.elements,['p[]','p[]','a[href,rel]','p[]','a[href,rel]']);
  r=await safe('plain, markup typed as text','plain','<img src=x onerror=alert(1)> מגה לינקס\n\nשורה שנייה',{anchor:'מגה לינקס',target_url:'https://example.com/a'});
  assert.equal(r.html,'<p>&lt;img src=x onerror=alert(1)&gt; <a href="https://example.com/a" rel="noopener noreferrer">מגה לינקס</a></p><p>שורה שנייה</p>');checks+=4;}

 // 6. The cleaner itself (the editor's save). Elements whose content the parser reads as text let a tag through.
 for(const wrap of ['textarea','title','xmp','noembed','noframes','noscript','plaintext','style','script','iframe']){
  const r=await safe('wrapper '+wrap,'san','<p>a</p><'+wrap+'><img src=x onerror=alert(1)></'+wrap+'>');assert.equal(r.html,'<p>a</p>');checks++;}
 for(const [name,content,expected] of [
  ['nested wrappers','<xmp><textarea><img src=x onerror=alert(1)></textarea></xmp><p>a</p>','<p>a</p>'],
  ['text joined after an unknown tag','<p>a</p><<x>img src=x onerror=alert(1)>','<p>a</p>&lt;img src=x onerror=alert(1)>'],
  ['text joined after a comment','<p>a</p><<!---->img src=x onerror=alert(1)>','<p>a</p>&lt;img src=x onerror=alert(1)>'],
  ['text joined after a removed element','<p>a</p><<script></script>img src=x onerror=alert(1)>','<p>a</p>&lt;img src=x onerror=alert(1)>'],
  ['comments','<p>a<!-- <img src=x onerror=alert(1)> --></p><!--><img src=x onerror=alert(2)>--><?x <b>?><p>b</p>','<p>a</p>-->?><p>b</p>'],
  ['unfinished tag','<p>a</p><img src="/api/files/abc" onerror=alert(1) x="','<p>a</p>'],
  ['unfinished tag with < in it','<p>a</p><img alt="<b>" onerror=alert(1) x="<i>','<p>a</p>'],
  ['unfinished comment','<p>a</p><!-- <img src=x onerror=alert(1)>','<p>a</p>'],
  ['unfinished wrapper','<p>a</p><textarea><img src=x onerror=alert(1)>','<p>a</p>'],
  ['unfinished end tag','<p>a</p></p x="','<p>a</p>'],
  ['a guessed end marker does not help','<p>a</p><x-end-00000000-0000-0000-0000-000000000000><img src="/api/files/abc" onerror=alert(1) x="','<p>a</p>'],
  ['event and unknown attributes','<p onclick="alert(1)" class="x" id=y>a</p><a href="javascript:alert(1)">b</a><a href="https://ok.example/?a=1&amp;b=2" target=_blank onmouseover=alert(1)>c</a>','<p>a</p><a>b</a><a href="https://ok.example/?a=1&amp;b=2" rel="noopener noreferrer">c</a>'],
  ['text keeps its meaning','<p>5 < 10 &amp; 3 > 2</p>','<p>5 &lt; 10 &amp; 3 > 2</p>'],
 ]){const r=await safe(name,'san',content);assert.equal(r.html,expected,name);checks++;}
 // Too many "<" inside an unfinished tag to cut one by one: stored as plain text, with no markup at all.
 {const r=await safe('unfinished tag that cannot be cut','san','<p>a</p><img x="'+'<'.repeat(12));assert.deepEqual(r.elements,[]);assert(!r.html.includes('<'),r.html);checks+=2;}
 // Attribute text is stored with "<" and ">" as entities, and the length limit gives the same result every time.
 {let r=await safe('attribute text','san','<p>'+img+'"<p>KEY</p> &lt;i&gt; &quot;q&quot;"></p>');
  assert.equal(r.html,'<p><img src="/api/files/abc" data-credit="x" alt="&lt;p&gt;KEY&lt;/p&gt; &lt;i&gt; &quot;q&quot;"></p>');
  r=await safe('long attribute text','san','<p><img src="/api/files/abc" data-credit="'+'z>'.repeat(200)+'" alt="'+'<'.repeat(400)+'"></p>');
  const [,credit,alt]=/data-credit="([^"]*)" alt="([^"]*)"/.exec(r.html);
  assert(credit.length<=300&&alt.length<=300&&!/[<>]/.test(credit+alt)&&/^(?:&lt;)+$/.test(alt)&&/^(?:z&gt;)+z?$/.test(credit),r.html);checks+=2;}
 // What the editor really saves comes back exactly as it went in.
 {const real='<h2>כותרת משנה</h2><p style="text-align:right">טקסט <strong>מודגש</strong>, <em>נטוי</em> ו<a href="https://example.com/a?x=1&amp;y=2" rel="noopener noreferrer">קישור</a>.<br>שורה נוספת</p><figure contenteditable="false"><img src="/api/files/abc_DEF-1" data-credit="צילום: דנה" alt="תיאור התמונה"><figcaption>כיתוב</figcaption></figure><ul><li>פריט</li></ul><table><tbody><tr><td align="center">תא</td></tr></tbody></table>';
  let r=await safe('editor content','san',real);assert.equal(r.html,real);
  r=await safe('pasted Word styles','san','<!--StartFragment--><h1 style="font-size:28pt;color:#123ABC;text-align:right;background-image:url(https://evil.test)">כותרת Word</h1><p class="MsoNormal"><span style="font-family:Arial;font-size:14pt;color:#123ABC">טקסט מעוצב</span> <a href="https://example.com/services/one?a=1&amp;b=2#part">שירות ראשון</a></p><!--EndFragment-->');
  assert.equal(r.html,'<h1 style="font-size:28pt;color:#123ABC;text-align:right">כותרת Word</h1><p><span style="font-family:Arial;font-size:14pt;color:#123ABC">טקסט מעוצב</span> <a href="https://example.com/services/one?a=1&amp;b=2#part" rel="noopener noreferrer">שירות ראשון</a></p>');checks+=2;}

 // The same outputs in a real browser parser: alone, and with more HTML added before and after.
 const chrome=[process.env.CHROME_PATH,'C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Google/Chrome/Application/chrome.exe','/usr/bin/google-chrome','/usr/bin/chromium','/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find(p=>p&&existsSync(p));
 if(!chrome)console.log('Browser check skipped: Chrome not found (set CHROME_PATH).');
 else{
  const port=9400+Math.floor(Math.random()*400),profile=mkdtempSync(join(tmpdir(),'article-html-'));
  const proc=spawn(chrome,['--headless=new','--disable-gpu','--remote-debugging-port='+port,'--user-data-dir='+profile,'about:blank'],{stdio:'ignore'});
  try{
   let target;for(let i=0;i<60&&!target;i++){try{target=(await (await fetch('http://127.0.0.1:'+port+'/json')).json()).find(t=>t.type==='page');}catch{}if(!target)await new Promise(r=>setTimeout(r,250));}
   assert(target,'Chrome did not start');
   const ws=new WebSocket(target.webSocketDebuggerUrl);await new Promise((ok,fail)=>{ws.onopen=ok;ws.onerror=fail;});
   const inBrowser=list=>list.map(({name,html})=>{
    const read=text=>[...new DOMParser().parseFromString(text,'text/html').querySelectorAll('*')].map(e=>e.localName+'['+e.getAttributeNames().join(',')+']').filter(x=>!/^(html|head|body)\[\]$/.test(x));
    return {name,alone:read(html),wrapped:read('<div>'+html+'</div><p><a href="https://after.example/">after</a></p>').slice(1,-2)};});
   const result=await new Promise((ok,fail)=>{ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id===1)m.result?.result?.value?ok(m.result.result.value):fail(new Error(JSON.stringify(m).slice(0,400)));};ws.send(JSON.stringify({id:1,method:'Runtime.evaluate',params:{expression:'('+inBrowser+')('+JSON.stringify(outputs)+')',returnByValue:true}}));});
   ws.close();assert.equal(result.length,outputs.length);
   for(const r of result){allowed('browser, '+r.name,r.alone);allowed('browser with more HTML around, '+r.name,r.wrapped);assert.deepEqual(r.wrapped,r.alone,'more HTML around changes what the browser reads: '+r.name);checks++;}
   console.log('Browser check:',result.length,'outputs read by Chrome.');
  }finally{proc.kill();await new Promise(r=>setTimeout(r,300));try{rmSync(profile,{recursive:true,force:true});}catch{}}
 }
 console.log('ARTICLE HTML SAFETY PASSED:',checks,'checks');
}finally{await mf.dispose();}
