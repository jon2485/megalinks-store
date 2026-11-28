import { editorialTags, blockedEditorialTags, safeEditorialStyle, editorialUrl, editorialFileId, editorialAttr } from './editor-html';
// Preserve document formatting while retaining only safe editorial markup.
// Security review 28.11.2026. What comes out is only: allowed tags with attributes written here, and text. Four things
// the parser would otherwise hand on untouched are closed here:
// 1. text: a "<" in it is stored as an entity, so text next to a removed tag can never join into a new tag;
// 2. comments: removed;
// 3. attribute text (alt, credit): "<" and ">" stored as entities (editorialAttr);
// 4. an unfinished tag at the very end: the parser passes it on as it is, and anything added after it would complete
//    it with attributes of its own. A marker tag is added at the end; when the marker comes back in the output the
//    end was not read as markup, so the unfinished tail is cut off and the content is cleaned again.
async function sanitizePass(input: string) {
    const marker = 'x-end-' + crypto.randomUUID();
    const output = await new HTMLRewriter().on('*', { element(el: any) {
        const tag = el.tagName;
        if (tag === marker || blockedEditorialTags.has(tag)) { el.remove(); return; }
        if (!editorialTags.has(tag)) { el.removeAndKeepContent(); return; }
        const href = el.getAttribute('href');
        const align = el.getAttribute('align');
        const style=safeEditorialStyle(el.getAttribute('style')||'');
        const src=el.getAttribute('src')||'',credit=editorialAttr((el.getAttribute('data-credit')||'').trim()),alt=editorialAttr(el.getAttribute('alt')||'');
        for (const [name] of Array.from(el.attributes as Iterable<[string,string]>)) el.removeAttribute(name);
        if (tag === 'a' && href && editorialUrl(href)) {el.setAttribute('href',editorialUrl(href));el.setAttribute('rel','noopener noreferrer');}
        if (tag==='img') {if(!editorialFileId(src)){el.remove();return;}el.setAttribute('src',src);el.setAttribute('data-credit',credit);el.setAttribute('alt',alt);}
        if(tag==='figure')el.setAttribute('contenteditable','false');
        if(style)el.setAttribute('style',style);
        if (['left','right','center'].includes(align || '')) el.setAttribute('align',align!);
    } }).onDocument({
        text(chunk: any) { if (chunk.text.includes('<')) chunk.replace(chunk.text.replace(/</g, '&lt;'), { html: true }); },
        comments(comment: any) { comment.remove(); },
    }).transform(new Response(input + '<' + marker + '>')).text();
    return output.includes(marker) ? null : output;
}
export async function sanitizeRichHtml(input: string) {
    let html = input;
    // The attributes of an unfinished tag may hold "<" too, so the cut is tried a few times. Content that still does
    // not end cleanly is stored as plain text, with no markup at all.
    for (let tries = 0; tries < 8; tries++) {
        const clean = await sanitizePass(html);
        if (clean !== null) return clean;
        html = html.slice(0, Math.max(0, html.lastIndexOf('<')));
    }
    return html.replace(/</g, '&lt;');
}

export async function inlineImages(input:string) {
    const images:{id:string;credit:string}[]=[];
    await new HTMLRewriter().on('img',{element(el:any){images.push({id:editorialFileId(el.getAttribute('src')||''),credit:(el.getAttribute('data-credit')||'').trim()});}}).transform(new Response(input)).text();
    return images;
}

// Supplier-specific URLs expose only images from the authorized article.
export async function supplierContent(input:string,prefix:string){return await new HTMLRewriter().on('img',{element(el:any){const id=editorialFileId(el.getAttribute('src')||'');if(id)el.setAttribute('src',prefix+encodeURIComponent(id));}}).transform(new Response(input)).text();}
