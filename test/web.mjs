/* Versão de teste para a internet: monta a pasta dist, abre a página sem o Claude e confere que ela começa vazia
   (sem dados de mentira), que os dados de teste antigos saem uma vez só, o banco dentro do navegador, a faixa de teste,
   o tema, o download da planilha e o botão de apagar tudo. */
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
const pronto = () => page.waitForSelector('#tela .ind, #tela .heroi, #tela .comeco, #tela .cfg, #tela .conex-g', { timeout: 15000 });
const leadsGuardados = () => page.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith('crm-teste:leads/')).length);

console.log('--- 1. abre sem o Claude e vazio, sem dados de mentira');
await page.goto(url); await pronto();
ok(await page.isVisible('#teste-web') && (await page.innerText('#teste-web')).includes('ficam só neste navegador'), 'a faixa de versão de teste aparece');
ok(!(await page.innerText('#teste-web')).includes('fictícios'), 'a faixa não fala mais em dados fictícios');
ok(!await page.evaluate(() => document.documentElement.dataset.tema), 'abre no tema claro, mesmo com o computador no escuro');
ok(await leadsGuardados() === 0 && await page.evaluate(() => Object.keys(localStorage).filter(k => /^crm-teste:(numeros|calls|execucoes)\//.test(k)).length) === 0, 'começa sem leads, números, calls ou execuções');
ok(await page.locator('#tela .comeco li').count() === 5, 'o Início mostra os 5 passos para começar');
ok(await page.evaluate(async () => await window.claude.use('sample')) === null && await page.evaluate(async () => await window.claude.use('mcp')) === null, 'sem IA e sem Google direto nesta versão');
ok(!(await page.innerText('#tela')).includes('Abra pelo Claude'), 'não pede para abrir pelo Claude');
await page.goto(url + '#importar'); await page.waitForSelector('.conex-g');
ok(/Dados do painel\s*neste navegador/.test(await page.innerText('.conex-g')), 'Dados e conexões diz que os dados ficam neste navegador');
await page.screenshot({ path: path.join(raiz, 'test', 'fotos', 'web-inicio.png') });

console.log('--- 1b. quem já usava a versão com dados de teste: eles saem uma vez só');
await page.evaluate(() => {
  for (const k of Object.keys(localStorage)) if (k.startsWith('crm-teste')) localStorage.removeItem(k);
  const g = (p, d) => localStorage.setItem('crm-teste:' + p, JSON.stringify(d));
  g('leads/demo-1', { nome: 'Lead de teste', tel: '5500900000001', etapa: 'novo', demo: true });
  g('numeros/demo-n1', { apelido: 'Chip de teste', tel: '5500900000100', situacao: 'ativo', demo: true });
  g('calls/demo-c1', { lead: 'demo-1', demo: true });
  g('leads/meu-1', { nome: 'Lead de verdade', tel: '5511912345678', etapa: 'novo' });
  g('config/geral', { eu: 'Bia', agencia: 'Agência Exemplo', closers: ['Closer de teste'], comissao: { porCall: 50, porVenda: 0, meta: 12 }, demo: true });
  localStorage.setItem('crm-teste-criado', '1');
});
await page.reload(); await pronto(); await page.waitForTimeout(300);
const ls = await page.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith('crm-teste')).sort());
ok(ls.includes('crm-teste:leads/meu-1') && !ls.some(k => /demo-/.test(k)), 'os de teste saem e o lead de verdade fica: ' + ls.join(' '));
const cfg = await page.evaluate(() => JSON.parse(localStorage.getItem('crm-teste:config/geral')));
ok(cfg.demo === false && cfg.eu === '' && cfg.agencia === '' && !cfg.closers.length && cfg.comissao.porCall === 0, 'o nome, a agência, o closer e o valor de exemplo saem');
await page.evaluate(() => localStorage.setItem('crm-teste:leads/demo-2', JSON.stringify({ nome: 'Outro', tel: '5500900000002', etapa: 'novo', demo: true })));
await page.reload(); await pronto();
ok(await page.evaluate(() => !!localStorage.getItem('crm-teste:leads/demo-2')), 'a limpeza acontece uma vez só');
await page.evaluate(() => { for (const k of Object.keys(localStorage)) if (k.startsWith('crm-teste:')) localStorage.removeItem(k); });
await page.reload(); await pronto();
const n0 = await leadsGuardados();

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
await page.goto(url + '#importar'); await page.waitForSelector('#dc-copia');
const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 15000 }), page.click('#dc-copia [data-a=planilha]')]);
const arq = dl.suggestedFilename(), tam = fs.statSync(await dl.path()).size;
ok(/^crm-pre-vendas-\d{4}-\d\d-\d\d\.xlsx$/.test(arq) && tam > 5000, `a planilha baixa: ${arq}, ${tam} bytes`);

console.log('--- 5. apagar tudo deste navegador');
await page.goto(url + '#config'); await page.waitForSelector('.cfg');
await page.click('[data-a=recomecar-teste]'); await page.waitForSelector('#conf[open]'); await page.waitForTimeout(350);
ok((await page.innerText('#conf')).includes('Apagar tudo deste navegador?'), 'pede confirmação antes de apagar');
await Promise.all([page.waitForEvent('load'), page.click('#conf .caixa button:not([type=button])')]);
await page.waitForSelector('.cfg');            // volta na mesma tela (Configurações), vazio
ok(await leadsGuardados() === 0, 'o painel volta vazio');
await page.fill('#busca-q', 'Lead da Web'); await page.waitForTimeout(250);
ok((await page.innerText('#busca-r')).includes('Nenhum lead com'), 'o lead criado no teste saiu');
await page.fill('#busca-q', '');

console.log('--- 6. celular');
await page.setViewportSize({ width: 390, height: 844 }); await page.waitForTimeout(400);
ok(await page.isVisible('#teste-web') && await page.isVisible('#tema'), 'no celular a faixa e o botão do tema aparecem');
ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'nada passa da largura da tela');
await page.screenshot({ path: path.join(raiz, 'test', 'fotos', 'web-celular.png') });

await ctx.close(); srv.close(); await fim();
