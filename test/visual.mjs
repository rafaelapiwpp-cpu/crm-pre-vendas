/* Fotos do novo visual, com a fonte de verdade (sem bloquear o Google Fonts). */
import { browser, base, seed, AGORA, erros, fim, ok } from './comum.mjs';
import fs from 'node:fs';
const mock = fs.readFileSync(new URL('./mock.js', import.meta.url), 'utf8');
const telas = (process.env.TELAS || 'inicio,hoje,funil,comissao').split(',');
const tamanhos = (process.env.TAM || '1440x900').split(',');
const tema = process.env.TEMA || 'light';
for (const t of tamanhos) {
  const [w, h] = t.split('x').map(Number);
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', colorScheme: tema, deviceScaleFactor: w < 500 ? 2 : 1, hasTouch: w < 500, isMobile: w < 500 });
  await ctx.route(/wa\.me|web\.whatsapp\.com/, r => r.fulfill({ contentType: 'text/html', body: 'whatsapp' }));
  const page = await ctx.newPage();
  await page.clock.setFixedTime(new Date(AGORA));
  await page.addInitScript(`window.__SEED__ = ${JSON.stringify(seed)};\n${mock}`);
  page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) erros.push(m.text()); });
  page.on('pageerror', e => erros.push('PAGEERROR ' + e.message + '\n' + (e.stack || '').split('\n').slice(0, 4).join('\n')));
  for (const tela of telas) {
    await page.goto(base + '#' + tela); await page.waitForSelector('main#tela > *'); await page.waitForTimeout(900);
    await page.screenshot({ path: `fotos/v-${tela}-${w}${tema === 'dark' ? '-dark' : ''}.png`, fullPage: process.env.FULL !== '0' });
    const largo = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    ok(largo <= 0, `${tela} em ${w}px cabe na largura (${largo})`);
  }
  await ctx.close();
}
await fim();
