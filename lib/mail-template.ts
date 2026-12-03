// One clean right-to-left look for every outgoing email.
// Mail clients drop <html>, <head> and <body>, so the direction is set on every block
// and all styles are inline. Addresses, amounts and file names are isolated as
// left-to-right runs so they never reorder inside Hebrew lines.
// attached: false when the file was too big to attach and travels only as a download link.
import {mailPage,mailHeading,mailParagraph,mailDetails,mailNumbered,mailButton,mailRaw} from './mail-design';
export type MailFileLink={label:string;name:string;size:number;url:string;attached?:boolean;image?:boolean};
export const MAIL_FILES_MARK='<!--MAIL:FILES-->';
export const MAIL_FILE_DAYS=45;
const ink='#071f4b',faint='#6a7d92',line='#dcebf3',blue='#0579d7',soft='#f5fbff',softLine='#cfe5ef';
const font="Heebo,system-ui,-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,'Noto Sans Hebrew',Arial,Helvetica,sans-serif";
export const escapeHtml=(v:unknown)=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
const esc=escapeHtml;
// A Hebrew file name in a right-to-left mail shows "1.jpg" as "jpg.1": the last word with its extension is kept
// left-to-right on its own, so "כתבה 3F9A1C - תמונה 1.jpg" reads as written. Latin names stay as they were.
export function mailFileNameHtml(name:unknown){const n=String(name??'');if(!/[\u0590-\u05ff]/.test(n))return escapeHtml(n);
 // The tail after the last space ("1.jpg") goes left-to-right whole; when that word is Hebrew ("תמונות.docx"), only
 // the extension does.
 const sp=n.lastIndexOf(' '),dot=n.lastIndexOf('.'),tail=sp<0?-1:/[\u0590-\u05ff]/.test(n.slice(sp+1))?dot:sp+1;
 return tail<=0?escapeHtml(n):escapeHtml(n.slice(0,tail))+'<span dir="ltr" style="unicode-bidi:isolate">'+escapeHtml(n.slice(tail))+'</span>';}
const shortUrl=(url:string)=>{const s=url.replace(/^https?:\/\//,'').replace(/\/$/,'');return s.length>58?s.slice(0,55)+'...':s;};
// Text with its web addresses turned into links that keep their own direction.
export function richLine(text:string){
    return String(text).split(/(https?:\/\/[^\s<>"']+)/g).map((part,i)=>i%2?`<a href="${esc(part)}" dir="ltr" style="color:${blue};text-decoration:none;font-weight:700;unicode-bidi:isolate;overflow-wrap:anywhere">${esc(shortUrl(part))}</a>`:esc(part)).join('');
}
const fileKind=(name:string)=>(String(name).match(/\.([a-z0-9]{2,4})$/i)?.[1]||'FILE').toUpperCase();
const fileSize=(bytes:number)=>bytes>=1048576?(bytes/1048576).toFixed(1)+' MB':Math.max(1,Math.round(bytes/1024))+' KB';
// The files of the email, each with its own download button. Works in every mail client,
// also when the sending service does not pass attachments on.
export function mailFilesHtml(files:MailFileLink[]){
    if(!files.length)return '';
    const rows=files.map((f,i)=>{const top=i?`border-top:1px solid ${line};`:'';return `<tr><td width="50" style="padding:12px 0;${top}vertical-align:middle"><div style="width:40px;height:40px;line-height:40px;border-radius:10px;background:#e8f8fb;color:#007f8c;font-size:12px;font-weight:700;text-align:center">${esc(fileKind(f.name))}</div></td><td dir="rtl" style="padding:12px 8px;${top}text-align:right;vertical-align:middle"><div style="font-size:16px;font-weight:700;color:${ink};line-height:1.5">${esc(f.label)}</div><div style="font-size:13px;color:${faint};line-height:1.5"><span dir="auto" style="unicode-bidi:isolate">${mailFileNameHtml(f.name)}</span> · <span dir="ltr" style="unicode-bidi:isolate;white-space:nowrap">${fileSize(f.size)}</span></div></td><td style="padding:12px 0;${top}text-align:left;vertical-align:middle;width:90px">${f.url?`<a href="${esc(f.url)}" style="display:inline-block;padding:9px 16px;border-radius:10px;border:1px solid #9fd3ea;background:#ffffff;color:#075b9b;font-size:14px;font-weight:700;text-decoration:none;white-space:nowrap">הורדה</a>`:`<span style="font-size:13px;color:${faint};white-space:nowrap">מצורף</span>`}</td></tr>`;}).join('');
    const linked=files.some(f=>f.url);
    return `<div dir="rtl" style="margin-top:18px;padding:12px 18px 6px;border-radius:14px;border:1px solid ${softLine};background:${soft};text-align:right;font-family:${font}"><div style="font-size:14px;color:${faint};font-weight:700">${files.length===1?'הקובץ שלכם':'הקבצים שלכם'} (${files.length})</div><table role="presentation" dir="rtl" cellpadding="0" cellspacing="0" style="width:100%;border-collapse:collapse">${rows}</table><div style="padding:6px 0 8px;font-size:12px;color:${faint};line-height:1.6">${linked?`לחיצה על "הורדה" שומרת את הקובץ. הקישורים תקפים ${MAIL_FILE_DAYS} יום.`:'הקבצים מצורפים למייל הזה.'}</div></div>`;
}
// For a message whose files arrive as real attachments (the article sent to a supplier): a plain list of
// what is attached, without buttons, and one quiet line of direct addresses in case a file did not arrive.
export function mailAttachedHtml(all:MailFileLink[]){
    if(!all.length)return '';
    const files=all.filter(f=>f.attached!==false),left=all.filter(f=>f.attached===false&&f.url);
    // Files too big to attach (owner, 22.11.2026): each keeps a download link; images are also inside the Word file.
    const leftHtml=left.length?`<div dir="rtl" style="margin-top:${files.length?'10px':'0'};padding:10px 0 8px;${files.length?`border-top:1px solid ${line};`:''}font-size:13px;color:${ink};line-height:1.7"><b>לא נכנסו למייל בגלל הגודל${left.some(f=>f.image)&&files.some(f=>!f.image)?' (התמונות נמצאות גם בקובץ ה-Word)':''}:</b><br>${left.map(f=>`<a href="${esc(f.url)}" style="color:${blue};text-decoration:none;font-weight:700;white-space:nowrap">${esc(f.label.split(',')[0])}</a> <span style="color:${faint};white-space:nowrap" dir="ltr">${fileSize(f.size)}</span>`).join(' · ')}</div>`:'';
    if(!files.length)return `<div dir="rtl" style="margin-top:18px;padding:12px 18px 6px;border-radius:14px;border:1px solid ${softLine};background:${soft};text-align:right;font-family:${font}">${leftHtml}</div>`;
    const rows=files.map((f,i)=>`<tr><td dir="rtl" style="padding:10px 0;${i?`border-top:1px solid ${line};`:''}text-align:right"><div style="font-size:15px;font-weight:700;color:${ink};line-height:1.5">${esc(f.label)}</div><div style="font-size:12px;color:${faint};line-height:1.5"><span dir="auto" style="unicode-bidi:isolate">${mailFileNameHtml(f.name)}</span> · <span dir="ltr" style="unicode-bidi:isolate;white-space:nowrap">${fileSize(f.size)}</span></div></td></tr>`).join('');
    const linked=files.filter(f=>f.url);
    const backup=linked.length?`<div style="padding:8px 0;border-top:1px solid ${line};font-size:12px;color:${faint};line-height:1.7">קובץ לא הגיע? אפשר לפתוח אותו גם כאן: ${linked.map(f=>`<a href="${esc(f.url)}" style="color:${blue};text-decoration:none;white-space:nowrap">${esc(f.label.split(',')[0])}</a>`).join(' · ')}</div>`:'';
    return `<div dir="rtl" style="margin-top:18px;padding:12px 18px 6px;border-radius:14px;border:1px solid ${softLine};background:${soft};text-align:right;font-family:${font}"><div style="font-size:13px;color:${faint};font-weight:700">מצורף למייל (${files.length})</div><table role="presentation" dir="rtl" cellpadding="0" cellspacing="0" style="width:100%;border-collapse:collapse">${rows}</table>${leftHtml}${backup}</div>`;
}
export function mailFilesText(files:MailFileLink[]){
    return files.length?'קבצים להורדה:\n'+files.map(f=>f.label+': '+f.url).join('\n'):'';
}
export const mailLogoHtml=(origin:string,dark=true)=>origin
    ?`<img src="${esc(origin)}/brand/${dark?'megalinks-logo-dark.png':'megalinks-logo.png'}" alt="Mega Links" width="190" style="max-width:190px;height:auto;border:0;font-family:${font};font-size:22px;font-weight:700;color:${ink}">`
    :`<span style="font-family:${font};font-size:24px;font-weight:700;color:${ink}">Mega Links</span>`;
type Block={kind:'p'|'rows'|'list';lines:string[]};
// Splits the plain text of a message into paragraphs, "label: value" rows and numbered lists.
function blocksOf(text:string):Block[]{
    const blocks:Block[]=[];
    for(const raw of String(text||'').split('\n')){
        const lineText=raw.trim();if(!lineText)continue;
        const kind:Block['kind']=/^\d+\.\s/.test(lineText)?'list':/^[^:.!?]{2,34}:\s+\S/.test(lineText)&&!/^https?:/i.test(lineText)?'rows':'p';
        const last=blocks[blocks.length-1];
        if(last&&last.kind===kind&&kind!=='p')last.lines.push(lineText);else blocks.push({kind,lines:[lineText]});
    }
    return blocks;
}
// Design A (owner, 29.11.2026): the heading is the subject, a greeting joins the first paragraph under it,
// "label: value" lines become the light details card, numbered "a · b · ₪x" lines become numbered rows with the
// amount on the left, and the button closes the message.
const money=/^(₪\s?[\d,.]+|[\d,.]+\s?₪)$/;
function blockHtml(b:Block,top:number){
    if(b.kind==='rows')return mailDetails(b.lines.map(l=>{const at=l.indexOf(':');return [l.slice(0,at),'<bdi>'+richLine(l.slice(at+1).trim())+'</bdi>'] as [string,string];}),{top:top||22});
    if(b.kind==='list')return mailNumbered(b.lines.map(l=>{const parts=l.replace(/^\d+\.\s+/,'').split(' · ');const amount=parts.length>1&&money.test(parts[parts.length-1].trim())?parts.pop()!.trim():'';return {main:richLine(parts[0]),sub:parts.slice(1).map(x=>'<bdi>'+richLine(x)+'</bdi>'),amount:amount?'<bdi>'+esc(amount)+'</bdi>':''};}),top||10);
    return mailParagraph(richLine(b.lines[0]),{top:top||14});
}
// The standard message: logo, headline (the subject), the text in order, files, one button.
export function brandedEmailHtml(input:{subject:string;text:string;button?:{label?:string;url?:string}|null;origin:string;files?:MailFileLink[]}){
    const blocks=blocksOf(input.text);
    // A greeting line ("שלום דנה,") and the paragraph after it open the message under the heading.
    let intro='';
    if(blocks[0]?.kind==='p'&&/^שלום/.test(blocks[0].lines[0])){intro=richLine(blocks.shift()!.lines[0]);if(blocks[0]?.kind==='p')intro+=' '+richLine(blocks.shift()!.lines[0]);}
    else if(blocks[0]?.kind==='p'){intro=richLine(blocks.shift()!.lines[0]);}
    return mailPage({origin:input.origin,title:input.subject,blocks:[
        mailHeading(richLine(input.subject),intro),
        ...blocks.map((b,i)=>blockHtml(b,i?0:22)),
        mailRaw(mailFilesHtml(input.files||[]),4),
        mailButton(String(input.button?.label||''),String(input.button?.url||'')),
    ]});
}
// Adds the files to a message that has its own design.
export function withMailFiles(html:string,files:MailFileLink[]){
    const block=mailFilesHtml(files);
    if(html.includes(MAIL_FILES_MARK))return html.replace(MAIL_FILES_MARK,block);
    if(!block)return html;
    const boxed=`<div dir="rtl" style="max-width:560px;margin:0 auto;padding:0 14px 24px">${block}</div>`;
    return /<\/body>/i.test(html)?html.replace(/<\/body>/i,boxed+'</body>'):html+boxed;
}
