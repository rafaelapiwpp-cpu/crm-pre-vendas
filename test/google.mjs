/* Dados e conexões com o Google pelo conector do Claude (de mentira, em mock.js): ler uma planilha pelo link,
   procurar no Drive, baixar um CSV do Drive, ler o roteiro do Google Docs e as mensagens de erro. Sem o conector,
   a tela mostra o caminho por arquivo e o pedido pronto para o Claude. Todos os dados são fictícios. */
import { nova, base, foto, fim, ok } from './comum.mjs';

const ID_P = '1PlanilhaDeTesteAbCdEfGhIjKlMn', ID_D = '1DocumentoDeTesteAbCdEfGhIjKl', ID_C = '1CsvDeTesteAbCdEfGhIjKlMnOpQr';
const csv = 'Nome,Telefone,Empresa\nDiego Exemplo,(11) 90000-3333,Oficina Exemplo\nElisa Exemplo,11 90000-4444,Ateliê Exemplo\n';
const MCP = {
  planilhas: { [ID_P]: { titulo: 'Leads de dezembro', abas: [
    { nome: 'Leads', linhas: [['Nome', 'Telefone', 'Empresa'], ['Ana Exemplo', '(11) 90000-1111', 'Loja Exemplo A'], ['Bruno Exemplo', '11 90000-2222', 'Loja Exemplo B'], ['Bruno Exemplo', '11 90000-2222', 'Loja Exemplo B'], ['Caio Exemplo', '123', 'Loja Exemplo C']] },
    { nome: "Antigos d'agosto", linhas: [['Nome', 'Telefone'], ['Fabi Exemplo', '11 90000-5555']] }] } },
  arquivos: [
    { id: ID_P, title: 'Leads de dezembro', mimeType: 'application/vnd.google-apps.spreadsheet', modifiedTime: '2026-12-27T15:00:00Z' },
    { id: ID_C, title: 'leads-feira.csv', mimeType: 'text/csv', modifiedTime: '2026-12-20T15:00:00Z', b64: Buffer.from(csv).toString('base64') },
    { id: ID_D, title: 'Roteiro de pré-vendas', mimeType: 'application/vnd.google-apps.document', modifiedTime: '2026-12-26T15:00:00Z' }],
  docs: { [ID_D]: { title: 'Roteiro de pré-vendas', texto: 'Abertura\nOi, tudo bem? Aqui é da agência.\n\nFollow-up 1\nConseguiu ver a minha mensagem?' } },
};
const leads = page => page.evaluate(() => [...window.__t.dados].filter(([k]) => k.startsWith('leads/')).map(([, d]) => d));
const gravar = async page => { await page.click('[data-a=imp-gravar]'); await page.click('#conf .caixa button:not([type=button])'); await page.waitForSelector('.ok-msg'); };

/* 1. Fora do Claude no computador (sem o conector): caminho por arquivo e pedido pronto. */
{
  const { page, ctx } = await nova({}, []);
  await page.goto(base + '#importar'); await page.waitForSelector('#dc-google');
  ok(await page.locator('#g-link').count() === 0, 'sem o conector, não aparece o campo do link do Google');
  ok(/Arquivo do computador/.test(await page.locator('#dc-google').innerText()), 'sem o conector, explica como baixar a planilha e usar o arquivo');
  await page.click('#dc-google [data-a=pedido]'); await page.waitForSelector('#pedido-txt');
  ok(/planilha/i.test(await page.locator('#pedido-txt').inputValue()), 'o pedido pronto para o Claude fala da planilha');
  await page.click('#dlg [data-a=fechar]');
  ok((await page.locator('.conex-g').innerText()).includes('Google'), 'a situação das conexões mostra o Google');
  await ctx.close();
}

/* 2. Com o conector: planilha pelo link, com duas abas. */
const { page } = await nova({ mcp: MCP }, []);
await page.goto(base + '#importar'); await page.waitForSelector('#g-link');
ok(true, 'com o conector, aparece o campo do link da planilha');
await page.fill('#g-link', 'isto não é um link'); await page.press('#g-link', 'Enter');
await page.waitForSelector('#dc-google .erro');
ok(/docs\.google\.com\/spreadsheets/.test(await page.locator('#dc-google .erro').innerText()), 'link errado: explica como é o link certo');
await page.fill('#g-link', `https://docs.google.com/spreadsheets/d/${ID_P}/edit#gid=0`); await page.press('#g-link', 'Enter');
await page.waitForSelector('.tabela.pv');
const ch = await page.evaluate(() => window.__t.chamadas.map(c => `${c.server}/${c.tool}`));
ok(ch.join() === 'Google Sheets/get_spreadsheet,Google Sheets/get_values,Google Sheets/get_values', 'leu a planilha e as 2 abas, só leitura: ' + ch.join());
ok(await page.evaluate(() => window.__t.chamadas[2].input.range) === "'Antigos d''agosto'", 'o nome da aba com apóstrofo vai certo para o Google');
ok(await page.locator('#imp-aba option').count() === 2, 'dá para escolher entre as 2 abas');
const conta = (await page.locator('.partes.conta').innerText()).replace(/\s+/g, ' ');
ok(/2\s*leads novos entram/.test(conta) && /1\s*repetido/.test(conta) && /1\s*com telefone errado/.test(conta), 'prévia da planilha do Google: ' + conta);
ok((await page.locator('main').innerText()).includes('Leads de dezembro'), 'a prévia mostra o nome da planilha');
await foto(page, 'g-planilha');
await gravar(page);
await page.waitForFunction(() => [...window.__t.dados.keys()].filter(k => k.startsWith('leads/')).length === 2, null, { timeout: 8000 });
ok((await leads(page)).map(l => l.nome).sort().join() === 'Ana Exemplo,Bruno Exemplo', 'entraram os 2 leads da planilha do Google');

/* 3. Procurar no Drive: a lista e um CSV baixado do Drive. */
await page.goto(base + '#importar'); await page.waitForSelector('#g-link');
await page.click('[data-a=g-procurar][data-q=planilha]'); await page.waitForSelector('#dlg .g-lista li');
ok(await page.locator('#dlg .g-lista li').count() === 2, 'o Drive mostra as 2 planilhas (Google e CSV), sem o documento');
await foto(page, 'g-drive', false);
await page.fill('#g-q', 'feira'); await page.press('#g-q', 'Enter');
await page.waitForFunction(() => document.querySelectorAll('#dlg .g-lista li').length === 1);
ok(/title contains 'feira'/.test(await page.evaluate(() => window.__t.chamadas.at(-1).input.query)), 'a busca pelo nome vai para o Drive');
await page.click(`#dlg [data-a=g-abrir][data-id="${ID_C}"]`); await page.waitForSelector('.tabela.pv');
ok(await page.evaluate(() => window.__t.chamadas.at(-1).tool) === 'download_file_content', 'o CSV foi baixado do Drive');
await gravar(page);
await page.waitForFunction(() => [...window.__t.dados.keys()].filter(k => k.startsWith('leads/')).length === 4, null, { timeout: 8000 });
ok((await leads(page)).some(l => l.nome === 'Elisa Exemplo'), 'entraram os leads do CSV do Drive');

/* 4. O roteiro do Google Docs. */
await page.goto(base + '#mensagens'); await page.waitForTimeout(400);
await page.click('[data-a=ir-sec][data-s=dc-roteiro]'); await page.waitForTimeout(400);
ok(await page.evaluate(() => location.hash === '#importar' && document.getElementById('dc-roteiro')?.getBoundingClientRect().top < innerHeight), 'em Mensagens, "Trazer o roteiro" leva até o bloco do roteiro');
await page.click('#dc-roteiro [data-a=g-procurar][data-q=doc]'); await page.waitForSelector('#dlg .g-lista li');
ok(await page.locator('#dlg .g-lista li').count() === 1, 'o Drive mostra só os documentos');
await page.click(`#dlg [data-a=g-abrir][data-id="${ID_D}"]`); await page.waitForSelector('#g-doc-txt');
ok(/Follow-up 1\nConseguiu ver/.test(await page.locator('#g-doc-txt').inputValue()), 'o texto do roteiro aparece para copiar');
await page.click('#dlg [data-a=pedido][data-com=doc]'); await page.waitForSelector('#pedido-txt');
ok((await page.locator('#pedido-txt').inputValue()).includes('Conseguiu ver a minha mensagem?'), 'o pedido pronto leva o texto do roteiro junto');
await page.click('#dlg [data-a=fechar]');

/* 5. Celular: a tela cabe na largura. */
await page.setViewportSize({ width: 390, height: 844 }); await page.goto(base + '#importar'); await page.waitForSelector('#g-link'); await page.waitForTimeout(300);
ok(await page.evaluate(() => document.documentElement.scrollWidth <= 391), 'no celular, Dados e conexões cabe na largura');
await foto(page, 'g-celular');
await page.context().close();

/* 6. O Google não está conectado no Claude dela: a mensagem diz o que fazer. */
{
  const { page, ctx } = await nova({ mcp: { ...MCP, erro: 'server_not_connected' } }, []);
  await page.goto(base + '#importar'); await page.waitForSelector('#g-link');
  await page.click('[data-a=g-procurar][data-q=planilha]'); await page.waitForSelector('#dlg .erro');
  ok(/não está conectado no seu Claude.*Conectores/.test(await page.locator('#dlg .erro').innerText()), 'sem o Google conectado, explica onde ligar: ' + (await page.locator('#dlg .erro').innerText()).slice(0, 90));
  await page.click('#dlg [data-a=fechar]');
  await page.fill('#g-link', `https://docs.google.com/spreadsheets/d/${ID_P}/edit`); await page.press('#g-link', 'Enter');
  await page.waitForSelector('#dc-google .erro');
  ok(/Google Sheets não está conectado/.test(await page.locator('#dc-google .erro').innerText()), 'a planilha pelo link também explica o que fazer');
  await ctx.close();
}
await fim();
