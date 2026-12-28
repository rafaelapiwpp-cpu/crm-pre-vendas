/* O banco online do site de uso diário (Netlify + Supabase). A página fala só com /api/db, neste servidor: aqui o login
   é conferido e o pedido segue para o Supabase com a chave secreta, que fica nas variáveis da Netlify e nunca vai para a
   página. Só existem dois pedidos, sempre do mesmo formato:
     GET  /api/db?desde=N   os documentos que mudaram depois do número N (até 500 por vez, em ordem)
     POST /api/db           {ops: [{op: 'set' | 'update' | 'delete', caminho, dados}]}, gravados de uma vez
   Variáveis: SUPABASE_URL (o endereço do projeto) e SUPABASE_CHAVE (a chave secreta, sb_secret_…). */

export const LIMITE = 500;                          // documentos por leitura (o Supabase entrega até 1000)
const CORPO_MAX = 2_000_000;                         // bytes por gravação (cada documento vai até 1 MB)
const ESPERA = 15000;                                // milissegundos esperando o Supabase

const BASE = { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'same-origin' };
const json = (status, corpo, extra = {}) => new Response(JSON.stringify(corpo), { status, headers: { ...BASE, 'Content-Type': 'application/json; charset=utf-8', ...extra } });

/* O endereço e a chave do Supabase, do jeito que a pessoa colou (com ou sem /rest/v1 e barra no fim). */
export function supabase(env) {
  const url = String(env('SUPABASE_URL') || env('SUPABASE_DATABASE_URL') || '').trim().replace(/\/+$/, '').replace(/\/rest\/v1$/, '');
  const chave = String(env('SUPABASE_CHAVE') || env('SUPABASE_SECRET_KEY') || env('SUPABASE_SERVICE_ROLE_KEY') || '').trim();
  if (!chave || !(/^https:\/\/[a-z0-9.-]+$/i.test(url) || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(url))) return null;
  // A chave nova (sb_secret_…) vai só em apikey; a antiga (service_role, um JWT) vai também em Authorization.
  const h = { apikey: chave, Accept: 'application/json' };
  if (!chave.startsWith('sb_')) h.Authorization = 'Bearer ' + chave;
  return { rest: url + '/rest/v1', h };
}

async function chama(url, opcoes) {
  try { return await fetch(url, { ...opcoes, signal: AbortSignal.timeout(ESPERA) }); }
  catch (e) { console.error('Supabase: sem resposta', e?.name || ''); return null; }
}

/* A resposta do Supabase volta para a página sem ser aberta aqui (assim o servidor gasta quase nada). Erros viram um
   código que o painel entende; o detalhe fica só no registro do servidor, sem os dados. */
async function repassa(r) {
  if (!r) return json(503, { erro: 'unavailable' });
  if (r.ok) return new Response(r.body, { status: 200, headers: { ...BASE, 'Content-Type': 'application/json; charset=utf-8' } });
  let e = {}; try { e = await r.json(); } catch { /* sem corpo */ }
  const cod = String(e?.code || '');
  console.error(`Supabase: ${r.status} ${cod} ${String(e?.message || '').slice(0, 200)}`);
  if (r.status === 401 || r.status === 403 && !cod) return json(503, { erro: 'semconfig' });             // a chave não vale
  if (['PGRST202', 'PGRST205', '42P01', '42883'].includes(cod) || r.status === 404) return json(503, { erro: 'semtabela' });  // falta rodar o SQL
  if (cod === '42501') return json(503, { erro: 'semconfig' });                                         // a chave não é a secreta
  if (['53100', '54000'].includes(cod) || r.status === 413 || r.status === 507) return json(507, { erro: 'quota_exceeded' });
  if (r.status === 429) return json(429, { erro: 'resource_exhausted' });
  if (r.status === 400 || cod.startsWith('22') || cod.startsWith('23')) return json(400, { erro: 'invalid_argument' });
  return json(503, { erro: 'unavailable' });
}

async function lerCorpo(req, max) {
  if (+(req.headers.get('content-length') || 0) > max) return null;
  const leitor = req.body?.getReader(); if (!leitor) return '';
  const partes = []; let total = 0;
  for (;;) {
    const { done, value } = await leitor.read(); if (done) break;
    total += value.byteLength; if (total > max) { leitor.cancel().catch(() => {}); return null; }
    partes.push(value);
  }
  const tudo = new Uint8Array(total); let i = 0; for (const p of partes) { tudo.set(p, i); i += p.byteLength; }
  return new TextDecoder().decode(tudo);
}

/* env: como ler as variáveis do site. logado(req): a conferência do login (servidor/login.js). */
export function criarBanco({ env, logado }) {
  return async function banco(req) {
    const url = new URL(req.url);
    if (url.pathname !== '/api/db') return json(404, { erro: 'not_found' });
    // Só a própria página do site pode pedir (outro site aberto no navegador não consegue usar o login dela).
    const sitio = req.headers.get('sec-fetch-site'), origem = req.headers.get('origin');
    if (sitio && !['same-origin', 'none'].includes(sitio) || origem && origem !== url.origin) return json(403, { erro: 'permission_denied' });
    if (!await logado(req)) return json(401, { erro: 'unauthenticated' });
    const sb = supabase(env);
    if (!sb) return json(503, { erro: 'semconfig' });

    if (req.method === 'GET') {
      const desde = url.searchParams.get('desde') || '0';
      if (!/^\d{1,15}$/.test(desde)) return json(400, { erro: 'invalid_argument' });
      return repassa(await chama(`${sb.rest}/crm_docs?select=caminho,dados,seq&seq=gt.${desde}&order=seq.asc&limit=${LIMITE}`, { headers: sb.h }));
    }
    if (req.method === 'POST') {
      if (!/^application\/json\b/i.test(req.headers.get('content-type') || '')) return json(415, { erro: 'invalid_argument' });
      const texto = await lerCorpo(req, CORPO_MAX);
      if (texto == null) return json(413, { erro: 'quota_exceeded' });
      let ops; try { ops = JSON.parse(texto)?.ops; } catch { /* abaixo */ }
      if (!Array.isArray(ops) || !ops.length || ops.length > 500) return json(400, { erro: 'invalid_argument' });
      return repassa(await chama(`${sb.rest}/rpc/crm_gravar`, { method: 'POST', headers: { ...sb.h, 'Content-Type': 'application/json' }, body: JSON.stringify({ ops }) }));
    }
    return json(405, { erro: 'invalid_argument' }, { Allow: 'GET, POST' });
  };
}

/* Uma vez por dia (netlify/functions/manter-banco.mjs): tira as marcas de apagado com mais de 7 dias e faz uma leitura
   pequena, que conta como uso e não deixa o Supabase pausar o banco grátis por falta de movimento. */
export async function manter(env) {
  const sb = supabase(env);
  if (!sb) return { ok: false, motivo: 'semconfig' };
  const antes = new Date(Date.now() - 7 * 864e5).toISOString();
  const a = await chama(`${sb.rest}/crm_docs?dados=is.null&atualizado=lt.${encodeURIComponent(antes)}`, { method: 'DELETE', headers: { ...sb.h, Prefer: 'return=minimal' } });
  const l = await chama(`${sb.rest}/crm_docs?select=seq&order=seq.desc&limit=1`, { headers: sb.h });
  return { ok: !!a?.ok && !!l?.ok, apagou: a?.status, leu: l?.status };
}
