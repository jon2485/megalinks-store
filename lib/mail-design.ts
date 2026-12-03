// The e-mail look the owner approved on 29.11.2026 ("design A", first built for the price quote): a light card with a
// turquoise strip, the dark logo beside a small pill, a navy heading, light tinted detail cards with a thin border,
// one gradient button and a grey footer. Every outgoing e-mail except the invoices is built from these blocks.
// Mail clients drop <head> styles unevenly, so every style is inline; the one <style> block only adds the Heebo font
// and tighter side padding on phones where the client supports it.
// Owner (29.11.2026): long lines should break only where they must, so headings and centred lines are balanced,
// labels, amounts and dates never wrap, and a long value moves under its label instead of squeezing beside it.
import {escapeHtml as esc} from './mail-template';

// Heebo where the mail program loads web fonts (Apple Mail, Outlook for Mac); elsewhere (Gmail, Outlook for Windows) the device's own font, which reads better than Arial (owner 03.12.2026). Weights stop at 700: Windows maps 800 and up to Segoe UI Black and Arial Black, which have no Hebrew, so bold lines fell to another font (owner's Gmail on Windows, 03.12.2026).
export const F="Heebo,system-ui,-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,'Noto Sans Hebrew',Arial,Helvetica,sans-serif";
export const navy='#071f4b',copy='#425574',muted='#6a7d92',line='#e3edf4',blue='#0579d7',soft='#f5fbff',softLine='#cfe5ef';
export type Tone='blue'|'green'|'amber'|'rose'|'teal';
const tones:Record<Tone,{bg:string;border:string;fg:string}>={
    blue:{bg:'#eff7fd',border:softLine,fg:'#075b9b'},
    teal:{bg:'#e8f8fb',border:'#bfe8ee',fg:'#007f8c'},
    green:{bg:'#ecf8f1',border:'#bfe6cf',fg:'#11683f'},
    amber:{bg:'#fff8e6',border:'#f3dca0',fg:'#704a00'},
    rose:{bg:'#fdf1f4',border:'#f4cfd9',fg:'#a32343'},
};
const pad=(top:number,bottom=0)=>`class="ml-pad" style="padding:${top}px 32px ${bottom}px"`;
const balance='text-wrap:balance;';
// The brand line breaks only between its two halves (on phones each half is its own line), never inside one.
const nb=(x:string)=>`<span style="white-space:nowrap">${x}</span>`;
const sep='<span class="ml-sep"> · </span>';
export const BRAND=`<span class="ml-half">${nb('מגה לינקס · בניית קישורים חיצוניים')}</span>${sep}<span class="ml-half">${nb('כתיבת תוכן · כתבות יח״צ')}</span>`;
// A short quoted phrase ("שליחה לפרסום") never splits across lines.
// Only the text between tags is touched, never an attribute.
const keepQuotes=(html:string)=>html.split(/(<[^>]*>)/).map((part,i)=>i%2?part:part.replace(/(&quot;|")([^"&<]{1,28})(&quot;|")/g,m=>nb(m))).join('');

/** The whole message. blocks are the rows that blocks below return, in order. */
export function mailPage(o:{origin:string;title:string;pill?:string;tone?:Tone;blocks:string[];footer?:string}){
    const t=tones[o.tone||'blue'];
    const logo=o.origin?`<img class="ml-logo" src="${esc(o.origin)}/brand/megalinks-logo-dark.png" width="170" alt="MegaLinks" style="display:block;width:170px;max-width:100%;height:auto;border:0;font-family:${F};font-size:22px;font-weight:700;color:${navy}">`:`<span style="font-family:${F};font-size:22px;font-weight:700;color:${navy}">MegaLinks</span>`;
    const pill=o.pill?`<td valign="middle" align="left" style="padding-right:12px"><span class="ml-pill" style="display:inline-block;padding:7px 14px;border-radius:999px;background:${t.bg};border:1px solid ${t.border};font-family:${F};font-size:14px;font-weight:700;color:${t.fg};white-space:nowrap">${esc(o.pill)}</span></td>`:'';
    const font=o.origin?`@font-face{font-family:Heebo;src:url("${esc(o.origin)}/brand/heebo-variable.ttf") format("truetype");font-style:normal;font-weight:100 900}`:'';
    return `<!doctype html><html lang="he" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(o.title)}</title><style>${font}@media (max-width:520px){.ml-pad{padding-left:20px!important;padding-right:20px!important}.ml-h1{font-size:24px!important}.ml-sep{display:none!important}.ml-half{display:block!important}.ml-logo{width:140px!important}.ml-pill{font-size:13px!important;padding:6px 11px!important}}@media (max-width:360px){.ml-pad{padding-left:14px!important;padding-right:14px!important}}</style></head><body dir="rtl" style="margin:0;padding:0;background:#eef3f8;font-family:${F};color:${navy}">
<table role="presentation" dir="rtl" width="100%" cellpadding="0" cellspacing="0" bgcolor="#eef3f8" style="background:#eef3f8"><tr><td align="center" style="padding:28px 12px">
<table role="presentation" dir="rtl" width="100%" cellpadding="0" cellspacing="0" style="max-width:640px;background:#ffffff;border-radius:20px;overflow:hidden;box-shadow:0 6px 24px rgba(7,31,75,.08);text-align:right">
<tr><td height="6" bgcolor="${blue}" style="height:6px;line-height:6px;font-size:0;background-color:${blue};background-image:linear-gradient(90deg,#5b7cf0,#16c7d4)">&nbsp;</td></tr>
<tr><td ${pad(26,22).replace('style="','style="border-bottom:1px solid '+line+';')}><table role="presentation" dir="rtl" width="100%" cellpadding="0" cellspacing="0"><tr><td valign="middle">${logo}</td>${pill}</tr></table></td></tr>
${o.blocks.filter(Boolean).join('\n')}
<tr><td style="padding:0 0 30px;font-size:0;line-height:0">&nbsp;</td></tr>
<tr><td bgcolor="#f5f8fc" class="ml-pad" style="background:#f5f8fc;padding:18px 32px;border-top:1px solid ${line};font-family:${F};font-size:13px;line-height:1.8;color:#7b8796;text-align:center;${balance}">${o.footer||BRAND}</td></tr>
</table></td></tr></table></body></html>`;
}

/** The heading and the opening line (already escaped HTML). */
export const mailHeading=(title:string,intro='')=>`<tr><td ${pad(30)}><h1 class="ml-h1" dir="rtl" style="margin:0 0 8px;font-family:${F};font-size:28px;line-height:1.3;font-weight:700;color:${navy};${balance}">${title}</h1>${intro?`<p dir="rtl" style="margin:0;font-family:${F};font-size:17px;line-height:1.6;color:${copy};text-wrap:pretty">${keepQuotes(intro)}</p>`:''}</td></tr>`;

/** A paragraph of body text (escaped HTML). */
export const mailParagraph=(html:string,o:{center?:boolean;top?:number;small?:boolean}={})=>`<tr><td ${pad(o.top??18)}><p dir="rtl" style="margin:0;font-family:${F};font-size:${o.small?14:o.center?15:16}px;line-height:1.7;color:${o.small?muted:copy};text-align:${o.center?'center':'right'};${o.center?balance:'text-wrap:pretty;'}">${keepQuotes(html)}</p></td></tr>`;

// A value longer than this goes on its own line under the label, so it is not squeezed beside it; a shorter one
// stays beside its label on one line.
const LONG=18,PAIR=26;
const plain=(html:string)=>html.replace(/<[^>]+>/g,'').replace(/&[a-z#0-9]+;/gi,'x');
/** Label / value rows in the light card. Values are escaped HTML. total: a bold closing row under a navy line. */
export function mailDetails(rows:[string,string][],o:{total?:[string,string];top?:number;tone?:Tone;plain?:boolean}={}){
    const card=o.tone?tones[o.tone]:{bg:soft,border:softLine};
    const list=rows.filter(([,v])=>v!=='');
    const tr=list.map(([label,value],i)=>{
        const border=i?`border-top:1px solid #dcebf3;`:'';
        const long=plain(value).length>LONG||plain(label).length+plain(value).length>PAIR||/<br>|\n/.test(value);
        return long
            ?`<tr><td colspan="2" style="padding:12px 0;${border}font-family:${F}"><div style="font-size:14px;color:${muted};line-height:1.5">${esc(label)}</div><div style="font-size:16px;font-weight:700;color:${navy};line-height:1.6;white-space:pre-wrap;text-wrap:pretty">${value}</div></td></tr>`
            :`<tr><td valign="top" style="padding:12px 0;${border}padding-left:14px;font-family:${F};font-size:15px;line-height:1.6;color:${copy};white-space:nowrap">${esc(label)}</td><td valign="top" align="left" style="padding:12px 0;${border}font-family:${F};font-size:16px;line-height:1.6;font-weight:700;color:${navy};white-space:nowrap">${value}</td></tr>`;
    }).join('');
    const total=o.total?`<table role="presentation" dir="rtl" width="100%" cellpadding="0" cellspacing="0" style="border-top:2px solid ${navy}"><tr><td style="padding:14px 0 6px;padding-left:14px;font-family:${F};font-size:17px;font-weight:700;color:${navy}">${esc(o.total[0])}</td><td align="left" style="padding:14px 0 6px;font-family:${F};font-size:24px;font-weight:700;color:${navy};white-space:nowrap">${o.total[1]}</td></tr></table>`:'';
    // plain: the same rows without the card, under a section title (bank details).
    if(o.plain)return `<tr><td ${pad(o.top??22)}><table role="presentation" dir="rtl" width="100%" cellpadding="0" cellspacing="0">${tr}</table>${total}</td></tr>`;
    return `<tr><td ${pad(o.top??22)}><table role="presentation" dir="rtl" width="100%" cellpadding="0" cellspacing="0" style="border-radius:16px;background:${card.bg};border:1px solid ${card.border}"><tr><td style="padding:6px 22px 8px"><table role="presentation" dir="rtl" width="100%" cellpadding="0" cellspacing="0">${tr}</table>${total}</td></tr></table></td></tr>`;
}

/** A tinted box with a small label and the admin's or the system's own words (escaped HTML). */
export const mailNote=(label:string,html:string,tone:Tone='amber',top=16)=>{const t=tones[tone];return `<tr><td ${pad(top)}><div dir="rtl" style="padding:16px 20px;border-radius:16px;background:${t.bg};border:1px solid ${t.border};text-align:right;font-family:${F}">${label?`<div style="font-size:14px;color:${t.fg};font-weight:700;line-height:1.5">${esc(label)}</div>`:''}<div style="margin-top:${label?6:0}px;font-size:16px;color:${navy};line-height:1.7;text-wrap:pretty">${html}</div></div></td></tr>`;};

/** The one main button, with an optional short line under it. */
export const mailButton=(label:string,url:string,note='',top=24)=>url&&label?`<tr><td ${pad(top)}><table role="presentation" dir="rtl" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" bgcolor="${blue}" style="border-radius:14px;background-color:${blue};background-image:linear-gradient(90deg,#0579d7,#0aa6c2)"><a href="${esc(url)}" style="display:block;padding:18px 20px;font-family:${F};font-size:19px;font-weight:700;color:#ffffff;text-decoration:none;border-radius:14px;text-align:center">${esc(label)}</a></td></tr></table>${note?`<p dir="rtl" style="margin:10px 0 0;text-align:center;font-family:${F};font-size:14px;line-height:1.6;color:${muted};${balance}">${keepQuotes(note)}</p>`:''}</td></tr>`:'';

/** A section title with a navy underline, like "האתרים בהצעה". */
export const mailSection=(title:string,side='',top=30)=>`<tr><td ${pad(top)}><table role="presentation" dir="rtl" width="100%" cellpadding="0" cellspacing="0"><tr><td style="font-family:${F};font-size:19px;font-weight:700;color:${navy};padding-bottom:4px;border-bottom:2px solid ${navy}">${esc(title)}</td><td align="left" style="font-family:${F};font-size:14px;color:${muted};padding-bottom:4px;border-bottom:2px solid ${navy};white-space:nowrap">${side}</td></tr></table></td></tr>`;

/** Numbered rows (steps, or "site · title · amount" lines). Each item: main line, quieter lines, an optional amount on the left. */
export function mailNumbered(items:{main:string;sub?:string[];amount?:string}[],top=0){
    return `<tr><td ${pad(top)}><table role="presentation" dir="rtl" width="100%" cellpadding="0" cellspacing="0">${items.map((x,i)=>{const border=i<items.length-1?`border-bottom:1px solid ${line};`:'';return `<tr><td width="40" valign="top" style="padding:14px 0;${border}"><div style="width:28px;height:28px;line-height:28px;border-radius:14px;background:#e8f8fb;color:#007f8c;font-family:${F};font-size:14px;font-weight:700;text-align:center">${i+1}</div></td><td valign="top" style="padding:14px 0;${border}font-family:${F}"><div style="font-size:${x.sub?.length?16:15}px;font-weight:700;color:${navy};line-height:1.6;text-wrap:pretty">${x.main}</div>${(x.sub||[]).map(s=>`<div style="font-size:14px;color:${muted};line-height:1.6">${s}</div>`).join('')}</td>${x.amount?`<td valign="top" align="left" style="padding:14px 0 14px 0;padding-right:12px;${border}font-family:${F};font-size:17px;font-weight:700;color:${navy};white-space:nowrap">${x.amount}</td>`:''}</tr>`;}).join('')}</table></td></tr>`;
}

/** Small bullet lines at the end ("המחירים לפני מע״מ." and the like). */
export const mailFine=(lines:string[],top=26)=>lines.length?`<tr><td ${pad(top)}>${lines.map(t=>`<p dir="rtl" style="margin:0 0 6px;font-family:${F};font-size:14px;line-height:1.6;color:${muted};text-wrap:pretty">• ${t}</p>`).join('')}</td></tr>`:'';

/** Any ready HTML (files list, credits) placed in the same column. */
export const mailRaw=(html:string,top=22)=>html?`<tr><td ${pad(top)}>${html}</td></tr>`:'';

/** The service footer of a customer e-mail (why it came, the personal area, reply for questions). */
export const serviceFooter=(origin:string)=>`קיבלת את המייל כי יש לך חשבון ב-Mega Links.<br>${origin?`<a href="${esc(origin+'/purchased')}" style="color:${blue};text-decoration:none;font-weight:600;white-space:nowrap">כניסה לאזור האישי</a>${sep}`:''}<span class="ml-half">${nb('יש שאלה? אפשר פשוט להשיב למייל הזה.')}</span><br>${BRAND}`;

