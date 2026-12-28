/* Tela Relatórios: os resultados de um período por etapa, número, mensagem, origem e closer.
   Só números: nada aqui identifica um lead, então o resumo e a planilha podem ir para quem acompanha o trabalho. */
import { C, S, ui, amb, html, guia, ICO, opcoes, plural, agora, telas, acoes, mudancas, aviso, chip, agendar } from './base.js';
import { grafico } from './telas.js';
import { gravarXlsx } from './arquivos.js';

const pc = x => x == null ? '–' : Math.round(x * 100) + '%';
const taxa = (a, b) => b ? a / b : null;
const SAIDAS = [['semresposta', 'Sem resposta depois dos follow-ups'], ['perdido', 'Perdidos'], ['noshow', 'Faltaram à call'], ['naocontatar', 'Pediram para sair']];
const atual = () => { const p = C.periodo(ui.relPer, agora()); return C.relatorio(S, p, agora()); };

function difer(R, k) {
  if (!R.antes) return '';
  const d = R.ev[k] - R.antes[k];
  return d === 0 ? 'igual ao período anterior' : `${d > 0 ? '+' : '−'}${Math.abs(d)} em relação ao período anterior`;
}
const kpi = (n, rot, sub) => html`<li><b>${n}</b><span>${rot}</span>${sub ? html`<small>${sub}</small>` : ''}</li>`;

telas.relatorios = () => {
  const cab = sub => html`<header class="cab"><div><h1>Relatórios</h1><p class="sub">${sub}</p></div>
    ${S.leads.length ? html`<div class="botoes"><label for="rel-per" class="per">Período<select id="rel-per" data-c="rel-per">${opcoes(C.PERIODOS, ui.relPer)}</select></label>
      <button class="btn" data-a="rel-copiar">Copiar resumo</button><button class="btn" data-a="rel-baixar">Baixar planilha</button></div>` : ''}</header>`;
  if (!S.leads.length) return html`${cab('Os resultados aparecem quando os primeiros leads entrarem.')}
    ${guia({ icone: ICO.relatorio, titulo: 'Ainda não há dados', texto: 'Aqui você vai ver quantos responderam, quantos viraram call, quantos fecharam e qual mensagem funciona melhor, por número, por origem e por closer. Só números, sem dados de leads.',
      passos: ['Traga os leads e mande os primeiros contatos.', 'Toda segunda-feira, a rotina Relatório semanal do seu Claude monta o resumo da semana.', 'Para quem acompanha de fora: use "Copiar resumo" ou "Baixar planilha" aqui, ou peça ao seu Claude para analisar os resultados.'],
      botoes: html`<a class="btn pri" href="#importar">Trazer os leads</a><a class="btn" href="#rotinas">Ver as rotinas</a>` })}`;
  const R = atual(), e = R.ev;
  return html`${cab(`Resultados ${C.doPeriodo(R.p)}${R.p.id === 'tudo' ? '' : ` (${R.p.curto})`}. Só números, sem dados de leads: pode mandar para quem acompanha.`)}
    <ul class="kpis" aria-label="Números do período">
      ${kpi(e.contato, '1º contatos enviados', difer(R, 'contato'))}
      ${kpi(R.resp, 'Responderam', R.turma ? `${pc(R.taxaResp)} de quem recebeu o 1º contato` : 'ninguém recebeu o 1º contato no período')}
      ${kpi(e.qualificado, 'Qualificados', difer(R, 'qualificado'))}
      ${kpi(e.callag, 'Calls agendadas', difer(R, 'callag'))}
      ${kpi(R.realizadas, 'Calls realizadas', R.comparecimento == null ? 'nenhuma call marcada para o período' : `${pc(R.comparecimento)} de comparecimento`)}
      ${kpi(e.fechou, 'Fecharam', R.valor ? C.reais(R.valor) + ' em contratos' : difer(R, 'fechou'))}
    </ul>
    ${R.funil.total ? grafico(R.funil, 'Funil de quem entrou no período') : html`<section><h2>Funil de quem entrou no período</h2><p class="sub">Nenhum lead entrou no CRM neste período.</p></section>`}
    ${saidas(R)}
    ${porNumero(R)}
    ${porMensagem(R)}
    ${porOrigem(R)}
    ${porCloser(R)}
    <section class="bloco"><h2>Resumo para mandar</h2><p class="sub">Pronto para colar no WhatsApp ou no e-mail. Não tem nome nem telefone de lead.</p>
      <pre class="rel-txt" id="rel-txt">${C.resumoTexto(S, R)}</pre>
      <div class="botoes"><button class="btn" data-a="rel-copiar">Copiar resumo</button></div></section>`;
};

function saidas(R) {
  const tot = SAIDAS.reduce((s, [k]) => s + R.ev[k], 0), max = Math.max(1, ...SAIDAS.map(([k]) => R.ev[k]));
  return html`<section><h2>Por que os leads saíram</h2>
    ${tot ? html`<ol class="funil-g saidas-g">${SAIDAS.map(([k, nome]) => html`<li class="e-${k}"><span class="rot">${nome}</span><span class="trilho"><i style="width:${R.ev[k] ? Math.max(1.5, R.ev[k] / max * 100) : 0}%"></i></span><b>${R.ev[k]}</b><small>${pc(R.ev[k] / tot)} das saídas</small></li>`)}</ol>
      ${R.motivos.length ? html`<div><h3>Motivos de perda anotados</h3><ul class="motivos">${R.motivos.map(([m, n]) => html`<li><span>${m}</span><b>${n}</b></li>`)}</ul></div>` : ''}`
    : html`<p class="sub">Nenhum lead saiu do funil neste período.</p>`}</section>`;
}
const tabela = (cols, linhas, vazio) => linhas.length ? html`<div class="tabela-cx"><table class="tabela numt"><thead><tr>${cols.map((c, i) => html`<th class="${i ? 'n' : ''}" scope="col">${c}</th>`)}</tr></thead>
  <tbody>${linhas.map(l => html`<tr>${l.map((c, i) => i ? html`<td class="n">${c}</td>` : html`<th scope="row">${c}</th>`)}</tr>`)}</tbody></table></div>` : html`<p class="sub">${vazio}</p>`;
const comTaxa = (n, de) => html`${n}<small>${pc(taxa(n, de))}</small>`;

function porNumero(R) {
  const ls = R.nums.filter(x => x.contatos || S.numeros.find(n => n.id === x.id && C.PODE.has(n.situacao)));
  return html`<section><h2>Por número</h2><p class="sub">Leads que receberam o 1º contato no período, pelo número que mandou.</p>
    ${tabela(['Número', '1º contatos', 'Responderam', 'Qualificados', 'Calls', 'Fecharam'], ls.map(x => [chip(x.id), x.contatos, comTaxa(x.resp, x.contatos), comTaxa(x.qualif, x.contatos), comTaxa(x.calls, x.contatos), x.fecharam]), 'Nenhum número cadastrado.')}</section>`;
}
function veredito(g) {
  const v = g.veredito;
  if (!v) return '';
  if (v.cedo) return `Cedo para comparar: faltam ${plural(v.falta, 'envio', 'envios')} na variação com menos.`;
  return v.empate ? 'As variações empatam até agora.' : `A variação ${C.LETRA(v.v)} responde mais.`;
}
function porMensagem(R) {
  const ls = R.msgs.filter(g => g.tipo !== 'resposta');
  return html`<section><h2>Por mensagem</h2><p class="sub">Quantos responderam em até 2 dias depois de cada mensagem. Envios de menos de 2 dias só entram quando já tiveram resposta.</p>
    ${ls.length ? html`<div class="tabela-cx"><table class="tabela numt"><thead><tr><th scope="col">Mensagem</th><th class="n" scope="col">Envios</th><th class="n" scope="col">Responderam em 2 dias</th><th class="n" scope="col">Viraram call</th></tr></thead>
      <tbody>${ls.map(g => html`<tr class="gr"><th scope="row">${g.nome}${veredito(g) ? html`<small>${veredito(g)}</small>` : ''}</th><td class="n">${g.env}</td><td class="n">${g.resp}<small>${pc(g.taxa)}</small></td><td class="n">${g.calls}</td></tr>
        ${g.vs.length > 1 ? g.vs.map(x => html`<tr class="vr"><th scope="row">Variação ${C.LETRA(x.v)}</th><td class="n">${x.env}</td><td class="n">${x.resp}<small>${pc(taxa(x.resp, x.base))}</small></td><td class="n">${x.calls}</td></tr>`) : ''}`)}</tbody></table></div>`
    : html`<p class="sub">Nenhuma mensagem pronta foi enviada neste período.</p>`}</section>`;
}
function porOrigem(R) {
  return html`<section><h2>Por origem</h2><p class="sub">Leads que entraram no CRM no período, pela origem e campanha da planilha.</p>
    ${tabela(['Origem', 'Leads', 'Responderam', 'Qualificados', 'Calls', 'Fecharam'], R.orig.map(x => [x.nome, x.leads, comTaxa(x.resp, x.leads), comTaxa(x.qualif, x.leads), comTaxa(x.calls, x.leads), x.fecharam]), 'Nenhum lead entrou neste período.')}</section>`;
}
function porCloser(R) {
  return html`<section><h2>Por closer</h2><p class="sub">Calls marcadas para dentro do período.</p>
    ${tabela(['Closer', 'Calls', 'Realizadas', 'No-show', 'Fecharam', 'Valor'], R.closers.map(x => [x.nome, x.marcadas, comTaxa(x.realizadas, x.marcadas), x.noshow, x.fecharam, x.valor ? C.reais(x.valor) : '–']), 'Nenhuma call marcada para este período.')}</section>`;
}

mudancas['rel-per'] = el => { ui.relPer = el.value; agendar(); };
acoes['rel-copiar'] = async () => {
  const txt = C.resumoTexto(S, atual());
  try { await navigator.clipboard.writeText(txt); aviso('Resumo copiado.'); }
  catch { const p = document.getElementById('rel-txt'); if (p) getSelection().selectAllChildren(p); aviso('Selecionei o resumo, no fim da tela. Aperte Ctrl+C para copiar.'); }
};
acoes['rel-baixar'] = async el => {
  if (!amb.downloads) return aviso('Aqui não dá para baixar arquivos. Abra o painel pelo Claude no computador.');
  el.disabled = true;
  try {
    const R = atual(), nome = `relatorio-pre-vendas-${C.spDia(agora())}.xlsx`;
    await amb.downloads.save({ filename: nome, data: await gravarXlsx(C.abasRelatorio(S, R)) });
    aviso(`Planilha pronta: ${nome}`);
  } catch (e) { console.error(e); if (e?.code !== 'declined') aviso('Não consegui baixar a planilha. Tente de novo.'); }
  el.disabled = false;
};
