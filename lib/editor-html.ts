// Shared between the browser importer and the server persistence boundary.
export const editorialTags = new Set(['p','br','div','span','strong','b','em','i','u','s','h1','h2','h3','h4','h5','h6','ul','ol','li','blockquote','a','figure','figcaption','img','table','thead','tbody','tr','th','td']);
// Removed together with everything inside them. The second row is the elements whose content the HTML parser reads as
// plain text (security review 28.11.2026): a tag written inside one is text to the cleaner but markup to the browser
// once the wrapper is gone, so the wrapper never stays and its content is never kept.
export const blockedEditorialTags = new Set(['script','style','iframe','object','embed','svg','math','template','form','input','button','video','audio','link','meta',
    'textarea','title','xmp','noembed','noframes','noscript','plaintext']);
export function safeEditorialStyle(style:string) {
    return style.split(';').flatMap(part=>{
        const split=part.indexOf(':');if(split<0)return [];
        const key=part.slice(0,split).trim().toLowerCase(),value=part.slice(split+1).trim();
        const color=/^(#[\da-f]{3,8}|rgba?\(\s*[\d.,%\s]+\)|[a-z]{3,20})$/i;
        const size=/^(\d{1,3}(\.\d+)?)(px|pt|em|rem|%)$/;
        const valid=(['color','background-color'].includes(key)&&color.test(value)) ||
            (['font-size','margin-top','margin-bottom','padding-left','padding-right'].includes(key)&&size.test(value)&&parseFloat(value)<=120) ||
            (key==='font-family'&&/^[\w\s,"'\-\u0590-\u05ff]{1,100}$/.test(value)) ||
            (key==='text-align'&&/^(right|left|center|justify)$/.test(value)) ||
            (key==='direction'&&/^(rtl|ltr)$/.test(value)) ||
            (key==='font-weight'&&/^(bold|normal|[1-9]00)$/.test(value)) ||
            (key==='font-style'&&/^(italic|normal)$/.test(value)) ||
            (key==='text-decoration'&&/^(underline|line-through|none)$/.test(value)) ||
            (key==='line-height'&&/^[1-3](\.\d{1,2})?$/.test(value));
        return valid?[`${key}:${value}`]:[];
    }).join(';');
}
// Free text kept in an attribute (alt, photo credit). The cleaner writes attribute values back as they were read, so
// "<" and ">" are stored as entities: nothing that later reads the HTML can take an attribute value for a tag. Encoded
// before the length limit, so cleaning the same content again cuts at the same place.
export function editorialAttr(value:string,max=300) {
    const text=value.replace(/</g,'&lt;').replace(/>/g,'&gt;');
    return text.length>max?text.slice(0,max).replace(/&[#\w]{0,9}$/,''):text;
}
export function editorialUrl(value:string) {try {const u=new URL(value);return ['https:','http:'].includes(u.protocol)?u.href:'';}catch{return '';}}
/** What someone typed in the link popup, as a full address: "megalinks.co.il", "www.site.co.il/page" or "//site.co.il" get https://; a full http(s) address stays as is. '' when it is not a web address. */
export function typedLinkUrl(value:string) {
    const text=value.trim().replace(/^(https?):\/*/i,(_,scheme:string)=>scheme.toLowerCase()+'://');
    if(!text||/\s/.test(text))return '';
    const full=/^https?:\/\//.test(text)?text:/^[a-z][a-z\d+.-]*:(?!\d)/i.test(text)?'':'https://'+text.replace(/^\/+/,'');
    const url=editorialUrl(full);if(!url)return '';
    const host=new URL(url).hostname;
    return host==='localhost'||host.includes('.')?url:'';
}
export function editorialFileId(src:string) {return /^\/api\/files\/([a-zA-Z0-9_-]{1,100})$/.exec(src)?.[1]||'';}
