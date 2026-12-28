/* Tela de login da versão de teste: roda a trava (middleware.js) do jeito que a Vercel roda, na frente da pasta dist, e
   confere que sem login nada do site sai, que a senha errada não entra, que a certa entra e volta para onde ia, que o
   login vence, e que Sair fecha de novo. A senha daqui é só de teste: a de verdade fica nas variáveis da Vercel. */
import { browser, ok, fim, erros } from './comum.mjs';
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import { execFileSync } from 'node:child_process'; import { fileURLToPath, pathToFileURL } from 'node:url';

const raiz = fileURLToPath(new URL('../', import.meta.url)), dist = path.join(raiz, 'dist');
execFileSync(process.execPath, [path.join(raiz, 'scripts', 'build-web.mjs')], { stdio: 'inherit' });
const USUARIO = 'Ellem', SENHA = 'senha-de-teste-9';
process.env.CRM_USUARIO = USUARIO; process.env.CRM_SENHA = SENHA;
const { default: trava } = await import(pathToFileURL(path.join(raiz, 'middleware.js')).href);

/* A Vercel em miniatura: cada pedido passa primeiro pela trava; se ela não responder, sai o arquivo da pasta dist. */
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8' };
let porta = 0;
const srv = http.createServer(async (req, res) => {
  try {
    const cab = new Headers();
    for (const [k, v] of Object.entries(req.headers)) cab.set(k, Array.isArray(v) ? v.join(', ') : v);
    const partes = []; for await (const c of req) partes.push(c);
    const pedido = new Request(`http://localhost:${porta}${req.url}`, { method: req.method, headers: cab, body: ['GET', 'HEAD'].includes(req.method) ? undefined : Buffer.concat(partes) });
    const r = await trava(pedido);
    if (r) {
      const h = {}; r.headers.forEach((v, k) => { if (k !== 'set-cookie') h[k] = v; });
      const cookies = r.headers.getSetCookie(); if (cookies.length) h['set-cookie'] = cookies;
      res.writeHead(r.status, h); return res.end(Buffer.from(await r.arrayBuffer()));
    }
    const p = path.join(dist, decodeURIComponent(new URL(req.url, 'http://x').pathname).replace(/^\/$/, '/index.html'));
    if (!p.startsWith(dist)) { res.writeHead(403); return res.end(); }
    fs.readFile(p, (e, b) => { if (e) { res.writeHead(404); res.end(); } else { res.writeHead(200, { 'content-type': MIME[path.extname(p)] || 'application/octet-stream' }); res.end(b); } });
  } catch (e) { res.writeHead(500); res.end(String(e?.stack || e)); }
});
await new Promise(r => srv.listen(0, 'localhost', r));
porta = srv.address().port;
const site = `http://localhost:${porta}/`;

const pede = (caminho, { metodo = 'GET', cookie = '', html = true, corpo } = {}) => {
  const h = new Headers({ accept: html ? 'text/html,application/xhtml+xml' : '*/*' });
  if (cookie) h.set('cookie', cookie);
  if (corpo) h.set('content-type', 'application/x-www-form-urlencoded');
  return trava(new Request('https://crm-pre-vendas.vercel.app' + caminho, { method: metodo, headers: h, body: corpo ? new URLSearchParams(corpo).toString() : undefined }));
};
const biscoitos = r => r.headers.getSetCookie();
const sessaoDe = r => biscoitos(r).find(c => c.startsWith('crm_sessao='))?.split(';')[0] || '';

console.log('--- 1. a trava, pedido por pedido');
{
  const guarda = { ...process.env };
  delete process.env.CRM_SENHA;
  const r = await pede('/');
  ok(r?.status === 503 && (await r.text()).includes('Acesso fechado'), 'sem a senha configurada na Vercel, o site fica fechado para todo mundo');
  Object.assign(process.env, guarda);
}
let r = await pede('/');
ok(r?.status === 302 && r.headers.get('location') === '/entrar', 'quem abre o site sem login vai para a tela de entrar');
r = await pede('/app.js', { html: false });
ok(r?.status === 401, 'os arquivos do painel não saem sem login (app.js: ' + r?.status + ')');
r = await pede('/semente.js', { html: false });
ok(r?.status === 401, 'os dados de teste também não saem sem login');
r = await pede('/entrar');
const telaHtml = await r.text();
ok(r.status === 200 && telaHtml.includes('<form') && telaHtml.includes('autocomplete="current-password"'), 'a tela de entrar abre');
ok(r.headers.get('cache-control') === 'no-store' && r.headers.get('x-robots-tag')?.includes('noindex') && r.headers.get('x-frame-options') === 'DENY', 'a tela de entrar não fica em cache, não aparece no Google e não abre dentro de outro site');
ok(!/<script/i.test(telaHtml) && !telaHtml.includes(SENHA), 'a tela de entrar não tem script nem a senha');
let t0 = Date.now();
r = await pede('/entrar', { metodo: 'POST', corpo: { usuario: USUARIO, senha: 'errada', volta: '/' } });
ok(r.status === 401 && (await r.text()).includes('Usuário ou senha incorretos') && !biscoitos(r).length, 'senha errada não entra');
ok(Date.now() - t0 >= 700, `cada erro demora um pouco, para atrapalhar quem tenta adivinhar (${Date.now() - t0} ms)`);
r = await pede('/entrar', { metodo: 'POST', corpo: { usuario: 'Ellen', senha: SENHA, volta: '/' } });
ok(r.status === 401, 'outro usuário com a senha certa não entra');
r = await pede('/entrar', { metodo: 'POST', corpo: { usuario: '"><script>alert(1)</script>', senha: 'x' } });
const txtErro = await r.text();
ok(!txtErro.includes('<script>alert') && txtErro.includes('&quot;&gt;&lt;script&gt;'), 'o que se digita no usuário volta escapado na tela');
r = await pede('/entrar', { metodo: 'POST', corpo: { usuario: ' ellem ', senha: SENHA, volta: '/' } });
const sessao = sessaoDe(r), cs = biscoitos(r);
ok(r.status === 303 && r.headers.get('location') === '/', 'usuário e senha certos entram (o usuário vale em minúsculas)');
ok(cs.some(c => c.startsWith('crm_sessao=') && /HttpOnly/.test(c) && /Secure/.test(c) && /SameSite=Lax/.test(c) && /Max-Age=43200/.test(c)), 'o login fica num cookie protegido, que vale 12 horas');
ok(cs.some(c => c.startsWith('crm_usuario=Ellem;') && !/HttpOnly/.test(c)), 'o nome de quem entrou fica disponível para a faixa do topo');
r = await pede('/', { cookie: sessao });
ok(r === undefined, 'com login, o site segue normal');
r = await pede('/app.js', { cookie: sessao, html: false });
ok(r === undefined, 'com login, os arquivos do painel saem');
r = await pede('/entrar', { cookie: sessao });
ok(r.status === 302 && r.headers.get('location') === '/', 'quem já entrou e abre a tela de entrar volta para o painel');
const [exp, sig] = sessao.split('=')[1].split('.');
r = await pede('/', { cookie: `crm_sessao=${+exp + 3600}.${sig}` });
ok(r?.status === 302 && r.headers.get('location') === '/entrar?expirou=1', 'um cookie mexido não vale');
r = await pede('/', { cookie: 'crm_sessao=qualquer-coisa' });
ok(r?.status === 302, 'um cookie inventado não vale');
{
  const real = Date.now; Date.now = () => real() + 13 * 3600e3;
  r = await pede('/', { cookie: sessao });
  Date.now = real;
  ok(r?.status === 302 && r.headers.get('location') === '/entrar?expirou=1', 'depois de 12 horas o login vence');
}
{
  process.env.CRM_SENHA = 'outra-senha-de-teste';
  r = await pede('/', { cookie: sessao });
  process.env.CRM_SENHA = SENHA;
  ok(r?.status === 302, 'trocar a senha na Vercel derruba os logins antigos');
}
for (const [volta, esperado] of [['//golpe.com/x', '/'], ['/\\golpe.com', '/'], ['https://golpe.com', '/'], ['/entrar', '/'], ['/?origem=teste', '/?origem=teste']]) {
  r = await pede('/entrar', { metodo: 'POST', corpo: { usuario: USUARIO, senha: SENHA, volta } });
  ok(r.headers.get('location') === esperado, `depois de entrar, só volta para páginas deste site (${volta} → ${r.headers.get('location')})`);
}
r = await pede('/?origem=teste');
ok(r.headers.get('location') === '/entrar?volta=%2F%3Forigem%3Dteste', 'o link que a pessoa abriu fica guardado para depois do login');
r = await pede('/sair', { cookie: sessao });
ok(r.status === 303 && r.headers.get('location') === '/entrar?saiu=1' && biscoitos(r).every(c => /Max-Age=0/.test(c)) && biscoitos(r).length === 2, 'Sair apaga o login');

console.log('--- 2. no navegador');
const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, locale: 'pt-BR', timezoneId: 'America/Sao_Paulo' });
await ctx.route(/fonts\.(googleapis|gstatic)\.com/, rota => rota.abort());
const page = await ctx.newPage();
page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) erros.push(m.text()); });
page.on('pageerror', e => erros.push('PAGEERROR ' + e.message));
await page.goto(site);
ok(new URL(page.url()).pathname === '/entrar' && await page.title() === 'Entrar · CRM de pré-vendas', 'abrir o endereço leva à tela de entrar');
ok(!await page.$('#app') && !await page.$('#teste-web'), 'antes de entrar, nada do painel aparece');
await page.screenshot({ path: path.join(raiz, 'test', 'fotos', 'login.png') });
await page.fill('input[name=usuario]', USUARIO); await page.fill('input[name=senha]', 'errada'); await page.click('button[type=submit]');
await page.waitForSelector('.aviso[role=alert]');
ok((await page.innerText('.aviso')).includes('incorretos') && await page.inputValue('input[name=usuario]') === USUARIO && await page.inputValue('input[name=senha]') === '', 'senha errada avisa, mantém o usuário e limpa a senha');
await page.screenshot({ path: path.join(raiz, 'test', 'fotos', 'login-erro.png') });
await page.fill('input[name=senha]', SENHA); await page.click('button[type=submit]');
await page.waitForSelector('#tela .ind, #tela .heroi, #tela .comeco', { timeout: 15000 });
ok(new URL(page.url()).pathname === '/', 'com a senha certa, entra no painel');
const faixa = await page.innerText('#teste-web');
ok(faixa.includes('Você entrou como Ellem') && await page.isVisible('#sair'), 'a faixa do topo mostra quem entrou e o botão Sair');
ok(!(await page.evaluate(() => document.cookie)).includes('crm_sessao'), 'os scripts da página não enxergam o cookie do login');
await page.reload(); await page.waitForSelector('#tela .ind, #tela .heroi, #tela .comeco', { timeout: 15000 });
ok(new URL(page.url()).pathname === '/', 'recarregar não pede login de novo');
await page.screenshot({ path: path.join(raiz, 'test', 'fotos', 'login-dentro.png') });
await page.click('#sair');
await page.waitForURL(u => u.pathname === '/entrar');
ok((await page.innerText('main')).includes('Você saiu do CRM'), 'Sair volta para a tela de entrar com o aviso');
await page.goto(site);
ok(new URL(page.url()).pathname === '/entrar', 'depois de sair, o painel fecha de novo');
await page.goto(site + '?origem=teste');
await page.fill('input[name=usuario]', 'ELLEM'); await page.fill('input[name=senha]', SENHA); await page.press('input[name=senha]', 'Enter');
await page.waitForSelector('#tela .ind, #tela .heroi, #tela .comeco', { timeout: 15000 });
ok(page.url() === site + '?origem=teste', 'depois de entrar, abre o link que a pessoa tinha aberto');

console.log('--- 3. no celular');
const cel = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'pt-BR' });
await cel.route(/fonts\.(googleapis|gstatic)\.com/, rota => rota.abort());
const pc = await cel.newPage();
await pc.goto(site);
const largura = () => pc.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
ok(await pc.isVisible('button[type=submit]') && await largura(), 'no celular a tela de entrar cabe na tela');
await pc.screenshot({ path: path.join(raiz, 'test', 'fotos', 'login-celular.png') });
await pc.fill('input[name=usuario]', USUARIO); await pc.fill('input[name=senha]', SENHA); await pc.click('button[type=submit]');
await pc.waitForSelector('#teste-web', { timeout: 15000 });
ok(await pc.isVisible('#sair') && await largura(), 'no celular o botão Sair aparece e nada passa da largura da tela');
await pc.screenshot({ path: path.join(raiz, 'test', 'fotos', 'login-celular-dentro.png') });

srv.close();
await fim();
