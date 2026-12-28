/* Só na versão de teste na internet. Faz o papel do banco do Claude dentro do navegador: cada documento fica
   guardado neste navegador (localStorage) e não vai para nenhum servidor. O painel começa vazio, pronto para os dados
   de verdade. Nesta versão não há IA, Google direto nem rotinas agendadas; o resto do painel funciona igual ao do Claude. */
globalThis.__CRM_LOCAL__ = true;

const PRE = 'crm-teste:', CRIADO = 'crm-teste-criado', LIMPO = 'crm-teste-sem-exemplos';
const simples = o => o && typeof o === 'object' && !Array.isArray(o);
const mescla = (a, b) => { const r = { ...a }; for (const [k, v] of Object.entries(b)) r[k] = simples(v) && simples(r[k]) ? mescla(r[k], v) : v; return r; };
const congela = o => { if (o && typeof o === 'object' && !Object.isFrozen(o)) { Object.freeze(o); Object.values(o).forEach(congela); } return o; };
const copia = d => JSON.parse(JSON.stringify(d ?? null));
const erro = code => Object.assign(new Error(code), { code });

const dados = new Map();
let guarda = true;                                   // false: o navegador não deixa guardar (fica só na memória até fechar)
function grava(p, d) {
  if (!guarda) return;
  try { if (d === undefined) localStorage.removeItem(PRE + p); else localStorage.setItem(PRE + p, JSON.stringify(d)); }
  catch (e) { if (d !== undefined) throw erro(e?.name === 'QuotaExceededError' ? 'quota_exceeded' : 'unavailable'); }
}
/* As primeiras versões de teste vinham com leads, números, calls e execuções de mentira (marcados com demo).
   Na primeira visita com esta versão, eles saem uma vez só. O que a pessoa cadastrou de verdade fica. */
const COLS_DEMO = ['leads/', 'numeros/', 'calls/', 'execucoes/', 'importacoes/'];
function tirarExemplos() {
  for (const [p, d] of [...dados]) if (COLS_DEMO.some(c => p.startsWith(c)) && d?.demo) { dados.delete(p); try { grava(p, undefined); } catch { /* ok */ } }
  const cfg = dados.get('config/geral');
  if (cfg?.demo) {
    const c = { ...copia(cfg), demo: false, eu: '', agencia: '', closers: [] }, k = cfg.comissao || {};
    if (k.porCall === 50 && !k.porVenda && k.meta === 12) c.comissao = { porCall: 0, porVenda: 0, meta: 0 };   // o valor de exemplo da comissão sai junto
    dados.set('config/geral', congela(c)); try { grava('config/geral', c); } catch { /* ok */ }
  }
}
try {
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (k?.startsWith(PRE)) try { dados.set(k.slice(PRE.length), congela(JSON.parse(localStorage.getItem(k)))); } catch { /* documento estragado: fica de fora */ }
  }
  if (!localStorage.getItem(LIMPO)) { tirarExemplos(); localStorage.removeItem(CRIADO); localStorage.setItem(LIMPO, new Date().toISOString()); }
} catch { guarda = false; }

/* Avisa as telas que olham um documento ou uma coleção, juntando as mudanças que chegam juntas. */
const ouvintes = new Set();
let sujo = new Set(), marcado = false;
function avisa(p) {
  sujo.add(p); if (marcado) return; marcado = true;
  setTimeout(() => { marcado = false; const s = [...sujo]; sujo = new Set(); for (const o of [...ouvintes]) if (s.some(o.casa)) o.dispara(); }, 0);
}
/* Outra aba deste mesmo navegador mudou algo: atualiza aqui também. */
addEventListener('storage', e => {
  if (!e.key?.startsWith(PRE)) return;
  const p = e.key.slice(PRE.length);
  if (e.newValue == null) dados.delete(p); else try { dados.set(p, congela(JSON.parse(e.newValue))); } catch { return; }
  avisa(p);
});

const foto = p => ({ id: p.split('/').pop(), exists: dados.has(p), data: () => dados.get(p), metadata: { fromCache: false } });
const db = Object.freeze({
  doc: p => ({
    id: p.split('/').pop(),
    async get() { return foto(p); },
    async set(d) { const c = copia(d); grava(p, c); dados.set(p, congela(c)); avisa(p); },
    async update(d) { if (!dados.has(p)) throw erro('not_found'); const c = mescla(dados.get(p), copia(d)); grava(p, c); dados.set(p, congela(c)); avisa(p); },
    async delete() { grava(p, undefined); dados.delete(p); avisa(p); },
    onSnapshot(cb) { const o = { casa: c => c === p, dispara: () => cb(foto(p)) }; ouvintes.add(o); setTimeout(o.dispara, 0); return () => ouvintes.delete(o); },
  }),
  collection: nome => ({
    async get() { return { docs: [...dados.keys()].filter(k => k.startsWith(nome + '/')).sort().map(foto), metadata: { fromCache: false } }; },
    onSnapshot(cb) {
      const o = { casa: c => c.startsWith(nome + '/'), dispara: () => cb({ docs: [...dados.keys()].filter(k => k.startsWith(nome + '/')).sort().map(foto), metadata: { fromCache: false } }) };
      ouvintes.add(o); setTimeout(o.dispara, 0); return () => ouvintes.delete(o);
    },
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
const user = Object.freeze({ async can() { return true; }, async id() { return 'teste-local'; } });

/* Apagar tudo deste navegador: o painel volta vazio (o tema e o número do perfil ficam). */
export function apagarTudo() {
  try { for (const k of Object.keys(localStorage)) if (k.startsWith(PRE) || k === CRIADO) localStorage.removeItem(k); } catch { /* sem armazenamento: nada guardado */ }
}

const cap = { db, downloads, user };
window.claude = Object.freeze({ use: async nome => cap[nome] ?? null });
