/* Estado, banco de dados e peças comuns a todas as telas. */
import * as C from './core.js';
export { C };

export const S = { cfg: C.montaCfg(), numeros: [], leads: [], calls: [], modelos: [], cadencias: [], intencoes: [], perguntas: [], importacoes: [], execucoes: [], lotes: [] };
export const ui = {
  tela: 'inicio', hojeFiltro: 'todos', comMes: null, focoI: 0, focoK: null, focoQuer: null, rasc: {}, abriu: {}, liberado: 0, ficha: null, fichaModo: '', secao: {}, numId: null, respId: null, respQ: '',
  fil: { q: '', etapa: '', num: '', origem: '', campanha: '', tag: '', temp: '', semProx: false, parado: '' }, modoFunil: 'quadro', saidas: false, pag: 0, imp: null,
  msgAba: 'modelos', ed: null, edCad: null, pergs: null, ultCampo: null, cxFiltro: 'pend', cxAberto: null, escolha: {},
  relPer: '30', rotInstr: null,
};
export const amb = { db: null, sample: null, downloads: null, mcp: undefined, local: !!globalThis.__CRM_LOCAL__, online: !!globalThis.__CRM_ONLINE__, estado: 'carregando', confirmado: false, lento: false, erro: '', temCfg: false, brutos: {}, espera: {}, gravando: {}, pensando: {}, iaOff: false, soVer: false };
export const telas = {}, acoes = {}, entradas = {}, mudancas = {}, envios = {};
/* Funções chamadas depois de cada desenho da tela (ex.: os gráficos, que precisam da largura real). */
export const depois = [];
export const agora = () => Date.now();
export const $ = id => document.getElementById(id);

/* ---------- HTML seguro: tudo que entra num html`...` é texto, a não ser outro html`...` ---------- */
const TROCA = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => TROCA[c]);
class Cru { constructor(s) { this.s = s; } toString() { return this.s; } }
const fmt = x => x instanceof Cru ? x.s : Array.isArray(x) ? x.map(fmt).join('') : x === false || x == null ? '' : esc(x);
export const html = (p, ...v) => new Cru(p.reduce((a, s, i) => a + s + (i < v.length ? fmt(v[i]) : ''), ''));
export const cor = x => /^#[0-9a-f]{6}$/i.test(x || '') ? x : '#8a8f8c';
export const opcoes = (lista, atual) => lista.map(([v, t]) => html`<option value="${v}" ${String(v) === String(atual ?? '') ? 'selected' : ''}>${t}</option>`);
export const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;

/* ---------- tela sem dados: o que é, como começar e o botão do primeiro passo ---------- */
export const ICO = {
  funil: html`<svg viewBox="0 0 24 24"><path d="M4 5h16l-6 7.5V18l-4 2v-7.5z"/></svg>`,
  conversa: html`<svg viewBox="0 0 24 24"><path d="M20 11.5a8 8 0 0 1-11.7 7.1L4 20l1.3-4A8 8 0 1 1 20 11.5z"/><path d="M8.5 10h7M8.5 13.5h4"/></svg>`,
  numero: html`<svg viewBox="0 0 24 24"><rect x="6.5" y="2.5" width="11" height="19" rx="2.5"/><path d="M10.5 18.5h3"/></svg>`,
  mensagem: html`<svg viewBox="0 0 24 24"><path d="M5 4.5h14A1.5 1.5 0 0 1 20.5 6v9a1.5 1.5 0 0 1-1.5 1.5H9L4.5 20V6A1.5 1.5 0 0 1 5 4.5z"/><path d="M8.5 9h7M8.5 12.5h4.5"/></svg>`,
  rotina: html`<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/></svg>`,
  relatorio: html`<svg viewBox="0 0 24 24"><path d="M4 20h16"/><rect x="5.5" y="11" width="3" height="6.5" rx="1"/><rect x="10.5" y="6.5" width="3" height="11" rx="1"/><rect x="15.5" y="13" width="3" height="4.5" rx="1"/></svg>`,
  comissao: html`<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.5"/><path d="M14.6 9.3c-.5-.9-1.5-1.4-2.7-1.4-1.5 0-2.6.8-2.6 2s1 1.7 2.6 2.1c1.7.4 2.8 1 2.8 2.3s-1.2 2.1-2.8 2.1c-1.3 0-2.4-.6-2.9-1.6M12 6.4v1.5M12 16.4v1.3"/></svg>`,
  dados: html`<svg viewBox="0 0 24 24"><ellipse cx="12" cy="6" rx="7" ry="2.8"/><path d="M5 6v6c0 1.5 3.1 2.8 7 2.8s7-1.3 7-2.8V6M5 12v6c0 1.5 3.1 2.8 7 2.8s7-1.3 7-2.8v-6"/></svg>`,
  claude: html`<svg viewBox="0 0 24 24"><path d="M12 3.5v4M12 16.5v4M3.5 12h4M16.5 12h4M6 6l2.8 2.8M15.2 15.2 18 18M6 18l2.8-2.8M15.2 8.8 18 6"/></svg>`,
  google: html`<svg viewBox="0 0 24 24"><path d="M7 3.5h7l4 4v13H7z"/><path d="M14 3.5v4h4M10 12h5M10 15.5h5"/></svg>`,
};
export const guia = ({ icone, titulo, texto, passos = [], botoes = '', rodape = '' }) => html`<section class="guia">
  ${icone ? html`<span class="guia-ic" aria-hidden="true">${icone}</span>` : ''}
  <div class="guia-c"><h2>${titulo}</h2><p>${texto}</p>
    ${passos.length ? html`<ol class="guia-p">${passos.map(p => html`<li><span>${p}</span></li>`)}</ol>` : ''}
    ${botoes ? html`<div class="botoes">${botoes}</div>` : ''}${rodape ? html`<p class="sub">${rodape}</p>` : ''}</div></section>`;

/* ---------- datas, em palavras simples ---------- */
const ddmm = d => d.slice(8) + '/' + d.slice(5, 7);
export function dia(t) { const d = C.spDia(t), h = C.spDia(agora()); return d === h ? 'hoje' : d === C.maisDias(h, 1) ? 'amanhã' : d === C.maisDias(h, -1) ? 'ontem' : ddmm(d); }
export const dataHora = t => t ? dia(t) + ' às ' + C.spHora(t) : '';
export const diaSemana = t => new Date(t).toLocaleDateString('pt-BR', { timeZone: C.TZ, weekday: 'long', day: 'numeric', month: 'long' });
export function ha(t) { const m = Math.max(0, Math.round((agora() - Date.parse(t)) / 6e4)); return m < 1 ? 'agora' : m < 60 ? `há ${m} min` : m < 1440 ? `há ${Math.round(m / 60)} h` : `há ${Math.round(m / 1440)} d`; }

/* ---------- peças pequenas ---------- */
export const numero = id => S.numeros.find(n => n.id === id);
export const lead = id => S.leads.find(l => l.id === id);
export const nomeEtapa = id => S.cfg.etapas.find(e => e.id === id)?.nome || id;
export function chip(id, grande) {
  const n = numero(id);
  return n ? html`<span class="chip ${grande ? 'g' : ''}" style="--c:${cor(n.cor)}"><i></i><span>${n.apelido}</span></span>` : html`<span class="chip sem"><i></i><span>sem número</span></span>`;
}
export const etapaTag = id => html`<span class="etp e-${id}"><i></i>${nomeEtapa(id)}</span>`;
const TEMP = { quente: 'Quente', morno: 'Morno', frio: 'Frio' };
export const tempTag = t => TEMP[t] ? html`<span class="temp t-${t}">${TEMP[t]}</span>` : '';
export const sinal = nivel => html`<b class="sinal s-${nivel}" aria-hidden="true">${nivel === 'info' ? 'i' : nivel === 'bom' ? '✓' : '!'}</b>`;
export const iniciais = s => { const p = String(s || '').trim().split(/\s+/).filter(x => /^[\p{L}\d]/u.test(x)); return ((p[0]?.[0] || '') + (p.length > 1 ? p.at(-1)[0] : '')).toUpperCase() || '·'; };
export const avatar = (l, cls = '') => html`<span class="ava n ${cls}" aria-hidden="true">${iniciais(l.nome || l.empresa)}</span>`;

/* ---------- a fila do dia e as respostas que esperam, calculadas uma vez por desenho ---------- */
let memo = null, memoR = null;
export const F = () => memo ||= C.fila(S, agora());
export const R = () => memoR ||= S.leads.filter(l => l.pend && !l.naoContatar && !C.FORA.has(l.etapa)).sort((a, b) => a.ultIn < b.ultIn ? -1 : 1);

/* ---------- desenhar sem atrapalhar quem está digitando ou clicando ---------- */
let pedido = 0, adiado = false, apertado = false, dlgFn = null;
export const emUso = { arrastando: null };
addEventListener('pointerdown', () => { apertado = true; }, true);
for (const ev of ['pointerup', 'pointercancel']) addEventListener(ev, () => setTimeout(() => { apertado = false; }, 0), true);
document.addEventListener('focusout', () => { if (adiado) setTimeout(agendar, 120); });

/* Troca o conteúdo de uma área. Devolve false se há um campo de texto em uso ali dentro. */
export function troca(cx, conteudo) {
  const ativo = document.activeElement, dentro = ativo && cx.contains(ativo);
  if (dentro && ativo.matches('textarea,input:not([type=checkbox]):not([type=radio]):not([type=file]):not([type=button])')) return false;
  const idAtivo = dentro ? ativo.id : '', guarda = {}, rol = {};
  // Com a janela de escolher arquivo aberta, o campo de arquivo antigo volta para o lugar do novo: senão a escolha se perde.
  const arq = dentro && ativo.matches('input[type=file]') && ativo.id ? ativo : null;
  cx.querySelectorAll('[data-manter]').forEach(e => { if (e.id) guarda[e.id] = e.type === 'checkbox' || e.type === 'radio' ? e.checked : e.value; });
  cx.querySelectorAll('[data-rol]').forEach(e => { rol[e.dataset.rol] = [e.scrollLeft, e.scrollTop]; });
  const abertos = [...cx.querySelectorAll('details[id][open]')].map(e => e.id);
  cx.innerHTML = String(conteudo);
  if (arq) { const novo = $(arq.id); if (novo && novo !== arq) novo.replaceWith(arq); }
  for (const [id, v] of Object.entries(guarda)) { const e = $(id); if (e?.hasAttribute('data-manter')) e.type === 'checkbox' || e.type === 'radio' ? e.checked = v : e.value = v; }
  for (const id of abertos) { const e = $(id); if (e) e.open = true; }
  cx.querySelectorAll('[data-rol]').forEach(e => { const p = rol[e.dataset.rol]; if (p) { e.scrollLeft = p[0]; e.scrollTop = p[1]; } });
  if (idAtivo) $(idAtivo)?.focus({ preventScroll: true });
  return true;
}
export function agendar() {
  memo = memoR = null;
  if (!pedido) pedido = requestAnimationFrame(() => { pedido = 0; if (apertado || emUso.arrastando) return void setTimeout(agendar, 150); desenhar(); });
}
/* ---------- perfil do Chrome: qual número de WhatsApp está conectado neste navegador ----------
   Quem usa um perfil do Chrome para cada número abre o CRM em cada perfil e diz aqui qual número está nele.
   A escolha fica só neste navegador (cada perfil do Chrome guarda a sua). */
let perfilGuardado = null;
try { perfilGuardado = localStorage.getItem('crm-perfil') || null; } catch { /* sem armazenamento: vale para todos os números */ }
export const perfil = () => (perfilGuardado && S.numeros.find(n => n.id === perfilGuardado)) || null;
export function definirPerfil(id) {
  perfilGuardado = id || null;
  try { if (id) localStorage.setItem('crm-perfil', id); else localStorage.removeItem('crm-perfil'); } catch { /* ok: vale até fechar */ }
}
/* Só o que é do número deste perfil (ou tudo, se o navegador não tem número escolhido). */
export const doPerfil = t => { const p = perfil(); return p ? t.filter(i => i.num === p.id) : t; };
function perfilBotao() {
  const p = perfil();
  if (p) return html`<button class="btn perfil-b" data-a="perfil" title="Trocar o número deste perfil do Chrome"><span class="perfil-t">Neste perfil:</span>${chip(p.id)}</button>`;
  return S.numeros.length > 1 ? html`<button class="btn perfil-b vago" data-a="perfil" title="Diga qual número está conectado no WhatsApp deste perfil do Chrome"><span class="perfil-t">Qual número está aqui?</span></button>` : '';
}
export function desenhar() {
  memo = memoR = null; adiado = false;
  const t = $('tela'), pronto = amb.estado === 'pronto' && !amb.soVer, atual = ui.tela === 'foco' ? 'hoje' : ui.tela;
  document.querySelectorAll('#nav a, .lat-pe a').forEach(a => a.getAttribute('href') === '#' + atual ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  t.className = 'tela-' + ui.tela;
  $('eu').innerHTML = pronto && (S.cfg.eu || S.cfg.agencia) ? String(html`<span class="ava">${iniciais(S.cfg.eu || S.cfg.agencia)}</span><div><b>${S.cfg.eu || 'Sem nome'}</b><small>${S.cfg.agencia || 'Pré-vendas'}</small></div>`) : '';
  const nh = pronto ? doPerfil(F().todos).length : 0; $('n-hoje').textContent = nh || '';
  $('n-resp').textContent = pronto && R().length ? R().length : '';
  const np = pronto ? C.propostas(S).length : 0; $('n-rot').textContent = np || '';
  $('faixa').innerHTML = String(faixa());
  $('perfil').innerHTML = pronto ? String(perfilBotao()) : '';
  if (!pronto) { t.innerHTML = String(estado()); return; }
  if (!troca(t, telas[ui.tela]())) adiado = true;
  else for (const f of depois) try { f(t); } catch (e) { console.error(e); }
  if (dlgFn && $('dlg').open && !troca($('dlg-c'), dlgFn())) adiado = true;
}
function faixa() {
  const teste = S.leads.some(l => l.demo) || S.numeros.some(n => n.demo);
  return html`${amb.estado === 'pronto' && amb.lento && !amb.confirmado ? html`<p class="nota av">Sem conexão com os dados. O que aparece pode estar desatualizado.</p>` : ''}
    ${teste ? html`<p class="nota">Leads e números de teste: nada aqui chega a uma pessoa de verdade. Para apagar, vá em <a href="#config">Configurações</a>.</p>` : ''}
    ${S.cfg.demo && !teste ? html`<p class="nota av">O seu nome e o nome da agência ainda são de exemplo. Troque em <a href="#config">Configurações</a> antes de enviar mensagens.</p>` : ''}`;
}
function estado() {
  if (amb.estado === 'semdb') return html`<section class="vazio"><h1>Abra pelo Claude</h1><p>Este painel guarda os dados na sua conta do Claude. Abra o link dentro do Claude, com a conta certa, para ver e salvar tudo.</p></section>`;
  if (amb.estado === 'erro') return html`<section class="vazio"><h1>Não consegui abrir os dados</h1><p>${amb.erro}</p></section>`;
  if (amb.soVer) return html`<section class="vazio"><h1>A sua conta só pode ver</h1><p>Por segurança, os dados dos leads só aparecem para quem tem acesso de edição a este painel. Peça esse acesso a quem compartilhou o painel com você e abra o link de novo.</p></section>`;
  return html`<section class="vazio"><h1>Carregando os seus dados…</h1>${amb.lento ? html`<p>Está demorando mais que o normal. Confira a internet. Continuo tentando.</p>` : ''}</section>`;
}

/* ---------- janelas ---------- */
const casaToast = () => { const t = $('toast'), topo = [$('conf'), $('dlg')].find(d => d.open) || document.body; if (t.parentNode !== topo) topo.append(t); };
export function abrir(fn, classe = '') {
  dlgFn = fn; const d = $('dlg'); d.className = classe; $('dlg-c').innerHTML = String(fn());
  if (!d.open) d.showModal();
  d.scrollTop = 0; (d.querySelector('[data-foco]') || d).focus({ preventScroll: true }); casaToast();
}
export function fechar() { const d = $('dlg'); if (d.open) d.close(); }
let resolveConf = null;
/* Pergunta antes de qualquer coisa que não dá para desfazer. Devolve false, true ou o texto do campo. */
export function confirmar({ titulo, texto, ok = 'Confirmar', perigo, campo }) {
  return new Promise(res => {
    const d = $('conf');
    $('conf-c').innerHTML = String(html`<form class="caixa" data-f="conf"><h2>${titulo}</h2>${texto ? html`<p>${texto}</p>` : ''}
      ${campo ? html`<label for="conf-campo">${campo.rotulo}<input id="conf-campo" name="campo" type="${campo.tipo || 'text'}" ${campo.obrigatorio ? 'required' : ''} maxlength="200" value="${campo.valor || ''}"></label>` : ''}
      <div class="botoes fim"><button type="button" class="btn" data-a="conf-nao">Cancelar</button><button class="btn ${perigo ? 'per' : 'pri'}">${ok}</button></div></form>`);
    resolveConf = res; d.showModal(); (d.querySelector('input') || d.querySelector('button[type=button]')).focus(); casaToast();
  });
}
envios.conf = (form, dados) => { const r = resolveConf; resolveConf = null; $('conf').close(); r?.(String(dados.get('campo') ?? '').trim() || true); };
acoes['conf-nao'] = () => $('conf').close();
acoes.fechar = fechar;

let tToast = 0, acaoToast = null;
export function aviso(msg, op = {}) {
  const t = $('toast'); casaToast();
  t.innerHTML = String(html`<span>${msg}</span>${op.rotulo ? html`<button class="btn min" data-a="toast">${op.rotulo}</button>` : ''}`);
  t.classList.add('on'); acaoToast = op.acao || null; clearTimeout(tToast); tToast = setTimeout(() => t.classList.remove('on'), op.tempo || (op.rotulo ? 9000 : 5000));
}
acoes.toast = () => { const f = acaoToast; acaoToast = null; $('toast').classList.remove('on'); f?.(); };

/* ---------- banco de dados ---------- */
const porOrdem = (a, b) => (a.ordem ?? 99) - (b.ordem ?? 99) || (a.id < b.id ? -1 : 1);
const ORDEM = { lotes: (a, b) => a.criado < b.criado ? 1 : -1, numeros: porOrdem, modelos: porOrdem, cadencias: porOrdem, intencoes: porOrdem, perguntas: porOrdem, calls: (a, b) => a.em < b.em ? -1 : 1, importacoes: (a, b) => a.em < b.em ? 1 : -1, execucoes: (a, b) => a.ini < b.ini ? 1 : -1 };
const COLECOES = ['numeros', 'leads', 'calls', 'modelos', 'cadencias', 'intencoes', 'perguntas', 'importacoes', 'execucoes', 'lotes'];
const ERRO = { quota_exceeded: 'O espaço de dados do painel encheu. Apague o que não usa mais e tente de novo.', invalid_argument: 'Não consegui salvar. A sua conta pode estar só com permissão de leitura neste painel.', permission_denied: 'A sua conta só pode ver este painel, não mudar. Peça acesso de edição a quem compartilhou.', revoked: 'Você perdeu o acesso aos dados deste painel. Recarregue a página.', not_granted: 'Este painel está sem permissão para guardar dados.', resource_exhausted: 'Muitas gravações ao mesmo tempo. Espere um instante e tente de novo.', semdb: 'Abra o painel dentro do Claude para salvar.', unauthenticated: 'Seu acesso expirou. Entre de novo.', semconfig: 'O banco online do site ainda não foi ligado. Quem cuida do sistema precisa conferir as variáveis do Supabase na Netlify.', semtabela: 'O banco online ainda não foi preparado. Quem cuida do sistema precisa rodar o arquivo do banco no Supabase (SQL Editor).' };
const lidos = new WeakMap();
function ler(col, d) {
  const b = d.data(); let o = lidos.get(b);
  if (!o) { o = { ...b, id: d.id }; if (col === 'leads') { o.hist = C.histLista(b.hist); o.respostas = b.respostas || {}; o.tags = b.tags || []; } lidos.set(b, o); }
  return o;
}
export async function ligar() {
  for (let i = 0; i < 20 && !window.claude?.use; i++) await new Promise(r => setTimeout(r, 100));
  const cl = window.claude;
  if (!cl?.use) { amb.estado = 'semdb'; amb.mcp = null; return desenhar(); }
  const relogio = setTimeout(() => { amb.lento = true; desenhar(); }, 10000);
  Promise.resolve().then(() => cl.use('sample')).then(s => { amb.sample = s || null; agendar(); }).catch(() => {});
  Promise.resolve().then(() => cl.use('downloads')).then(d => { amb.downloads = d || null; agendar(); }).catch(() => {});
  // Os conectores do Google de quem abre o painel (só leitura). A permissão é pedida na primeira leitura, nunca aqui.
  Promise.resolve().then(() => cl.use('mcp')).then(m => { amb.mcp = m || null; agendar(); }).catch(() => { amb.mcp = null; agendar(); });
  // Quem só pode ver não lê os leads (regra do banco). Sem este aviso, o painel pareceria vazio.
  Promise.resolve().then(() => cl.use('user')).then(u => u?.can?.('data.write')).then(p => { if (p === false) { amb.soVer = true; agendar(); } }).catch(() => {});
  let db = null;
  try { db = await cl.use('db'); } catch (e) { console.error(e); }
  if (!db) { clearTimeout(relogio); amb.estado = 'semdb'; return desenhar(); }
  amb.db = db;
  const falta = new Set(['config', ...COLECOES]), certo = new Set();
  const chegou = (nome, meta) => {
    falta.delete(nome); meta?.fromCache ? certo.delete(nome) : certo.add(nome);
    if (!falta.size && amb.estado === 'carregando') amb.estado = 'pronto';
    if (certo.size === COLECOES.length + 1) { amb.confirmado = true; amb.lento = false; clearTimeout(relogio); }
    agendar();
  };
  const falha = e => { clearTimeout(relogio); amb.estado = 'erro'; amb.erro = ERRO[e?.code] || 'Recarregue a página para tentar de novo.'; console.error(e); desenhar(); };
  db.doc('config/geral').onSnapshot(s => { amb.temCfg = s.exists; S.cfg = C.montaCfg(s.exists ? s.data() : {}); chegou('config', s.metadata); }, falha);
  for (const c of COLECOES) db.collection(c).onSnapshot(s => {
    amb.brutos[c] = new Map(s.docs.map(d => [d.id, d.data()]));
    S[c] = s.docs.map(d => ler(c, d)); if (ORDEM[c]) S[c].sort(ORDEM[c]);
    chegou(c, s.metadata);
  }, falha);
}
/* Uma gravação por vez em cada documento. modo: 'update' (mistura), 'set' (troca tudo) ou 'delete'. */
const filas = new Map();
export function gravar(caminho, dados, modo = 'update') {
  if (!amb.db) return Promise.reject({ code: 'semdb' });
  const limpo = dados && JSON.parse(JSON.stringify(dados));
  const faz = async (vez = 0) => {
    try { const d = amb.db.doc(caminho); return await (modo === 'delete' ? d.delete() : d[modo](limpo)); }
    catch (e) { if (!['unavailable', 'resource_exhausted'].includes(e?.code) || vez > 1) throw e; await new Promise(r => setTimeout(r, 700 + Math.random() * 900 + vez * 2500)); return faz(vez + 1); }
  };
  const p = (filas.get(caminho) || Promise.resolve()).catch(() => {}).then(() => faz());
  filas.set(caminho, p); p.catch(() => {}).finally(() => { if (filas.get(caminho) === p) filas.delete(caminho); });
  return p;
}
export const falhou = e => { console.error(e); aviso(ERRO[e?.code] || 'Não consegui salvar. Tente de novo.'); };
export const salvarLead = (l, m) => gravar('leads/' + l.id, C.paraDoc(m));
export const salvarCfg = m => gravar('config/geral', amb.temCfg ? m : { ...C.CFG, ...m }, amb.temCfg ? 'update' : 'set');
export async function emLotes(itens, faz, aoAndar, juntos = 4) {
  let i = 0, feitos = 0;
  await Promise.all(Array.from({ length: Math.min(juntos, itens.length) }, async () => { while (i < itens.length) { await faz(itens[i++]); aoAndar?.(++feitos); } }));
}

/* ---------- cliques, digitação e formulários ---------- */
/* Enquanto uma ação ainda está gravando, um segundo clique nela não faz nada (evita registrar em dobro). */
const ocupados = new Set();
async function umaVez(chave, fn) { if (ocupados.has(chave)) return; ocupados.add(chave); try { await fn(); } finally { ocupados.delete(chave); } }
document.addEventListener('click', e => {
  const el = e.target.closest?.('[data-a]');
  if (!el || el.disabled || !acoes[el.dataset.a]) return;
  if (el.tagName !== 'A') e.preventDefault();
  umaVez(`a:${el.dataset.a}:${el.dataset.id || ''}`, () => acoes[el.dataset.a](el, e));
});
document.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches?.('[role=button][data-a]')) { e.preventDefault(); e.target.click(); } });
/* Botões que escrevem dentro do texto (ex.: "Inserir {{nome}}") não tiram o cursor do campo. */
document.addEventListener('mousedown', e => { if (e.target.closest?.('[data-semfoco]')) e.preventDefault(); });
document.addEventListener('focusout', e => { const el = e.target; if (el.matches?.('textarea[data-campo]')) ui.ultCampo = { id: el.id, ini: el.selectionStart, fim: el.selectionEnd }; });
document.addEventListener('input', e => { const el = e.target.closest?.('[data-i]'); if (el) entradas[el.dataset.i]?.(el, e); });
document.addEventListener('change', e => { const el = e.target.closest?.('[data-c]'); if (el) mudancas[el.dataset.c]?.(el, e); });
document.addEventListener('submit', e => { e.preventDefault(); const f = e.target, fn = envios[f.dataset.f]; if (fn) umaVez('f:' + f.dataset.f, () => fn(f, new FormData(f))); });
$('dlg').addEventListener('close', () => { dlgFn = null; ui.ficha = null; ui.fichaModo = ''; casaToast(); agendar(); });
$('conf').addEventListener('close', () => { const r = resolveConf; resolveConf = null; casaToast(); r?.(false); });

/* ---------- navegação pelo # do endereço ---------- */
export function ir(t) { if (location.hash === '#' + t) { ui.tela = t; desenhar(); } else location.hash = t; }
/* Abre uma tela já na parte certa (ex.: Dados e conexões, na parte do Claude). */
acoes['ir-sec'] = el => { ir(el.dataset.t); setTimeout(() => document.getElementById(el.dataset.s)?.scrollIntoView({ block: 'start', behavior: 'smooth' }), 60); };
export function rota() { fechaMenu(); const t = location.hash.slice(1); if (telas[t] && t !== ui.tela) { ui.tela = t; scrollTo(0, 0); } desenhar(); }

/* ---------- barra lateral: recolher no computador, gaveta no celular ---------- */
const app = $('app');
try { if (localStorage.getItem('crm-recolhido') === '1') app.classList.add('recolhido'); } catch { /* sem armazenamento: começa aberta */ }
const marcaRecolher = () => { const r = app.classList.contains('recolhido'), b = $('recolher'); b.setAttribute('aria-expanded', String(!r)); b.setAttribute('aria-label', r ? 'Abrir o menu' : 'Recolher o menu'); b.title = r ? 'Abrir o menu' : 'Recolher o menu'; };
marcaRecolher();
acoes.recolher = () => { const r = app.classList.toggle('recolhido'); marcaRecolher(); try { localStorage.setItem('crm-recolhido', r ? '1' : '0'); } catch { /* ok */ } };
/* ---------- tema: claro por padrão; o escuro só pelo botão do topo, guardado neste navegador ---------- */
const marcaTema = () => { const e = document.documentElement.dataset.tema === 'escuro', b = $('tema'); b.setAttribute('aria-pressed', String(e)); b.title = e ? 'Voltar ao modo claro' : 'Ligar o modo escuro'; };
marcaTema();
acoes.tema = () => {
  const r = document.documentElement, escuro = r.dataset.tema !== 'escuro';
  if (escuro) r.dataset.tema = 'escuro'; else delete r.dataset.tema;
  marcaTema(); try { localStorage.setItem('crm-tema', escuro ? 'escuro' : 'claro'); } catch { /* ok: vale até fechar a página */ }
};
export function fechaMenu() { if (app.classList.contains('menu-aberto')) { app.classList.remove('menu-aberto'); $('menu').setAttribute('aria-expanded', 'false'); } }
acoes.menu = () => { app.classList.add('menu-aberto'); $('menu').setAttribute('aria-expanded', 'true'); setTimeout(() => $('nav').querySelector('a[aria-current]')?.focus() || $('nav').querySelector('a')?.focus(), 50); };
acoes['menu-fechar'] = fechaMenu;
document.addEventListener('keydown', e => { if (e.key === 'Escape') { fechaMenu(); semDica(); fechaBusca(); } });

/* ---------- dicas: o valor de cada barra ou ponto ao passar o mouse (ou ao focar pelo teclado) ---------- */
const dica = $('dica');
let dicaDe = null;
export function mostraDica(txt, x, y) {
  const [t1, ...resto] = String(txt).split('\n'), b = document.createElement('b');
  b.textContent = t1; dica.replaceChildren(b); if (resto.length) dica.append('\n' + resto.join('\n'));
  dica.classList.add('on');
  const w = dica.offsetWidth, h = dica.offsetHeight, vw = innerWidth;
  let left = Math.min(vw - w - 8, Math.max(8, x - w / 2)), top = y - h - 14;
  if (top < 8) top = y + 18;
  dica.style.left = left + 'px'; dica.style.top = top + 'px';
}
export function semDica() { dicaDe = null; dica.classList.remove('on'); }
document.addEventListener('pointerover', e => { const el = e.target.closest?.('[data-dica]'); if (el && el.dataset.dica) { dicaDe = el; mostraDica(el.dataset.dica, e.clientX, e.clientY); } });
document.addEventListener('pointermove', e => { if (dicaDe && dicaDe.isConnected && dicaDe.contains(e.target)) mostraDica(dicaDe.dataset.dica, e.clientX, e.clientY); });
document.addEventListener('pointerout', e => { if (dicaDe && !dicaDe.contains(e.relatedTarget)) semDica(); });
document.addEventListener('focusin', e => { const el = e.target.closest?.('[data-dica]'); if (el && el.dataset.dica && el.matches(':focus-visible')) { const r = el.getBoundingClientRect(); dicaDe = el; mostraDica(el.dataset.dica, r.left + r.width / 2, r.top); } });
document.addEventListener('focusout', e => { if (dicaDe && e.target === dicaDe) semDica(); });
addEventListener('scroll', () => { if (dicaDe) semDica(); }, { passive: true });

/* ---------- busca de leads na barra de cima ---------- */
const buscaR = $('busca-r');
export function fechaBusca() { if (buscaR) { buscaR.hidden = true; $('busca-q').setAttribute('aria-expanded', 'false'); } }
entradas['busca-g'] = el => {
  const q = C.semAcento(el.value.trim()), dig = el.value.replace(/\D/g, '');
  if (!q || amb.estado !== 'pronto') return fechaBusca();
  const ls = S.leads.filter(l => C.semAcento(`${l.nome} ${l.empresa} ${l.segmento} ${l.cidade} ${(l.tags || []).join(' ')}`).includes(q) || (dig.length >= 4 && l.tel.includes(dig))).slice(0, 7);
  buscaR.innerHTML = String(ls.length ? html`${ls.map(l => html`<button type="button" class="res-b" data-a="busca-abre" data-id="${l.id}">${avatar(l, 'p')}<span><b>${l.nome || C.telBonito(l.tel)}</b><small>${[l.empresa, nomeEtapa(l.etapa)].filter(Boolean).join(' · ')}</small></span></button>`)}
    <button type="button" class="res-b todos" data-a="busca-todos">Ver todos os resultados no Funil</button>` : html`<p class="sub">Nenhum lead com “${el.value.trim()}”.</p>`);
  buscaR.hidden = false; el.setAttribute('aria-expanded', 'true');
};
acoes['busca-abre'] = el => { fechaBusca(); $('busca-q').value = ''; acoes.ficha?.(el); };
const buscaTodos = () => { const q = $('busca-q').value.trim(); fechaBusca(); ui.fil.q = q; ui.pag = 0; ir('funil'); };
acoes['busca-todos'] = buscaTodos;
envios.busca = () => buscaTodos();
document.addEventListener('pointerdown', e => { if (buscaR && !buscaR.hidden && !e.target.closest?.('.busca')) fechaBusca(); });
