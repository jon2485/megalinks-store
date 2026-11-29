import {PDFDocument,PDFName,PDFString,rgb} from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';
import createBidi from 'bidi-js';
import type {Row} from './shared';
// The price quote as a PDF (owner 27.11.2026, design A 29.11.2026): the same content as the quote e-mail, from the customer's view only
// (customerQuote), so it carries no cost, profit or supplier. The site addresses and the button are real links.
const ils=(cents:number)=>'₪'+(Math.round(cents)/100).toLocaleString('he-IL',{maximumFractionDigits:2});
const dateTime=(iso:string)=>new Intl.DateTimeFormat('he-IL',{timeZone:'Asia/Jerusalem',day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'}).format(new Date(iso)).replace(', ',' בשעה ');
const bare=(url:string)=>String(url).replace(/^https?:\/\/(www\.)?/,'').replace(/\/$/,'');
// Design A (owner approved 29.11.2026), the same look as the e-mail: white header with the dark logo under a teal-blue
// strip, the price in a navy card, a blue button, the sites in two-column rows, the brand font Heebo (static regular
// and extra-bold cuts made from public/brand/heebo-variable.ttf, OFL).
export async function makePriceQuotePdf(v:Row,name:string,link:string,fontBytes:Uint8Array,logoBytes:Uint8Array,boldBytes?:Uint8Array){
 const pdf=await PDFDocument.create(),bidi=createBidi();
 const hex=(h:string)=>rgb(parseInt(h.slice(1,3),16)/255,parseInt(h.slice(3,5),16)/255,parseInt(h.slice(5,7),16)/255);
 const navy=hex('#071f4b'),copy=hex('#425574'),muted=hex('#6a7d92'),line=hex('#e3edf4'),blue=hex('#0579d7'),strikeC=hex('#8a98a8'),green=hex('#0f8a4a'),white=rgb(1,1,1),ice=hex('#d4eaf4'),amber=hex('#ffd28a'),teal=hex('#16c7d4'),tealInk=hex('#04283a'),numBg=hex('#e8f8fb'),numInk=hex('#007f8c'),pale=hex('#f5fbff'),paleLine=hex('#cfe5ef'),pillBg=hex('#eff7fd'),pillInk=hex('#075b9b');
 pdf.registerFontkit({create:(bytes:any)=>{const f=(fontkit as any).create(bytes),layout=f.layout.bind(f);f.layout=(s:string,features:any)=>layout(s,features,undefined,undefined,'ltr');return f;}} as any);
 const regular=await pdf.embedFont(fontBytes,{subset:true}),bold=boldBytes?await pdf.embedFont(boldBytes,{subset:true}):regular,logo=await pdf.embedPng(logoBytes);
 const W=595,H=842,R=547,L=48;let page:any,y=0;
 const shape=(s:string)=>bidi.getReorderedString(s,bidi.getEmbeddingLevels(s,/[֐-׿]/.test(s)?'rtl':'ltr'));
 const width=(s:string,size:number,b=false)=>(b?bold:regular).widthOfTextAtSize(shape(s),size);
 // Text whose right edge (or left edge, with align 'left') sits at x; top is the baseline measured from the top of the page.
 const text=(s:string,x:number,top:number,size=11,color=navy,align:'right'|'left'|'center'='right',b=false)=>{const font=b?bold:regular,value=shape(String(s)),w=font.widthOfTextAtSize(value,size);const left=align==='right'?x-w:align==='center'?x-w/2:x;page.drawText(value,{x:left,y:H-top,size,font,color});return {left,w};};
 const strike=(t:{left:number;w:number},top:number,size:number,color=strikeC)=>page.drawLine({start:{x:t.left,y:H-top+size*.3},end:{x:t.left+t.w,y:H-top+size*.3},thickness:.8,color});
 const fit=(s:string,max:number,size:number,b=false)=>{let out=String(s);while(out.length>3&&width(out,size,b)>max)out=out.slice(0,-2);return out===String(s)?out:out.trimEnd()+'…';};
 const box=(x:number,top:number,w:number,h:number,r:number,color:any,border?:any)=>page.drawSvgPath(`M${x+r},${top} H${x+w-r} Q${x+w},${top} ${x+w},${top+r} V${top+h-r} Q${x+w},${top+h} ${x+w-r},${top+h} H${x+r} Q${x},${top+h} ${x},${top+h-r} V${top+r} Q${x},${top} ${x+r},${top} Z`,{x:0,y:H,color,...(border?{borderColor:border,borderWidth:.8}:{})});
 const linkAt=(x:number,top:number,w:number,h:number,url:string)=>{const ref=pdf.context.register(pdf.context.obj({Type:'Annot',Subtype:'Link',Rect:[x,H-top-h,x+w,H-top],Border:[0,0,0],A:{Type:'Action',S:'URI',URI:PDFString.of(url)}}));const annots=page.node.lookup(PDFName.of('Annots'));if(annots)annots.push(ref);else page.node.set(PDFName.of('Annots'),pdf.context.obj([ref]));};
 const pill=(v.revised?'הצעה מתוקנת מס׳ ':'הצעה מס׳ ')+v.number;
 const newPage=()=>{page=pdf.addPage([W,H]);
  // the strip: blue on the left to teal on the right, as in the e-mail
  const a=[.357,.486,.941],b=[.086,.78,.831];for(let i=0;i<60;i++){const t=i/59;page.drawRectangle({x:i*W/60,y:H-6,width:W/60+.5,height:6,color:rgb(a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t)});}
  const lw=150,lh=lw*logo.height/logo.width;page.drawImage(logo,{x:R-lw,y:H-26-lh,width:lw,height:lh});
  const pw=width(pill,10.5,true)+26;box(L,30,pw,24,12,pillBg,paleLine);text(pill,L+pw/2,46,10.5,pillInk,'center',true);
  page.drawLine({start:{x:0,y:H-78},end:{x:W,y:H-78},thickness:.8,color:line});y=112;};
 newPage();
 text((v.revised?'הצעת מחיר מתוקנת':'הצעת מחיר')+(v.domain?' לאתר '+v.domain:''),R,y,22,navy,'right',true);y+=26;
 text('שלום '+(name||'')+', '+(v.revised?'מצורפת ההצעה המתוקנת, לבקשתך. ההצעה הקודמת אינה תקפה עוד.':'זו ההצעה שהכנו עבורך.'),R,y,12.5,copy);y+=22;
 // the price card
 const discount=v.before_cents>v.total_cents,cardH=126+(discount?24:0)+(v.budget_ils?18:0),cardTop=y;box(L,cardTop,R-L,cardH,14,navy);
 const ci=R-20;let cy=cardTop+26;text((v.count>1?'המחיר שלך לכל '+v.count+' האתרים':'המחיר שלך')+' (לפני מע״מ)',ci,cy,11,ice);cy+=36;
 text(ils(v.total_cents),ci,cy,31,white,'right',true);cy+=26;
 if(discount){const lab=text('במקום',ci,cy,11.5,ice);const old=text(ils(v.before_cents),lab.left-5,cy,11.5,ice);strike(old,cy,11.5,ice);
  const chip='חוסכים '+ils(v.saving_cents)+(v.percent_off?' · '+v.percent_off+'%':''),cw=width(chip,11,true)+16,cr=old.left-10;box(cr-cw,cy-14,cw,20,6,teal);text(chip,cr-cw/2,cy,11,tealInk,'center',true);cy+=24;}
 if(v.budget_ils){const t=text('תקציב:',ci,cy,11,ice);text(ils(v.budget_ils*100),t.left-5,cy,11,white,'right',true);cy+=18;}
 page.drawLine({start:{x:L+20,y:H-cy+4},end:{x:R-20,y:H-cy+4},thickness:.6,color:hex('#2a4d70')});cy+=18;
 {const t=text('בתוקף עד',ci,cy,11,ice);text(dateTime(v.expires),t.left-5,cy,11,amber,'right',true);}
 y=cardTop+cardH+16;
 // the button into the system
 const bh=40;box(L,y,R-L,bh,11,blue);text('אישור ההצעה והוספה לסל',W/2,y+25.5,14,white,'center',true);linkAt(L,y,R-L,bh,link);y+=bh+16;
 text('האתרים ייכנסו לסל במחירי ההצעה',W/2,y,10,muted,'center');y+=30;
 // the sites
 const heading=()=>{text('האתרים בהצעה',R,y,14,navy,'right',true);text(v.count===1?'אתר אחד':v.count+' אתרים',L,y,10.5,muted,'left');page.drawLine({start:{x:L,y:H-y-7},end:{x:R,y:H-y-7},thickness:1.5,color:navy});y+=7;};
 heading();const rowH=46;
 (v.items as Row[]).forEach((item,i)=>{
  if(y+rowH>H-60){newPage();heading();}
  const top=y;page.drawCircle({x:R-11,y:H-top-20,size:11,color:numBg});text(String(i+1),R-11,top+24,10,numInk,'center',true);
  text(fit(item.name,260,12.5,true),R-30,top+19,12.5,navy,'right',true);
  if(item.url){const u=text(fit(bare(item.url),240,10),R-30,top+35,10,blue);if(/^https?:\/\//i.test(item.url))linkAt(u.left,top+24,u.w,14,item.url);}
  text(ils(item.price_cents),L,top+20,13.5,navy,'left',true);
  if(item.before_cents>item.price_cents){let x=L;if(item.percent_off>0){const p=text('-'+item.percent_off+'%',x,top+35,10,green,'left',true);x=p.left+p.w+6;}const b=text(ils(item.before_cents),x,top+35,10,strikeC,'left');strike(b,top+35,10);}
  y+=rowH;if(i<v.items.length-1)page.drawLine({start:{x:L,y:H-y},end:{x:R,y:H-y},thickness:.7,color:line});
 });
 if(y+130>H-50){newPage();}
 y+=8;box(L,y,R-L,38,9,pale,paleLine);text('סה״כ לפני מע״מ',R-16,y+24,12,copy,'right',true);
 {const t=text(ils(v.total_cents),L+16,y+25,15,navy,'left',true);if(discount){const b=text(ils(v.before_cents),t.left+t.w+8,y+24,10.5,strikeC,'left');strike(b,y+24,10.5);}}
 y+=62;
 for(const s of ['המחירים לפני מע״מ.','הכפתור מעביר למערכת מגה לינקס ומוסיף את האתרים לסל במחירי ההצעה.','המחירים המיוחדים חלים על ההצעה כולה: הסרת אתר מהסל מחזירה את שאר האתרים למחיר הרגיל.','אחרי '+dateTime(v.expires)+' המחירים המיוחדים לא יחולו.']){text('• '+s,R,y,9.5,muted);y+=15;}
 pdf.getPages().forEach((p,i)=>{page=p;page.drawRectangle({x:0,y:0,width:W,height:34,color:hex('#f5f8fc')});page.drawLine({start:{x:0,y:34},end:{x:W,y:34},thickness:.6,color:line});text('מגה לינקס · בניית קישורים חיצוניים · כתיבת תוכן · כתבות יח״צ · עמוד '+(i+1)+' מתוך '+pdf.getPageCount(),W/2,H-14,8.5,muted,'center');});
 pdf.setTitle('MegaLinks price quote '+v.number);pdf.setAuthor('MegaLinks');return pdf.save();
}
