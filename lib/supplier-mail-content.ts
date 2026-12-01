import type {Row} from './shared';
import {displayPublicationDay} from './publication-date';
import {mailAttachedHtml,mailFileNameHtml,richLine,type MailFileLink} from './mail-template';
import {supplierIssueLinkHtml} from './supplier-issue-mail';
import {articleImageFilePrefix} from './article-file-name';
import {mailPage,mailHeading,mailDetails,mailNote,mailSection,mailNumbered,mailButton,mailParagraph,mailRaw,navy,muted as muted2,copy as muted,blue,soft,softLine,F} from './mail-design';

// Publication instructions belong in the message, never in the article attachment.
export function supplierPublicationFields(article:Row):[string,string][] {
    const data=typeof article.data==='string'?JSON.parse(article.data):article.data||article;
    return ([
        ['מועד הפרסום המבוקש',data.scheduled?displayPublicationDay(data.scheduled):''],
        ['תיאור קצר / תיאור מטא',data.meta_description],
        ['קישור בכתבה',[data.anchor,data.target_url].filter(Boolean).join(' · ')],
        ['קישור נוסף בכתבה',[data.anchor_2,data.target_url_2].filter(Boolean).join(' · ')],
        ['הערות לפרסום',data.client_notes],
        ['הנחיות המנהל לפרסום',data.admin_notes],
    ] as [string,unknown][]).filter(([,value])=>String(value||'').trim()).map(([label,value])=>[label,String(value).trim()]);
}
export type ArticleImage={id:string;n:number;label:string;credit:string;creditText?:string;creditUrl?:string;main?:boolean};
// Owner (23.11.2026): the main image is named as such in the e-mail: "תמונה מס׳ 1 - ראשית".
export const imageName=(img:{n:number;main?:boolean})=>'תמונה מס׳ '+img.n+(img.main?' - ראשית':'');
const decodeAttr=(v:string)=>v.replace(/&(#\d+|#x[\da-f]+|amp|lt|gt|quot|apos);/gi,(m,e:string)=>e[0]==='#'?String.fromCodePoint(e[1].toLowerCase()==='x'?parseInt(e.slice(2),16):Number(e.slice(1))):({amp:'&',lt:'<',gt:'>',quot:'"',apos:"'"} as Record<string,string>)[e.toLowerCase()]||m);
const attr=(tag:string,name:string)=>{const m=new RegExp('\\b'+name+'\\s*=\\s*(?:"([^"]*)"|\'([^\']*)\')','i').exec(tag);return m?decodeAttr(m[1]??m[2]??''):'';};
// The article's images in order: main, secondary, then the pictures inside the text; each id once, at most 20.
// n is the image's number everywhere: the attached file is image-<n>.<ext> and the credit says "קרדיט לתמונה מס׳ <n>".
export function articleImages(article:Row):ArticleImage[] {
    const d=typeof article.data==='string'?JSON.parse(article.data||'{}'):article.data||{},out:ArticleImage[]=[],seen=new Set<string>();
    const tidy=(v:unknown)=>String(v||'').replace(/\s+/g,' ').trim();
    const add=(id:unknown,label:string,credit:unknown,url?:unknown)=>{const v=String(id||'');if(v&&/^[\w-]{1,100}$/.test(v)&&!seen.has(v)&&out.length<20){seen.add(v);const n=out.length+1;
        const creditText=tidy(credit),creditUrl=/^https?:\/\/\S+$/i.test(tidy(url))?tidy(url):'';
        out.push({id:v,n,label:'תמונה מס׳ '+n+' ('+label+')',credit:[creditText,creditUrl].filter(Boolean).join(' · '),creditText,creditUrl,...(v===String(d.image_id||'')?{main:true}:{})});}};
    add(d.image_id,'הראשית',d.image_credit,d.image_credit_url);add(d.secondary_image_id,'נוספת',d.secondary_image_credit);
    for(const m of String(article.content||'').matchAll(/<img\b[^>]*>/gi)){const id=/^\/api\/files\/([\w-]{1,100})$/.exec(attr(m[0],'src'))?.[1];if(id)add(id,'מתוך הכתבה',attr(m[0],'data-credit'));}
    return out;
}
// Owner (22.11.2026): per image, in the order of the attachments: "קרדיט לתמונה מס׳ 1:" + the credit, and under it the
// exact name of the attached file, so the supplier can match them. An image too big to attach says it is in the Word file.
export function supplierImageCredits(article:Row,attachments:MailFileLink[]=[]){
    return articleImages(article).map(img=>{const file=attachments.find(f=>f.name.startsWith(articleImageFilePrefix(article,img.n)+'.')||f.name.startsWith('image-'+img.n+'.'));
        return {...img,file:file?.name||'',attached:!!file&&file.attached!==false,url:file?.url||''};});
}
const creditFileText=(c:ReturnType<typeof supplierImageCredits>[number])=>c.attached?'קובץ: '+c.file:c.file?'הקובץ '+c.file+' גדול מדי לצירוף: התמונה נמצאת בקובץ ה-Word'+(c.url?' ואפשר להוריד אותה כאן: '+c.url:''):'התמונה נמצאת בקובץ ה-Word';
export function supplierPublicationNotes(article:Row,attachments:MailFileLink[]=[]):string {
    const credits=supplierImageCredits(article,attachments);
    return [...supplierPublicationFields(article).map(([label,value])=>label+':\n'+value),...(credits.length?['קרדיטים לתמונות:\n'+credits.map(c=>'קרדיט ל'+imageName(c)+': '+((c.creditText??c.credit)||'לא צוין קרדיט')+(c.creditUrl?'\nקישור לתמונה: '+c.creditUrl:'')+'\n'+creditFileText(c)).join('\n')]:[])].join('\n\n');
}
// Owner decision (11.11.2026): the subject names the site and its package count (3/10); a site without a
// package gets the article's running number for that site in the current month.
export const israelMonth=(v:string)=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Jerusalem',year:'numeric',month:'2-digit'}).format(new Date(v));
export function supplierCounter(seq:number,total:number,monthNumber:number){
    if(total>0&&seq>0)return {counter:seq+'/'+total,label:'כתבה '+seq+' מתוך '+total+' בחבילה'};
    const n=Math.max(1,monthNumber);return {counter:String(n),label:'כתבה מס׳ '+n+' החודש'};
}
// Owner (23.11.2026): the subject is only "כתבה מס׳ X לאתר <name> (<domain>)"; X is the article's number for its supplier
// (supplierCounter's rule). Everything else stays in the body. The thread per article is kept by Message-ID/References.
export const siteDomain=(url:string)=>{try{return new URL(/^https?:\/\//i.test(url)?url:'https://'+url).hostname.replace(/^www\./i,'').toLowerCase();}catch{return '';}};
// Owner (23.11.2026): a new month or a new stock package never repeats an older article's subject.
// Monthly billing: the month is part of the subject ("כתבה מס׳ 3 לנובמבר 2026 לאתר ..."), since the number restarts every month.
// Stock: "כתבה מס׳ 3 מתוך 10 לאתר ..." The stock number is the site's running count of deliveries
// (supplier_dispatch_allocations, unique per site), so a new package continues it (11 מתוך 20) and does not restart.
// The one way it can repeat (a slot freed by a recall and given to another article) is caught in sendQueuedMail.
export const israelMonthName=(iso:string)=>new Intl.DateTimeFormat('he-IL',{timeZone:'Asia/Jerusalem',month:'long',year:'numeric'}).format(new Date(iso));
export const supplierEmailSubject=(site:string,siteUrl:string,n:number,count:{total?:number;sentAt?:string}={})=>{const domain=siteDomain(String(siteUrl||'').trim()),name=String(site||'').trim()||domain;
    const which=Number(count.total)>0?' מתוך '+Number(count.total):count.sentAt?' ל'+israelMonthName(count.sentAt):'';
    return ('כתבה מס׳ '+Math.max(1,Number(n)||1)+which+' לאתר '+name+(domain&&domain!==name.toLowerCase().replace(/^www\./,'')?' ('+domain+')':'')).replace(/\s+/g,' ').trim();};
const esc=(v:unknown)=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
// Owner decision (11.11.2026): everything the supplier needs arrives in the email (details + attached files);
// the link only opens a small page to send back the published address. Same clean white look as that page.
// update: the same article again after the customer's fixes (owner, 22.11.2026): an updated version that replaces the first.
export function supplierArticleEmailHtml(article:Row,websiteName:string,websiteUrl:string,counterLabel:string,link:string,origin:string,attachments:MailFileLink[],update=false){
    const ink=navy,faint=muted2;
    const credits=supplierImageCredits(article,attachments);
    const fileLine=(c:typeof credits[number])=>c.attached?`קובץ: <span dir="auto" style="unicode-bidi:isolate;font-weight:700;color:${ink}">${mailFileNameHtml(c.file)}</span>`:c.file?`<span dir="auto" style="unicode-bidi:isolate">${mailFileNameHtml(c.file)}</span> גדול מדי לצירוף, התמונה נמצאת בקובץ ה-Word${c.url?` · <a href="${esc(c.url)}" style="color:${blue};text-decoration:none;font-weight:700">הורדה</a>`:''}`:'התמונה נמצאת בקובץ ה-Word';
    // Owner (24.11.2026, "יותר מסודר בעין"): per image a small block: the image's name, the credit on its own line, then a short
    // link to the source page (no long address) and the attached file name.
    const sourceLink=(u:string)=>`<a href="${esc(u)}" style="color:${blue};text-decoration:none;font-weight:700">לעמוד התמונה</a>`;
    const creditBlocks=credits.map((c,i)=>`<div dir="rtl" style="margin-top:${i?'10px':'0'};padding:12px 16px;border:1px solid ${softLine};border-radius:14px;background:${soft};text-align:right;font-family:${F}"><div style="font-size:14px;color:${ink};font-weight:700;line-height:1.5">קרדיט ל${imageName(c)}:</div><div style="font-size:15px;color:${ink};line-height:1.6"><bdi>${(c.creditText??c.credit)?richLine(c.creditText??c.credit):`<span style="color:${faint}">לא צוין קרדיט</span>`}</bdi></div><div style="font-size:13px;color:${muted};line-height:1.7">${c.creditUrl?sourceLink(c.creditUrl)+' · ':''}${fileLine(c)}</div></div>`).join('');
    const files=mailAttachedHtml(attachments);
    // Design A (owner, 29.11.2026): what to publish (title, site, instructions), the credits and files, what to do, the button.
    const details:[string,string][]=[['כותרת הכתבה','<bdi>'+esc(article.title)+'</bdi>']];
    if(websiteUrl)details.push(['לפרסום באתר',`<a href="${esc(websiteUrl)}" dir="ltr" style="color:${blue};text-decoration:none;font-weight:700;unicode-bidi:isolate">${esc(websiteUrl.replace(/^https?:\/\//,'').replace(/\/$/,''))}</a>${websiteName?` <span style="color:${faint};font-weight:400">· ${esc(websiteName)}</span>`:''}`]);
    for(const [label,value] of supplierPublicationFields(article))details.push([label,'<bdi>'+richLine(value)+'</bdi>']);
    return mailPage({origin,title:update?'הנחיות מעודכנות לפרסום':'כתבה חדשה לפרסום',pill:counterLabel||websiteName,blocks:[
        mailHeading(update?'הנחיות מעודכנות לפרסום':'כתבה חדשה לפרסום',update?'הלקוח סיים את התיקונים. כל הפרטים המעודכנים כאן, וקובץ ה-Word החדש מצורף. אפשר לפרסם.':'כל הפרטים נמצאים כאן, וקובץ ה-Word של הכתבה מצורף למייל. אחרי שהכתבה עולה, שולחים לנו את הקישור בלחיצה אחת.'),
        update?mailNote('','<b>הגרסה הזו מחליפה את הקודמת.</b> אם שמרתם את הקובץ מהמייל הראשון, השתמשו רק בקובץ שמצורף כאן.','amber',20):'',
        mailDetails(details),
        credits.length?mailSection('קרדיטים לתמונות'):'',
        credits.length?mailRaw(creditBlocks,12):'',
        mailRaw(files,4),
        mailSection('מה עושים עכשיו'),
        mailNumbered([{main:'מפרסמים את הכתבה באתר'},{main:'לוחצים על הכפתור ומדביקים את הקישור'},{main:'אנחנו בודקים ומאשרים תוך כמה שניות'}]),
        mailButton('שליחת הקישור לכתבה שפורסמה',link,'',20),
        mailRaw(supplierIssueLinkHtml(link),0),
        mailParagraph('הקישור אישי לכתבה הזו ותקף 30 יום. אחרי שליחת קישור תקין הוא נסגר.',{center:true,small:true,top:14}),
    ]});
}

// The supplier's article went back to the customer for fixes (owner, 22.11.2026). Same look as the article e-mail;
// the supplier's link stays alive and shows a waiting page until the updated version arrives.
export function supplierHoldEmailHtml(article:Row,websiteName:string,counterLabel:string,link:string,origin:string){
    return mailPage({origin,title:'נא להמתין עם פרסום הכתבה',pill:'ממתינה לתיקונים',tone:'amber',blocks:[
        mailHeading('נא להמתין עם פרסום הכתבה','הכתבה חזרה ללקוח לתיקונים. כשהתיקונים יאושרו, נשלח לכם כאן הנחיות מעודכנות וקובץ חדש.'),
        mailDetails([[counterLabel||websiteName||'כותרת הכתבה','<bdi>'+esc(article.title)+'</bdi>']]),
        mailSection('מה עושים עכשיו'),
        mailNumbered([{main:'ממתינים עם פרסום הכתבה'},{main:'מחכים למייל עם ההנחיות המעודכנות'},{main:'מפרסמים ושולחים את הקישור כרגיל'}]),
        link?mailParagraph(`הקישור האישי שלכם לכתבה ממשיך לעבוד. <a href="${esc(link)}" style="color:${blue};text-decoration:none;font-weight:700">אפשר לבדוק בו את המצב</a>.`,{center:true,small:true,top:18}):'',
    ]});
}
