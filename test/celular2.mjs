import { nova, base, foto, fim } from './comum.mjs';
const { page } = await nova({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1.5, isMobile: true, hasTouch: true });
await page.goto(base + '#funil'); await page.waitForSelector('.quadro');
await page.locator('.quadro').scrollIntoViewIfNeeded(); await page.evaluate(() => scrollBy(0, 250)); await page.waitForTimeout(100); await foto(page, 'c2-quadro', false);
await page.click('[data-a=modo-funil][data-m=lista]'); await page.waitForSelector('#res .tabela'); await page.locator('#res .tabela').scrollIntoViewIfNeeded(); await page.evaluate(() => scrollBy(0, 300)); await page.waitForTimeout(100); await foto(page, 'c2-lista', false);
await page.goto(base + '#importar'); await page.waitForSelector('.fontes'); await page.setInputFiles('#imp-arq', 'leads-exemplo.xlsx'); await page.waitForSelector('.tabela.pv');
await page.locator('.partes.conta').scrollIntoViewIfNeeded(); await page.evaluate(() => scrollBy(0, 200)); await page.waitForTimeout(100); await foto(page, 'c2-importar', false);
await page.goto(base + '#hoje'); await page.waitForSelector('.heroi'); await foto(page, 'c2-hoje', false);
await fim();
