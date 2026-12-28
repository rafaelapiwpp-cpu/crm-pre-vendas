import { nova, base, fim, tema } from './comum.mjs';
const { page } = await nova();
await page.goto(base + '#rotinas'); await page.waitForSelector('.rots');
for (const w of [1280, 1100, 390]) { await page.setViewportSize({ width: w, height: 600 }); await page.waitForTimeout(80); await page.screenshot({ path: `fotos/topo-${w}.png`, clip: { x: 0, y: 0, width: w, height: 140 } }); }
await page.goto(base + '#config'); await page.waitForTimeout(400);
await page.setViewportSize({ width: 1280, height: 600 }); await page.waitForTimeout(80);
await page.screenshot({ path: `fotos/topo-cfg.png`, clip: { x: 0, y: 0, width: 1280, height: 140 } });
await tema(page, 'escuro'); await page.waitForTimeout(80);
await page.screenshot({ path: `fotos/topo-escuro.png`, clip: { x: 0, y: 0, width: 1280, height: 140 } });
await fim();
