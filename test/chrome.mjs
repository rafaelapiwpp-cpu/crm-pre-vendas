/* Perfil do Chrome por número e "Pedir ao Claude no Chrome" (ler, enviar em simulação e de verdade, colar o relatório). Dados fictícios. */
import { nova, base, foto, fim, ok, AGORA, tema } from './comum.mjs';
const { ctx, page } = await nova({ permissions: ['clipboard-read', 'clipboard-write'] });
const confirma = async () => { await page.waitForSelector('#conf[open]'); await page.waitForTimeout(350); await page.click('#conf .caixa button:not([type=button])'); await page.waitForSelector('#conf', { state: 'hidden' }); };
const heroi = async () => +(await page.locator('.heroi button[data-t=todos] b').innerText());
const docs = pre => page.evaluate(p => [...window.__t.dados].filter(([k]) => k.startsWith(p)).map(([k, d]) => ({ k, ...d })), pre);
const area = () => page.evaluate(() => navigator.clipboard.readText());

await page.goto(base + '#hoje'); await page.waitForSelector('.heroi');
ok(await heroi() === 25, 'sem número escolhido, a lista mostra tudo: ' + await heroi());
ok((await page.locator('#perfil .perfil-b').innerText()).includes('Qual número está aqui?'), 'o topo pergunta qual número está neste perfil');

// soma por número = total
let soma = 0;
for (const id of ['demo-n1', 'demo-n2', 'demo-n3']) {
  await page.click('#perfil .perfil-b'); await page.waitForSelector('.perfis');
  await page.click(`.perfis [data-a=perfil-usar][data-id=${id}]`); await page.waitForSelector('#dlg', { state: 'hidden' });
  await page.waitForFunction(i => document.querySelector('#perfil .perfil-b')?.innerText.includes(i === 'demo-n1' ? 'Chip Azul' : i === 'demo-n2' ? 'Chip Laranja' : 'Chip Verde'), id);
  await page.waitForTimeout(150);
  const n = await heroi(), badge = await page.locator('#n-hoje').innerText();
  soma += n;
  ok(String(n) === badge || (n === 0 && badge === ''), `${id}: a lista e o menu mostram ${n} tarefas do número`);
}
ok(soma === 25, 'somando os três números dá o total de 25: ' + soma);

// fica com o Chip Azul; recarregar mantém a escolha
await page.click('#perfil .perfil-b'); await page.click('.perfis [data-a=perfil-usar][data-id=demo-n1]'); await page.waitForSelector('#dlg', { state: 'hidden' });
await page.waitForFunction(() => document.querySelector('#perfil .perfil-b')?.innerText.includes('Chip Azul') && +document.querySelector('.heroi button[data-t=todos] b').innerText === 14);
const azul = await heroi();
await page.reload(); await page.waitForSelector('.heroi');
ok(await heroi() === azul && (await page.locator('#perfil').innerText()).includes('Chip Azul'), 'depois de recarregar, o perfil continua com o Chip Azul');
ok((await page.locator('.perfil-nota').innerText()).includes('Mostrando só o'), 'a nota explica que a lista é só deste número');

// lead de outro número: não abre o WhatsApp aqui, oferece copiar o link
await page.click('[data-a=hoje-perfil]'); await page.waitForFunction(() => +document.querySelector('.heroi button[data-t=todos] b').innerText === 25);
const outra = page.locator('.fila .lin').filter({ has: page.locator('.chip', { hasText: 'Chip Laranja' }) }).first();
await outra.click(); await page.waitForSelector('.painel .envio');
ok((await page.locator('.painel .trava').innerText()).includes('este perfil do Chrome está com o Chip Azul'), 'lead do Chip Laranja: avisa que este perfil é do Chip Azul');
ok(await page.locator('.painel [data-a=copiar-link]').count() === 1 && await page.locator('.painel a[data-a=abriu]').count() === 0, 'mostra Copiar o link, e não Abrir no WhatsApp');
await page.click('.painel [data-a=copiar-link]');
ok((await area()).startsWith('https://web.whatsapp.com/send?phone=55'), 'o link copiado abre o WhatsApp Web com a mensagem');
await page.click('[data-a=hoje-perfil]'); await page.waitForFunction(n => +document.querySelector('.heroi button[data-t=todos] b').innerText === n, azul);

// Configurações: abrir direto no WhatsApp Web usa sempre a mesma aba
await page.goto(base + '#config'); await page.waitForSelector('#cf-wa2'); await page.check('#cf-wa2'); await page.waitForTimeout(300);
await page.goto(base + '#hoje'); await page.waitForSelector('.painel .envio');
const a = page.locator('.painel a[data-a=abriu]');
ok(await a.count() === 1 && await a.getAttribute('target') === 'crm-whatsapp' && (await a.getAttribute('href')).startsWith('https://web.whatsapp.com/send'), 'com WhatsApp Web, o botão abre sempre na mesma aba do WhatsApp');

// Pedir ao Claude: simulação
await page.click('.cab [data-a=cc]'); await page.waitForSelector('.cc');
ok((await page.locator('.cc .nota').first().innerText()).includes('Simulação'), 'começa em simulação');
const nPront = await page.locator('.cc-lista li').count();
ok(nPront > 0 && nPront <= 10, `lista ${nPront} mensagens prontas do Chip Azul (no máximo 10 por pedido)`);
await foto(page, 'cc-enviar', false);
await page.click('[data-a=cc-copiar][data-t=enviar]'); await page.waitForSelector('#cc-txt');
const ped = await area();
ok(ped.startsWith('SIMULAÇÃO') && ped.includes('NÃO aperte enviar') && ped.includes('Código: ') && ped.includes('Link: https://web.whatsapp.com/send?phone=') && ped.includes('Chip Azul'), 'o pedido copiado é de simulação, com código e link de cada mensagem');
await page.click('.cc details.cc-ver summary');
ok((await page.locator('.cc details.cc-ver pre').innerText()).trim() === ped.trim(), 'o pedido copiado também fica legível na aba do relatório (o Claude lê ali, sem a área de transferência)');
let lotes = await docs('lotes/');
ok(lotes.length === 1 && lotes[0].modo === 'simulacao' && lotes[0].itens.length === nPront, 'o pedido ficou guardado com ' + lotes[0]?.itens.length + ' mensagens');
ok(await page.locator('.painel .trava').filter({ hasText: 'com o Claude' }).count() === 0, 'simulação não reserva as mensagens');
await page.fill('#cc-txt', lotes[0].itens.slice(0, 2).map(i => `Código: ${i.cod}\nSimulação: ok`).join('\n---\n'));
await page.click('[data-a=cc-conferir]'); await page.waitForSelector('#cc-conf .conta');
ok((await page.locator('#cc-conf').innerText()).includes('Simulação conferida') && await page.locator('[data-a=cc-gravar]').isDisabled(), 'relatório da simulação: confere e não grava nada');
await page.click('#dlg [data-a=fechar]');

// liga o envio de verdade (com confirmação)
await page.goto(base + '#config'); await page.waitForSelector('#cf-ia2'); await page.check('#cf-ia2'); await confirma();
await page.waitForFunction(() => window.__t.dados.get('config/geral')?.envioIA === 'envio');
ok(true, 'envio de verdade ligado depois da confirmação');
await page.goto(base + '#hoje'); await page.waitForSelector('.painel');
await page.click('.cab [data-a=cc]'); await page.waitForSelector('.cc-lista');
ok((await page.locator('.cc .nota').first().innerText()).includes('Envio de verdade ligado'), 'o pedido avisa que o envio de verdade está ligado');
await page.click('[data-a=cc-copiar][data-t=enviar]'); await confirma(); await page.waitForSelector('#cc-txt');
lotes = (await docs('lotes/')).filter(l => l.modo === 'envio');
const lt = lotes[0], ped2 = await area();
ok(lotes.length === 1 && ped2.startsWith('Envie pelo WhatsApp Web') && ped2.includes('Espere entre 45 e 120 segundos') && ped2.includes('Pare às 18:00'), 'pedido de envio com pausa e horário');
await page.click('[data-a=cc-aba][data-v=enviar]'); await page.waitForSelector('.cc details.cc-ver');
await page.click('.cc details.cc-ver summary');
const emAberto = await page.locator('.cc details.cc-ver pre').innerText();
ok(emAberto.startsWith('Envie pelo WhatsApp Web') && lt.itens.every(i => emAberto.includes('Código: ' + i.cod)), 'o pedido em aberto pode ser lido de novo na aba de envio, com os mesmos códigos');
await page.click('#dlg [data-a=fechar]');
ok((await page.locator('.painel .trava').innerText()).includes('está com o Claude no Chrome'), 'as mensagens do pedido ficam reservadas para o Claude');

// relatório: 2 enviadas, 1 não enviada porque o lead respondeu, 1 resposta de outro lead, 1 número fora do CRM
const [e1, e2, e3] = lt.itens, leads = await docs('leads/');
const outroLead = leads.find(l => l.numeroId === 'demo-n1' && ['contato', 'respondeu', 'qualificando', 'qualificado', 'callag'].includes(l.etapa) && l.ultOut && !lt.itens.some(i => i.leadId === l.k.slice(6)));
console.log('    lote:', lt.itens.map(i => i.tipo + ' ' + i.nome).join(' | '), '· outro lead:', outroLead?.nome, outroLead?.etapa);
const tb = t => `+${t.slice(0, 2)} ${t.slice(2, 4)} ${t.slice(4, 9)}-${t.slice(9)}`;
await page.clock.setFixedTime(new Date(AGORA + 30 * 60000));      // meia hora depois: o Claude terminou
const rel = [`Código: ${e1.cod}\nEnviada: 28/12 10:20`, `Código: ${e2.cod}\nEnviada: 10:24`,
  `Código: ${e3.cod}\nNão enviada: o lead tinha respondido\nTelefone: ${tb(e3.tel)}\nRecebida: 10:05\nMensagem: Oi! Pode me mandar mais detalhes?\nE o valor?`,
  `Telefone: ${tb(outroLead.tel)}\nRecebida: ontem 17:40\nMensagem: Tenho interesse sim`, 'Telefone: +55 11 90000-9999\nMensagem: quem é?'].join('\n---\n');
await page.click('.cab [data-a=cc]'); await page.click('[data-a=cc-aba][data-v=colar]'); await page.fill('#cc-txt', rel);
await page.click('[data-a=cc-conferir]'); await page.waitForSelector('#cc-conf .conta');
const conta = (await page.locator('#cc-conf .conta').innerText()).replace(/\s+/g, ' ');
ok(/2 respostas entram/.test(conta) && /2 envios para registrar/.test(conta) && /1 não enviada/.test(conta), 'conferência: ' + conta);
ok((await page.locator('#cc-conf').innerText()).includes('Fora do CRM'), 'o número que não é lead fica de fora');
await foto(page, 'cc-colar', false);
await page.click('[data-a=cc-gravar]'); await confirma();
await page.waitForFunction(id => window.__t.dados.get('lotes/' + id)?.itens.filter(i => i.feito || i.nao).length === 3, lt.id ?? lt.k.slice(6), { timeout: 8000 });
await page.waitForFunction(() => document.getElementById('toast')?.innerText.includes('Registrado:'), null, { timeout: 8000 });
const depois = new Map((await docs('leads/')).map(l => [l.k.slice(6), l]));
const ultimo = l => Object.values(l.hist).sort((a, b) => a.t < b.t ? -1 : 1).at(-1);
const u1 = ultimo(depois.get(e1.leadId)), u3 = ultimo(depois.get(e3.leadId)), uo = ultimo(depois.get(outroLead.k.slice(6)));
ok(u1.dir === 'out' && u1.por === 'ia' && u1.txt === e1.txt && u1.t === new Date('2026-12-28T13:20:00Z').toISOString(), 'envio registrado como feito pelo Claude, na hora do relatório');
ok(u3.dir === 'in' && u3.txt === 'Oi! Pode me mandar mais detalhes?\nE o valor?' && depois.get(e3.leadId).pend, 'a resposta do lead que não recebeu a mensagem entrou na conversa');
ok(uo.dir === 'in' && uo.por === 'claude-chrome' && uo.t === new Date('2026-12-27T20:40:00Z').toISOString(), 'resposta de ontem entrou com a hora de ontem');
const lt2 = (await docs('lotes/')).find(l => l.modo === 'envio');
ok(lt2.itens.find(i => i.cod === e3.cod).nao === 'o lead tinha respondido', 'a não enviada ficou anotada no pedido');
// colar de novo o mesmo relatório não duplica
await page.fill('#cc-txt', rel); await page.click('[data-a=cc-conferir]'); await page.waitForSelector('#cc-conf .conta');
const conta2 = (await page.locator('#cc-conf .conta').innerText()).replace(/\s+/g, ' ');
ok(/0 respostas entram/.test(conta2) && /0 envios para registrar/.test(conta2) && !/não enviada/.test(conta2) && await page.locator('[data-a=cc-gravar]').isDisabled(), 'colar de novo não registra duas vezes: ' + conta2);

// pedido de leitura: só os leads do Chip Azul
await page.click('[data-a=cc-aba][data-v=ler]'); await page.click('[data-a=cc-copiar][data-t=ler]'); await page.waitForTimeout(200);
const ler = await area(), laranja = leads.find(l => l.numeroId === 'demo-n2' && l.etapa === 'contato');
ok(ler.includes('Não envie nada') && ler.includes(tb(outroLead.tel)) && !ler.includes(tb(laranja.tel)), 'o pedido de leitura lista só os leads do Chip Azul');
await tema(page, 'escuro'); await page.click('[data-a=cc-aba][data-v=enviar]'); await page.waitForTimeout(200); await foto(page, 'cc-escuro', false);
await fim();
