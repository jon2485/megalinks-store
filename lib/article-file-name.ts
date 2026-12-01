// Owner (01.12.2026): every article Word file used to download as "article.docx", so a supplier with ten of them in
// Downloads could not tell them apart. Now each name carries a short code and the headline:
//   "כתבה 3F9A1C - איך לבחור מזרן אורתופדי.docx"
// The code is the same six characters that end the article code in the admin (ML-<order>-3F9A1C), so searching it in
// the content screen finds the article. No customer name and no order number go into the name (suppliers see it).
const BAD=/[\\/:*?"<>|\u0000-\u001f\u007f\u200e\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g;
export function articleFileCode(id:unknown){return String(id||'').replace(/[^0-9a-zA-Z]/g,'').slice(0,6).toUpperCase()||'000000';}
export function articleFileTitle(title:unknown,max=50){
 let t=String(title||'').replace(BAD,' ').replace(/\s+/g,' ').trim();
 if(t.length>max){const cut=t.slice(0,max),space=cut.lastIndexOf(' ');t=(space>max*0.6?cut.slice(0,space):cut).trim();}
 return t.replace(/^[.\s-]+|[.\s-]+$/g,'');
}
export function articleFileName(a:{id?:unknown;title?:unknown},ext='docx'){
 const code=articleFileCode(a.id),title=articleFileTitle(a.title);
 return 'כתבה '+code+(title?' - '+title:'')+'.'+ext;
}
// Owner (01.12.2026): the article's images travel with the same code, "כתבה 3F9A1C - תמונה 1.jpg", so the Word file and
// its images sit together in Downloads.
export function articleImageFilePrefix(a:{id?:unknown},n:number|string){return 'כתבה '+articleFileCode(a.id)+' - תמונה '+n;}
export function articleImageFileName(a:{id?:unknown},n:number|string,ext:string){return articleImageFilePrefix(a,n)+'.'+(String(ext||'jpg').replace(/[^a-z0-9]/gi,'').toLowerCase()||'jpg');}
// The last part of an e-mail download link is only a label (the server finds the file by token and number), so it
// stays short and ASCII: "3F9A1C.docx", "3F9A1C-1.jpg" instead of a long run of %D7%9B... in the address.
export function mailFileUrlName(name:string){
 const m=/\.([A-Za-z0-9]{1,5})$/.exec(name),ext=m?'.'+m[1].toLowerCase():'';
 const base=(m?name.slice(0,-m[0].length):name).replace(/[^A-Za-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,60);
 return (base||'file')+ext;
}
// ASCII name for old clients that ignore filename*, plus the full UTF-8 name.
export function articleFileAscii(a:{id?:unknown},ext='docx'){return 'article-'+articleFileCode(a.id)+'.'+ext;}
export function attachmentDisposition(name:string,ascii:string){
 const enc=encodeURIComponent(name).replace(/['()*]/g,c=>'%'+c.charCodeAt(0).toString(16).toUpperCase());
 return 'attachment; filename="'+ascii.replace(/[^\x20-\x7e]|["\\]/g,'_')+'"; filename*=UTF-8\'\''+enc;
}
export function articleDocxDisposition(a:{id?:unknown;title?:unknown}){return attachmentDisposition(articleFileName(a),articleFileAscii(a));}
