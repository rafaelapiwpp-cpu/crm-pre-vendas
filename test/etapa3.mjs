/* Etapa 3: Relatórios (números, tabelas, cópia e planilha) e Rotinas (modo, aprovações, pausa, instruções e atraso). */
import { nova, base, foto, fim, ok, seed, AGORA } from './comum.mjs';
import * as C from '../crm/core.js';
const { ctx, page } = await nova();
await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: base });
const doc = p => page.evaluate(i => window.__t.dados.get(i), p);
const grava = (p, d) => page.evaluate(([p, d]) => window.claude.use('db').then(db => db.doc(p).set(d)), [p, d]);
const toast = () => page.locator('#toast').innerText();
const esperaToast = t => page.waitForFunction(x => document.querySelector('#toast')?.textContent.includes(x), t, { timeout: 5000 }).catch(async e => { console.log('TOAST AGORA: ' + await toast()); throw e; });
const limpa = () => page.evaluate(() => { document.querySelector('#toast').textContent = ''; });
const confirma = () => page.click('#conf .caixa button:not([type=button])');
const cancela = () => page.click('#conf .caixa button[type=button]');
const area = () => page.evaluate(() => navigator.clipboard.readText());

await page.goto(base + '#hoje'); await page.waitForSelector('.heroi');

console.log('--- 1. Relatórios: os números batem com as regras');
await page.goto(base + '#relatorios'); await page.waitForSelector('.kpis');
const S = { cfg: C.montaCfg(seed.find(([p]) => p === 'config/geral')[1]), leads: [], calls: [], numeros: [], modelos: [], cadencias: [], intencoes: [], perguntas: [], execucoes: [] };
for (const [p, d] of seed) { const [col, id] = p.split('/'); if (Array.isArray(S[col])) S[col].push({ id, ...d, ...(col === 'leads' ? { hist: C.histLista(d.hist) } : {}) }); }
const R30 = C.relatorio(S, C.periodo('30', AGORA), AGORA);
const kp = await page.locator('.kpis li b').allInnerTexts();
ok(kp.join(',') === [R30.ev.contato, R30.resp, R30.ev.qualificado, R30.ev.callag, R30.realizadas, R30.ev.fechou].join(','), 'os 6 números grandes batem com as regras: ' + kp.join(','));
ok((await page.locator('main').innerText()).includes('Por mensagem'), 'tem a tabela por mensagem');
ok(await page.locator('.tabela.numt').count() === 4, '4 tabelas: número, mensagem, origem e closer');
ok(!(await page.locator('#rel-txt').innerText()).match(/Marcos|Juliana|5500/), 'o resumo para mandar não tem nome nem telefone de lead');
await foto(page, 'h-relatorios');
await page.selectOption('#rel-per', 'mespassado'); await page.waitForTimeout(200);
const Rm = C.relatorio(S, C.periodo('mespassado', AGORA), AGORA), kpm = await page.locator('.kpis li b').allInnerTexts();
ok(Rm.ev.contato === 6 && kpm.join(',') === [Rm.ev.contato, Rm.resp, Rm.ev.qualificado, Rm.ev.callag, Rm.realizadas, Rm.ev.fechou].join(','), 'mês passado mostra só os leads do histórico de exemplo: ' + kpm.join(','));
await page.selectOption('#rel-per', '7'); await page.waitForTimeout(200);
const R7 = C.relatorio(S, C.periodo('7', AGORA), AGORA);
ok(await page.locator('.kpis li b').first().innerText() === String(R7.ev.contato), 'últimos 7 dias: ' + R7.ev.contato + ' primeiros contatos');
await limpa(); await page.click('header [data-a=rel-copiar]'); await esperaToast('Resumo copiado');
const copiado = await area();
ok(copiado.startsWith('Relatório de pré-vendas') && copiado.includes(`1º contatos enviados: ${R7.ev.contato}`), 'Copiar resumo põe o texto na área de transferência');
await limpa(); await page.click('header [data-a=rel-baixar]'); await esperaToast('Planilha pronta');
const bx = await page.evaluate(() => window.__t.baixados.at(-1));
ok(/^relatorio-pre-vendas-\d{4}-\d\d-\d\d\.xlsx$/.test(bx.filename), 'baixa a planilha do relatório: ' + bx.filename);
const xbin = Buffer.from(bx.b64, 'base64');
ok(xbin.subarray(0, 2).toString() === 'PK' && xbin.length > 2000, 'o arquivo é um Excel de verdade (' + xbin.length + ' bytes)');

console.log('--- 2. Rotinas: execuções de exemplo, em simulação');
await page.goto(base + '#rotinas'); await page.waitForSelector('.rots');
ok(await page.locator('.rot-c').count() === 4, '4 rotinas: fila, respostas, resumo e relatório semanal');
ok(await page.locator('[data-a=rot-modo][data-m=simulacao]').getAttribute('aria-pressed') === 'true', 'começa em Simulação');
ok((await page.locator('main').innerText()).includes('são de exemplo'), 'avisa que as execuções são de exemplo');
ok(await page.locator('.props').count() === 0 || await page.locator('section .props').first().locator('[data-a=rot-sim]').count() === 0, 'em simulação não há nada para aprovar');
await page.locator('.execs details').first().locator('summary').click();
ok((await page.locator('.execs details[open]').innerText()).includes('teria preparado'), 'o histórico mostra o que a rotina teria feito');
ok(await page.locator('#n-rot').innerText() === '', 'sem pendências, o menu não mostra número em Rotinas');
await foto(page, 'h-rotinas');

console.log('--- 3. modo Aprovação pede confirmação');
await page.click('[data-a=rot-modo][data-m=aprovacao]'); await page.waitForSelector('#conf[open]');
await cancela(); await page.waitForTimeout(200);
ok((await doc('config/geral')).rotinas?.modo !== 'aprovacao', 'cancelar mantém a Simulação');
await page.click('[data-a=rot-modo][data-m=aprovacao]'); await page.waitForSelector('#conf[open]'); await limpa(); await confirma(); await esperaToast('Modo Aprovação ligado');
ok((await doc('config/geral')).rotinas.modo === 'aprovacao', 'confirmar grava o modo Aprovação');
await page.waitForFunction(() => [...document.querySelectorAll('.nota')].some(n => n.textContent.startsWith('Modo Aprovação')), null, { timeout: 3000 }).catch(() => {});
ok((await page.locator('.nota').allInnerTexts()).some(t => t.startsWith('Modo Aprovação')), 'a nota explica o modo Aprovação');

console.log('--- 4. uma execução em Aprovação com um item de cada tipo');
const bianca = await doc('leads/demo-l13'), aline = S.leads.find(l => l.prox?.tipo === 'encerrar'), gustavo = await doc('leads/demo-l10');
const agoraIso = new Date(AGORA).toISOString();
await grava('execucoes/x20261228-0900-respostas', { rotina: 'respostas', modo: 'aprovacao', ini: agoraIso, fim: agoraIso, resumo: 'Li 2 respostas.', lidas: 2, preparadas: 2, erros: 0, avisos: ['Bianca espera há mais de 4 horas.'], itens: {
  i1: { tipo: 'leitura', leadId: 'demo-l13', titulo: 'Bianca Freitas: Quer saber mais', detalhe: 'Agora não consigo, estou na correria', dados: { intencao: 'saber', conf: 0.91, temperatura: 'quente', respostas: { p1: 'Sim', zz: 'x' }, ultIn: bianca.ultIn }, estado: 'proposto' },
  i2: { tipo: 'leitura', leadId: 'demo-l10', titulo: 'Gustavo: leitura velha', detalhe: '...', dados: { intencao: 'preco', conf: 0.9, ultIn: '2020-01-01T00:00:00.000Z' }, estado: 'proposto' },
  i3: { tipo: 'encerrar', leadId: aline.id, titulo: aline.nome + ': terminou os follow-ups', detalhe: 'Vai para Sem resposta.', estado: 'proposto' },
  i4: { tipo: 'variacao', titulo: 'Nova variação para Follow-up 2', detalhe: 'Mais curta.', dados: { modId: 'follow2', texto: '{{nome}}, ainda faz sentido falarmos sobre {{empresa}}?' }, estado: 'proposto' },
  i5: { tipo: 'pausar', titulo: 'Pausar o Chip Laranja', detalhe: 'Poucas respostas.', dados: { numeroId: 'demo-n2' }, estado: 'proposto' },
  i6: { tipo: 'relatorio', titulo: 'Semana de 21/12 a 27/12', detalhe: 'Relatório de teste\nLinha 2', estado: 'proposto' },
  i7: { tipo: 'aviso', titulo: 'Resumo do dia', detalhe: 'Dia calmo.', estado: 'proposto' },
} });
await page.waitForSelector('.props [data-a=rot-sim]');
ok(await page.locator('#n-rot').innerText() === '7', 'o menu mostra 7 itens esperando em Rotinas');
ok(await page.locator('section .props').first().locator('.prop').count() === 7, '7 itens na lista de aprovação');
await foto(page, 'h-rotinas-aprovar');
const item = t => page.locator('section .props').first().locator('.prop', { has: page.locator('b', { hasText: t }) });
await limpa(); await item('Bianca Freitas').locator('[data-a=rot-sim]').click(); await esperaToast('Aprovado');
let b2 = await doc('leads/demo-l13');
ok(b2.ia.intencao === 'saber' && b2.ia.por === 'rotina' && b2.temperatura === 'quente' && b2.respostas.p1 === 'Sim' && !('zz' in b2.respostas), 'aprovar a leitura grava a intenção, a temperatura e só as perguntas que existem');
ok((await doc('execucoes/x20261228-0900-respostas')).itens.i1.estado === 'aprovado', 'o item fica marcado como aprovado');
await limpa(); await item('leitura velha').locator('[data-a=rot-sim]').click(); await esperaToast('Não deu para aplicar');
ok((await doc('execucoes/x20261228-0900-respostas')).itens.i2.estado === 'vencido' && (await doc('leads/demo-l10')).ia.intencao === gustavo.ia.intencao, 'leitura de uma mensagem antiga não entra e fica como "não valia mais"');
await limpa(); await item('terminou os follow-ups').locator('[data-a=rot-nao]').click(); await esperaToast('Recusado');
ok((await doc('leads/' + aline.id)).etapa === aline.etapa && (await doc('execucoes/x20261228-0900-respostas')).itens.i3.estado === 'recusado', 'recusar não muda o lead');
await limpa(); await item('Nova variação').locator('[data-a=rot-sim]').click(); await esperaToast('Aprovado');
ok((await doc('modelos/follow2')).variantes.length === 2, 'aprovar a variação acrescenta o texto no Follow-up 2');
await limpa(); await item('Pausar o Chip').locator('[data-a=rot-sim]').click(); await esperaToast('Aprovado');
ok((await doc('numeros/demo-n2')).situacao === 'pausado', 'aprovar a pausa para o número');
await limpa(); await item('Semana de').locator('[data-a=rot-copiar]').click(); await esperaToast('Relatório copiado');
ok((await area()) === 'Relatório de teste\nLinha 2', 'o relatório da semana pode ser copiado');
await limpa(); await item('Semana de').locator('[data-a=rot-sim]').click(); await esperaToast('visto');
await limpa(); await item('Resumo do dia').locator('[data-a=rot-sim]').click(); await esperaToast('visto');
await page.waitForTimeout(300);
ok(await page.locator('#n-rot').innerText() === '' && !(await page.locator('main').innerText()).includes('Esperando a sua aprovação'), 'sem pendências, a lista de aprovação some');
await page.goto(base + '#respostas'); await page.waitForSelector('.cx');
ok((await page.locator('.cx-i', { hasText: 'Bianca Freitas' }).innerText()).includes('lida pela rotina'), 'na Caixa, a leitura aprovada aparece como "lida pela rotina"');

console.log('--- 5. Aprovar todas');
await grava('execucoes/x20261228-0845-fila', { rotina: 'fila', modo: 'aprovacao', ini: agoraIso, resumo: 'Hoje: teste.', itens: {
  i1: { tipo: 'encerrar', leadId: aline.id, titulo: aline.nome + ' de novo', estado: 'proposto' },
  i2: { tipo: 'resumo', leadId: 'demo-l23', titulo: 'Call das 16:30', dados: { txt: 'Quem é: teste.\nAtenção: decide com o sócio.' }, estado: 'proposto' },
  i3: { tipo: 'aviso', titulo: 'Aviso de teste', detalhe: 'Só para ver.', estado: 'proposto' } } });
await page.goto(base + '#rotinas'); await page.waitForSelector('[data-a=rot-todas]');
await page.click('[data-a=rot-todas]'); await page.waitForSelector('#conf[open]'); await limpa(); await confirma(); await esperaToast('aprovados');
ok((await doc('leads/' + aline.id)).etapa === 'semresposta', 'aprovar todas encerra o lead que terminou os follow-ups');
ok((await doc('leads/demo-l23')).resumo?.por === 'rotina', 'e grava o resumo da call para o closer');
ok((await doc('execucoes/x20261228-0845-fila')).itens.i3.estado === 'proposto', 'avisos continuam esperando o "Ciente"');

console.log('--- 6. pausar, link, instruções e planilha');
const card = n => page.locator('.rot-c', { has: page.locator('h3', { hasText: n }) });
await limpa(); await card('Respostas').locator('[data-a=rot-pausar]').click(); await esperaToast('pausada');
await card('Respostas').filter({ hasText: 'Pausada no painel' }).waitFor({ timeout: 3000 }).catch(() => {});
ok((await doc('config/geral')).rotinas.desligadas.includes('respostas') && (await card('Respostas').innerText()).includes('Pausada no painel'), 'pausar grava e mostra "Pausada no painel"');
await limpa(); await card('Respostas').locator('[data-a=rot-pausar]').click(); await esperaToast('retomada');
ok(!(await doc('config/geral')).rotinas.desligadas.includes('respostas'), 'retomar tira da lista de pausadas');
await page.fill('#rot-link', 'http://errado'); await limpa(); await page.click('form[data-f=rot-link] button'); await esperaToast('https://');
await page.fill('#rot-link', 'https://claude.ai/artifact/teste123'); await limpa(); await page.click('form[data-f=rot-link] button'); await esperaToast('Link salvo');
ok((await doc('config/geral')).rotinas.link === 'https://claude.ai/artifact/teste123', 'o link do painel fica salvo');
await card('Respostas').locator('[data-a=rot-instr]').click(); await page.waitForSelector('#dlg[open] #rot-instr-txt');
const instr = await page.locator('#rot-instr-txt').inputValue();
ok(instr.includes('https://claude.ai/artifact/teste123') && instr.includes('"rotina":"respostas"') && instr.includes('Nunca mande mensagem para lead'), 'as instruções usam o link e trazem as regras');
await limpa(); await page.click('[data-a=rot-instr-copiar]'); await esperaToast('Instruções copiadas');
ok((await area()) === instr, 'Copiar as instruções põe o texto inteiro na área de transferência');
await foto(page, 'h-instrucoes', false);
await page.click('#dlg [data-a=fechar]'); await page.waitForSelector('#dlg[open]', { state: 'detached' });
await page.click('#rot-planilha'); await page.waitForSelector('#conf[open]'); await cancela(); await page.waitForTimeout(200);
ok(!(await page.locator('#rot-planilha').isChecked()) && !(await doc('config/geral')).rotinas.planilha, 'cancelar não autoriza a planilha');
await page.click('#rot-planilha'); await page.waitForSelector('#conf[open]'); await limpa(); await confirma(); await esperaToast('planilha mestre');
ok((await doc('config/geral')).rotinas.planilha === true, 'confirmar autoriza a planilha mestre');

console.log('--- 7. rotina atrasada e apagar os dados de teste');
await grava('execucoes/x20261225-0846-fila', { rotina: 'fila', modo: 'simulacao', ini: '2026-12-25T11:46:00.000Z', resumo: 'Sexta.', itens: {} });
await page.evaluate(() => window.claude.use('db').then(db => db.doc('execucoes/x20261228-0845-fila').delete()));
await page.waitForTimeout(300);
ok((await card('Fila do dia').innerText()).includes('Não rodou hoje às 08:45'), 'a Fila do dia que não rodou hoje aparece como atrasada');
await page.goto(base + '#config'); await page.click('[data-a=apagar-teste]'); await page.waitForSelector('#conf[open]');
ok((await page.locator('#conf').innerText()).includes('execuções de exemplo das rotinas'), 'a confirmação avisa que as execuções de exemplo saem junto');
await confirma(); await page.waitForTimeout(1200);
const sobra = await page.evaluate(() => [...window.__t.dados.keys()].filter(k => k.startsWith('execucoes/demo-')).length);
ok(sobra === 0, 'as execuções de exemplo foram apagadas');
await page.goto(base + '#relatorios'); await page.waitForTimeout(300);
ok((await page.locator('main').innerText()).includes('Ainda não há dados'), 'sem leads, Relatórios explica o que vai aparecer');
await fim();
