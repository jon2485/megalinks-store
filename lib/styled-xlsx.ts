import {zipSync,strToU8} from 'fflate';
/** A small styled .xlsx writer for admin reports (owner 29.11.2026): one right-to-left sheet with merged cells,
 *  frozen header rows, an autofilter, number formats and formulas. No dependency beyond fflate.
 *  Styles are indexes into XLSX_STYLES below; add a style there when a report needs a new look. */
export type XCell={v?:string|number|null;s?:number;f?:string};
export type XSheet={name:string;rows:(XCell|null)[][];widths:number[];heights?:Record<number,number>;merges?:string[];freezeRows?:number;filter?:string;landscape?:boolean};
const esc=(s:unknown)=>String(s??'').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
export const colName=(n:number)=>{let s='';for(n++;n>0;n=Math.floor((n-1)/26))s=String.fromCharCode(65+(n-1)%26)+s;return s;};
/** Excel serial day for a yyyy-mm-dd date (no time zone shift). */
export function excelDay(day:string){const [y,m,d]=day.slice(0,10).split('-').map(Number);return (Date.UTC(y,m-1,d)-Date.UTC(1899,11,30))/86400000;}

// Style indexes (cellXfs). Keep in the same order as the <xf> list in stylesXml.
export const XS={plain:0,title:1,subtitle:2,cardLabel:3,cardMoney:4,cardCount:5,head:6,text:7,center:8,date:9,money:10,profit:11,count:12,missing:13,totalLabel:14,totalMoney:15,totalCount:16,note:17,cardProfit:18,totalProfit:19} as const;
const MONEY='#,##0.00 "₪";[Red]-#,##0.00 "₪"';
function stylesXml(){
 const fonts=['<font><sz val="11"/><color rgb="FF1F2937"/><name val="Arial"/><family val="2"/></font>',// 0 body
  '<font><b/><sz val="18"/><color rgb="FF0F2A4A"/><name val="Arial"/><family val="2"/></font>',// 1 title
  '<font><sz val="11"/><color rgb="FF64748B"/><name val="Arial"/><family val="2"/></font>',// 2 muted
  '<font><b/><sz val="10"/><color rgb="FF475569"/><name val="Arial"/><family val="2"/></font>',// 3 card label
  '<font><b/><sz val="15"/><color rgb="FF0F2A4A"/><name val="Arial"/><family val="2"/></font>',// 4 card value
  '<font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Arial"/><family val="2"/></font>',// 5 header
  '<font><b/><sz val="11"/><color rgb="FF15803D"/><name val="Arial"/><family val="2"/></font>',// 6 profit
  '<font><b/><sz val="11"/><color rgb="FFC2410C"/><name val="Arial"/><family val="2"/></font>',// 7 missing
  '<font><b/><sz val="11"/><color rgb="FF0F2A4A"/><name val="Arial"/><family val="2"/></font>',// 8 total
  '<font><i/><sz val="10"/><color rgb="FF64748B"/><name val="Arial"/><family val="2"/></font>',// 9 note
  '<font><b/><sz val="15"/><color rgb="FF15803D"/><name val="Arial"/><family val="2"/></font>'];// 10 card profit
 const fill=(rgb:string)=>`<fill><patternFill patternType="solid"><fgColor rgb="${rgb}"/><bgColor indexed="64"/></patternFill></fill>`;
 const fills=['<fill><patternFill patternType="none"/></fill>','<fill><patternFill patternType="gray125"/></fill>',fill('FFEEF4FF'),fill('FF1E3A8A'),fill('FFDCE7FB')];// 2 card, 3 header, 4 totals
 const line='<color rgb="FFD7DEE8"/>';
 const borders=['<border><left/><right/><top/><bottom/><diagonal/></border>',
  `<border><left/><right/><top/><bottom style="thin">${line}</bottom><diagonal/></border>`,// 1 row line
  '<border><left/><right/><top style="medium"><color rgb="FF1E3A8A"/></top><bottom style="medium"><color rgb="FF1E3A8A"/></bottom><diagonal/></border>',// 2 totals
  `<border><left style="thin"><color rgb="FFFFFFFF"/></left><right style="thin"><color rgb="FFFFFFFF"/></right><top style="thin"><color rgb="FFFFFFFF"/></top><bottom style="thin"><color rgb="FFFFFFFF"/></bottom><diagonal/></border>`];// 3 card gaps
 const al=(h:string,wrap=false)=>`<alignment horizontal="${h}" vertical="center"${wrap?' wrapText="1"':''} readingOrder="2"/>`;
 const xf=(num:number,font:number,fillId:number,border:number,align:string)=>`<xf numFmtId="${num}" fontId="${font}" fillId="${fillId}" borderId="${border}" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1">${align}</xf>`;
 const xfs=[xf(0,0,0,0,al('right')),// plain
  xf(0,1,0,0,al('right')),// title
  xf(0,2,0,0,al('right')),// subtitle
  xf(0,3,2,3,al('center',true)),// card label
  xf(164,4,2,3,al('center')),// card money
  xf(166,4,2,3,al('center')),// card count
  xf(0,5,3,3,al('center',true)),// header
  xf(0,0,0,1,al('right')),// text
  xf(0,0,0,1,al('center')),// center
  xf(165,0,0,1,al('center')),// date
  xf(164,0,0,1,al('center')),// money
  xf(164,6,0,1,al('center')),// profit
  xf(166,0,0,1,al('center')),// count
  xf(0,7,0,1,al('center')),// missing
  xf(0,8,4,2,al('right')),// total label
  xf(164,8,4,2,al('center')),// total money
  xf(166,8,4,2,al('center')),// total count
  xf(0,9,0,0,al('right',true)),// note
  xf(164,10,2,3,al('center')),// card profit
  xf(164,6,4,2,al('center'))];// total profit
 return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">'
  +`<numFmts count="3"><numFmt numFmtId="164" formatCode="${esc(MONEY)}"/><numFmt numFmtId="165" formatCode="dd.mm.yyyy"/><numFmt numFmtId="166" formatCode="#,##0"/></numFmts>`
  +`<fonts count="${fonts.length}">${fonts.join('')}</fonts><fills count="${fills.length}">${fills.join('')}</fills><borders count="${borders.length}">${borders.join('')}</borders>`
  +'<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>'
  +`<cellXfs count="${xfs.length}">${xfs.join('')}</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;
}
function sheetXml(sh:XSheet){
 const rows=sh.rows.map((row,i)=>{const r=i+1,ht=sh.heights?.[r];const cells=(row||[]).map((c,j)=>{if(!c)return '';const ref=colName(j)+r,s=c.s?` s="${c.s}"`:'';
   if(c.f)return `<c r="${ref}"${s}><f>${esc(c.f)}</f>${typeof c.v==='number'?`<v>${c.v}</v>`:''}</c>`;
   if(typeof c.v==='number'&&Number.isFinite(c.v))return `<c r="${ref}"${s}><v>${c.v}</v></c>`;
   if(c.v===null||c.v===undefined||c.v==='')return `<c r="${ref}"${s}/>`;
   return `<c r="${ref}"${s} t="inlineStr"><is><t xml:space="preserve">${esc(c.v)}</t></is></c>`;}).join('');
  return `<row r="${r}"${ht?` ht="${ht}" customHeight="1"`:''}>${cells}</row>`;}).join('');
 const fr=sh.freezeRows||0,pane=fr?`<pane ySplit="${fr}" topLeftCell="A${fr+1}" activePane="bottomLeft" state="frozen"/><selection pane="bottomLeft" activeCell="A${fr+1}" sqref="A${fr+1}"/>`:'';
 return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">'
  +'<sheetPr><pageSetUpPr fitToPage="1"/></sheetPr>'
  +`<sheetViews><sheetView rightToLeft="1" showGridLines="0" workbookViewId="0">${pane}</sheetView></sheetViews><sheetFormatPr defaultRowHeight="20" customHeight="1"/>`
  +`<cols>${sh.widths.map((w,i)=>`<col min="${i+1}" max="${i+1}" width="${w}" customWidth="1"/>`).join('')}</cols>`
  +`<sheetData>${rows}</sheetData>`+(sh.filter?`<autoFilter ref="${sh.filter}"/>`:'')
  +(sh.merges?.length?`<mergeCells count="${sh.merges.length}">${sh.merges.map(m=>`<mergeCell ref="${m}"/>`).join('')}</mergeCells>`:'')
  +'<pageMargins left="0.4" right="0.4" top="0.5" bottom="0.5" header="0.3" footer="0.3"/>'
  +`<pageSetup paperSize="9" orientation="${sh.landscape===false?'portrait':'landscape'}" fitToWidth="1" fitToHeight="0"/></worksheet>`;
}
export function styledWorkbook(sheets:XSheet[]){
 const names=sheets.map(s=>s.name.replace(/[\\/?*[\]:]/g,' ').slice(0,31)||'גיליון');
 const files:Record<string,Uint8Array>={
  '[Content_Types].xml':strToU8('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>'+sheets.map((_,i)=>`<Override PartName="/xl/worksheets/sheet${i+1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')+'</Types>'),
  '_rels/.rels':strToU8('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>'),
  'xl/workbook.xml':strToU8('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><bookViews><workbookView/></bookViews><sheets>'+names.map((n,i)=>`<sheet name="${esc(n)}" sheetId="${i+1}" r:id="rId${i+1}"/>`).join('')+'</sheets>'
   +(sheets.some(s=>s.filter)?'<definedNames>'+sheets.map((s,i)=>s.filter?`<definedName name="_xlnm._FilterDatabase" localSheetId="${i}" hidden="1">'${esc(names[i])}'!${s.filter.replace(/([A-Z]+)(\d+)/g,'$$$1$$$2')}</definedName>`:'').join('')+'</definedNames>':'')
   +'<calcPr calcId="191029" fullCalcOnLoad="1"/></workbook>'),
  'xl/_rels/workbook.xml.rels':strToU8('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'+sheets.map((_,i)=>`<Relationship Id="rId${i+1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i+1}.xml"/>`).join('')+`<Relationship Id="rId${sheets.length+1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`),
  'xl/styles.xml':strToU8(stylesXml())};
 sheets.forEach((s,i)=>{files[`xl/worksheets/sheet${i+1}.xml`]=strToU8(sheetXml(s));});
 return zipSync(files,{level:6});
}
/** Column width from the longest text in it (Hebrew and digits are about one unit per character in Arial 11). */
export function fitWidths(rows:(XCell|null)[][],from:number,min:number[],max=48){
 return min.map((m,j)=>{let w=m;for(const row of rows.slice(from)){const c=row?.[j];if(!c||c.v==null)continue;const len=typeof c.v==='number'?String(Math.round(c.v)).length+6:String(c.v).length;w=Math.max(w,len+3);}return Math.min(max,w);});
}
