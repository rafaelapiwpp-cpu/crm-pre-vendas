/* Etapa 3 no celular e no tema escuro: Relatórios, Rotinas e instruções. */
import { nova, base, foto, fim, ok } from './comum.mjs';
const { page } = await nova({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const cabe = async nome => { const [w, v] = await page.evaluate(() => [document.documentElement.scrollWidth, innerWidth]); ok(w <= v + 1, `${nome}: sem rolagem lateral (${w} em ${v})`); };
await page.goto(base + '#relatorios'); await page.waitForSelector('.kpis'); await cabe('relatórios'); await foto(page, 'i-relatorios');
const t = await page.evaluate(() => { const x = document.querySelector('.tabela.numt'), w = x.closest('.rolar') || x.parentElement; return [x.scrollWidth, w.clientWidth, getComputedStyle(x.querySelector('tbody th')).position]; });
ok(t[2] === 'sticky', `as tabelas rolam para o lado com a primeira coluna parada (${t[0]} em ${t[1]})`);
await page.goto(base + '#rotinas'); await page.waitForSelector('.rots'); await cabe('rotinas'); await foto(page, 'i-rotinas');
await page.locator('.execs details').first().locator('summary').tap(); await page.waitForTimeout(150); await cabe('histórico aberto');
await page.locator('.rot-c').first().locator('[data-a=rot-instr]').tap(); await page.waitForSelector('#dlg[open] #rot-instr-txt'); await page.waitForTimeout(150); await cabe('instruções'); await foto(page, 'i-instrucoes', false);
const e = await nova({ colorScheme: 'dark' });
await e.page.goto(base + '#relatorios'); await e.page.waitForSelector('.kpis'); await foto(e.page, 'j-relatorios');
await e.page.goto(base + '#rotinas'); await e.page.waitForSelector('.rots'); await foto(e.page, 'j-rotinas');
await fim();
