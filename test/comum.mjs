/* Peças comuns dos testes de tela: servidor local, dados de teste e página com o Claude imitado. */
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { padroes, exemplos, documentos } from './semente.js';

export const AGORA = Date.parse('2026-12-28T13:15:00Z');      // segunda-feira, 10h15 em São Paulo
const raiz = fileURLToPath(new URL('../crm/', import.meta.url)), MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8' };
const srv = http.createServer((req, res) => {
  const p = path.join(raiz, decodeURIComponent(new URL(req.url, 'http://x').pathname).replace(/^\/$/, '/index.html'));
  fs.readFile(p, (e, b) => { if (e) { res.writeHead(404); res.end(); } else { res.writeHead(200, { 'content-type': MIME[path.extname(p)] || 'application/octet-stream' }); res.end(b); } });
});
await new Promise(r => srv.listen(0, '127.0.0.1', r));
export const base = `http://127.0.0.1:${srv.address().port}/`;
const P = padroes(), D = exemplos(P, AGORA);
export const seed = documentos(P, D);
const mock = fs.readFileSync(new URL('./mock.js', import.meta.url), 'utf8');
export const browser = await chromium.launch();
export const erros = [];
export async function nova(opts = {}, semente = seed, hora = AGORA) {
  /* tema: 'escuro' liga o modo escuro do painel (o botão do topo). Pedir colorScheme 'dark' também liga, a menos que tema diga 'claro'. */
  /* mcp: o Google de mentira pelo conector do Claude (veja mock.js). Sem mcp, o painel fica como fora do Claude no computador. */
  const { tema: t, mcp, ...resto } = opts;
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', ...resto });
  await ctx.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  await ctx.route(/wa\.me|web\.whatsapp\.com/, r => r.fulfill({ contentType: 'text/html', body: 'whatsapp' }));
  const page = await ctx.newPage();
  await page.clock.setFixedTime(new Date(hora));
  await page.addInitScript(`window.__SEED__ = ${JSON.stringify(semente)};\n${mcp ? `window.__MCP__ = ${JSON.stringify(mcp)};\n` : ''}${mock}`);
  if (t === 'escuro' || (t === undefined && resto.colorScheme === 'dark')) await page.addInitScript(() => { try { localStorage.setItem('crm-tema', 'escuro'); } catch {} });
  page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) erros.push(m.text()); });
  page.on('pageerror', e => erros.push('PAGEERROR ' + e.message + '\n' + (e.stack || '').split('\n').slice(0, 4).join('\n')));
  return { ctx, page };
}
export const tema = (page, t) => page.evaluate(t => { if (t === 'escuro') document.documentElement.dataset.tema = 'escuro'; else delete document.documentElement.dataset.tema; }, t);
export const foto = (page, nome, full = true) => page.screenshot({ path: `fotos/${nome}.png`, fullPage: full });
export async function fim() { await browser.close(); srv.close(); if (erros.length) { console.log('ERROS NA PÁGINA:\n' + erros.join('\n')); process.exitCode = 1; } }
export function ok(cond, msg) { if (!cond) { console.log('FALHOU: ' + msg); process.exitCode = 1; } else console.log('ok  ' + msg); }
