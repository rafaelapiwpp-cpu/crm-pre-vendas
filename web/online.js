/* Só no site de uso diário (Netlify + Supabase). Faz o papel do banco do Claude: os documentos ficam no banco online,
   o mesmo para todos os perfis do Chrome em que ela entrar no site. A página não guarda chave nem senha: ela fala só
   com /api/db, no servidor do site, que confere o login e repassa ao banco.

   Como fica em dia: ao abrir, lê tudo; depois pergunta "o que mudou?" a cada 15 segundos com a aba à vista, a cada
   minuto com a aba escondida, e na hora em que a aba volta para a frente. O que se grava aqui aparece na tela na hora e
   vai para o banco em seguida; se o banco recusar, a tela volta a mostrar o que está guardado lá. */
globalThis.__CRM_LOCAL__ = true; globalThis.__CRM_ONLINE__ = true;

const API = '/api/db', PAGINA = 500;
const ritmo = { ativo: 15000, escondido: 60000, velho: 6 * 3600e3, ...globalThis.__CRM_RITMO__ };
const simples = o => o && typeof o === 'object' && !Array.isArray(o);
const mescla = (a, b) => { const r = { ...a }; for (const [k, v] of Object.entries(b)) r[k] = simples(v) && simples(r[k]) ? mescla(r[k], v) : v; return r; };
const congela = o => { if (o && typeof o === 'object' && !Object.isFrozen(o)) { Object.freeze(o); Object.values(o).forEach(congela); } return o; };
const copia = d => JSON.parse(JSON.stringify(d ?? null));
const erro = code => Object.assign(new Error(code), { code });
const espera = ms => new Promise(r => setTimeout(r, ms));

/* serv: o que o banco tem (d vazio = apagado; s = o número da última mudança). otim: o que esta aba gravou e ainda está
   a caminho do banco; enquanto houver, é o que a tela mostra. */
const serv = new Map(), otim = new Map();
const ver = p => otim.has(p) ? otim.get(p).d : serv.get(p)?.d;

/* Situação da conexão, para a faixa do topo (conta.js): carregando, ok, sem-conexao. */
let situacao = 'carregando';
const muda = s => { if (situacao !== s) { situacao = s; dispatchEvent(new CustomEvent('crm-banco', { detail: s })); } };
export const situacaoBanco = () => situacao;

/* O login venceu: volta para a tela de entrar e, depois, para onde estava. */
let saindo = false;
function expirou() {
  if (saindo) return; saindo = true;
  const volta = location.pathname + location.search + location.hash;
  location.assign('/entrar?expirou=1' + (volta !== '/' ? '&volta=' + encodeURIComponent(volta) : ''));
}
const CODIGOS = { 400: 'invalid_argument', 403: 'permission_denied', 404: 'not_found', 413: 'quota_exceeded', 415: 'invalid_argument', 429: 'resource_exhausted', 507: 'quota_exceeded' };
const CONHECIDOS = new Set(['invalid_argument', 'permission_denied', 'not_found', 'quota_exceeded', 'resource_exhausted', 'unavailable', 'semconfig', 'semtabela']);
async function pede(metodo, corpo, qs = '') {
  let r;
  try {
    r = await fetch(API + qs, { method: metodo, credentials: 'same-origin', cache: 'no-store',
      headers: corpo ? { 'Content-Type': 'application/json' } : {}, body: corpo ? JSON.stringify(corpo) : undefined });
  } catch { throw erro('unavailable'); }
  if (r.status === 401) { expirou(); throw erro('unauthenticated'); }
  if (!r.ok) {
    let c = ''; try { c = (await r.json())?.erro; } catch { /* sem corpo */ }
    throw erro(CONHECIDOS.has(c) ? c : CODIGOS[r.status] || 'unavailable');
  }
  try { return await r.json(); } catch { throw erro('unavailable'); }
}

/* Avisa as telas que olham um documento ou uma coleção, juntando as mudanças que chegam juntas. */
const ouvintes = new Set();
let sujo = new Set(), marcado = false;
function avisa(p) {
  sujo.add(p); if (marcado) return; marcado = true;
  setTimeout(() => { marcado = false; const s = [...sujo]; sujo = new Set(); for (const o of [...ouvintes]) if (s.some(o.casa)) o.dispara(); }, 0);
}
function guarda(p, d, s) {                          // uma linha que veio do banco: vale se for mais nova que a que temos
  const v = serv.get(p);
  if (v && v.s >= s) return;
  const antes = ver(p);
  serv.set(p, { d: d == null ? undefined : congela(d), s });
  if (!otim.has(p) && ver(p) !== antes) avisa(p);
}

/* Lê do banco o que mudou desde a última vez (tudo, na primeira vez ou depois de muito tempo sem conseguir falar com ele). */
let desde = 0, ultimaOk = 0, lendo = null;
const ler = () => lendo ??= (async () => {
  try {
    const tudo = !ultimaOk || Date.now() - ultimaOk > ritmo.velho, vistos = tudo ? new Set() : null;
    let de = tudo ? 0 : desde, maior = de;
    for (;;) {
      const linhas = await pede('GET', null, `?desde=${de}`);
      if (!Array.isArray(linhas)) throw erro('unavailable');
      for (const l of linhas) { guarda(l.caminho, l.dados, l.seq); vistos?.add(l.caminho); if (l.seq > maior) maior = l.seq; }
      if (linhas.length < PAGINA) break;
      de = maior;
    }
    if (tudo) for (const p of [...serv.keys()]) if (!vistos.has(p)) { serv.delete(p); if (!otim.has(p)) avisa(p); }
    desde = maior; ultimaOk = Date.now(); muda('ok');
  } finally { lendo = null; }
})();

let relogio = null, falhas = 0, ultimaLeitura = 0;
const proxima = () => falhas ? Math.min(60000, 4000 * 2 ** (falhas - 1)) : document.visibilityState === 'hidden' ? ritmo.escondido : ritmo.ativo;
function agenda(ms) { clearTimeout(relogio); relogio = setTimeout(ciclo, ms); }
async function ciclo() {
  ultimaLeitura = Date.now();
  try { await ler(); falhas = 0; }
  catch (e) { if (e.code === 'unauthenticated') return; falhas++; muda('sem-conexao'); }
  agenda(proxima());
}
const olha = () => { if (pronto && !saindo && Date.now() - ultimaLeitura > 2000) agenda(0); };
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') olha(); });
addEventListener('focus', olha); addEventListener('online', olha);

/* A primeira leitura: o painel só aparece com os dados do banco. Se não der, tenta mais duas vezes e então avisa. */
let pronto = false;
const inicio = (async () => {
  for (let vez = 0; ; vez++) {
    try { await ler(); break; }
    catch (e) { if (e.code === 'unauthenticated' || e.code === 'semconfig' || e.code === 'semtabela' || vez >= 2) { muda('sem-conexao'); throw e; } await espera(1500 * (vez + 1)); }
  }
  pronto = true; ultimaLeitura = Date.now(); agenda(proxima());
})();
inicio.catch(() => {});

/* Gravar: as mudanças que chegam juntas vão num pedido só (até 100 itens ou cerca de 1 MB). */
const fila = []; let tamanhoFila = 0, envio = null;
function envia(op, caminho, dados) {
  return new Promise((ok, falha) => {
    const item = op === 'delete' ? { op, caminho } : { op, caminho, dados }, tam = JSON.stringify(item).length;
    if (tam > 1_000_000) return falha(erro('quota_exceeded'));
    if (fila.length && tamanhoFila + tam > 1_000_000) manda();
    fila.push({ item, ok, falha }); tamanhoFila += tam;
    if (fila.length >= 100) manda(); else envio ??= setTimeout(manda, 15);
  });
}
async function manda() {
  clearTimeout(envio); envio = null;
  const lote = fila.splice(0); tamanhoFila = 0;
  if (!lote.length) return;
  let res;
  try { res = await pede('POST', { ops: lote.map(x => x.item) }); }
  catch (e) { for (const x of lote) x.falha(e); return; }
  lote.forEach((x, i) => { const r = Array.isArray(res) ? res[i] : null; if (r && !r.erro && 'seq' in r) x.ok(r); else x.falha(erro(r?.erro && CONHECIDOS.has(r.erro) ? r.erro : 'unavailable')); });
}
function comeca(p, d) { const o = otim.get(p); otim.set(p, { d, n: (o?.n || 0) + 1 }); avisa(p); }
function termina(p, r) {
  if (r) { if (r.seq == null) serv.delete(p); else guarda(p, r.dados, r.seq); }     // seq vazio: o banco não tinha nada com esse caminho
  const o = otim.get(p), antes = ver(p);
  if (o && --o.n <= 0) otim.delete(p);
  if (ver(p) !== antes) avisa(p);
}
async function grava(p, op, dados, mostra) {
  await inicio;
  comeca(p, mostra);
  let r;
  try { r = await envia(op, p, dados); } catch (e) { termina(p, null); throw e; }
  termina(p, r);
}

const foto = p => ({ id: p.split('/').pop(), exists: ver(p) !== undefined, data: () => ver(p), metadata: { fromCache: false } });
const daColecao = nome => [...new Set([...serv.keys(), ...otim.keys()])].filter(k => k.startsWith(nome + '/') && ver(k) !== undefined).sort().map(foto);
function ouve(casa, dispara, falha) {
  const o = { casa, dispara }; let ativo = true;
  inicio.then(() => { if (ativo) { ouvintes.add(o); dispara(); } }, e => { if (ativo) falha?.(e); });
  return () => { ativo = false; ouvintes.delete(o); };
}
const db = Object.freeze({
  doc: p => ({
    id: p.split('/').pop(),
    async get() { await inicio; return foto(p); },
    async set(d) { const c = copia(d); await grava(p, 'set', c, congela(copia(c))); },
    async update(d) { await inicio; if (ver(p) === undefined) throw erro('not_found'); const c = copia(d); await grava(p, 'update', c, congela(mescla(ver(p), c))); },
    async delete() { await grava(p, 'delete', undefined, undefined); },
    onSnapshot(cb, falha) { return ouve(c => c === p, () => cb(foto(p)), falha); },
  }),
  collection: nome => ({
    async get() { await inicio; return { docs: daColecao(nome), metadata: { fromCache: false } }; },
    onSnapshot(cb, falha) { return ouve(c => c.startsWith(nome + '/'), () => cb({ docs: daColecao(nome), metadata: { fromCache: false } }), falha); },
  }),
});

/* Baixar arquivos (planilha mestre e relatórios): o navegador salva na pasta de downloads. */
const downloads = Object.freeze({
  async save({ filename, data }) {
    const b = data instanceof Blob ? data : new Blob([data]);
    const url = URL.createObjectURL(b), a = Object.assign(document.createElement('a'), { href: url, download: filename || 'arquivo' });
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  },
});
const nome = (() => { try { const m = document.cookie.match(/(?:^|;\s*)crm_usuario=([^;]*)/); return m ? decodeURIComponent(m[1]) : ''; } catch { return ''; } })();
const user = Object.freeze({ async can() { return true; }, async id() { return nome || 'site'; } });

const cap = { db, downloads, user };
window.claude = Object.freeze({ use: async n => cap[n] ?? null });
