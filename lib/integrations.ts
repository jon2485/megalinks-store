import { Row, httpUrl, textToHtml } from './shared';
import { assert } from './server';
// Security review 28.11.2026: the phrase used to be replaced anywhere in the HTML string, so a second phrase could land
// inside the first link's address, or on a tag name, and break out of the markup. It becomes a link only in text:
// outside every tag and outside the other link. The HTML here is built from escaped text and encoded addresses, so "<"
// and ">" appear only around tags. The caller cleans the result like any other article content.
function linkInText(html: string, label: string, link: string) {
    const parts = html.split(/(<[^>]*>)/);
    let insideLink = false;
    for (let i = 0; i < parts.length; i++) {
        const part = parts[i];
        if (part.startsWith('<')) { if (/^<a[ >]/i.test(part)) insideLink = true; else if (/^<[/]a>/i.test(part)) insideLink = false; continue; }
        const at = insideLink ? -1 : part.indexOf(label);
        if (at >= 0) { parts[i] = part.slice(0, at) + link + part.slice(at + label.length); return parts.join(''); }
    }
    return null;
}
export function contentHtml(text: string, brief: Row) { let html = textToHtml(text); for (const suffix of ['', '_2']) {
    const url = brief['target_url' + suffix], anchor = brief['anchor' + suffix];
    if (!url)
        continue;
    const safeUrl = httpUrl(url).replace(/&/g, '&amp;').replace(/"/g, '&quot;');
    const label = String(anchor || url).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const link = `<a href="${safeUrl}">${label}</a>`;
    html = (anchor ? linkInText(html, label, link) : null) ?? html + '<p>' + link + '</p>';
} return html; }
export async function signature(secret: string, body: string) { const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']); return [...new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(body)))].map(x => x.toString(16).padStart(2, '0')).join(''); }
export function matchingSignature(a: string, b: string) { if (a.length !== b.length)
    return false; let difference = 0; for (let i = 0; i < a.length; i++)
    difference |= a.charCodeAt(i) ^ b.charCodeAt(i); return difference === 0; }
