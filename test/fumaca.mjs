import { nova, base, foto, fim, ok } from './comum.mjs';
const { page } = await nova();
await page.goto(base);
await page.waitForSelector('.ind', { timeout: 8000 }); await foto(page, 'd-inicio');
ok(await page.locator('#n-hoje').innerText() === '25', 'o menu mostra 25 tarefas para hoje: ' + await page.locator('#n-hoje').innerText());
await page.goto(base + '#hoje'); await page.waitForSelector('.heroi');
ok(await page.locator('.heroi button[data-t=todos] b').innerText() === '25', 'Tarefas de hoje mostra 25: ' + await page.locator('.heroi button[data-t=todos] b').innerText());
await foto(page, 'd-hoje');
for (const t of ['foco', 'funil', 'comissao', 'respostas', 'numeros', 'mensagens', 'relatorios', 'rotinas', 'importar', 'config']) { await page.goto(base + '#' + t); await page.waitForTimeout(250); await foto(page, 'd-' + t); console.log(t, (await page.locator('main').innerText()).length); }
await fim();
