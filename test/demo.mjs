/* Quem apaga o teste sem ter trocado os nomes de exemplo: os nomes saem e o envio fica travado até preencher. */
import { nova, base, fim, ok } from './comum.mjs';
const { page } = await nova();
await page.goto(base + '#config'); await page.waitForSelector('.cfg');
await page.click('[data-a=apagar-teste]'); await page.click('#conf .caixa button:not([type=button])');
await page.waitForFunction(() => window.__t.dados.get('config/geral').eu === '');
ok(true, 'nomes de exemplo saem junto com os dados de teste');
await page.click('#barra [data-a=novo-lead]'); await page.waitForSelector('#nl-nome');
await page.fill('#nl-nome', 'Teste Real'); await page.fill('#nl-tel', '11 91234-5678'); await page.click('#dlg form button.pri');
await page.waitForFunction(() => document.querySelector('#toast')?.textContent.includes('entrou em Novo'));
await page.goto(base + '#numeros'); await page.click('[data-a=num-form][data-id=""]'); await page.fill('#n-apelido', 'Chip 1'); await page.fill('#n-tel', '11 99999-8888'); await page.selectOption('#n-sit', 'ativo'); await page.click('#dlg form button.pri');
await page.waitForSelector('.num-c');
await page.goto(base + '#foco'); await page.waitForSelector('.foco');
console.log('    ' + (await page.locator('.envio textarea').inputValue()).slice(0, 90));
ok((await page.locator('.trava').innerText()).includes('Preencha em Configurações'), 'sem nome preenchido o envio fica travado: ' + await page.locator('.trava').innerText());
await fim();
