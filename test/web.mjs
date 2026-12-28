/* Versão de teste para a internet: monta a pasta dist, abre a página sem o Claude e confere o banco dentro do navegador,
   a faixa de teste, o tema, o download da planilha e o botão de recomeçar. */
import { browser, ok, fim, erros } from './comum.mjs';
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import { execFileSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';

const raiz = fileURLToPath(new URL('../', import.meta.url)), dist = path.join(raiz, 'dist');
execFileSync(process.execPath, [path.join(raiz, 'scripts', 'build-web.mjs')], { stdio: 'inherit' });
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8' };
const srv = http.createServer((req, res) => {
  const p = path.join(dist, decodeURIComponent(new URL(req.url, 'http://x').pathname).replace(/^\/$/, '/index.html'));
  if (!p.startsWith(dist)) { res.writeHead(403); return res.end(); }
  fs.readFile(p, (e, b) => { if (e) { res.writeHead(404); res.end(); } else { res.writeHead(200, { 'content-type': MIME[path.extname(p)] || 'application/octet-stream' }); res.end(b); } });
});
await new Promise(r => srv.listen(0, '127.0.0.1', r));
const url = `http://127.0.0.1:${srv.address().port}/`;

const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', colorScheme: 'dark', acceptDownloads: true });
await ctx.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
await ctx.route(/wa\.me|web\.whatsapp\.com/, r => r.fulfill({ contentType: 'text/html', body: 'whatsapp' }));
const page = await ctx.newPage();
page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) erros.push(m.text()); });
page.on('pageerror', e => erros.push('PAGEERROR ' + e.message + '\n' + (e.stack || '').split('\n').slice(0, 4).join('\n')));
const pronto = () => page.waitForSelector('#tela .ind, #tela .heroi', { timeout: 15000 });
const leadsGuardados = () => page.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith('crm-teste:leads/')).length);

console.log('--- 1. abre sem o Claude, com os dados de teste');
await page.goto(url); await pronto();
ok(await page.isVisible('#teste-web') && (await page.innerText('#teste-web')).includes('ficam só neste navegador'), 'a faixa de versão de teste aparece');
ok(!await page.evaluate(() => document.documentElement.dataset.tema), 'abre no tema claro, mesmo com o computador no escuro');
const n0 = await leadsGuardados();
ok(n0 >= 40, `os leads de teste ficam guardados neste navegador (${n0})`);
ok(Number(await page.innerText('#n-hoje')) > 0, 'Tarefas de hoje tem ações: ' + await page.innerText('#n-hoje'));
ok(await page.evaluate(async () => await window.claude.use('sample')) === null, 'sem IA nesta versão');
ok(!(await page.innerText('#tela')).includes('Abra pelo Claude'), 'não pede para abrir pelo Claude');
await page.screenshot({ path: path.join(raiz, 'test', 'fotos', 'web-inicio.png') });

console.log('--- 2. o que se grava fica guardado');
await page.click('#barra [data-a=novo-lead]'); await page.waitForSelector('#nl-nome');
await page.fill('#nl-nome', 'Lead da Web'); await page.fill('#nl-tel', '11 91234-5678'); await page.click('#dlg form button.pri');
await page.waitForFunction(() => document.querySelector('#toast')?.textContent.includes('entrou em Novo'));
await page.reload(); await pronto();
ok(await leadsGuardados() === n0 + 1, 'depois de recarregar, o lead novo continua lá');
await page.fill('#busca-q', 'Lead da Web'); await page.waitForTimeout(250);
ok((await page.innerText('#busca-r')).includes('Lead da Web'), 'a busca acha o lead novo');
await page.fill('#busca-q', '');

console.log('--- 3. tema escuro pelo botão');
await page.click('#tema'); await page.waitForTimeout(60);
ok(await page.evaluate(() => document.documentElement.dataset.tema) === 'escuro', 'o botão liga o escuro');
await page.reload(); await pronto();
ok(await page.evaluate(() => document.documentElement.dataset.tema) === 'escuro', 'o escuro continua depois de recarregar');
await page.screenshot({ path: path.join(raiz, 'test', 'fotos', 'web-escuro.png') });
await page.click('#tema'); await page.waitForTimeout(60);
ok(!await page.evaluate(() => document.documentElement.dataset.tema), 'e volta ao claro');

console.log('--- 4. planilha mestre baixa pelo navegador');
await page.goto(url + '#config'); await page.waitForSelector('.cfg');
const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 15000 }), page.click('[data-a=planilha]')]);
const arq = dl.suggestedFilename(), tam = fs.statSync(await dl.path()).size;
ok(/^crm-pre-vendas-\d{4}-\d\d-\d\d\.xlsx$/.test(arq) && tam > 5000, `a planilha baixa: ${arq}, ${tam} bytes`);

console.log('--- 5. recomeçar o teste');
await page.click('[data-a=recomecar-teste]'); await page.waitForSelector('#conf[open]'); await page.waitForTimeout(350);
ok((await page.innerText('#conf')).includes('Recomeçar o teste?'), 'pede confirmação antes de apagar');
await Promise.all([page.waitForEvent('load'), page.click('#conf .caixa button:not([type=button])')]);
await page.waitForSelector('.cfg');            // volta na mesma tela (Configurações), já com os dados de teste
ok(await leadsGuardados() === n0, 'os dados voltam aos de teste do começo');
await page.fill('#busca-q', 'Lead da Web'); await page.waitForTimeout(250);
ok((await page.innerText('#busca-r')).includes('Nenhum lead com'), 'o lead criado no teste saiu');
await page.fill('#busca-q', '');

console.log('--- 6. celular');
await page.setViewportSize({ width: 390, height: 844 }); await page.waitForTimeout(400);
ok(await page.isVisible('#teste-web') && await page.isVisible('#tema'), 'no celular a faixa e o botão do tema aparecem');
ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'nada passa da largura da tela');
await page.screenshot({ path: path.join(raiz, 'test', 'fotos', 'web-celular.png') });

await ctx.close(); srv.close(); await fim();
