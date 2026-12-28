/* Gráficos do painel: barras em HTML, linhas em SVG na largura real da tela, faíscas, anel de meta e a tabela com os números.
   Os valores das dicas entram sempre como texto. */
import { html, esc, depois, mostraDica, semDica, $ } from './base.js';

export const pct = (x, casas = 0) => x == null || !Number.isFinite(x) ? '–' : (x * 100).toFixed(casas).replace('.', ',') + '%';
export const ddmm = d => d.slice(8, 10) + '/' + d.slice(5, 7);

/* Barras horizontais. itens: [{ nome, sub, valor, txt, txt2, dica, cor, top }]. */
export function barras(itens, max) {
  const m = max ?? Math.max(0, ...itens.map(i => i.valor || 0));
  return html`<ul class="barras">${itens.map(i => html`<li class="${i.top ? 'top' : ''} ${i.cls || ''}" tabindex="0" data-dica="${i.dica || ''}" ${i.cor ? html`style="--c:${i.cor}"` : ''}>
    <span class="nome-b">${i.nome}${i.sub ? html`<small>${i.sub}</small>` : ''}</span><span class="val">${i.txt}${i.txt2 ? html`<small>${i.txt2}</small>` : ''}</span>
    <span class="trilho"><i style="width:${m > 0 && i.valor > 0 ? Math.max(2, i.valor / m * 100).toFixed(1) : 0}%"></i></span></li>`)}</ul>`;
}

/* Faísca: a tendência de um indicador dentro do cartão. */
export function faisca(vals, cor = 'var(--rosa)') {
  if (!vals?.length || !vals.some(v => v > 0)) return html`<svg class="faisca" viewBox="0 0 100 34" preserveAspectRatio="none" aria-hidden="true"><path d="M0 32 H100" style="stroke:var(--linha)"/></svg>`;
  const max = Math.max(...vals), n = vals.length, pt = vals.map((v, i) => `${(n === 1 ? 50 : i / (n - 1) * 100).toFixed(2)} ${(31 - v / max * 27).toFixed(2)}`);
  const d = 'M' + pt.join(' L');
  return html`<svg class="faisca" viewBox="0 0 100 34" preserveAspectRatio="none" aria-hidden="true"><path class="ar" d="${d} L100 34 L0 34 Z" style="fill:${cor}"/><path d="${d}" style="stroke:${cor}"/></svg>`;
}

/* Anel de meta. */
export function anel(frac, grande, pequeno, rotulo) {
  const r = 54, c = 2 * Math.PI * r, f = Math.max(0, Math.min(1, frac || 0));
  return html`<div class="anel" role="img" aria-label="${rotulo || ''}"><svg viewBox="0 0 132 132" aria-hidden="true"><circle class="tr" cx="66" cy="66" r="${r}"/>
    <circle class="vl" cx="66" cy="66" r="${r}" stroke-dasharray="${(f * c).toFixed(1)} ${c.toFixed(1)}" ${f ? '' : html`style="opacity:0"`}/></svg><div><b>${grande}</b><small>${pequeno}</small></div></div>`;
}

/* Tabela com os números de um gráfico, para ler sem depender da cor ou do mouse. */
export const tabela = (id, cab, linhas, resumo = 'Ver os números') => html`<details class="ver-tab" id="${id}"><summary>${resumo}</summary>
  <div class="tabela-cx"><table class="tabela tt"><thead><tr>${cab.map(c => html`<th>${c}</th>`)}</tr></thead><tbody>${linhas.map(l => html`<tr>${l.map(c => html`<td>${c}</td>`)}</tr>`)}</tbody></table></div></details>`;

/* ---------- gráfico de linhas ----------
   linha(id, { titulo, rotulos, series: [{ nome, cor, vals, area }], ref: { nome, vals }, fmt }) devolve o lugar do gráfico;
   o desenho acontece depois, na largura real, e de novo quando a largura muda. */
const DADOS = new Map();
export function linha(id, d) {
  DADOS.set(id, d);
  return html`<div class="graf-l" data-graf="${id}" role="img" aria-label="${d.titulo || ''}"></div>`;
}
function topo(v) {
  if (v <= 4) return 4;
  const p = 10 ** Math.floor(Math.log10(v)), f = v / p, k = f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 4 ? 4 : f <= 5 ? 5 : f <= 8 ? 8 : 10;
  return k * p;
}
function desenha(cx) {
  const d = DADOS.get(cx.dataset.graf), W = cx.clientWidth, H = cx.clientHeight;
  if (!d || !W || !H || (cx._w === W && cx._d === d)) return;
  cx._w = W; cx._d = d;
  const n = d.rotulos.length, fmt = d.fmt || (v => Math.round(v).toLocaleString('pt-BR'));
  const vals = [...d.series.flatMap(s => s.vals), ...(d.ref?.vals || [])], top = topo(Math.max(0, ...vals)), passos = top % 4 === 0 ? 4 : top % 5 === 0 ? 5 : 2;
  const ml = Math.max(28, String(fmt(top)).length * 7.5 + 12), mr = 12, mt = 10, mb = 26, iw = W - ml - mr, ih = H - mt - mb;
  const x = i => ml + (n <= 1 ? iw / 2 : i * iw / (n - 1)), y = v => mt + ih * (1 - v / top);
  let s = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" aria-hidden="true">`;
  for (let k = 0; k <= passos; k++) {
    const v = top * k / passos, yy = y(v).toFixed(1);
    s += `<line class="${k ? 'gr' : 'ex'}" x1="${ml}" x2="${W - mr}" y1="${yy}" y2="${yy}"/><text x="${ml - 8}" y="${(+yy + 4).toFixed(1)}" text-anchor="end">${esc(fmt(v))}</text>`;
  }
  const cabem = Math.max(2, Math.floor(iw / 62)), salto = Math.max(1, Math.ceil(n / cabem));
  for (let i = 0; i < n; i += salto) s += `<text x="${x(i).toFixed(1)}" y="${H - 6}" text-anchor="${n > 1 && i === 0 ? 'start' : 'middle'}">${esc(d.rotulos[i])}</text>`;
  const caminho = v => v.map((a, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(a).toFixed(1)}`).join(' ');
  for (const se of d.series) if (se.area && n > 1) s += `<path class="ar" d="${caminho(se.vals)} L${x(n - 1).toFixed(1)} ${y(0).toFixed(1)} L${x(0).toFixed(1)} ${y(0).toFixed(1)} Z" style="fill:${se.cor}"/>`;
  if (d.ref) s += `<path class="ref" d="${caminho(d.ref.vals)}"/>`;
  for (const se of d.series) s += n > 1 ? `<path class="ln" d="${caminho(se.vals)}" style="stroke:${se.cor}"/>` : `<circle class="pt" cx="${x(0)}" cy="${y(se.vals[0])}" r="4" style="fill:${se.cor}"/>`;
  s += `<g class="mira" style="display:none"><line class="cruz" y1="${mt}" y2="${mt + ih}"/>${d.series.map(se => `<circle class="pt" r="4.5" style="fill:${se.cor}"/>`).join('')}</g>`;
  s += `<rect x="${ml}" y="0" width="${iw}" height="${H}" fill="transparent"/></svg>`;
  cx.innerHTML = s;
  const svg = cx.firstChild, mira = svg.querySelector('.mira'), cruz = mira.querySelector('line'), pts = mira.querySelectorAll('circle');
  const mostra = ev => {
    const r = svg.getBoundingClientRect(), i = Math.max(0, Math.min(n - 1, Math.round(n <= 1 ? 0 : (ev.clientX - r.left - ml) / iw * (n - 1))));
    mira.style.display = ''; cruz.setAttribute('x1', x(i)); cruz.setAttribute('x2', x(i));
    d.series.forEach((se, k) => { pts[k].setAttribute('cx', x(i)); pts[k].setAttribute('cy', y(se.vals[i])); });
    const linhas = [d.dicaTitulo ? d.dicaTitulo(i) : d.rotulos[i], ...d.series.map(se => `${se.nome}: ${fmt(se.vals[i])}`), ...(d.ref ? [`${d.ref.nome}: ${fmt(d.ref.vals[i])}`] : [])];
    mostraDica(linhas.join('\n'), r.left + x(i), r.top + y(Math.max(...d.series.map(se => se.vals[i]))));
  };
  svg.addEventListener('pointermove', mostra);
  svg.addEventListener('pointerdown', mostra);
  svg.addEventListener('pointerleave', () => { mira.style.display = 'none'; semDica(); });
}
export const legenda = itens => html`<p class="legenda">${itens.map(([nome, cor, tipo]) => html`<span><i class="${tipo === 'q' ? 'q' : ''}" style="--c:${cor}${tipo === 'tr' ? ';background:none;border-top:2px dashed var(--tinta2);height:0' : ''}"></i>${nome}</span>`)}</p>`;

const todos = () => document.querySelectorAll('.graf-l[data-graf]').forEach(desenha);
depois.push(t => { t.querySelectorAll('.graf-l[data-graf]').forEach(desenha); t.querySelectorAll('.painel .tl').forEach(e => { e.scrollTop = e.scrollHeight; }); });
let quadro = 0;
new ResizeObserver(() => { cancelAnimationFrame(quadro); quadro = requestAnimationFrame(todos); }).observe($('tela'));
