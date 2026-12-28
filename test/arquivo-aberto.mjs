/* A escolha do arquivo não se perde se a tela redesenhar enquanto a janela de arquivos está aberta. */
import { nova, base, fim, ok } from './comum.mjs';
const { page } = await nova();
await page.goto(base + '#importar'); await page.waitForSelector('.fontes'); await page.waitForTimeout(300);
const velho = await page.$('#imp-arq'); await velho.focus();
await page.evaluate(() => window.dispatchEvent(new Event('hashchange')));            // força um redesenho, como a cada 30 segundos
await page.evaluate(() => new Promise(r => requestAnimationFrame(() => setTimeout(r, 50))));
ok(await velho.evaluate(e => e.isConnected), 'o campo de arquivo em uso continua na página depois do redesenho');
await velho.setInputFiles('leads-exemplo.xlsx'); await page.waitForSelector('.tabela.pv', { timeout: 5000 }).catch(() => {});
ok(await page.locator('.tabela.pv').count() === 1, 'a prévia da importação aparece');
await fim();
