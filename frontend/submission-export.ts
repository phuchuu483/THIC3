import {strToU8,zipSync} from 'fflate';

type Cell=string|number|null;
const main='http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const rel='http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const pkg='http://schemas.openxmlformats.org/package/2006/relationships';
const content='application/vnd.openxmlformats-officedocument.spreadsheetml.';
const widths=[10,26,20,35,12,16,16,22,22,14,14,14,12,12,12,14];
function cell(x:Cell,heading:boolean){
 if(x===null)return '<c/>';
 if(typeof x==='number')return '<c><v>'+x+'</v></c>';
 // Inline strings preserve usernames and keep user text out of formula cells.
 const text=x.replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\ufffe\uffff]/g,'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
 return '<c t="inlineStr" s="'+(heading?1:0)+'"><is><t xml:space="preserve">'+text+'</t></is></c>';
}
export function downloadResults(rows:Cell[][]){
 const range='A1:P'+rows.length;
 const sheet=`<worksheet xmlns="${main}"><dimension ref="${range}"/>
  <sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>
  <cols>${widths.map((w,i)=>`<col min="${i+1}" max="${i+1}" width="${w}" customWidth="1"/>`).join('')}</cols>
  <sheetData>${rows.map((r,i)=>'<row r="'+(i+1)+'">'+r.map(v=>cell(v,i===0)).join('')+'</row>').join('')}</sheetData>
  <autoFilter ref="${range}"/></worksheet>`;
 const styles=`<styleSheet xmlns="${main}">
  <fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><color rgb="FFFFFFFF"/><sz val="11"/><name val="Calibri"/></font></fonts>
  <fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF195135"/><bgColor indexed="64"/></patternFill></fill></fills>
  <borders count="1"><border/></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
  <cellXfs count="2"><xf xfId="0" numFmtId="0" fontId="0" fillId="0" borderId="0"/><xf xfId="0" numFmtId="0" fontId="1" fillId="2" borderId="0" applyFill="1" applyFont="1"/></cellXfs>
  <cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;
 const bytes=zipSync({
  '[Content_Types].xml':strToU8(`<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
   <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
   <Default Extension="xml" ContentType="application/xml"/>
   <Override PartName="/xl/workbook.xml" ContentType="${content}sheet.main+xml"/>
   <Override PartName="/xl/styles.xml" ContentType="${content}styles+xml"/>
   <Override PartName="/xl/worksheets/sheet1.xml" ContentType="${content}worksheet+xml"/></Types>`),
  '_rels/.rels':strToU8(`<Relationships xmlns="${pkg}"><Relationship Id="rId1" Type="${rel}/officeDocument" Target="xl/workbook.xml"/></Relationships>`),
  'xl/workbook.xml':strToU8(`<workbook xmlns="${main}" xmlns:r="${rel}"><sheets><sheet name="Bài làm" sheetId="1" r:id="rId1"/></sheets></workbook>`),
  'xl/_rels/workbook.xml.rels':strToU8(`<Relationships xmlns="${pkg}"><Relationship Id="rId1" Type="${rel}/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${rel}/styles" Target="styles.xml"/></Relationships>`),
  'xl/styles.xml':strToU8(styles),'xl/worksheets/sheet1.xml':strToU8(sheet)
 });
 const link=document.createElement('a');
 link.href=URL.createObjectURL(new Blob([new Uint8Array(bytes)],{type:content+'sheet'}));
 link.download='Hoc-Vui-Bai-lam.xlsx';
 link.click();
 setTimeout(()=>URL.revokeObjectURL(link.href),30000);
}
