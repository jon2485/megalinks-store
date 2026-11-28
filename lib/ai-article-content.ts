import { Row, httpUrl, textToHtml } from './shared';
import { sanitizeRichHtml } from './rich-content';
import { editorialUrl } from './editor-html';

// AI output is editorial HTML. Recognize explicit legacy heading markers as a
// fallback, without treating ordinary mentions of H2 inside a sentence as markup.
function headingText(line: string) {
    return line.trim().replace(/^\*\*(.*?)\*\*$/, '$1').match(/^(?:#{1,6}\s+|\[H2\]\s*[:：-]?\s*|H2(?:\s*[:：-]\s*|\s+))(.+)$/i)?.[1]?.trim();
}
function plainArticleHtml(input: string) {
    const blocks: string[] = [], paragraph: string[] = [];
    const flush = () => { if (paragraph.length) blocks.push(textToHtml(paragraph.splice(0).join('\n'))); };
    const lines = input.split('\n');
    for (let i = 0; i < lines.length; i++) {
        let line = lines[i].trim();
        if (/^(?:\[H2\]|H2)\s*[:：]?$/i.test(line)) {
            let next = i + 1;
            while (next < lines.length && !lines[next].trim()) next++;
            if (next < lines.length) { line = 'H2: ' + lines[next].trim(); i = next; }
        }
        const heading = headingText(line);
        if (heading) { flush(); blocks.push('<h2>' + textToHtml(heading).slice(3, -4) + '</h2>'); }
        else if (!line) flush();
        else paragraph.push(lines[i]);
    }
    flush();
    return blocks.join('');
}
export async function aiArticleHtml(input: string, brief: Row) {
    let html = input.trim().replace(/^```(?:html)?\s*\n?/i, '').replace(/\n?```\s*$/, '');
    if (!/<\/?(?:p|h[1-6]|div|ul|ol|li|blockquote|table)\b/i.test(html)) html = plainArticleHtml(html);
    // Legacy providers sometimes put "H2: title" inside an HTML paragraph.
    html = html.replace(/<p\b[^>]*>([^<]+)<\/p>/gi, (block, value: string) => {
        const heading = headingText(value);
        return heading ? '<h2>' + heading + '</h2>' : block;
    });
    html = await new HTMLRewriter()
        .on('h1,h2,h3,h4,h5,h6', { element(el: any) {
            el.tagName = 'h2';
            for (const [name] of Array.from(el.attributes as Iterable<[string, string]>)) el.removeAttribute(name);
        } })
        // Links come only from the customer's brief, never invented by the model.
        .on('a', { element(el: any) { el.removeAndKeepContent(); } })
        .transform(new Response(html)).text();
    html = await sanitizeRichHtml(html);
    const links = briefLinks(brief);
    // Cleaned again after the links go in: the stored draft is always the cleaner's own output, whatever was placed.
    html = await sanitizeRichHtml(await placeLinks(html, links));
    // A link the customer ordered is never lost: one that did not land in a paragraph gets a line of its own.
    const present = await linkTargets(html);
    const missing = links.filter(link => { const at = present.indexOf(link.href); if (at >= 0) present.splice(at, 1); return at < 0; });
    return missing.length ? sanitizeRichHtml(html + missing.map(link => '<p>' + link.html + '</p>').join('')) : html;
}


// Owner 27.11.2026, following Google's link guidance (descriptive anchor, the words around it explain it, links spaced
// apart, no keyword stuffing): each link phrase becomes a link where the article already says it, inside a body
// paragraph and outside any other link; the two phrases go in different paragraphs when possible. A phrase the model
// did not write is woven into the most related body paragraph, never added as a lone line at the end.
const escapeText = (value: string) => textToHtml(value).slice(3, -4);
const words = (value: string) => value.replace(/<[^>]*>/g, ' ').replace(/&[a-z]+;/g, ' ').split(/[^\p{L}\p{N}]+/u).filter(word => word.length > 2);
type BriefLink = { anchor: string; label: string; html: string; href: string };
function briefLinks(brief: Row) {
    const links: BriefLink[] = [];
    for (const suffix of ['', '_2']) {
        const url = brief['target_url' + suffix];
        if (!url) continue;
        const anchor = String(brief['anchor' + suffix] || url || '').trim();
        const safeUrl = httpUrl(url).replace(/&/g, '&amp;').replace(/"/g, '&quot;');
        const label = escapeText(anchor);
        // href: the address as the cleaner writes it, to find the link again afterwards.
        links.push({ anchor, label, html: `<a href="${safeUrl}" rel="noopener noreferrer">${label}</a>`, href: editorialUrl(safeUrl) });
    }
    return links;
}

// Security review 28.11.2026: the links used to be placed by searching the HTML as a string, so a "<p>" or a ">" kept
// inside an attribute value (an image's alt) counted as a paragraph, the link landed inside the attribute, and parts of
// its address became attributes of their own. The paragraphs are now read with the HTML parser, and a link is written
// only into the text of a real <p>: never inside a tag, an attribute value or another link.
type Paragraph = { nodes: string[]; text: string };          // nodes: its text outside links; text: all of its text
type Spot = { paragraph: number; node: number; at: number }; // node -1: at the end of the paragraph
const whenClosed = (el: any, handler: (end: any) => void) => { try { el.onEndTag(handler); return true; } catch { return false; } };
async function walkParagraphs(html: string, spot?: Spot, link?: BriefLink) {
    const list: Paragraph[] = [];
    let current = -1, inLink = 0, buffer = '';
    const output = await new HTMLRewriter()
        .on('p', { element(el: any) {
            const index = current = list.push({ nodes: [], text: '' }) - 1;
            whenClosed(el, end => {
                if (spot && link && spot.node < 0 && spot.paragraph === index) end.before(' למידע נוסף: ' + link.html + '.', { html: true });
                if (current === index) current = -1;
            });
        } })
        .on('a', { element(el: any) { if (whenClosed(el, () => { inLink = Math.max(0, inLink - 1); })) inLink++; } })
        .onDocument({ text(chunk: any) {
            if (current < 0) return;
            const paragraph = list[current];
            const here = !!spot && !!link && !inLink && spot.paragraph === current && spot.node === paragraph.nodes.length;
            // A text node may arrive in pieces: it is read whole, and written back whole where the link goes in.
            buffer += chunk.text;
            if (!chunk.lastInTextNode) { if (here) chunk.remove(); return; }
            const raw = buffer;
            buffer = '';
            paragraph.text += ' ' + raw;
            if (inLink) return;
            paragraph.nodes.push(raw);
            if (here) chunk.replace(raw.slice(0, spot!.at) + link!.html + raw.slice(spot!.at + link!.label.length), { html: true });
        } })
        .transform(new Response(html)).text();
    return { list, output };
}
function chooseSpot(list: Paragraph[], used: Set<number>, link: BriefLink): Spot {
    // Where the article already says it: the earliest paragraph, one that has no link of ours yet first.
    const order = list.map((_, i) => i).sort((x, y) => Number(used.has(x)) - Number(used.has(y)) || x - y);
    for (const paragraph of order) for (let node = 0; node < list[paragraph].nodes.length; node++) {
        const at = list[paragraph].nodes[node].indexOf(link.label);
        if (at >= 0) return { paragraph, node, at };
    }
    // Not written by the model: the body paragraph that shares most words with the phrase (not the closing one).
    const last = list.length > 2 ? list.length - 1 : list.length;
    const anchorWords = new Set(words(link.anchor));
    let best = -1, bestScore = -1;
    for (let i = 0; i < last; i++) {
        if (used.has(i) && last > used.size) continue;
        const score = words(list[i].text).filter(word => anchorWords.has(word)).length * 10 - Math.abs(i - (used.size ? Math.ceil(last / 2) : 1));
        if (score > bestScore) { best = i; bestScore = score; }
    }
    return { paragraph: Math.max(0, best), node: -1, at: 0 };
}
async function placeLinks(html: string, links: BriefLink[]) {
    const used = new Set<number>();
    for (const link of links) {
        const { list } = await walkParagraphs(html);
        if (!list.length) { html += '<p>' + link.html + '</p>'; continue; }
        const spot = chooseSpot(list, used, link);
        html = (await walkParagraphs(html, spot, link)).output;
        used.add(spot.paragraph);
    }
    return html;
}
async function linkTargets(html: string) {
    const found: string[] = [];
    await new HTMLRewriter().on('a', { element(el: any) { found.push(el.getAttribute('href') || ''); } }).transform(new Response(html)).text();
    return found;
}
