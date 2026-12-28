/* Dados de partida e leads de teste. Não vai para a página: é gravado no banco depois de publicar. */
import * as C from '../crm/core.js';
import { padroes as base } from '../crm/padroes.js';
export function padroes() { return { config: [{ id: 'geral', ...C.CFG, eu: 'Bia', agencia: 'Agência Exemplo', closers: ['Closer de teste'], comissao: { porCall: 50, porVenda: 0, meta: 12 }, demo: true }], ...base() }; }
/* Leads e números de teste. Telefones com DDD 00, que não existe: não dá para mandar nada a ninguém. */
export function exemplos(P, agora) {
  const S = { cfg: C.montaCfg(P.config[0]), ...P, leads: [], calls: [], execucoes: [], numeros: [
    { id: 'demo-n1', apelido: 'Chip Azul', cor: C.CORES[0], aparelho: 'Chrome, perfil 1', situacao: 'ativo', limite: 40 },
    { id: 'demo-n2', apelido: 'Chip Laranja', cor: C.CORES[1], aparelho: 'Celular antigo', situacao: 'ativo', limite: 30 },
    { id: 'demo-n3', apelido: 'Chip Verde-água', cor: C.CORES[2], aparelho: 'Chrome, perfil 2', situacao: 'aquecendo', limite: 40 },
  ].map((n, i) => ({ ...n, tel: '550090000010' + i, inicio: C.maisDias(C.spDia(agora), i === 2 ? -1 : -60), obs: 'Número de teste', demo: true, ordem: i })) };
  const G = [['Marcos Vieira', 'Pizzaria Bella Massa', 'restaurante'], ['Juliana Prado', 'Clínica Sorriso Leve', 'odontologia'], ['Renato Campos', 'Academia Pulso', 'academia'], ['Patrícia Nunes', 'Studio PN Estética', 'estética'], ['Diego Farias', 'Farias Imóveis', 'imobiliária'], ['Camila Rocha', 'Doce Camila', 'confeitaria'], ['André Lopes', 'AL Energia Solar', 'energia solar'], ['Sônia Barreto', 'Escola Pequeno Mundo', 'educação'], ['Fábio Teles', 'Teles Advocacia', 'advocacia'], ['Larissa Moura', 'Pet da Lari', 'pet shop'], ['Gustavo Reis', 'Reis Autopeças', 'autopeças'], ['Helena Dias', 'Ótica Dias', 'ótica'], ['Igor Matos', 'IM Climatização', 'climatização'], ['Bianca Freitas', 'Freitas Moda', 'moda'], ['Otávio Ramos', 'Ramos Móveis', 'móveis'], ['Tereza Lima', 'Buffet Tereza', 'eventos'], ['Caio Brandão', 'Brandão Tech', 'informática'], ['Vanessa Alves', 'Alves Contábil', 'contabilidade'], ['Paulo Serra', 'Serra Pneus', 'automotivo'], ['Nádia Couto', 'Yoga Couto', 'bem-estar'], ['Elias Porto', 'Porto Construções', 'construção'], ['Mirela Sá', 'Sá Fotografia', 'fotografia'], ['Rui Pacheco', 'Pacheco Vinhos', 'bebidas'], ['Lívia Torres', 'Torres Fisio', 'fisioterapia'], ['Hugo Leal', 'Leal Barbearia', 'barbearia'], ['Cíntia Melo', 'Melo Turismo', 'turismo'], ['Breno Assis', 'Assis Gráfica', 'gráfica'], ['Aline Costa', 'Costa Café', 'cafeteria']];
  /* Fora de dia útil, os follow-ups de teste ficam para o próximo dia útil, e a call já feita cai no último dia útil. */
  const hoje0 = C.spDia(agora), util = C.diaUtil(S.cfg, hoje0);
  let ontemUtil = C.maisDias(hoje0, -1); while (!C.diaUtil(S.cfg, ontemUtil)) ontemUtil = C.maisDias(ontemUtil, -1);
  /* Dia útil igual ou anterior, entre 9h30 e 11h20: os envios de teste ficam dentro do horário comercial. */
  const manha = (t, i) => { let d = C.spDia(t); while (!C.diaUtil(S.cfg, d)) d = C.maisDias(d, -1); const m = 570 + (i * 13) % 110; return C.spEm(d, String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0')).getTime(); };
  const falas = [[4, 'Oi! Quanto custa para vocês fazerem isso?', 'preco', 0.94], [6, 'Pode falar sim, como funciona?', 'saber', 0.91], [8, 'Já tenho agência faz um ano', 'agencia', 0.88], [9, 'Agora não consigo, estou na correria', 'semtempo', 0.72]];
  G.forEach(([nome, empresa, segmento], i) => {
    const criou = i < 10 ? agora - (0.5 + i * 0.05) * C.DIA : manha(agora - (3 + (i % 9)) * C.DIA, i);
    let l = { id: 'demo-l' + String(i).padStart(2, '0'), ...C.novoLead({ nome, empresa, segmento, cidade: ['São Paulo', 'Campinas', 'Curitiba', 'Recife'][i % 4], origem: ['anúncio', 'formulário', 'manual', 'indicação'][i % 4], campanha: i % 4 < 2 ? ['Dezembro clientes', 'Vídeo depoimento'][i % 2] : '', tel: '55009' + String(10000000 + i * 137) }, criou), demo: true };
    const muda = m => { l = C.mesclar(l, m); };
    const num = S.numeros[i % 3 === 2 ? 0 : i % 2].id, envia = (tipo, t) => { const it = { tipo, lead: l, num }; muda(C.enviado(S, it, C.sugerir(S, it), t)); };
    if (i >= 10) {
      envia('novo', criou + 2 * C.HORA);
      if (i < 14) { const [h, txt, int, conf] = falas[i - 10]; muda(C.recebido(S, l, txt, agora - h * C.HORA).m); muda({ ia: C.iaCheia({ intencao: int, conf, por: 'exemplo' }), temperatura: S.intencoes.find(k => k.id === int).temperatura }); }
      else if (i < 20) muda({ prox: { tipo: 'cadencia', em: (util ? new Date(agora - (i - 13) * C.HORA) : C.spEm(C.proxUtil(S.cfg, hoje0), '09:' + (10 + (i - 14) * 8))).toISOString() } });
      else if (i < 26) {
        const voltou = C.spEm(C.proxUtil(S.cfg, C.maisDias(C.spDia(criou), 1)), '09:05').getTime() + i * 60000;
        muda(C.recebido(S, l, 'Pode sim, como funciona?', voltou).m); muda({ ia: C.iaCheia({ intencao: 'saber', conf: 0.9, por: 'exemplo' }), temperatura: 'morno', respostas: { p1: 'Sim, mas sem acompanhar o resultado' } }); envia('resposta', voltou + 40 * 60000);
        if (i > 21) muda({ ...C.irPara(l, 'qualificado', voltou + 5 * C.HORA), temperatura: 'quente', respostas: { p2: 'Aparecer para gente nova no bairro', p4: 'Decide com o sócio' } });
        if (i > 22) {
          const hoje = C.spDia(agora), cedo = C.diaUtil(S.cfg, hoje) && C.spHora(agora) < '14:30', d1 = cedo ? hoje : C.proxUtil(S.cfg, C.maisDias(hoje, 1));
          const em = i === 25 ? C.spEm(ontemUtil, '15:00').getTime() : i === 23 ? C.spEm(d1, '16:30').getTime() : C.spEm(C.proxUtil(S.cfg, C.maisDias(d1, 1)), '15:00').getTime();
          muda({ ...C.irPara(l, 'callag', voltou + 6 * C.HORA), prox: null });
          const c = { id: 'demo-c' + i, leadId: l.id, em: new Date(em).toISOString(), closer: 'Closer de teste', situacao: 'agendada', resultado: '', valor: null, msgs: C.mensagensDaCall(em, agora), demo: true };
          if (i === 25) { c.situacao = 'realizada'; c.msgs = []; muda(C.irPara(l, 'callre', em)); }
          S.calls.push(c);
        }
      } else if (i === 26) muda(C.recebido(S, l, 'Não quero, obrigado', criou + 9 * C.HORA).m);
      else muda({ prox: { tipo: 'encerrar', em: new Date(agora - C.HORA).toISOString() }, cad: { id: 'padrao', passo: 4, inicio: C.spDia(criou) } });
    }
    S.leads.push(l);
  });
  historico(S, agora, manha);
  return { numeros: S.numeros, leads: S.leads, calls: S.calls, execucoes: execucoesExemplo(S, agora) };
}
/* Leads de meses anteriores que já passaram pela call: dão corpo à Comissão, aos relatórios "desde o começo" e ao funil.
   Todos terminaram (fechou, perdido ou faltou), então nenhum entra na lista de hoje. */
function historico(S, agora, manha) {
  const H = [['Roberto Antunes', 'Antunes Pães', 'padaria', -88, 'fechou', 3200], ['Simone Prates', 'Prates Arquitetura', 'arquitetura', -84, 'perdido', 'Achou caro'], ['Wagner Lins', 'Lins Mecânica', 'automotivo', -80, 'noshow'], ['Denise Rocha', 'Rocha Odonto', 'odontologia', -74, 'perdido', 'Vai pensar com o sócio'],
    ['Marcelo Duarte', 'Duarte Imóveis', 'imobiliária', -60, 'fechou', 4500], ['Priscila Gomes', 'Gomes Estética', 'estética', -56, 'perdido', 'Fechou com outra agência'], ['Thiago Neves', 'Neves Academia', 'academia', -52, 'fechou', 2800], ['Carla Mendes', 'Mendes Doces', 'confeitaria', -46, 'noshow'], ['Leandro Faria', 'Faria Contábil', 'contabilidade', -40, 'perdido', 'Sem verba agora'],
    ['Fernanda Luz', 'Luz Pilates', 'bem-estar', -25, 'perdido', 'Achou caro'], ['Júlio César Prado', 'Prado Seguros', 'seguros', -18, 'fechou', 3600], ['Beatriz Moraes', 'Moraes Pet', 'pet shop', -11, 'noshow']];
  const util = d => { while (!C.diaUtil(S.cfg, d)) d = C.maisDias(d, -1); return d; };
  H.forEach(([nome, empresa, segmento, dias, fim, extra], k) => {
    const diaCall = util(C.maisDias(C.spDia(agora), dias)), em = C.spEm(diaCall, k % 2 ? '15:00' : '10:30').getTime(), criou = manha(em - 12 * C.DIA, k);
    let l = { id: 'demo-h' + String(k).padStart(2, '0'), ...C.novoLead({ nome, empresa, segmento, cidade: ['São Paulo', 'Campinas', 'Curitiba', 'Recife'][k % 4], origem: ['anúncio', 'formulário', 'indicação', 'anúncio'][k % 4], campanha: k % 4 === 1 ? 'Vídeo depoimento' : k % 4 === 0 ? 'Dezembro clientes' : '', tel: '55008' + String(20000000 + k * 211) }, criou), demo: true };
    const muda = m => { l = C.mesclar(l, m); }, num = S.numeros[k % 2].id, envia = (tipo, t) => { const it = { tipo, lead: l, num }; muda(C.enviado(S, it, C.sugerir(S, it), t)); };
    envia('novo', criou + 2 * C.HORA);
    const voltou = C.spEm(C.proxUtil(S.cfg, C.maisDias(C.spDia(criou), 1)), '09:20').getTime() + k * 60000;
    muda(C.recebido(S, l, 'Pode sim, como funciona?', voltou).m); muda({ ia: C.iaCheia({ intencao: 'saber', conf: 0.9, por: 'exemplo' }), temperatura: 'morno' }); envia('resposta', voltou + 35 * 60000);
    muda({ ...C.irPara(l, 'qualificado', voltou + 26 * C.HORA), temperatura: 'quente', respostas: { p1: 'Investe em anúncios sem acompanhar', p2: 'Mais clientes novos' } });
    muda({ ...C.irPara(l, 'callag', voltou + 28 * C.HORA), prox: null });
    const c = { id: 'demo-ch' + String(k).padStart(2, '0'), leadId: l.id, em: new Date(em).toISOString(), closer: 'Closer de teste', situacao: 'realizada', resultado: '', valor: null, msgs: [], demo: true };
    if (fim === 'noshow') { c.situacao = 'no-show'; muda(C.irPara(l, 'noshow', em + C.HORA)); }
    else {
      muda(C.irPara(l, 'callre', em + C.HORA));
      if (fim === 'fechou') { c.resultado = 'fechou'; c.valor = extra; muda(C.irPara(l, 'fechou', em + 26 * C.HORA)); }
      else { c.resultado = 'não fechou'; muda({ ...C.irPara(l, 'perdido', em + 26 * C.HORA), motivoPerda: extra }); }
    }
    S.calls.push(c); S.leads.push(l);
  });
  /* E quem não chegou à call: uns nunca responderam (receberam os follow-ups e foram para Sem resposta), outros responderam e desistiram. */
  const N = [['Gilberto Sales', 'Sales Calçados', 'varejo', -85, 'semresposta'], ['Rita Amaral', 'Amaral Buffet', 'eventos', -78, 'semresposta'], ['Otávio Brandão', 'Brandão Tintas', 'construção', -66, 'perdido', 'Sem verba agora'],
    ['Lúcia Ferraz', 'Ferraz Joias', 'varejo', -58, 'semresposta'], ['Nelson Ribas', 'Ribas Transportes', 'logística', -48, 'semresposta'], ['Vera Lúcia Campos', 'Campos Flores', 'floricultura', -40, 'perdido', 'Só queria saber o preço'],
    ['Paulo Henrique Dias', 'PH Barbearia', 'barbearia', -30, 'semresposta'], ['Sandra Vilela', 'Vilela Moda', 'moda', -22, 'perdido', 'Não é o momento']];
  N.forEach(([nome, empresa, segmento, dias, fim, extra], k) => {
    const criou = manha(agora + dias * C.DIA, k + 3);
    let l = { id: 'demo-s' + String(k).padStart(2, '0'), ...C.novoLead({ nome, empresa, segmento, cidade: ['Campinas', 'São Paulo', 'Recife', 'Curitiba'][k % 4], origem: ['anúncio', 'formulário', 'anúncio', 'indicação'][k % 4], campanha: k % 2 ? 'Vídeo depoimento' : 'Dezembro clientes', tel: '55008' + String(30000000 + k * 3181).slice(0, 8) }, new Date(criou).toISOString()), demo: true };
    const muda = m => { l = C.mesclar(l, m); }, num = S.numeros[k % 2].id, envia = (tipo, t) => { const it = { tipo, lead: l, num }; muda(C.enviado(S, it, C.sugerir(S, it), t)); };
    envia('novo', criou + C.HORA);
    if (fim === 'semresposta') {
      let t = criou + C.HORA;
      for (let n = 0; n < 6 && l.prox?.tipo === 'cadencia'; n++) { t = Math.max(t + C.HORA, Date.parse(l.prox.em)); envia('followup', t); }
      muda({ ...C.irPara(l, 'semresposta', t + 2 * C.DIA), prox: null });
    } else {
      const voltou = C.spEm(C.proxUtil(S.cfg, C.maisDias(C.spDia(criou), 1)), '10:10').getTime() + k * 60000;
      muda(C.recebido(S, l, k === 5 ? 'Quanto custa?' : 'Oi, me explica melhor?', voltou).m); muda({ ia: C.iaCheia({ intencao: k === 5 ? 'preco' : 'saber', conf: 0.9, por: 'exemplo' }), temperatura: 'morno' }); envia('resposta', voltou + 30 * 60000);
      muda(C.irPara(l, 'qualificando', voltou + 2 * C.HORA));
      muda({ ...C.irPara(l, 'perdido', voltou + 3 * C.DIA), motivoPerda: extra, prox: null, temperatura: 'frio' });
    }
    S.leads.push(l);
  });
}
/* Execuções de exemplo das rotinas, em simulação: mostram a tela Rotinas antes de as rotinas de verdade serem ligadas. */
function execucoesExemplo(S, agora) {
  const hoje = C.spDia(agora), ex = [], L = id => S.leads.find(l => l.id === id);
  const ultimo = (h, ok) => { let d = hoje; for (let k = 0; k < 10; k++, d = C.maisDias(d, -1)) if (ok(d) && C.spEm(d, h).getTime() <= agora) return d; return null; };
  const util = d => C.diaUtil(S.cfg, d), segunda = d => C.semana(d) === 1;
  const run = (rotina, dia, hora, seg, o) => { if (!dia) return; const ini = C.spEm(dia, hora).getTime() + 40e3; ex.push({ id: `demo-x${dia.replace(/-/g, '')}-${hora.replace(':', '')}-${rotina}`, rotina, modo: 'simulacao', ini: new Date(ini).toISOString(), fim: new Date(ini + seg * 1000).toISOString(), erros: 0, avisos: [], demo: true, ...o }); };
  const itens = lista => Object.fromEntries(lista.map((it, i) => ['i' + (i + 1), { estado: 'simulado', ...it }]));
  const F = C.fila(S, agora);
  // Fila do dia
  const enc = S.leads.filter(l => l.prox?.tipo === 'encerrar' && !l.pend && !C.FORA.has(l.etapa));
  const callsHoje = S.calls.filter(c => ['agendada', 'confirmada'].includes(c.situacao) && C.spDia(c.em) === hoje);
  run('fila', ultimo('08:45', util), '08:45', 50, { resumo: `Hoje: ${F.respostas.length} respostas, ${callsHoje.length} ${callsHoje.length === 1 ? 'call' : 'calls'}, ${F.followups.length} follow-ups e ${F.novos.length} novos contatos.`, lidas: S.leads.length, preparadas: enc.length + callsHoje.length,
    avisos: ['O Chip Verde-água ainda está aquecendo: limite menor hoje.'],
    itens: itens([...enc.map(l => ({ tipo: 'encerrar', leadId: l.id, titulo: `${l.nome}: terminou os follow-ups`, detalhe: 'Recebeu todos os follow-ups e não respondeu. Vai para Sem resposta.' })),
      ...callsHoje.map(c => { const l = L(c.leadId); return { tipo: 'resumo', leadId: l.id, titulo: `Call das ${C.spHora(c.em)} com ${l.nome}`, dados: { txt: `Quem é: ${l.nome}, da ${l.empresa}.\nO que quer: mais clientes novos no bairro.\nSituação hoje: investe em anúncios, mas sem acompanhar o resultado.\nAtenção: decide com o sócio.` } }; })]) });
  // Respostas
  const pend = S.leads.filter(l => l.pend && !l.naoContatar && !C.FORA.has(l.etapa));
  run('respostas', ultimo('13:00', util), '13:00', 70, { resumo: `Li ${pend.length} respostas: ${pend.filter(l => (l.ia?.conf || 0) >= 0.8).length} com resposta pronta e ${(n => `${n} ${n === 1 ? "precisa" : "precisam"} de você`)(pend.filter(l => (l.ia?.conf || 0) < 0.8).length)}.`, lidas: pend.length, preparadas: pend.length,
    itens: itens(pend.map(l => { const it = S.intencoes.find(i => i.id === l.ia?.intencao), u = C.histLista(l.hist).filter(h => h.dir === 'in').at(-1);
      return { tipo: 'leitura', leadId: l.id, titulo: `${l.nome}: ${it ? it.nome : 'precisa de você'}`, detalhe: (u?.txt || '').slice(0, 160), dados: { intencao: it?.id || null, conf: l.ia?.conf || 0, temperatura: l.temperatura || 'morno', respostas: {}, rascunho: '', ultIn: l.ultIn } }; })) });
  // Resumo do dia (o último dia útil que já fechou)
  const fechou = ultimo('18:30', util);
  run('resumo', fechou, '18:30', 40, { resumo: 'Dia com 14 mensagens enviadas, 4 respostas e 1 call marcada.', lidas: S.leads.length, preparadas: 1,
    avisos: [`A planilha mestre não foi autorizada: iriam ${S.leads.length} linhas para Leads, ${S.numeros.length} para Números e ${S.calls.length} para Calls.`],
    itens: itens([{ tipo: 'aviso', titulo: 'Resumo do dia', detalhe: 'Enviadas: 14 mensagens (6 primeiros contatos, 5 follow-ups e 3 respostas).\nRecebidas: 4 respostas; 1 lead pediu para sair.\nAvançaram: 2 qualificados e 1 call marcada.\nPara amanhã: 4 respostas esperando e 1 call às 16:30.' }]) });
  // Relatório semanal (a última segunda às 08:00)
  const seg = ultimo('08:00', segunda);
  if (seg) {
    const fim = C.spEm(seg, '00:00').getTime(), ini = C.spEm(C.maisDias(seg, -7), '00:00').getTime();
    const p = { id: 'semana', desde: ini, ate: fim, antes: { desde: ini - 7 * C.DIA, ate: ini }, nome: 'a semana passada', curto: `de ${C.maisDias(seg, -7).slice(8)}/${C.maisDias(seg, -7).slice(5, 7)} a ${C.maisDias(seg, -1).slice(8)}/${C.maisDias(seg, -1).slice(5, 7)}` };
    const texto = C.resumoTexto(S, C.relatorio(S, p, fim)).split('\n').filter((x, i, a) => x && i < a.length - 1).join('\n');
    run('semanal', seg, '08:00', 90, { resumo: 'Semana fechada: relatório pronto e uma sugestão de variação para o Follow-up 2.', lidas: S.leads.length, preparadas: 2,
      itens: itens([{ tipo: 'relatorio', titulo: `Semana ${p.curto}`, detalhe: texto },
        { tipo: 'variacao', titulo: 'Nova variação para Follow-up 2', detalhe: 'Mais curta e termina com uma pergunta de sim ou não.', dados: { modId: 'follow2', texto: '{{nome}}, ainda faz sentido falarmos sobre trazer mais clientes para {{empresa}}? Se não for o momento, me avisa que eu não insisto.' } }]) });
  }
  return ex.sort((a, b) => a.ini < b.ini ? 1 : -1);
}
/* Tudo na forma em que fica gravado: [caminho, documento]. */
export function documentos(P, D) {
  const r = [];
  for (const [col, lista] of Object.entries({ ...P, ...D })) for (const { id, ...d } of lista) r.push([col + '/' + id, col === 'leads' ? C.paraDoc(d) : d]);
  return r;
}
