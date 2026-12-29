/* O selo "Powered by Netlify" do plano grátis: um iframe fixo de 197×64 no canto de baixo, à direita, por cima de tudo.
   Com --selo-h (que o web/conta.js mede no site da Netlify), o aviso de baixo e as barras de botões não ficam embaixo dele.
   Aqui o selo é imitado e a altura é posta à mão; o online.mjs confere que o conta.js mede sozinho. */
import { nova, base, foto, fim, ok } from './comum.mjs';

const poeSelo = (page, h) => page.evaluate(h => {
  let f = document.getElementById('nl-badge-frame');
  if (!f) {
    f = document.createElement('iframe'); f.id = 'nl-badge-frame'; f.title = 'selo';
    f.style.cssText = 'position:fixed;right:0;bottom:0;width:197px;height:64px;border:0;z-index:2147483645;background:rgb(0 0 0 / .55)';
    document.body.append(f);
  }
  document.documentElement.style.setProperty('--selo-h', h + 'px');
}, h);
/* Os elementos visíveis que ficam, mesmo em parte, embaixo do selo. */
const cobertos = (page, sel) => page.evaluate(sel => {
  const s = document.getElementById('nl-badge-frame').getBoundingClientRect();
  return [...document.querySelectorAll(sel)].filter(e => {
    const r = e.getBoundingClientRect();
    return r.width && r.height && getComputedStyle(e).visibility !== 'hidden' && r.right > s.left && r.left < s.right && r.bottom > s.top && r.top < s.bottom;
  }).map(e => e.textContent.trim().slice(0, 30) || e.tagName);
}, sel);
/* Rola o que tiver rolagem até o fim (o último botão não tem como subir mais) e compara sem e com o ajuste. */
const aoFim = (page, rolagem) => page.evaluate(sel => { const c = sel ? document.querySelector(sel) : document.scrollingElement; c.scrollTop = c.scrollHeight; }, rolagem);
const compara = async (page, sel, nome, rolagem) => {
  await poeSelo(page, 0); await aoFim(page, rolagem); await page.waitForTimeout(150);
  const sem = await cobertos(page, sel);
  await poeSelo(page, 64); await aoFim(page, rolagem); await page.waitForTimeout(150);
  const com = await cobertos(page, sel);
  ok(sem.length > 0, `${nome}: sem o ajuste, o selo cobriria ${sem.join(', ') || 'nada (o teste não serviria)'}`);
  ok(com.length === 0, `${nome}: com o ajuste, nada fica embaixo do selo${com.length ? ' (cobre ' + com.join(', ') + ')' : ''}`);
};
const aviso = page => page.evaluate(() => import('/base.js').then(m => m.aviso('Lead apagado.', { rotulo: 'Desfazer', acao: () => {} })));

/* Celular pequeno: o Modo foco abre em tela cheia, com a barra de botões presa embaixo. */
const { page } = await nova({ viewport: { width: 375, height: 600 }, isMobile: true, hasTouch: true });
await page.goto(base + '#foco'); await page.waitForSelector('.tela-foco .painel .ae .btn');
await compara(page, '.tela-foco .painel .btn', 'celular, Modo foco rolado até o fim', '.tela-foco .painel');
await foto(page, 'selo-foco', false);

/* O aviso de baixo (com o botão Desfazer). */
await poeSelo(page, 0); await aviso(page); await page.waitForTimeout(300);
const avisoSem = await cobertos(page, '#toast.on .btn');
await poeSelo(page, 64); await page.waitForTimeout(300);
const avisoCom = await cobertos(page, '#toast.on .btn, #toast.on span');
ok(avisoSem.length > 0, 'celular, aviso: sem o ajuste, o selo cobriria o botão ' + avisoSem.join(', '));
ok(avisoCom.length === 0, 'celular, aviso: com o ajuste, o texto e o botão ficam acima do selo');
await foto(page, 'selo-aviso', false);

/* Conversas: a conversa aberta também vira tela cheia no celular. */
await page.goto(base + '#respostas'); await page.waitForSelector('#tela .cx, #tela .vazio-cx, #tela .vazio');
const abrir = page.locator('[data-a=cx-abrir]').first();
if (await abrir.count()) {
  await abrir.click(); await page.waitForSelector('.cx-conv.aberta');
  await compara(page, '.cx-conv.aberta .btn', 'celular, conversa aberta rolada até o fim', '.cx-conv.aberta');
  await foto(page, 'selo-conversa', false);
} else ok(true, 'celular: os dados de teste não têm conversa para abrir');

/* Computador: o painel de envio fica preso à direita quando a página rola, e termina acima do canto do selo. */
const pc = await nova({ viewport: { width: 1280, height: 720 } });
await pc.page.goto(base + '#hoje'); await pc.page.waitForSelector('.painel .ae .btn');
await poeSelo(pc.page, 64); await aoFim(pc.page); await aoFim(pc.page, '.painel'); await pc.page.waitForTimeout(200);
const fundo = await pc.page.evaluate(() => document.querySelector('.painel').getBoundingClientRect().bottom);
ok(fundo <= 720 - 64, `computador: com a página rolada, o painel termina acima do selo (${Math.round(fundo)} de ${720 - 64})`);
ok((await cobertos(pc.page, '.painel .btn')).length === 0, 'computador, Tarefas de hoje: nenhum botão do painel fica embaixo do selo');
await foto(pc.page, 'selo-pc', false);
await fim();
