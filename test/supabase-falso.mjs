/* O Supabase de mentira dos testes, em cima de um Postgres de verdade (banco-local.mjs): imita só a parte da API REST
   do Supabase que o site usa (ler, apagar e chamar a função crm_gravar) e o jeito como ela confere as chaves:
     sb_secret_teste        a chave secreta (papel service_role); recusada se vier de um navegador
     sb_publishable_teste   a chave pública (papel anon)
     eyJ-legado-servico     uma chave antiga (service_role), que precisa ir também em Authorization: Bearer
   Cada pedido roda numa transação com o papel da chave, como no Supabase, então as permissões do banco.sql valem.
   fora = true faz o Supabase parar de responder; pedidos conta quantos chegaram. */
import http from 'node:http'; import { createRequire } from 'node:module';

const exigir = createRequire(process.env.CRM_TESTE_DEPS || '/tmp/crm-teste-deps/');
const { Pool } = exigir('pg');
const COLUNAS = new Set(['caminho', 'dados', 'seq', 'atualizado']);
const CHAVES = { sb_secret_teste: 'service_role', sb_publishable_teste: 'anon', 'eyJ-legado-servico': 'service_role' };

function filtros(qs) {
  const onde = [], valores = []; let ordem = '', limite = '', select = '*';
  for (const [k, v] of qs) {
    if (k === 'select') { const cols = v.split(','); if (!cols.every(c => COLUNAS.has(c))) throw Object.assign(new Error('coluna'), { status: 400 }); select = cols.join(', '); }
    else if (k === 'order') { const [c, d] = v.split('.'); if (!COLUNAS.has(c) || !['asc', 'desc'].includes(d)) throw Object.assign(new Error('ordem'), { status: 400 }); ordem = ` order by ${c} ${d}`; }
    else if (k === 'limit') { if (!/^\d+$/.test(v)) throw Object.assign(new Error('limite'), { status: 400 }); limite = ` limit ${Math.min(+v, 1000)}`; }
    else if (COLUNAS.has(k)) {
      const i = v.indexOf('.'), op = v.slice(0, i), val = v.slice(i + 1);
      if (op === 'is' && val === 'null') onde.push(`${k} is null`);
      else if (['gt', 'lt', 'eq'].includes(op)) { valores.push(val); onde.push(`${k} ${{ gt: '>', lt: '<', eq: '=' }[op]} $${valores.length}`); }
      else throw Object.assign(new Error('filtro'), { status: 400 });
    } else throw Object.assign(new Error('parâmetro ' + k), { status: 400 });
  }
  return { where: onde.length ? ' where ' + onde.join(' and ') : '', valores, ordem, limite, select };
}

const PGRST = { '42P01': [404, 'PGRST205'], '42883': [404, 'PGRST202'] };
function erroPg(e, papel) {
  if (PGRST[e.code]) return [PGRST[e.code][0], { code: PGRST[e.code][1], message: e.message }];
  if (e.code === '42501') return [papel === 'anon' ? 401 : 403, { code: e.code, message: e.message }];
  if (/^(22|23|P0)/.test(e.code || '')) return [400, { code: e.code, message: e.message }];
  return [500, { code: e.code || '', message: e.message }];
}

export async function abrirSupabase(pgUrl) {
  const pool = new Pool({ connectionString: pgUrl, max: 8 });
  const estado = { fora: false, pedidos: [], lento: 0 };
  async function roda(papel, sql, valores) {
    const c = await pool.connect();
    try {
      await c.query('begin'); await c.query(`set local role ${papel}`);
      const r = await c.query(sql, valores); await c.query('commit'); return r;
    } catch (e) { await c.query('rollback').catch(() => {}); throw e; } finally { c.release(); }
  }
  const srv = http.createServer(async (req, res) => {
    const responde = (status, corpo) => { res.writeHead(status, { 'content-type': 'application/json; charset=utf-8' }); res.end(corpo === undefined ? '' : JSON.stringify(corpo)); };
    const url = new URL(req.url, 'http://x');
    estado.pedidos.push(`${req.method} ${url.pathname}`);
    if (estado.fora) return req.socket.destroy();
    if (estado.lento) await new Promise(r => setTimeout(r, estado.lento));
    const chave = req.headers.apikey || '', papel = CHAVES[chave];
    if (!papel) return responde(401, { message: 'Invalid API key' });
    if (chave.startsWith('sb_secret_') && /Mozilla/.test(req.headers['user-agent'] || '')) return responde(401, { message: 'Forbidden use of secret API key in browser' });
    if (!chave.startsWith('sb_') && req.headers.authorization !== 'Bearer ' + chave) return responde(401, { message: 'No API key found in request' });
    const partes = []; for await (const p of req) partes.push(p);
    const corpo = Buffer.concat(partes).toString();
    try {
      if (url.pathname === '/rest/v1/crm_docs' && ['GET', 'DELETE'].includes(req.method)) {
        const f = filtros(url.searchParams);
        if (req.method === 'DELETE') { if (!f.where) return responde(400, { message: 'DELETE requires a WHERE clause' }); await roda(papel, `delete from crm_docs${f.where}`, f.valores); return responde(204); }
        const r = await roda(papel, `select ${f.select} from crm_docs${f.where}${f.ordem}${f.limite}`, f.valores);
        return responde(200, r.rows.map(l => ('seq' in l ? { ...l, seq: Number(l.seq) } : l)));
      }
      if (url.pathname === '/rest/v1/rpc/crm_gravar' && req.method === 'POST') {
        let ops; try { ops = JSON.parse(corpo).ops; } catch { return responde(400, { code: 'PGRST102', message: 'Empty or invalid json' }); }
        const r = await roda(papel, 'select crm_gravar($1::jsonb) as r', [JSON.stringify(ops)]);
        return responde(200, r.rows[0].r);
      }
      return responde(404, { code: 'PGRST125', message: 'Invalid path' });
    } catch (e) {
      if (e.status) return responde(e.status, { message: e.message });
      const [s, c] = erroPg(e, papel); return responde(s, c);
    }
  });
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  return {
    url: `http://127.0.0.1:${srv.address().port}`, estado,
    async sql(texto, valores = []) { return (await roda('service_role', texto, valores)).rows; },   // como o servidor do site
    async fechar() { await new Promise(r => srv.close(r)); srv.closeAllConnections?.(); await pool.end(); },
  };
}
