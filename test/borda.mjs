/* A Netlify em miniatura, para os testes: cada pedido passa primeiro por netlify/edge-functions/site.js, como no servidor
   da Netlify; se ele não responder, sai o arquivo da pasta dist (montada com --online). Roda no Node ou no Deno (o mesmo
   motor da Netlify):  node test/borda.mjs   ou   deno run -A test/borda.mjs
   As variáveis vêm do ambiente (CRM_USUARIO, CRM_SENHA, SUPABASE_URL, SUPABASE_CHAVE). Escreve "pronto <porta>" quando
   estiver ouvindo. */
import fs from 'node:fs/promises'; import path from 'node:path'; import { fileURLToPath } from 'node:url';

const raiz = fileURLToPath(new URL('../', import.meta.url)), dist = path.join(raiz, 'dist');
const lerEnv = globalThis.Deno ? k => Deno.env.get(k) : k => process.env[k];
globalThis.Netlify = { env: { get: lerEnv, has: k => lerEnv(k) !== undefined } };
const { default: site } = await import(new URL('../netlify/edge-functions/site.js', import.meta.url).href);

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8' };
const CABECALHOS = { 'X-Robots-Tag': 'noindex, nofollow', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'same-origin', 'X-Frame-Options': 'DENY' };
async function atende(req) {
  try {
    const r = await site(req, { next: () => { throw new Error('context.next não é usado'); } });
    if (r) return r;
    const p = path.join(dist, decodeURIComponent(new URL(req.url).pathname).replace(/^\/$/, '/index.html'));
    if (!p.startsWith(dist)) return new Response('', { status: 403 });
    try { return new Response(await fs.readFile(p), { headers: { ...CABECALHOS, 'content-type': MIME[path.extname(p)] || 'application/octet-stream' } }); }
    catch { return new Response('Not Found', { status: 404 }); }
  } catch (e) { console.error(e); return new Response(String(e?.stack || e), { status: 500 }); }
}

if (globalThis.Deno) {
  Deno.serve({ port: 0, hostname: '127.0.0.1', onListen: ({ port }) => console.log('pronto ' + port) }, atende);
} else {
  const http = await import('node:http');
  const srv = http.createServer(async (req, res) => {
    const cab = new Headers();
    for (const [k, v] of Object.entries(req.headers)) cab.set(k, Array.isArray(v) ? v.join(', ') : v);
    const partes = []; for await (const c of req) partes.push(c);
    const pedido = new Request(`http://127.0.0.1:${srv.address().port}${req.url}`, { method: req.method, headers: cab, body: ['GET', 'HEAD'].includes(req.method) ? undefined : Buffer.concat(partes) });
    const r = await atende(pedido);
    const h = {}; r.headers.forEach((v, k) => { if (k !== 'set-cookie') h[k] = v; });
    const cookies = r.headers.getSetCookie(); if (cookies.length) h['set-cookie'] = cookies;
    res.writeHead(r.status, h); res.end(Buffer.from(await r.arrayBuffer()));
  });
  srv.listen(0, '127.0.0.1', () => console.log('pronto ' + srv.address().port));
}
