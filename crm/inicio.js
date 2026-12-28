/* Início: como a pré-venda está indo, onde a operação está falhando, qual mensagem e qual número trazem mais retorno. */
import { C, S, ui, amb, F, R as respostas, html, cor, chip, sinal, opcoes, plural, agora, diaSemana, telas, acoes, agendar, nomeEtapa } from './base.js';
import { barras, faisca, anel, linha, legenda, tabela, pct, ddmm } from './graficos.js';

const taxa = (a, b) => b ? a / b : null;
const primeiro = s => String(s || '').trim().split(/\s+/)[0] || '';

/* Primeiro uso: os passos para o painel começar a funcionar. */
export function comeco() {
  const passos = [
    [!!(S.cfg.eu && S.cfg.agencia && !S.cfg.demo), 'Seu nome e o nome da agência', 'Eles entram nas mensagens.', html`<a class="btn min" href="#config">Abrir Configurações</a>`],
    [S.modelos.length > 0, 'As mensagens prontas', 'Use as de exemplo e ajuste ao seu jeito, ou traga o seu roteiro do Google Docs.', html`<a class="btn min" href="#mensagens">Abrir Mensagens</a>`],
    [S.numeros.length > 0, 'Os números de WhatsApp', 'Cada chip com o limite por dia e o perfil do Chrome onde está conectado.', html`<a class="btn min" href="#numeros">Cadastrar números</a>`],
    [S.leads.length > 0, 'A lista de leads', 'De uma planilha do Google, Excel, CSV, Pipedrive ou copiar e colar. Você confere antes de gravar.', html`<a class="btn min" href="#importar">Trazer os leads</a>`],
    [!!S.cfg.rotinas.link || S.execucoes.some(e => !e.demo), 'O seu Claude', 'A IA do painel é o Claude da sua conta, sem custo a mais. Ligue as rotinas e o Claude no Chrome de cada perfil.', html`<button class="btn min" data-a="ir-sec" data-t="importar" data-s="dc-claude">Conectar o Claude</button>`]];
  const prox = passos.findIndex(p => !p[0]);
  return html`<section class="vazio largo"><h1>Vamos começar</h1>
    <p>Este é o seu painel de pré-vendas. Faça estes passos e os indicadores e a lista do dia aparecem aqui sozinhos.</p>
    <ol class="comeco">${passos.map(([feito, t, d, b], i) => html`<li class="${feito ? 'feito' : ''} ${i === prox ? 'prox' : ''}"><span class="n" aria-hidden="true">${feito ? '✓' : i + 1}</span><div><b>${t}</b><span class="sub">${d}</span></div>
      ${feito ? html`<small>Feito</small>` : b}</li>`)}</ol>
    <p class="chamada-c">${sinal('info')}<span>Os leads já estão numa planilha do Google, no Pipedrive ou num arquivo? Tudo entra por <b>Dados e conexões</b>, com prévia antes de gravar.</span><a class="btn pri" href="#importar">Trazer os leads agora</a></p>
    ${amb.temCfg ? '' : html`<p class="sub">Já usava este painel e ele apareceu vazio? A sua conta deve estar só com permissão de ver. Peça acesso de edição a quem compartilhou.</p>`}</section>`;
}

/* ---------- indicadores do topo ---------- */
function delta(atual, antes, ehTaxa, nomeAntes) {
  if (antes == null || atual == null) return '';
  if (ehTaxa) {
    const d = Math.round(atual * 100) - Math.round(antes * 100);
    return html`<span class="delta ${d > 0 ? 'sobe' : d < 0 ? 'desce' : ''}" data-dica="${'Período anterior\n' + pct(antes) + ' em ' + nomeAntes}">${d > 0 ? '▲' : d < 0 ? '▼' : '='} antes ${pct(antes)}</span>`;
  }
  const d = atual - antes;
  return html`<span class="delta ${d > 0 ? 'sobe' : d < 0 ? 'desce' : ''}" data-dica="${'Período anterior\n' + antes + ' em ' + nomeAntes}">${d > 0 ? `▲ ${d} a mais` : d < 0 ? `▼ ${-d} a menos` : '= igual ao anterior'}</span>`;
}
const ind = (rot, valor, unidade, dl, serie, dest, dicaTxt) => html`<li class="${dest ? 'dest' : ''}"><span class="rot-i" ${dicaTxt ? html`data-dica="${dicaTxt}" tabindex="0"` : ''}>${rot}</span>
  <b>${valor}${unidade ? html`<small>${unidade}</small>` : ''}</b>${dl || html`<span class="delta">&nbsp;</span>`}${faisca(serie)}</li>`;

/* ---------- falhas da operação: o que está travando, em ordem de urgência ---------- */
function falhas(R, f, ag) {
  const a = [], nivelOrdem = { critico: 0, alerta: 1, info: 2 };
  const velhas = f.respostas.filter(i => ag - Date.parse(i.em) > 2 * C.HORA).length;
  if (f.voltou.length) a.push(['critico', `${plural(f.voltou.length, 'pessoa que pediu para sair escreveu', 'pessoas que pediram para sair escreveram')} de novo`, 'Nada é enviado a elas. Confira a conversa.', '#hoje', 'Ver']);
  if (velhas) a.push(['critico', `${plural(velhas, 'resposta espera', 'respostas esperam')} há mais de 2 horas`, 'Lead que espera esfria. Responda primeiro quem escreveu há mais tempo.', '#respostas', 'Responder']);
  const ruins = S.numeros.filter(n => ['restrito', 'banido'].includes(n.situacao));
  if (ruins.length) a.push(['critico', `${ruins.map(n => n.apelido).join(', ')} ${ruins.length === 1 ? 'está' : 'estão'} ${ruins.length === 1 ? ruins[0].situacao : 'parados pelo WhatsApp'}`, f.presos ? `${plural(f.presos, 'lead está esperando', 'leads estão esperando')} por ${ruins.length === 1 ? 'esse número' : 'esses números'}.` : 'Os envios por ele estão parados.', '#numeros', 'Ver números']);
  if (f.callsSemResultado.length) a.push(['alerta', `${plural(f.callsSemResultado.length, 'call já passou e está', 'calls já passaram e estão')} sem resultado`, 'Marque se o lead compareceu. A comissão só conta calls marcadas.', '#comissao', 'Marcar']);
  const atrasados = f.followups.filter(i => C.spDia(i.em) < C.spDia(ag)).length;
  if (atrasados) a.push(['alerta', `${plural(atrasados, 'follow-up atrasado', 'follow-ups atrasados')}`, 'Eram para ter saído em dias anteriores.', '#hoje', 'Enviar']);
  const parados = S.leads.filter(l => C.parado(S, l, ag));
  if (parados.length) {
    const por = {}; for (const l of parados) por[l.etapa] = (por[l.etapa] || 0) + 1;
    const [et, n] = Object.entries(por).sort((x, y) => y[1] - x[1])[0];
    a.push(['alerta', `${plural(parados.length, 'lead parado', 'leads parados')} além do prazo da etapa`, `O maior grupo está em ${nomeEtapa(et)} (${n}).`, '#funil', 'Ver no funil', 'parados']);
  }
  const msgs = R.msgs.filter(g => g.tipo !== 'resposta' && g.base >= 20), media = taxa(msgs.reduce((s, g) => s + g.resp, 0), msgs.reduce((s, g) => s + g.base, 0));
  for (const g of msgs) if (media && g.taxa < media * 0.6) a.push(['alerta', `“${g.nome}” responde pouco: ${pct(g.taxa)}`, `A média das mensagens é ${pct(media)}. Teste uma variação nova.`, '#mensagens', 'Ajustar']);
  const nums = R.nums.filter(x => x.contatos >= 15), mediaN = taxa(nums.reduce((s, x) => s + x.resp, 0), nums.reduce((s, x) => s + x.contatos, 0));
  for (const x of nums) if (mediaN && taxa(x.resp, x.contatos) < mediaN * 0.6) a.push(['alerta', `O ${x.apelido} traz pouco retorno: ${pct(taxa(x.resp, x.contatos))}`, `Os outros números ficam em ${pct(mediaN)}. Veja se ele está com restrição.`, '#numeros', 'Ver número']);
  if (R.comparecimento != null && R.realizadas + R.noshow >= 5 && R.comparecimento < 0.7) a.push(['alerta', `Comparecimento baixo: ${pct(R.comparecimento)}`, `${plural(R.noshow, 'lead faltou', 'leads faltaram')} à call. Reforce a confirmação e os lembretes.`, '#mensagens', 'Ver lembretes']);
  if (f.semNumero) a.push(['alerta', 'Não há número ativo para os leads novos', 'Os novos contatos estão parados.', '#numeros', 'Ver números']);
  const queda = maiorQueda(R.funil);
  if (queda) a.push(['info', `Maior queda no funil: de ${queda.de} para ${queda.para}`, `Só ${pct(queda.taxa)} avançam. É aqui que mais leads ficam pelo caminho.`, '#funil', 'Ver funil']);
  if (f.encerrar.length) a.push(['info', `${plural(f.encerrar.length, 'lead terminou', 'leads terminaram')} os follow-ups sem responder`, 'Encerre como Sem resposta para limpar o funil.', '#hoje', 'Ver']);
  return a.sort((x, y) => nivelOrdem[x[0]] - nivelOrdem[y[0]]);
}
/* A passagem de uma etapa para a próxima que menos converte (com pelo menos 5 leads na etapa de cima). */
export function maiorQueda(fu) {
  let m = null;
  fu.linhas.forEach((x, i) => { if (i && fu.linhas[i - 1].n >= 5 && x.taxa != null && (!m || x.taxa < m.taxa)) m = { i, de: fu.linhas[i - 1].nome, para: x.nome, taxa: x.taxa }; });
  return m;
}

/* ---------- cartões ---------- */
export function funilCard(fu, quedaI, id = 'ini') {
  const max = fu.linhas[0]?.n || 0;
  return html`<ol class="funil2">${fu.linhas.map((x, i) => html`<li class="e-${x.id} ${i === quedaI ? 'queda' : ''}" tabindex="0"
      data-dica="${`${x.nome}\n${plural(x.n, 'lead chegou', 'leads chegaram')} até aqui${i && x.taxa != null ? `\n${pct(x.taxa)} de quem estava em ${fu.linhas[i - 1].nome}` : ''}\n${x.aqui} ${x.aqui === 1 ? 'está' : 'estão'} nesta etapa agora\n${plural(x.saiu, 'saiu', 'saíram')} do funil aqui`}">
      <span class="rot">${x.nome}</span><span class="trilho"><i style="width:${max && x.n ? Math.max(1.5, x.n / max * 100).toFixed(1) : 0}%"></i></span><b>${x.n}</b>
      <small>${i ? x.taxa == null ? '–' : `${pct(x.taxa)} da anterior` : 'entraram'}</small></li>`)}</ol>
    ${tabela('t-' + id + '-funil', ['Etapa', 'Chegaram', '% da etapa anterior', 'Estão aqui agora', 'Saíram daqui'], fu.linhas.map((x, i) => [x.nome, x.n, i ? pct(x.taxa) : '–', x.aqui, x.saiu]))}`;
}
/* O resumo do funil em três números: de quem entrou, quantos foram contatados, chegaram à call e fecharam. */
export function totalFunil(fu) {
  const n = id => fu.linhas.find(x => x.id === id)?.n || 0, tot = fu.total || 0;
  return html`<ul class="total-f">${[['contato', 'receberam o 1º contato'], ['callag', 'chegaram à call'], ['fechou', 'fecharam']].map(([id, t]) => html`<li><b>${pct(tot ? n(id) / tot : null)}</b><span>${n(id)} de ${tot} ${t}</span></li>`)}</ul>`;
}
function mensagensCard(R) {
  const modo = ui.iniMsg || 'resp', gs = R.msgs.filter(g => g.tipo !== 'resposta' && g.env > 0);
  const val = g => modo === 'resp' ? taxa(g.resp, g.base) : taxa(g.calls, g.env);
  const ls = [...gs].sort((a, b) => (val(b) ?? -1) - (val(a) ?? -1) || b.env - a.env).slice(0, 6);
  const melhor = ls.find(g => (modo === 'resp' ? g.base : g.env) >= 20);
  return html`<article class="card c6"><header><div><h2>Mensagens que mais convertem</h2><p class="sub">${modo === 'resp' ? 'Quantos responderam em até 2 dias, de cada mensagem' : 'Quantos viraram call depois de cada mensagem'}</p></div>
      ${troca('iniMsg', modo)}</header>
    ${ls.length ? html`${barras(ls.map(g => ({ nome: g.nome, sub: g.vs.length > 1 ? `${g.vs.length} variações` : '', valor: val(g) || 0, txt: pct(val(g)), txt2: modo === 'resp' ? `${g.resp} de ${g.base}` : `${g.calls} de ${g.env}`, top: g === melhor,
        dica: `${g.nome}\n${plural(g.env, 'envio', 'envios')}\n${g.resp} responderam em até 2 dias (${pct(taxa(g.resp, g.base))})\n${plural(g.calls, 'virou call', 'viraram call')}` })), 1)}
      <p class="sub">${melhor ? html`A melhor agora é <b>${melhor.nome}</b>. ` : 'Ainda são poucos envios para apontar a melhor: o painel espera 20 envios por mensagem. '}<a class="link" href="#relatorios">Ver por variação</a></p>
      ${tabela('t-ini-msg', ['Mensagem', 'Envios', 'Responderam em 2 dias', 'Viraram call'], gs.map(g => [g.nome, g.env, `${g.resp} (${pct(g.taxa)})`, g.calls]))}`
    : html`<p class="sub">Nenhuma mensagem pronta foi enviada neste período.</p>`}</article>`;
}
function numerosCard(R) {
  const modo = ui.iniNum || 'resp', ls = R.nums.filter(x => x.contatos > 0), val = x => modo === 'resp' ? taxa(x.resp, x.contatos) : taxa(x.calls, x.contatos);
  const ord = [...ls].sort((a, b) => (val(b) ?? -1) - (val(a) ?? -1));
  return html`<article class="card c6"><header><div><h2>Números que mais trazem retorno</h2><p class="sub">${modo === 'resp' ? 'Quantos responderam, de quem recebeu o 1º contato por cada número' : 'Quantos viraram call, de quem recebeu o 1º contato por cada número'}</p></div>
      ${troca('iniNum', modo)}</header>
    ${ord.length ? html`${barras(ord.map(x => ({ nome: x.apelido, valor: val(x) || 0, txt: pct(val(x)), txt2: modo === 'resp' ? `${x.resp} de ${x.contatos}` : `${x.calls} de ${x.contatos}`, cor: cor(S.numeros.find(n => n.id === x.id)?.cor),
        dica: `${x.apelido}\n${plural(x.contatos, '1º contato', '1º contatos')}\n${x.resp} responderam (${pct(taxa(x.resp, x.contatos))})\n${plural(x.qualif, 'qualificado', 'qualificados')}\n${plural(x.calls, 'call', 'calls')} · ${x.fecharam} ${x.fecharam === 1 ? 'fechou' : 'fecharam'}` })), 1)}
      <p class="sub"><a class="link" href="#numeros">Ver a saúde de cada número</a></p>
      ${tabela('t-ini-num', ['Número', '1º contatos', 'Responderam', 'Qualificados', 'Calls', 'Fecharam'], ord.map(x => [x.apelido, x.contatos, `${x.resp} (${pct(taxa(x.resp, x.contatos))})`, x.qualif, x.calls, x.fecharam]))}`
    : html`<p class="sub">Nenhum 1º contato enviado neste período.</p>`}</article>`;
}
const troca = (k, v) => html`<div class="troca" role="group" aria-label="O que comparar">${[['resp', 'Resposta'], ['call', 'Call']].map(([m, t]) => html`<button class="btn ${v === m ? 'on' : ''}" data-a="ini-troca" data-k="${k}" data-m="${m}" aria-pressed="${v === m}">${t}</button>`)}</div>`;
acoes['ini-troca'] = el => { ui[el.dataset.k] = el.dataset.m; agendar(); };

function atividadeCard(sd) {
  const rot = sd.rot.map(ddmm), env = sd.s.envios, rec = sd.s.recebidas, tEnv = env.reduce((a, b) => a + b, 0), tRec = rec.reduce((a, b) => a + b, 0);
  return html`<article class="card c8"><header><div><h2>Atividade ${sd.semanal ? 'por semana' : 'por dia'}</h2><p class="sub">${plural(tEnv, 'mensagem enviada', 'mensagens enviadas')} e ${plural(tRec, 'resposta recebida', 'respostas recebidas')}</p></div>
      ${legenda([['Enviadas', 'var(--tinta3)'], ['Respostas', 'var(--rosa)']])}</header>
    ${linha('ini-ativ', { titulo: `Mensagens enviadas e respostas recebidas ${sd.semanal ? 'por semana' : 'por dia'}`, rotulos: rot, dicaTitulo: i => (sd.semanal ? 'Semana de ' : '') + rot[i],
      series: [{ nome: 'Enviadas', cor: 'var(--tinta3)', vals: env }, { nome: 'Respostas', cor: 'var(--rosa)', vals: rec, area: true }] })}
    ${tabela('t-ini-ativ', [sd.semanal ? 'Semana de' : 'Dia', 'Enviadas', 'Respostas'], rot.map((d, i) => [d, env[i], rec[i]]).filter(r => r[1] || r[2]).reverse())}</article>`;
}
function comissaoCard(ag) {
  const mes = C.spDia(ag).slice(0, 7), k = C.comissao(S, mes, ag), n = k.real.length, f = F();
  return html`<article class="card c4"><header><div><h2>Comissão de ${C.nomeMes(mes).split(' de ')[0]}</h2><p class="sub">Cada call em que o lead compareceu conta +1</p></div><a class="link" href="#comissao">Abrir</a></header>
    <div class="ola">${anel(k.meta ? n / k.meta : 0, n, k.meta ? `de ${k.meta}` : plural(n, 'call', 'calls').replace(/^\d+ /, ''), `${n} calls com comparecimento${k.meta ? ` de uma meta de ${k.meta}` : ''}`)}
      <ul class="mini" style="flex:1">
        <li><span>Comissão</span><b>${k.porCall || k.porVenda ? C.reais(k.total) : '–'}</b></li>
        <li><span>Faltaram</span><b>${k.noshow.length}</b></li>
        <li><span>Ainda vão acontecer</span><b>${k.futuras.length}</b></li></ul></div>
    ${f.callsHoje.length ? html`<div><h3>Calls de hoje</h3><ul class="mini">${f.callsHoje.map(({ call, lead: l }) => html`<li><span><button class="link" data-a="ficha" data-id="${l.id}">${l.nome || C.telBonito(l.tel)}</button></span><span class="sub">${C.spHora(call.em)}${call.closer ? ' · ' + call.closer : ''}</span></li>`)}</ul></div>` : ''}
    ${!k.porCall && !k.porVenda ? html`<p class="sub">Defina quanto vale cada call na tela <a class="link" href="#comissao">Comissão</a>.</p>` : ''}</article>`;
}

telas.inicio = () => {
  if (!S.leads.length) return comeco();
  const ag = agora(), p = C.periodo(ui.relPer, ag), R = C.relatorio(S, p, ag), A = p.antes ? C.relatorio(S, { ...p.antes, antes: null }, ag) : null;
  const sd = C.serieDiaria(S, p, ag), f = F(), e = R.ev, quedas = maiorQueda(R.funil), nAntes = p.antes ? 'o período anterior, do mesmo tamanho' : '';
  const hora = Number(C.spHora(ag).slice(0, 2)), oi = hora < 12 ? 'Bom dia' : hora < 18 ? 'Boa tarde' : 'Boa noite', nome = S.cfg.demo ? '' : primeiro(S.cfg.eu);
  const lista = falhas(R, f, ag), nResp = respostas().length;
  return html`
    <header class="cab"><div><p class="sub">${diaSemana(ag)}</p><h1>${oi}${nome ? `, ${nome}` : ''}</h1><p class="sub">Como a pré-venda está indo ${C.emPeriodo(p)}${p.id === 'tudo' ? '' : ` (${p.curto})`}.</p></div>
      <div class="botoes"><label for="ini-per" class="per"><span class="so-leitor">Período</span><select id="ini-per" data-c="rel-per">${opcoes(C.PERIODOS, ui.relPer)}</select></label>
        <a class="btn pri" href="#hoje">Tarefas de hoje ${f.todos.length ? html`<span class="ct">${f.todos.length}</span>` : ''}</a></div></header>
    <ul class="ind" aria-label="Indicadores do período">
      ${ind('1º contatos', e.contato, '', delta(e.contato, A?.ev.contato, false, nAntes), sd.s.contato, false, 'Leads que receberam a primeira mensagem no período')}
      ${ind('Taxa de resposta', pct(R.taxaResp), '', delta(R.taxaResp, A?.taxaResp, true, nAntes), sd.s.respondeu, false, `${R.resp} de ${R.turma} leads responderam, de quem recebeu o 1º contato no período`)}
      ${ind('Qualificados', e.qualificado, '', delta(e.qualificado, A?.ev.qualificado, false, nAntes), sd.s.qualificado)}
      ${ind('Calls agendadas', e.callag, '', delta(e.callag, A?.ev.callag, false, nAntes), sd.s.callag, true, 'O principal resultado da pré-venda: leads levados até a call com o closer')}
      ${ind('Comparecimento', pct(R.comparecimento), '', delta(R.comparecimento, A?.comparecimento, true, nAntes), sd.s.realizadas, false, `${R.realizadas} de ${R.realizadas + R.noshow} calls com resultado tiveram o lead presente`)}
      ${ind('Fechamentos', e.fechou, R.valor ? C.reais(R.valor) : '', delta(e.fechou, A?.ev.fechou, false, nAntes), sd.s.fechou)}
    </ul>
    <div class="mosaico">
      <article class="card c7"><header><div><h2>Funil de conversão</h2><p class="sub">${R.funil.total ? `${plural(R.funil.total, 'lead entrou', 'leads entraram')} no período. Até onde cada um chegou:` : 'Nenhum lead entrou neste período.'}</p></div><a class="link" href="#funil">Abrir o funil</a></header>
        ${R.funil.total ? html`${quedas ? html`<p class="chamada">${sinal('alerta')}<span>A maior queda está entre <b>${quedas.de}</b> e <b>${quedas.para}</b>: só ${pct(quedas.taxa)} avançam.</span></p>` : ''}${funilCard(R.funil, quedas?.i)}${totalFunil(R.funil)}` : ''}</article>
      <article class="card c5"><header><div><h2>Onde a operação está falhando</h2><p class="sub">${lista.length ? 'Do mais urgente para o menos urgente' : 'Nada travando agora'}</p></div>${nResp ? html`<a class="link" href="#respostas">${plural(nResp, 'conversa espera', 'conversas esperam')}</a>` : ''}</header>
        ${lista.length ? html`<ul class="falhas">${lista.slice(0, 6).map(([nivel, t, d, href, b, filtro]) => html`<li>${sinal(nivel)}<div><b>${t}</b><span>${d}</span></div><a class="btn min" href="${href}" ${filtro ? html`data-a="ver-parados"` : ''}>${b}</a></li>`)}</ul>
          ${lista.length > 6 ? html`<p class="sub">E mais ${lista.length - 6}. Resolva os de cima primeiro.</p>` : ''}`
        : html`<p class="tudo-ok">${sinal('bom')}<span>Nenhuma falha encontrada: respostas em dia, números saudáveis e funil andando.</span></p>`}</article>
      ${mensagensCard(R)}
      ${numerosCard(R)}
      ${atividadeCard(sd)}
      ${comissaoCard(ag)}
    </div>`;
};
acoes['ver-parados'] = () => { Object.assign(ui.fil, { etapa: '', num: '', origem: '', campanha: '', tag: '', temp: '', semProx: false, parado: 'prazo' }); ui.modoFunil = 'quadro'; };
