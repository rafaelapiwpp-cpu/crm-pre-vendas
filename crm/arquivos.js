/* Lê CSV e Excel (.xlsx) e grava a planilha mestre, sem biblioteca de fora. */
const u16 = (b, o) => b[o] | b[o + 1] << 8, u32 = (b, o) => (b[o] | b[o + 1] << 8 | b[o + 2] << 16 | b[o + 3] << 24) >>> 0;
const fluxo = async (dados, F, modo) => new Uint8Array(await new Response(new Blob([dados]).stream().pipeThrough(new F(modo))).arrayBuffer());

async function abrirZip(buf) {
  const b = new Uint8Array(buf), arq = new Map(); let fim = -1;
  for (let i = b.length - 22; i >= Math.max(0, b.length - 65557); i--) if (u32(b, i) === 0x06054b50) { fim = i; break; }
  if (fim < 0) throw new Error('formato');
  const n = u16(b, fim + 10); let p = u32(b, fim + 16);
  if (n === 0xffff || p === 0xffffffff) throw new Error('grande');
  for (let k = 0; k < n && u32(b, p) === 0x02014b50; k++) {
    const nome = new TextDecoder().decode(b.subarray(p + 46, p + 46 + u16(b, p + 28)));
    arq.set(nome, { metodo: u16(b, p + 10), tam: u32(b, p + 20), real: u32(b, p + 24), local: u32(b, p + 42) });
    p += 46 + u16(b, p + 28) + u16(b, p + 30) + u16(b, p + 32);
  }
  return async nome => {
    const a = arq.get(nome); if (!a) return null;
    if (a.real > 150e6) throw new Error('grande');
    const ini = a.local + 30 + u16(b, a.local + 26) + u16(b, a.local + 28), d = b.subarray(ini, ini + a.tam);
    return a.metodo === 0 ? d : fluxo(d, DecompressionStream, 'deflate-raw');
  };
}

const coluna = ref => { let n = 0; for (const ch of ref) { const k = ch.charCodeAt(0); if (k < 65 || k > 90) break; n = n * 26 + k - 64; } return n - 1; };
const numero = v => v === '' ? '' : /^-?\d+$/.test(v) ? v : Number.isFinite(+v) ? String(+v) : v;
export async function lerXlsx(buf) {
  const ler = await abrirZip(buf), els = (no, tag) => no ? [...no.getElementsByTagNameNS('*', tag)] : [];
  const xml = async nome => { const d = await ler(nome); return d && new DOMParser().parseFromString(new TextDecoder().decode(d), 'application/xml'); };
  const livro = await xml('xl/workbook.xml'); if (!livro) throw new Error('formato');
  const alvo = {}; for (const r of els(await xml('xl/_rels/workbook.xml.rels'), 'Relationship')) alvo[r.getAttribute('Id')] = r.getAttribute('Target');
  const textos = els(await xml('xl/sharedStrings.xml'), 'si').map(si => els(si, 't').filter(t => t.parentNode.localName !== 'rPh').map(t => t.textContent).join(''));
  const abas = [];
  for (const s of els(livro, 'sheet')) {
    let t = alvo[s.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id')] || '';
    const doc = await xml(t.startsWith('/') ? t.slice(1) : 'xl/' + t); if (!doc) continue;
    const linhas = [];
    for (const row of els(doc, 'row')) {
      const lin = []; let c = 0;
      for (const cel of els(row, 'c')) {
        const ref = cel.getAttribute('r'), tipo = cel.getAttribute('t'), v = els(cel, 'v')[0]?.textContent ?? '';
        if (ref) c = coluna(ref);
        lin[c++] = tipo === 's' ? textos[+v] ?? '' : tipo === 'inlineStr' ? els(cel, 't').map(x => x.textContent).join('') : tipo === 'b' ? (v === '1' ? 'sim' : 'não') : tipo === 'str' || tipo === 'e' ? v : numero(v);
      }
      if (lin.some(x => String(x ?? '').trim())) linhas.push(Array.from(lin, x => x ?? ''));
    }
    abas.push({ nome: s.getAttribute('name') || 'Planilha', linhas });
  }
  return abas;
}

export function lerCsv(txt) {
  txt = txt.replace(/^\uFEFF/, '');
  const amostra = txt.slice(0, 8000), sep = [';', '\t', ','].map(s => [s, amostra.split(s).length]).sort((a, b) => b[1] - a[1])[0][0];
  const linhas = []; let lin = [], cel = '', aspas = false;
  for (let i = 0; i < txt.length; i++) {
    const ch = txt[i];
    if (aspas) { if (ch !== '"') cel += ch; else if (txt[i + 1] === '"') { cel += '"'; i++; } else aspas = false; }
    else if (ch === '"' && cel === '') aspas = true;
    else if (ch === sep) { lin.push(cel); cel = ''; }
    else if (ch === '\n' || ch === '\r') { if (ch === '\r' && txt[i + 1] === '\n') i++; lin.push(cel); linhas.push(lin); lin = []; cel = ''; }
    else cel += ch;
  }
  if (cel !== '' || lin.length) { lin.push(cel); linhas.push(lin); }
  return linhas.filter(l => l.some(c => c.trim()));
}
function texto(buf) {
  const b = new Uint8Array(buf);
  if (b[0] === 0xff && b[1] === 0xfe) return new TextDecoder('utf-16le').decode(buf);
  try { return new TextDecoder('utf-8', { fatal: true }).decode(buf); } catch { return new TextDecoder('windows-1252').decode(buf); }
}
/* Devolve [{ nome, linhas }], uma entrada por aba. Erros: 'grande', 'xls', 'formato'. */
export async function lerArquivo(arq) {
  if (arq.size > 20e6) throw new Error('grande');
  const buf = await arq.arrayBuffer(), b = new Uint8Array(buf);
  if (b[0] === 0xd0 && b[1] === 0xcf) throw new Error('xls');
  if (b[0] === 0x50 && b[1] === 0x4b) return lerXlsx(buf);
  if (b.subarray(0, 2000).includes(0)) throw new Error('formato');
  return [{ nome: arq.name, linhas: lerCsv(texto(buf)) }];
}

/* ---------- gravar .xlsx ---------- */
const TAB = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
const crc32 = b => { let c = 0xffffffff; for (let i = 0; i < b.length; i++) c = TAB[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
async function zip(arquivos) {
  const partes = [], central = []; let pos = 0;
  for (const [nome, conteudo] of arquivos) {
    const n = new TextEncoder().encode(nome), bruto = new TextEncoder().encode(conteudo), d = await fluxo(bruto, CompressionStream, 'deflate-raw');
    const comum = v => { v.setUint16(0, 20, true); v.setUint16(2, 0x0800, true); v.setUint16(4, 8, true); v.setUint16(8, 0x21, true); v.setUint32(10, crc32(bruto), true); v.setUint32(14, d.length, true); v.setUint32(18, bruto.length, true); v.setUint16(22, n.length, true); };
    const loc = new DataView(new ArrayBuffer(30)); loc.setUint32(0, 0x04034b50, true); comum(new DataView(loc.buffer, 4));
    const cen = new DataView(new ArrayBuffer(46)); cen.setUint32(0, 0x02014b50, true); cen.setUint16(4, 20, true); comum(new DataView(cen.buffer, 6)); cen.setUint32(42, pos, true);
    partes.push(loc.buffer, n, d); central.push(cen.buffer, n); pos += 30 + n.length + d.length;
  }
  const fim = new DataView(new ArrayBuffer(22)); fim.setUint32(0, 0x06054b50, true); fim.setUint16(8, arquivos.length, true); fim.setUint16(10, arquivos.length, true);
  fim.setUint32(12, central.reduce((s, x) => s + x.byteLength, 0), true); fim.setUint32(16, pos, true);
  return new Blob([...partes, ...central, fim.buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
}
const xe = s => String(s ?? '').slice(0, 32000).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const letras = i => { let s = ''; for (i++; i > 0; i = Math.floor((i - 1) / 26)) s = String.fromCharCode(65 + (i - 1) % 26) + s; return s; };
const X = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>', NS = 'http://schemas.openxmlformats.org/', M = NS + 'spreadsheetml/2006/main', R = NS + 'officeDocument/2006/relationships', P = NS + 'package/2006/', CT = 'application/vnd.openxmlformats-officedocument.spreadsheetml.';
function folha(linhas) {
  const larg = (linhas[0] || []).map((_, c) => Math.min(60, Math.max(10, ...linhas.slice(0, 300).map(l => String(l[c] ?? '').length + 2))));
  const cel = (v, r, c) => v === '' || v == null ? '' : `<c r="${letras(c)}${r + 1}"${r ? '' : ' s="1"'}${typeof v === 'number' && Number.isFinite(v) ? `><v>${v}</v>` : ` t="inlineStr"><is><t xml:space="preserve">${xe(v)}</t></is>`}</c>`;
  return `${X}<worksheet xmlns="${M}"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>${larg.length ? `<cols>${larg.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('')}</cols>` : ''}<sheetData>${linhas.map((l, r) => `<row r="${r + 1}">${l.map((v, c) => cel(v, r, c)).join('')}</row>`).join('')}</sheetData></worksheet>`;
}
/* abas = { 'Nome da aba': [[cabeçalho...], [linha...]] }. A primeira linha fica em negrito e congelada. */
export function gravarXlsx(abas) {
  const nomes = Object.keys(abas), cada = f => nomes.map((n, i) => f(n, i + 1)).join('');
  return zip([
    ['[Content_Types].xml', `${X}<Types xmlns="${P}content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${CT}sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="${CT}styles+xml"/>${cada((n, i) => `<Override PartName="/xl/worksheets/sheet${i}.xml" ContentType="${CT}worksheet+xml"/>`)}</Types>`],
    ['_rels/.rels', `${X}<Relationships xmlns="${P}relationships"><Relationship Id="rId1" Type="${R}/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    ['xl/workbook.xml', `${X}<workbook xmlns="${M}" xmlns:r="${R}"><sheets>${cada((n, i) => `<sheet name="${xe(n.replace(/[\[\]:*?\/\\]/g, ' ').slice(0, 31))}" sheetId="${i}" r:id="rId${i}"/>`)}</sheets></workbook>`],
    ['xl/_rels/workbook.xml.rels', `${X}<Relationships xmlns="${P}relationships">${cada((n, i) => `<Relationship Id="rId${i}" Type="${R}/worksheet" Target="worksheets/sheet${i}.xml"/>`)}<Relationship Id="rId${nomes.length + 1}" Type="${R}/styles" Target="styles.xml"/></Relationships>`],
    ['xl/styles.xml', `${X}<styleSheet xmlns="${M}"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`],
    ...nomes.map((n, i) => [`xl/worksheets/sheet${i + 1}.xml`, folha(abas[n])]),
  ]);
}
