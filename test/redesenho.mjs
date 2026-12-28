/* O visual novo: Início, barra lateral que recolhe, busca do topo, editor do funil e Comissão. */
import { nova, base, foto, fim, ok, AGORA } from './comum.mjs';
const { page } = await nova();
const doc = p => page.evaluate(i => window.__t.dados.get(i), p);
const texto = sel => page.locator(sel).innerText();

console.log('--- 1. Início');
await page.goto(base); await page.waitForSelector('.ind');
ok(await page.locator('.ind > li').count() === 6, '6 indicadores no topo');
ok(await page.locator('#nav a[href="#inicio"][aria-current=page]').count() === 1, 'o menu marca Início');
ok(await page.locator('.graf-l svg').count() >= 1, 'o gráfico de atividade por dia foi desenhado');
const msgResp = await texto('.card:has(h2:has-text("Mensagens que mais convertem"))');
await page.click('[data-a=ini-troca][data-k=iniMsg][data-m=call]'); await page.waitForFunction(() => document.querySelector('[data-a=ini-troca][data-k=iniMsg][data-m=call]')?.getAttribute('aria-pressed') === 'true');
ok(await texto('.card:has(h2:has-text("Mensagens que mais convertem"))') !== msgResp, 'Resposta / Call troca a comparação das mensagens');
await page.selectOption('#ini-per', '7'); await page.waitForFunction(() => [...document.querySelectorAll('#tela .cab .sub')].some(e => e.textContent.includes('nos últimos 7 dias')));
ok(true, 'o período muda o Início ("nos últimos 7 dias")');
await page.selectOption('#ini-per', '30'); await page.waitForTimeout(150);
await page.click('a[data-a=ver-parados]'); await page.waitForSelector('.quadro'); await page.waitForTimeout(150);
ok(await page.locator('#res .cartao').count() === 3, '"Ver no funil" mostra só os 3 leads parados além do prazo: ' + await page.locator('#res .cartao').count());
ok(await page.locator('#res .cartao.parado').count() === 3, 'os cartões parados ficam marcados');
await page.click('[data-a=limpar-filtros]').catch(() => {});

console.log('--- 2. barra lateral que recolhe');
await page.click('#recolher'); await page.waitForSelector('#app.recolhido');
ok(await page.evaluate(() => localStorage.getItem('crm-recolhido')) === '1', 'recolhida fica guardada no navegador');
ok((await page.locator('#lateral').boundingBox()).width < 100, 'recolhida, a barra fica só com os ícones');
await foto(page, 'r-recolhida', false);
await page.reload(); await page.waitForSelector('#app.recolhido .quadro, #app.recolhido #tela h1');
ok(true, 'continua recolhida depois de atualizar a página');
await page.click('#recolher'); await page.waitForSelector('#app:not(.recolhido)');
ok((await page.locator('#lateral').boundingBox()).width > 200, 'abre de novo com os nomes');

console.log('--- 3. busca do topo');
await page.goto(base + '#hoje'); await page.waitForSelector('.heroi');
await page.fill('#busca-q', 'gustavo'); await page.waitForSelector('#busca-r:not([hidden]) .res-b');
ok((await texto('#busca-r')).includes('Gustavo Reis'), 'a busca acha o lead pelo nome, sem acento e sem maiúscula');
await page.locator('.res-b', { hasText: 'Gustavo Reis' }).click(); await page.waitForFunction(() => document.querySelector('#dlg[open] .jt h2')?.textContent === 'Gustavo Reis');
ok(await page.locator('#busca-r[hidden]').count() === 1, 'abrir um resultado fecha a lista da busca');
await page.click('#dlg [data-a=fechar]'); await page.waitForSelector('#dlg[open]', { state: 'detached' });
await page.fill('#busca-q', 'Padaria'); await page.waitForSelector('#busca-r:not([hidden])');
await page.click('[data-a=busca-todos]'); await page.waitForSelector('.quadro');
ok(await page.locator('#f-q').inputValue() === 'Padaria', '"Ver todos" leva ao Funil com a busca feita');
await page.fill('#f-q', ''); await page.waitForTimeout(150);
await page.fill('#busca-q', 'zzzz'); await page.waitForTimeout(150);
ok((await texto('#busca-r')).includes('Nenhum lead'), 'sem resultado, a busca avisa');
await page.keyboard.press('Escape'); await page.waitForSelector('#busca-r[hidden]', { state: 'attached' });

console.log('--- 4. editar o funil');
await page.goto(base + '#funil'); await page.waitForSelector('.quadro');
await page.click('[data-a=funil-editar]'); await page.waitForSelector('#dlg[open] form[data-f=funil-editar]');
ok(await page.locator('#fp-callag').isDisabled(), 'Call agendada não tem prazo para editar');
await page.fill('#fe-respondeu', 'Respondeu no WhatsApp'); await page.fill('#fp-qualificando', '6'); await page.click('#dlg button.pri');
await page.waitForSelector('#dlg[open]', { state: 'detached' });
const cfg = await doc('config/geral');
ok(cfg.etapas.find(e => e.id === 'respondeu').nome === 'Respondeu no WhatsApp' && cfg.prazos.qualificando === 6 && !('callag' in cfg.prazos), 'nome e prazo gravados: ' + JSON.stringify(cfg.prazos));
await page.waitForFunction(() => document.querySelector('.coluna[data-etapa=respondeu] h3')?.innerText.includes('Respondeu no WhatsApp'), null, { timeout: 5000 }).catch(() => {});
ok((await texto('.coluna[data-etapa=respondeu] h3')).includes('Respondeu no WhatsApp'), 'o quadro mostra o nome novo');
ok((await texto('.ind.resumo-f')).includes('1'), 'com prazo maior, menos leads aparecem como parados: ' + (await texto('.ind.resumo-f')).replace(/\n/g, ' ').slice(0, 80));
await page.goto(base + '#config'); await page.waitForSelector('.cfg');
await page.click('.cfg [data-a=funil-editar]'); await page.waitForSelector('#dlg[open] form[data-f=funil-editar]');
ok(await page.locator('#fe-respondeu').inputValue() === 'Respondeu no WhatsApp', 'Configurações abre o mesmo editor do funil');
await page.click('#dlg [data-a=fechar]');

console.log('--- 5. Comissão');
await page.goto(base + '#comissao'); await page.waitForSelector('.com-top');
ok(/3\s*de 12/.test(await texto('.com-top')), 'dezembro: 3 calls com comparecimento de uma meta de 12');
ok((await texto('.com-top')).includes('R$ 150'), 'comissão de dezembro: 3 × R$ 50');
await page.click('[data-a=com-mes][data-d="1"]'); await page.waitForTimeout(150);
ok((await page.locator('#com-mes').inputValue()) === '2026-11', 'a seta volta para novembro');
await page.selectOption('#com-mes', '2026-12'); await page.waitForTimeout(150);
await page.click('[data-a=com-regras]'); await page.waitForSelector('#cm-call');
await page.fill('#cm-call', '80'); await page.fill('#cm-meta', '10'); await page.click('#dlg button.pri'); await page.waitForSelector('#dlg[open]', { state: 'detached' });
ok((await doc('config/geral')).comissao.porCall === 80 && (await texto('.com-top')).includes('R$ 240'), 'regras novas: 3 × R$ 80 = R$ 240');
await foto(page, 'r-comissao');

/* No fim do dia, a call das 16h30 já passou sem resultado: aparece para marcar. */
const tarde = await nova({}, undefined, AGORA + 8 * 3600e3);
const p2 = tarde.page;
await p2.goto(base + '#comissao'); await p2.waitForSelector('[data-a=com-marca]');
ok(await p2.locator('[data-a=com-marca][data-s=realizada]').count() === 1, 'a call que passou aparece em "Marque se o lead compareceu"');
await p2.click('[data-a=com-marca][data-s=realizada]'); await p2.waitForFunction(() => !document.querySelector('[data-a=com-marca]'));
await p2.waitForFunction(() => /4\s*de 12/.test(document.querySelector('.com-top')?.innerText || ''));
const c23 = await p2.evaluate(() => window.__t.dados.get('calls/demo-c23')), l23 = await p2.evaluate(() => window.__t.dados.get('leads/demo-l23'));
ok(c23.situacao === 'realizada' && l23.etapa === 'callre', 'marcar "compareceu" conta +1 e leva o lead para Call realizada');
ok((await p2.locator('.com-top').innerText()).includes('R$ 200'), 'comissão sobe para R$ 200');
await fim();
