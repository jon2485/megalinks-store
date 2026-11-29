import {zipSync,strToU8} from 'fflate';

// Catalog export ("ייצוא קטלוג"). Until 29.11.2026 this was a bare CSV: Excel opened it with English field names,
// narrow columns and no formatting. Now it is a real xlsx: right-to-left sheet, Hebrew headers, widths fitted to the
// content, a bold frozen header row with filters, prices as numbers in ₪ and clickable site addresses.
// Prices come from the same catalog rows the cards show (server pricedSite): regular_price_cents is the list price,
// price_cents is what this signed-in customer pays after their tier, personal price or sale. Both before VAT.
export type CatalogExportSite={name?:unknown;url?:unknown;category?:unknown;price_cents?:unknown;regular_price_cents?:unknown;dr?:unknown;ur?:unknown;public_notes?:unknown;single_link_only?:unknown;max_words?:unknown};
// The same notes the catalog card shows next to the site (public note, one-link rule, word limit).
export function catalogExportNotes(s:CatalogExportSite){return [String(s.public_notes??'').trim(),s.single_link_only?'באתר הזה מותר קישור אחד בלבד בתוך המאמר.':'',Number(s.max_words)>0?'אורך הכתבה באתר הזה: עד '+Number(s.max_words).toLocaleString('he-IL')+' מילים.':''].filter(Boolean).join('\n');}
export const catalogExportName=()=>'קטלוג אתרים - מגה לינקס '+new Date().toISOString().slice(0,10)+'.xlsx';

const head='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
const esc=(s:unknown)=>String(s??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
const col=(n:number)=>String.fromCharCode(65+n);
const text=(ref:string,v:unknown,s:number)=>`<c r="${ref}" s="${s}" t="inlineStr"><is><t xml:space="preserve">${esc(v)}</t></is></c>`;
const num=(ref:string,v:number,s:number)=>`<c r="${ref}" s="${s}"><v>${v}</v></c>`;
const shortUrl=(url:string)=>url.replace(/^https?:\/\//i,'').replace(/^www\./i,'').replace(/\/$/,'');
const safeHref=(url:string)=>/^https?:\/\//i.test(url)?url:/^[\w.-]+\.[a-z]{2,}/i.test(url)?'https://'+url:'';

// cellXfs: 0 default · 1 header · 2 text · 3 link · 4 price (whole ₪) · 5 price (agorot) · 6 centered number · 7/8 customer price bold (whole/agorot) · 9 wrapped note
const styles=head+'<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">'
 +'<numFmts count="2"><numFmt numFmtId="164" formatCode="#,##0&quot; ₪&quot;"/><numFmt numFmtId="165" formatCode="#,##0.00&quot; ₪&quot;"/></numFmts>'
 +'<fonts count="4"><font><sz val="11"/><color rgb="FF09234B"/><name val="Arial"/></font><font><b/><sz val="12"/><color rgb="FFFFFFFF"/><name val="Arial"/></font><font><u/><sz val="11"/><color rgb="FF0B6BCB"/><name val="Arial"/></font><font><b/><sz val="11"/><color rgb="FF007C88"/><name val="Arial"/></font></fonts>'
 +'<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF09234B"/><bgColor indexed="64"/></patternFill></fill></fills>'
 +'<borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border><left/><right/><top/><bottom style="thin"><color rgb="FFD6E6F0"/></bottom><diagonal/></border></borders>'
 +'<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="10">'
 +'<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>'
 +'<xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>'
 +'<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center" indent="1"/></xf>'
 +'<xf numFmtId="0" fontId="2" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center" indent="1"/></xf>'
 +'<xf numFmtId="164" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>'
 +'<xf numFmtId="165" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>'
 +'<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>'
 +'<xf numFmtId="164" fontId="3" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>'
 +'<xf numFmtId="165" fontId="3" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>'
 +'<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center" wrapText="1" indent="1"/></xf>'
 +'</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>';

export function catalogExportBytes(sites:CatalogExportSite[],categoryLabel:(key:string)=>string=k=>k){
 // Owner 29.11.2026: DR and UR come before the prices, and the notes are the last column.
 const headers=['שם האתר','כתובת האתר','תחום','DR','UR','מחיר מחירון (לפני מע״מ)','המחיר שלך אחרי הנחה (לפני מע״מ)','הערות'];
 const metric=(v:unknown)=>{const n=Number(v);return v!==null&&v!==''&&Number.isFinite(n)&&n>0?n:null;};
 const data=sites.map(s=>{const url=String(s.url??'').trim(),price=Number(s.price_cents||0)/100,list=Number(s.regular_price_cents??s.price_cents??0)/100;
  return {name:String(s.name??'').trim(),url,shown:shortUrl(url),href:safeHref(url),category:categoryLabel(String(s.category??'')),list,price,dr:metric(s.dr),ur:metric(s.ur),notes:catalogExportNotes(s)};});
 // Fit each column to its longest value (Excel width ≈ characters), within sensible bounds.
 const longest=(i:number,values:string[])=>Math.max(headers[i].length,...values.map(v=>v.length));
 const fit=(n:number,min:number,max:number)=>Math.min(max,Math.max(min,Math.ceil(n*1.15)+4));
 const notesWidth=fit(Math.max(0,...data.map(d=>d.notes.length)),14,60);
 const widths=[fit(longest(0,data.map(d=>d.name)),14,48),fit(longest(1,data.map(d=>d.shown)),18,56),fit(longest(2,data.map(d=>d.category)),12,32),8,8,26,36,notesWidth];
 // A price column shows agorot on every row as soon as one price has agorot, so the column stays aligned.
 const listAgorot=data.some(d=>!Number.isInteger(d.list)),priceAgorot=data.some(d=>!Number.isInteger(d.price));
 const links:string[]=[],rels:string[]=[];
 const metricCell=(ref:string,v:number|null)=>v===null?`<c r="${ref}" s="6"/>`:num(ref,v,6);
 let rows=`<row r="1" ht="34" customHeight="1">${headers.map((h,i)=>text(col(i)+1,h,1)).join('')}</row>`;
 data.forEach((d,i)=>{const r=i+2;
  if(d.href){const id='rId'+(rels.length+1);rels.push(`<Relationship Id="${id}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink" Target="${esc(d.href)}" TargetMode="External"/>`);links.push(`<hyperlink ref="B${r}" r:id="${id}"/>`);}
  // Long notes wrap inside their column; the row grows with them.
  const lines=d.notes.split('\n').reduce((n,line)=>n+Math.max(1,Math.ceil(line.length/Math.max(1,notesWidth-4))),0);
  rows+=`<row r="${r}" ht="${Math.max(22,lines*15+7)}" customHeight="1">`+text('A'+r,d.name,2)+text('B'+r,d.shown,d.href?3:2)+text('C'+r,d.category,2)
   +metricCell('D'+r,d.dr)+metricCell('E'+r,d.ur)+num('F'+r,d.list,listAgorot?5:4)+num('G'+r,d.price,priceAgorot?8:7)+(d.notes?text('H'+r,d.notes,9):`<c r="H${r}" s="9"/>`)+'</row>';});
 const last=data.length+1;
 const sheet=head+'<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">'
  +'<sheetViews><sheetView rightToLeft="1" workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/><selection pane="bottomLeft" activeCell="A2" sqref="A2"/></sheetView></sheetViews>'
  +'<sheetFormatPr defaultRowHeight="22"/><cols>'+widths.map((w,i)=>`<col min="${i+1}" max="${i+1}" width="${w}" customWidth="1"/>`).join('')+'</cols>'
  +'<sheetData>'+rows+'</sheetData>'+`<autoFilter ref="A1:H${last}"/>`+(links.length?`<hyperlinks>${links.join('')}</hyperlinks>`:'')+'</worksheet>';
 const files:Record<string,Uint8Array>={
  '[Content_Types].xml':strToU8(head+'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>'),
  '_rels/.rels':strToU8(head+'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>'),
  'xl/workbook.xml':strToU8(head+'<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><bookViews><workbookView/></bookViews><sheets><sheet name="קטלוג אתרים" sheetId="1" r:id="rId1"/></sheets>'
   +`<definedNames><definedName name="_xlnm._FilterDatabase" localSheetId="0" hidden="1">'קטלוג אתרים'!$A$1:$H$${last}</definedName></definedNames></workbook>`),
  'xl/_rels/workbook.xml.rels':strToU8(head+'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>'),
  'xl/worksheets/sheet1.xml':strToU8(sheet),
  'xl/styles.xml':strToU8(styles),
 };
 if(rels.length)files['xl/worksheets/_rels/sheet1.xml.rels']=strToU8(head+'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'+rels.join('')+'</Relationships>');
 return zipSync(files,{level:6});
}
