import * as c from '../crm/core.js'; import { padroes, exemplos, documentos } from './semente.js'; import a from 'node:assert';
const now = Date.parse('2026-12-28T14:00:00Z'); // segunda, 11h em São Paulo
a.equal(c.telefone('(11) 98765-4321').tel, '5511987654321'); a.equal(c.telefone('+55 11 8765-4321').tel, '5511987654321');
a.equal(c.telefone('55 99123-4567').tel, '5555991234567'); a.equal(c.telefone('011987654321').tel, '5511987654321'); a(!c.telefone('98765-4321').ok); a(!c.telefone('20 98765-4321').ok); a.equal(c.telefone(11987654321).tel, '5511987654321');
const w = c.CFG.saida; a.equal(c.pediuSaida('Sair', w), 'certo'); a.equal(c.pediuSaida('não quero', w), 'certo'); a.equal(c.pediuSaida('Por favor não me mande mais mensagens nunca mais', w), 'certo');
a.equal(c.pediuSaida('vou sair agora do trabalho e te chamo depois', w), 'duvida'); a.equal(c.pediuSaida('quero comparar', w), null); a.equal(c.pediuSaida('PARAR!!!', w), 'certo');
const P = padroes(), cfg = c.montaCfg(P.config[0]);
let m = c.montar('{Oi|Olá}, {{nome}}! {{empresa|seu negócio}} {{eu}}', { nome: 'Ana Paula' }, cfg, {}, 's'); a(/^(Oi|Olá), Ana! seu negócio Bia$/.test(m), m);
a.deepEqual(c.lacunas(c.montar('{{empresa}} {{link_agenda}}', {}, cfg, {}, 's')), ['empresa', 'link da agenda']); a.equal(c.montar('{{nome}}', { nome: '{a|b}' }, cfg, {}, 's'), '{a|b}'); a.deepEqual(c.lacunas('oi {{nome'), ['uma variável']);
let z = 0; for (let i = 0; i < 2000; i++) z += c.variante('l' + i, { id: 'abertura', variantes: ['a', 'b'] }); a(z > 900 && z < 1100, 'ab ' + z);
const S = { cfg, ...P, numeros: [], leads: [], calls: [], execucoes: [] }; Object.assign(S, exemplos(P, now));
let f = c.fila(S, now); console.log('fila', f.respostas.length, f.calls.length, f.followups.length, f.novos.length, 'amanha', f.amanha, 'encerrar', f.encerrar.length, 'callsHoje', f.callsHoje.length, 'semRes', f.callsSemResultado.length);
a.equal(f.respostas.length, 4); a.equal(f.followups.length, 9); a.equal(f.callsHoje.length, 1); a.equal(f.novos.length, 10); a.equal(f.calls.length, 2); a.equal(f.encerrar.length, 1);
a(f.novos.every(i => i.num)); a(!f.todos.some(i => i.lead.naoContatar)); a(S.leads.find(l => l.id === 'demo-l26').naoContatar);
for (const i of f.todos) { const s = c.sugerir(S, i); a(s.txt && !c.lacunas(s.txt).length && !s.precisa, i.tipo + JSON.stringify(s)); }
a.deepEqual(Object.keys(S.leads[12].marcos).sort(), ['contato', 'novo', 'respondeu']);
// limite diário e número parado
S.numeros.forEach(n => n.limite = 2); S.numeros[2].situacao = 'banido'; f = c.fila(S, now);
const cnt = {}; [...f.novos, ...f.followups].forEach(i => cnt[i.num] = (cnt[i.num] || 0) + 1); a(Object.values(cnt).every(x => x <= 2)); a(!cnt['demo-n3']); a(f.amanha > 0); a.equal(f.respostas.length, 4);
// cadência inteira, depois pedido de saída
Object.assign(S, exemplos(P, now)); let l = S.leads[0], t = now, it = { tipo: 'novo', lead: l, num: 'demo-n1' }; l = c.mesclar(l, c.enviado(S, it, c.sugerir(S, it), t)); a.equal(l.etapa, 'contato'); a.equal(l.numeroId, 'demo-n1');
const dias = []; for (let k = 0; k < 3; k++) { dias.push(l.prox.em); t = Date.parse(l.prox.em); it = { tipo: 'followup', lead: l, num: l.numeroId }; const s = c.sugerir(S, it); a(s.mod, 'modelo do passo ' + k); l = c.mesclar(l, c.enviado(S, it, s, t)); }
a.deepEqual(dias, ['2026-12-29T13:30:00.000Z', '2026-12-31T17:30:00.000Z', '2027-01-04T13:00:00.000Z']); a.equal(l.prox.tipo, 'encerrar'); a.equal(l.hist.length, 4);
a.equal(Object.keys(c.paraDoc({ hist: l.hist }).hist).length, 4); a.equal(Object.keys(c.paraDoc({ hist: l.hist.map((h, i) => i < 3 ? { ...h, id: 'x' + i } : h) }).hist).length, 1);
let r = c.recebido(S, l, 'me tira da lista', t); l = c.mesclar(l, r.m); a(l.naoContatar && !l.pend && l.etapa === 'naocontatar' && l.prox === null);
// resposta leva para a etapa da intenção; quem já tem call não recebe "retomando"
l = c.mesclar(S.leads[11], {}); a.equal(l.ia.intencao, 'saber'); it = { tipo: 'resposta', lead: l, num: l.numeroId }; l = c.mesclar(l, c.enviado(S, it, c.sugerir(S, it), now)); a.equal(l.etapa, 'qualificando'); a.equal(l.prox.tipo, 'retomar'); a(!l.pend);
l = S.leads[23]; a.equal(l.etapa, 'callag'); l = c.mesclar(l, c.recebido(S, l, 'confirmado', now).m); a(l.pend); l = c.mesclar(l, c.enviado(S, { tipo: 'resposta', lead: l, num: l.numeroId }, { txt: 'ok' }, now)); a.equal(l.prox, null); a.equal(l.etapa, 'callag');
// uso: resposta não conta no limite
S.leads[11] = c.mesclar(S.leads[11], c.enviado(S, { tipo: 'resposta', lead: S.leads[11], num: S.leads[11].numeroId }, { txt: 'x' }, now)); const u = c.usoNumeros(S, now)[S.leads[11].numeroId]; a.equal(u.hoje, 0); a.equal(u.outras, 1);
a(c.aberto(cfg, now)); a(!c.aberto(cfg, Date.parse('2026-12-28T00:05:00Z'))); a.equal(c.abreEm(cfg, Date.parse('2026-12-28T00:05:00Z')).toISOString(), '2026-12-28T12:00:00.000Z');
a(c.vencedor([{ v: 0, base: 10, resp: 5 }, { v: 1, base: 30, resp: 3 }]).cedo); a.equal(c.vencedor([{ v: 0, base: 100, resp: 40 }, { v: 1, base: 100, resp: 15 }]).v, 0); a(c.vencedor([{ v: 0, base: 40, resp: 10 }, { v: 1, base: 40, resp: 9 }]).empate);
const p = c.previa(S, [['Zé', '11 98765-4321'], ['Zé2', '11987654321'], ['x', '123'], ['', '']], c.adivinhar(['Nome', 'WhatsApp'])); a.deepEqual(p.map(x => x.st), ['ok', 'dup', 'erro']);
const ia = c.lerIA(S, { intencao: 'preco', confianca: 0.93, temperatura: 'quente', respostas: { p1: 'sim', zz: 'x' }, rascunho: 'ignora' }); a.deepEqual(ia.ia, { intencao: 'preco', conf: 0.93, precisa: false, rascunho: '', por: 'IA' }); a.deepEqual(ia.respostas, { p1: 'sim' });
a(c.lerIA(S, { intencao: 'sair' }).ia.precisa); a(c.lerIA(S, 'lixo').ia.precisa); a.equal(c.classificarSimples(S, 'qual o preço?').ia.intencao, 'preco');
const fu = c.funil(S); console.log(fu.linhas.map(x => x.nome + ' ' + x.n).join(' | '), 'furo:', fu.furo?.nome);
const ab = c.abas(S); a.equal(ab.Leads.length, 49); a.equal(Object.keys(ab).length, 11);
const docs = documentos(P, exemplos(P, now)); a.equal(docs.length, 94); a(docs.every(([p, d]) => p.split('/').length === 2 && !('id' in d))); a(!Array.isArray(docs.find(([p]) => p === 'leads/demo-l12')[1].hist));
// relatórios
const p7 = c.periodo('7', now); a.equal(new Date(p7.desde).toISOString(), '2026-12-22T03:00:00.000Z'); a.equal(p7.antes.ate, p7.desde); a.equal(p7.antes.desde, p7.desde - 7 * c.DIA);
const pm = c.periodo('mespassado', now); a.equal(new Date(pm.desde).toISOString(), '2026-11-01T03:00:00.000Z'); a.equal(new Date(pm.ate).toISOString(), '2026-12-01T03:00:00.000Z'); a.equal(pm.curto, 'de 01/11 a 30/11');
a.equal(c.periodo('mes', now).curto, 'de 01/12 a 28/12');
a.equal(c.chegou({ marcos: { contato: '2026-12-01', callag: '2026-12-03' } }, 'qualificado'), '2026-12-03');
a.equal(c.chegou({ marcos: { qualificado: '2026-12-02', callag: '2026-12-03' } }, 'respondeu'), '2026-12-02');
const R = c.relatorio(S, c.periodo('tudo', now), now); a.equal(R.turma, R.ev.contato); a(R.resp > 0 && R.resp <= R.turma); a.equal(R.ev.callag, 15); a.equal(R.realizadas, 10);
a.equal(R.nums.reduce((s, x) => s + x.contatos, 0), R.turma); a.equal(R.orig.reduce((s, x) => s + x.leads, 0), 48); a.equal(R.funil.total, 48);
const txt = c.resumoTexto(S, R); a(txt.includes(`Responderam: ${R.resp} de ${R.turma}`), txt); a(!/demo-l|Marcos Vieira|5500/.test(txt));
const abR = c.abasRelatorio(S, R); a.equal(Object.keys(abR).length, 7); a(!JSON.stringify(abR).includes('Marcos Vieira'));
a.equal(c.relatorio(S, c.periodo('mespassado', now), now).ev.contato, 6);
// rotinas
a.equal(c.montaCfg({}).rotinas.modo, 'simulacao'); a.equal(c.montaCfg({ rotinas: { modo: 'xx' } }).rotinas.modo, 'simulacao'); a.deepEqual(c.montaCfg({ rotinas: { modo: 'aprovacao' } }).rotinas.desligadas, []);
const rf = c.ROTINAS.find(r => r.id === 'fila'), rs = c.ROTINAS.find(r => r.id === 'semanal');
a.equal(new Date(c.ultimaVez(rf, cfg, now)).toISOString(), '2026-12-28T11:45:00.000Z'); a.equal(new Date(c.proximaVez(rf, cfg, now)).toISOString(), '2026-12-29T11:45:00.000Z');
a.equal(new Date(c.ultimaVez(rs, cfg, now)).toISOString(), '2026-12-28T11:00:00.000Z'); a.equal(new Date(c.proximaVez(rs, cfg, now)).toISOString(), '2027-01-04T11:00:00.000Z');
a(!c.situacaoRotina(rf, S, now).atrasada);           // só execuções de exemplo: não conta como atrasada
const S2 = { ...S, execucoes: [{ id: 'x1', rotina: 'fila', modo: 'simulacao', ini: '2026-12-25T11:45:30Z' }] }; a(c.situacaoRotina(rf, S2, now).atrasada);
S2.execucoes = [{ id: 'x2', rotina: 'fila', modo: 'simulacao', ini: '2026-12-28T11:46:00Z' }]; a(!c.situacaoRotina(rf, S2, now).atrasada);
const lp = S.leads.find(l => l.pend && !l.naoContatar && !c.FORA.has(l.etapa));
const ap = c.aplicar(S, { tipo: 'leitura', leadId: lp.id, dados: { intencao: 'saber', conf: 0.9, temperatura: 'quente', respostas: { p1: 'sim', zz: 'x' }, ultIn: lp.ultIn } }, now);
a.equal(ap.m.ia.intencao, 'saber'); a.equal(ap.m.ia.por, 'rotina'); a.equal(ap.m.respostas.p1, 'sim'); a(!('zz' in ap.m.respostas)); a.equal(ap.m.temperatura, 'quente');
a(c.aplicar(S, { tipo: 'leitura', leadId: lp.id, dados: { intencao: 'saber', ultIn: '2020-01-01T00:00:00Z' } }, now).erro);
a(c.aplicar(S, { tipo: 'leitura', leadId: lp.id, dados: { intencao: 'sair', conf: 0.95, ultIn: lp.ultIn } }, now).m.ia.precisa);
const le = S.leads.find(l => l.prox?.tipo === 'encerrar'); a.equal(c.aplicar(S, { tipo: 'encerrar', leadId: le.id }, now).m.etapa, 'semresposta');
a(c.aplicar(S, { tipo: 'encerrar', leadId: lp.id }, now).erro); a(c.aplicar(S, { tipo: 'resumo', leadId: 'nao-existe', dados: { txt: 'x' } }, now).erro);
const av = c.aplicar(S, { tipo: 'variacao', dados: { modId: 'follow2', texto: 'Oi {{nome}}, tudo bem?' } }, now); a.equal(av.m.variantes.length, 2); a.equal(av.m.desde.length, 2);
a(c.aplicar(S, { tipo: 'variacao', dados: { modId: 'follow2', texto: 'Oi {{preco}}' } }, now).erro);
a.equal(c.aplicar(S, { tipo: 'aviso' }, now).m, null);
a.equal(c.propostas({ execucoes: [{ id: 'e', modo: 'aprovacao', itens: { i1: { estado: 'proposto' }, i2: { estado: 'aprovado' } } }, { id: 'f', modo: 'simulacao', itens: { i1: { estado: 'proposto' } } }] }).length, 1);
// comissão, prazos do funil e a série por dia da tela Início
const kz = c.comissao(S, '2026-12', now); a.equal(kz.real.length, 3); a.equal(kz.noshow.length, 1); a.equal(kz.vendas.length, 1); a.equal(kz.total, 150); a.equal(kz.porCall, 50);
a.deepEqual(c.mesesComissao(S, now), ['2026-12', '2026-11', '2026-10']); a.equal(c.comissao(S, '2026-11', now).total, 150); a.equal(c.nomeMes('2026-12'), 'dezembro de 2026');
a.equal(S.leads.filter(l => c.parado(S, l, now) > 0).length, 3); a.equal(c.prazoDe(c.montaCfg({ prazos: { respondeu: 2 } }), 'respondeu'), 2); a.equal(c.prazoDe(cfg, 'respondeu'), 1);
const sd = c.serieDiaria(S, c.periodo('30', now), now); a.equal(sd.rot.length, 30); a(!sd.semanal); a.equal(sd.s.envios.length, 30);
// planilha exportada do Pipedrive (títulos em português e em inglês) e célula com dois telefones
const pdm = c.adivinhar(['Negócio - Título', 'Negócio - Organização', 'Negócio - Pessoa de contato', 'Negócio - Etapa', 'Negócio - Status', 'Negócio - Proprietário', 'Pessoa - Nome', 'Pessoa - Telefone', 'Organização - Nome']);
a(pdm.pipedrive); a.equal(pdm.nome, 6); a.equal(pdm.tel, 7); a.equal(pdm.empresa, 8); a.deepEqual(pdm.extras.map(([r]) => r), ['Negócio', 'Etapa', 'Status', 'Responsável']);
const pde = c.adivinhar(['Deal - Title', 'Deal - Contact person', 'Deal - Stage', 'Person - Phone - Work', 'Person - Phone - Mobile', 'Organization - Name']); a.equal(pde.tel, 4); a.equal(pde.nome, 1); a.equal(pde.empresa, 5);
a(!c.adivinhar(['Nome', 'Telefone', 'Organização']).pipedrive); a.equal(c.adivinhar(['Nome', 'Telefone', 'Organização']).empresa, 2); a.equal(c.adivinhar(['Negócio - Título', 'Nome', 'Tel']).empresa ?? -1, -1);
a.equal(c.melhorTel('11 3333-4444, 11 98765-4321').tel, '5511987654321'); a.equal(c.melhorTel('(11) 98765-4321').tel, '5511987654321');
const pv2 = c.previa(S, [['Site', 'Qualificado', '', 'Ana Teste', '11 98765-0000']], { nome: 3, tel: 4, empresa: -1, segmento: -1, cidade: -1, campanha: -1, notas: -1, extras: [['Negócio', 0], ['Etapa', 1], ['Status', 2]] });
a.equal(pv2[0].notas, 'Do Pipedrive: Negócio: Site · Etapa: Qualificado');
// Claude no Chrome: horas do relatório, pedido de leitura e de envio, e a conferência do relatório
const ag2 = Date.parse('2026-12-28T17:15:00Z');      // 14h15 em São Paulo
a.equal(new Date(c.quandoTrazida('14:10', ag2)).toISOString(), '2026-12-28T17:10:00.000Z'); a.equal(c.quandoTrazida('14:40', ag2), null);
a.equal(new Date(c.quandoTrazida('ontem 09:05', ag2)).toISOString(), '2026-12-27T12:05:00.000Z'); a.equal(new Date(c.quandoTrazida('27/12/2026 18h00', ag2)).toISOString(), '2026-12-27T21:00:00.000Z'); a.equal(c.quandoTrazida('sem hora', ag2), null);
const Sx = { ...S, lotes: [] }, l1 = Sx.leads.find(l => l.numeroId === 'demo-n1' && l.ultOut && !c.FORA.has(l.etapa) && l.etapa !== 'fechou'), l2 = Sx.leads.find(l => l.numeroId === 'demo-n2' && l.ultOut && !c.FORA.has(l.etapa));
const pl = c.pedidoLer(Sx, Sx.numeros.find(n => n.id === 'demo-n1'), ag2);
a(pl.includes('Não envie nada') && pl.includes(c.telBonito(l1.tel)) && !pl.includes(c.telBonito(l2.tel)) && !c.leadsParaLer(Sx, 'demo-n1').some(l => l.naoContatar));
const lote = { id: 'lt1', num: 'demo-n1', modo: 'envio', criado: new Date(ag2 - 600000).toISOString(), itens: [{ cod: 'abc12', chave: 'novo:' + l1.id, leadId: l1.id, nome: l1.nome, tel: l1.tel, tipo: 'novo', txt: 'Oi, teste' }, { cod: 'def34', chave: 'novo:' + l2.id, leadId: l2.id, nome: l2.nome, tel: l2.tel, tipo: 'novo', txt: 'Oi de novo' }] };
const pe = c.pedidoEnviar(Sx, Sx.numeros.find(n => n.id === 'demo-n1'), lote, ag2);
a(pe.startsWith('Envie pelo') && pe.includes('Código: abc12') && pe.includes('Link: https://web.whatsapp.com/send?phone=' + l1.tel + '&text=Oi%2C%20teste'));
a(c.pedidoEnviar(Sx, Sx.numeros[0], { ...lote, modo: 'simulacao' }, ag2).startsWith('SIMULAÇÃO'));
Sx.lotes = [lote];
a.equal(c.emLote(Sx, 'novo:' + l1.id, ag2)?.id, 'lt1'); a.equal(c.emLote(Sx, 'novo:' + l1.id, ag2 + 4 * c.HORA), null); a.equal(c.emLote(Sx, 'novo:outro', ag2), null);
const rel = c.lerRelatorio(Sx, `Código: ABC12\nEnviada: 14:05\n---\nCódigo: def34\nNão enviada: número sem WhatsApp\n---\nCódigo: zzzzz\nEnviada: 14:06\n---\nTelefone: ${c.telBonito(l1.tel)}\nRecebida: 14:07\nMensagem: Oi!\nTenho interesse\n---\nTelefone: ${c.telBonito(l1.tel)}\nMensagem: Qual o valor?\n---\nTelefone: +55 11 90000-9999\nMensagem: quem é?\n---\nTelefone: 123\nMensagem: x`, ag2);
a.deepEqual(rel.envios.map(e => e.est), ['ok', 'nao', 'erro']); a.equal(new Date(rel.envios[0].em).toISOString(), '2026-12-28T17:05:00.000Z');
a.deepEqual(rel.respostas.map(r => r.est), ['ok', 'fora', 'erro']); a.equal(rel.respostas[0].txt, 'Oi!\nTenho interesse\nQual o valor?');
a.deepEqual(c.lerRelatorio(Sx, 'texto qualquer', ag2), { respostas: [], envios: [] });
console.log('ok');
