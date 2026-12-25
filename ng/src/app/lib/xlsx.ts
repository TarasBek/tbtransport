/* eslint-disable max-lines-per-function -- a byte-level file format written in one place, so it can be checked against the spec */
/* 📊 Small Excel (.xlsx) writer without libraries (moved from shim/xlsx.js; the old app imports it from here).
   sheets: [{ name, widths:[..], rows:[[cell]] }]; cell: null | text | number | { v, s: style, f: formula, link: url } */
export const S = { text: 0, head: 1, eur: 2, date: 3, link: 4, bold: 5, eurB: 6, int: 7, intB: 8 };
export interface CellObj {
  v: string | number;
  s?: number;
  f?: string;
  link?: string;
}
export type Cell = null | undefined | string | number | CellObj;
export interface Sheet {
  name: string;
  widths: number[];
  rows: Cell[][];
  freeze?: boolean;
}
const enc = new TextEncoder();
/* control characters are not allowed in XML and would make Excel call the file damaged */
const X = (t: unknown): string =>
  String(t)
    // eslint-disable-next-line no-control-regex -- removing control characters is the point here
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, '')
    .replace(
      /[&<>"]/g,
      (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] as string,
    );
export const colName = (i: number): string => {
  let s = '';
  for (i++; i > 0; i = Math.floor((i - 1) / 26)) s = String.fromCharCode(65 + ((i - 1) % 26)) + s;
  return s;
};
export const excelDate = (iso: string): number =>
  Math.round(
    (Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)) - Date.UTC(1899, 11, 30)) /
      864e5,
  );
const CRC = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();
const crc = (b: Uint8Array): number => {
  let c = 0xffffffff;
  for (const x of b) c = CRC[(c ^ x) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};
interface ZipFile {
  name: Uint8Array;
  data: Uint8Array;
  off: number;
  crc: number;
}
function zip(files: [string, string][]): Uint8Array {
  const parts: Uint8Array[] = [],
    dir: ZipFile[] = [];
  let off = 0;
  const head = (sig: number, f: ZipFile, extra?: boolean): Uint8Array => {
    const b = new DataView(new ArrayBuffer(extra ? 46 : 30));
    let p = 0;
    const w2 = (v: number): void => {
        b.setUint16(p, v, true);
        p += 2;
      },
      w4 = (v: number): void => {
        b.setUint32(p, v, true);
        p += 4;
      };
    w4(sig);
    if (extra) w2(20);
    w2(20);
    w2(0x800);
    w2(0);
    w2(0);
    w2(0x5c21);
    w4(f.crc);
    w4(f.data.length);
    w4(f.data.length);
    w2(f.name.length);
    w2(0);
    if (extra) {
      w2(0);
      w2(0);
      w2(0);
      w4(0);
      w4(f.off);
    }
    return new Uint8Array(b.buffer);
  };
  files.forEach(([n, txt]) => {
    const data = enc.encode(txt),
      f: ZipFile = { name: enc.encode(n), data, off, crc: crc(data) };
    const h = head(0x04034b50, f);
    parts.push(h, f.name, f.data);
    off += h.length + f.name.length + f.data.length;
    dir.push(f);
  });
  let dl = 0;
  dir.forEach((f) => {
    const h = head(0x02014b50, f, true);
    parts.push(h, f.name);
    dl += h.length + f.name.length;
  });
  const e = new DataView(new ArrayBuffer(22));
  e.setUint32(0, 0x06054b50, true);
  e.setUint16(8, dir.length, true);
  e.setUint16(10, dir.length, true);
  e.setUint32(12, dl, true);
  e.setUint32(16, off, true);
  parts.push(new Uint8Array(e.buffer));
  const out = new Uint8Array(parts.reduce((a, p) => a + p.length, 0));
  let p = 0;
  parts.forEach((x) => {
    out.set(x, p);
    p += x.length;
  });
  return out;
}
const H = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n',
  NS = 'http://schemas.openxmlformats.org/',
  M = NS + 'spreadsheetml/2006/main',
  R = NS + 'officeDocument/2006/relationships',
  PR = NS + 'package/2006/relationships';
const STYLES =
  H +
  `<styleSheet xmlns="${M}"><numFmts count="3"><numFmt numFmtId="164" formatCode="#,##0.00"/><numFmt numFmtId="165" formatCode="dd\\.mm\\.yyyy"/><numFmt numFmtId="166" formatCode="#,##0"/></numFmts>
<fonts count="3"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font><font><u/><sz val="11"/><color rgb="FF1D4F9C"/><name val="Calibri"/></font></fonts>
<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFE6E2DA"/></patternFill></fill></fills>
<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="9">${[
    [0, 0, 0],
    [0, 1, 2],
    [164, 0, 0],
    [165, 0, 0],
    [0, 2, 0],
    [0, 1, 0],
    [164, 1, 0],
    [166, 0, 0],
    [166, 1, 0],
  ]
    .map(
      ([n, f, l]) =>
        `<xf numFmtId="${n}" fontId="${f}" fillId="${l}" borderId="0" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1"/>`,
    )
    .join(
      '',
    )}</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;
export function buildXlsx(sheets: Sheet[]): Uint8Array {
  const files: [string, string][] = [];
  sheets.forEach((sh, n) => {
    const links: [string, string][] = [];
    const rows = sh.rows
      .map(
        (r, y) =>
          `<row r="${y + 1}">` +
          r
            .map((c, x) => {
              if (c == null || c === '') return '';
              const o: CellObj = typeof c === 'object' ? c : { v: c };
              const ref = colName(x) + (y + 1),
                s = o.s ? ` s="${o.s}"` : '';
              if (o.link) links.push([ref, o.link]);
              if (typeof o.v === 'number')
                return `<c r="${ref}"${s}>${o.f ? '<f>' + X(o.f) + '</f>' : ''}<v>${o.v}</v></c>`;
              return `<c r="${ref}"${s} t="inlineStr"><is><t xml:space="preserve">${X(String(o.v).slice(0, 32000))}</t></is></c>`;
            })
            .join('') +
          '</row>',
      )
      .join('');
    files.push([
      `xl/worksheets/sheet${n + 1}.xml`,
      H +
        `<worksheet xmlns="${M}" xmlns:r="${R}"><sheetViews><sheetView workbookViewId="0">${sh.freeze ? '<pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/>' : ''}</sheetView></sheetViews><cols>${sh.widths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('')}</cols><sheetData>${rows}</sheetData>${links.length ? '<hyperlinks>' + links.map((l, i) => `<hyperlink ref="${l[0]}" r:id="rId${i + 1}"/>`).join('') + '</hyperlinks>' : ''}<pageSetup paperSize="9" orientation="landscape"/></worksheet>`,
    ]);
    if (links.length)
      files.push([
        `xl/worksheets/_rels/sheet${n + 1}.xml.rels`,
        H +
          `<Relationships xmlns="${PR}">${links.map((l, i) => `<Relationship Id="rId${i + 1}" Type="${R}/hyperlink" Target="${X(l[1])}" TargetMode="External"/>`).join('')}</Relationships>`,
      ]);
  });
  const CT = 'application/vnd.openxmlformats-officedocument.spreadsheetml.';
  files.unshift(
    [
      '[Content_Types].xml',
      H +
        `<Types xmlns="${NS}package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${CT}sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="${CT}styles+xml"/>${sheets.map((s, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="${CT}worksheet+xml"/>`).join('')}</Types>`,
    ],
    [
      '_rels/.rels',
      H +
        `<Relationships xmlns="${PR}"><Relationship Id="rId1" Type="${R}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    ],
    [
      'xl/workbook.xml',
      H +
        `<workbook xmlns="${M}" xmlns:r="${R}"><sheets>${sheets.map((s, i) => `<sheet name="${X(s.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`,
    ],
    [
      'xl/_rels/workbook.xml.rels',
      H +
        `<Relationships xmlns="${PR}">${sheets.map((s, i) => `<Relationship Id="rId${i + 1}" Type="${R}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${sheets.length + 1}" Type="${R}/styles" Target="styles.xml"/></Relationships>`,
    ],
    ['xl/styles.xml', STYLES],
  );
  return zip(files);
}
