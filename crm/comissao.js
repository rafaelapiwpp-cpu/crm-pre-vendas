/* Comissão: cada call em que o lead compareceu conta +1. Valor por call, bônus por venda, meta do mês e histórico. */
import { C, S, ui, html, guia, ICO, plural, lead, agora, dataHora, telas, acoes, mudancas, envios, abrir, fechar, aviso, gravar, salvarCfg, falhou, agendar, opcoes, avatar } from './base.js';
import { mudarEtapa, callAberta } from './ficha.js';
import { barras, anel, linha, legenda, tabela, pct } from './graficos.js';

const SIT = { realizada: 'Compareceu', 'no-show': 'Não compareceu', cancelada: 'Cancelada', agendada: 'Agendada', confirmada: 'Confirmada' };
const quem = l => l ? l.nome || C.telBonito(l.tel) : 'Lead apagado';
function situacao(c, ag) {
  if (c.situacao === 'realizada') return html`<span class="pill v">Compareceu</span> <span class="mais1">+1</span>`;
  if (c.situacao === 'no-show') return html`<span class="pill x">Não compareceu</span>`;
  if (['agendada', 'confirmada'].includes(c.situacao) && Date.parse(c.em) <= ag) return html`<span class="pill a">Esperando o resultado</span>`;
  return html`<span class="pill">${SIT[c.situacao] || c.situacao}</span>`;
}

telas.comissao = () => {
  const ag = agora(), meses = C.mesesComissao(S, ag);
  if (!meses.includes(ui.comMes)) ui.comMes = meses[0];
  const k = C.comissao(S, ui.comMes, ag), n = k.real.length, temValor = k.porCall > 0 || k.porVenda > 0, i = meses.indexOf(ui.comMes);
  const regra = temValor ? [k.porCall ? `${C.reais(k.porCall)} por call com comparecimento` : '', k.porVenda ? `${C.reais(k.porVenda)} a mais por venda fechada` : ''].filter(Boolean).join(' e ') : 'Ainda sem valor por call';
  return html`
    <header class="cab"><div><h1>Comissão</h1><p class="sub">Cada call em que o lead compareceu conta +1. ${regra}${k.meta ? `. Meta: ${plural(k.meta, 'call', 'calls')} no mês` : ''}.</p></div>
      <div class="botoes"><div class="troca mes-nav" role="group" aria-label="Mês">
          <button class="btn" data-a="com-mes" data-d="1" ${i < meses.length - 1 ? '' : 'disabled'} aria-label="Mês anterior">‹</button>
          <label for="com-mes" class="so-leitor">Mês</label><select id="com-mes" data-c="com-mes">${opcoes(meses.map(m => [m, C.nomeMes(m)]), ui.comMes)}</select>
          <button class="btn" data-a="com-mes" data-d="-1" ${i > 0 ? '' : 'disabled'} aria-label="Próximo mês">›</button></div>
        <button class="btn ${temValor ? '' : 'pri'}" data-a="com-regras">${temValor ? 'Regras da comissão' : 'Definir valor por call'}</button></div></header>

    <section class="card com-top" aria-label="Resumo do mês">
      ${anel(k.meta ? n / k.meta : 0, n, k.meta ? `de ${k.meta} calls` : n === 1 ? 'call' : 'calls', `${n} calls com comparecimento${k.meta ? `, de uma meta de ${k.meta}` : ''}`)}
      <ul class="com-nums">
        <li><span>Calls com comparecimento</span><b>${n}</b><small>${k.noshow.length ? `${plural(k.noshow.length, 'lead faltou', 'leads faltaram')}` : 'ninguém faltou'}${k.taxaComp != null ? ` · ${pct(k.taxaComp)} de comparecimento no geral` : ''}</small></li>
        <li><span>Comissão do mês</span><b>${temValor ? C.reais(k.total) : '–'}</b><small>${temValor ? `${n} × ${C.reais(k.porCall)}${k.porVenda ? ` + ${k.vendas.length} ${k.vendas.length === 1 ? 'venda' : 'vendas'} × ${C.reais(k.porVenda)}` : ''}` : html`<button class="link" data-a="com-regras">Definir o valor por call</button>`}</small></li>
        <li><span>${k.atual ? 'Previsão para o mês' : 'Vendas fechadas'}</span><b>${k.atual ? `≈ ${k.previsao}` : k.vendas.length}</b><small>${k.atual ? `${plural(k.futuras.length + k.pendentes.length, 'call ainda pode contar', 'calls ainda podem contar')}${k.meta ? `${k.previsao >= k.meta ? ' · dá para bater a meta' : ` · faltam ${k.meta - n} para a meta`}` : ''}` : k.valorVendas ? C.reais(k.valorVendas) + ' em contratos' : 'nas calls do mês'}</small></li>
      </ul>
    </section>

    ${pendentes(k, ag)}

    ${S.calls.length ? '' : guia({ icone: ICO.comissao, titulo: 'Como a comissão é contada', texto: 'Cada call em que o lead compareceu conta +1. O painel soma sozinho o mês, mostra o ritmo para bater a meta e a previsão.',
      passos: [temValor ? html`O valor está definido: ${regra}.` : 'Defina quanto vale cada call com comparecimento e, se quiser, a meta do mês e o bônus por venda.', 'Quando o lead aceitar a conversa, abra a ficha dele e clique em "Agendar call", com o dia, a hora e o closer.', 'Depois da call, marque se o lead compareceu. Só conta na comissão depois de marcar.'],
      botoes: html`<button class="btn ${temValor ? '' : 'pri'}" data-a="com-regras">${temValor ? 'Mudar as regras' : 'Definir valor por call'}</button><a class="btn ${temValor ? 'pri' : ''}" href="#funil">Abrir o funil</a>` })}

    ${S.calls.length ? html`<div class="mosaico">
      <article class="card c8"><header><div><h2>Ritmo do mês</h2><p class="sub">Calls com comparecimento somadas dia a dia${k.meta ? ', comparadas com o ritmo para bater a meta' : ''}</p></div>
        ${legenda([['Calls com comparecimento', 'var(--rosa)'], ...(k.meta ? [['Ritmo da meta', 'var(--tinta2)', 'tr']] : [])])}</header>
        ${ritmo(k)}</article>
      <article class="card c4"><header><div><h2>Últimos meses</h2><p class="sub">Calls com comparecimento por mês</p></div></header>${historico(meses, ag)}</article>
    </div>

    <section class="card"><header><div><h2>Calls de ${C.nomeMes(ui.comMes)}</h2><p class="sub">${k.todas.length ? 'Clique numa call para abrir a ficha do lead.' : 'Nenhuma call marcada para este mês.'}</p></div></header>
      ${k.todas.length ? html`<div class="tabela-cx"><table class="tabela tt com-t"><thead><tr><th>Dia</th><th>Lead</th><th>Closer</th><th>Situação</th><th>Resultado</th><th class="n">Comissão</th></tr></thead>
        <tbody>${[...k.todas].sort((a, b) => a.em < b.em ? 1 : -1).map(c => { const l = lead(c.leadId), v = c.situacao === 'realizada' ? k.porCall + (c.resultado === 'fechou' ? k.porVenda : 0) : 0;
          return html`<tr data-a="ficha" data-id="${c.leadId}"><td>${dataHora(c.em)}</td><td><span class="quem-t">${l ? avatar(l, 'p') : ''}<span><b>${quem(l)}</b><small>${l?.empresa || ''}</small></span></span></td><td>${c.closer || '–'}</td>
            <td>${situacao(c, ag)}</td><td>${c.resultado ? c.resultado === 'fechou' ? `Fechou${c.valor ? ' · ' + C.reais(c.valor) : ''}` : c.resultado : '–'}</td><td class="n">${v ? C.reais(v) : '–'}</td></tr>`; })}</tbody></table></div>` : ''}
    </section>` : ''}`;
};

function pendentes(k, ag) {
  if (!k.pendentes.length) return '';
  return html`<section class="card"><header><div><h2>Marque se o lead compareceu</h2><p class="sub">${plural(k.pendentes.length, 'call já passou e ainda não tem resultado', 'calls já passaram e ainda não têm resultado')}. Só conta na comissão depois de marcar.</p></div></header>
    <ul class="fila">${k.pendentes.map(c => { const l = lead(c.leadId); return html`<li class="lin">${l ? avatar(l) : html`<span class="ava n" aria-hidden="true">?</span>`}<span class="quem"><b>${quem(l)}</b><small>${l?.empresa || ''}</small></span>
      <span class="oque">Call ${dataHora(c.em)}${c.closer ? ` com ${c.closer}` : ''}</span>
      <span class="dir botoes"><button class="btn min pri" data-a="com-marca" data-id="${c.id}" data-s="realizada">Compareceu</button><button class="btn min" data-a="com-marca" data-id="${c.id}" data-s="no-show">Não compareceu</button></span></li>`; })}</ul></section>`;
}
function ritmo(k) {
  const dias = k.atual ? k.hojeN : k.nDias;
  if (!dias) return html`<p class="sub">O mês ainda não começou.</p>`;
  const rot = Array.from({ length: dias }, (_, i) => String(i + 1).padStart(2, '0') + '/' + k.mes.slice(5)), vals = k.acum.slice(0, dias);
  return html`${linha('com-ritmo', { titulo: 'Calls com comparecimento somadas no mês', rotulos: rot, dicaTitulo: i => 'Até ' + rot[i],
      series: [{ nome: 'Calls com comparecimento', cor: 'var(--rosa)', vals, area: true }], ...(k.meta ? { ref: { nome: 'Ritmo da meta', vals: rot.map((_, i) => Math.round(k.meta * (i + 1) / k.nDias * 10) / 10) } } : {}) })}
    ${tabela('t-com-ritmo', ['Até o dia', 'Calls com comparecimento', ...(k.meta ? ['Ritmo da meta'] : [])], rot.map((d, i) => [d, vals[i], ...(k.meta ? [Math.round(k.meta * (i + 1) / k.nDias)] : [])]).reverse())}`;
}
function historico(meses, ag) {
  const ms = [...meses].sort().reverse().slice(0, 6), dados = ms.map(m => ({ m, k: C.comissao(S, m, ag) }));
  return html`${barras(dados.map(({ m, k }) => ({ nome: C.nomeMes(m, true), valor: k.real.length, txt: String(k.real.length), txt2: k.porCall || k.porVenda ? C.reais(k.total) : '', top: m === ui.comMes,
      dica: `${C.nomeMes(m)}\n${plural(k.real.length, 'call com comparecimento', 'calls com comparecimento')}\n${plural(k.noshow.length, 'falta', 'faltas')}${k.porCall || k.porVenda ? `\nComissão: ${C.reais(k.total)}` : ''}` })))}
    ${tabela('t-com-hist', ['Mês', 'Compareceram', 'Faltaram', 'Comissão'], dados.map(({ m, k }) => [C.nomeMes(m), k.real.length, k.noshow.length, k.porCall || k.porVenda ? C.reais(k.total) : '–']))}`;
}

mudancas['com-mes'] = el => { ui.comMes = el.value; agendar(); };
acoes['com-mes'] = el => { const ms = C.mesesComissao(S, agora()), i = ms.indexOf(ui.comMes) + Number(el.dataset.d); if (ms[i]) { ui.comMes = ms[i]; agendar(); } };
acoes['com-marca'] = async el => {
  const c = S.calls.find(x => x.id === el.dataset.id), l = c && lead(c.leadId), s = el.dataset.s; if (!c) return;
  if (l && callAberta(l)?.id === c.id) return mudarEtapa(l, s === 'realizada' ? 'callre' : 'noshow');
  const antes = { situacao: c.situacao };
  try { await gravar('calls/' + c.id, { situacao: s }); } catch (e) { return falhou(e); }
  aviso(s === 'realizada' ? 'Marcado: o lead compareceu. +1 na comissão.' : 'Marcado: o lead não compareceu.', { rotulo: 'Desfazer', acao: () => gravar('calls/' + c.id, antes).catch(falhou) });
};
acoes['com-regras'] = () => abrir(() => { const c = S.cfg.comissao; return html`<form class="jan" data-f="com-regras"><header class="jt"><h2>Regras da comissão</h2><button type="button" class="btn" data-a="fechar">Fechar</button></header>
  <p class="sub">Cada call em que o lead compareceu conta +1. Calls em que o lead faltou, canceladas ou remarcadas não contam.</p>
  <div class="grade">
    <label for="cm-call">Valor por call com comparecimento (R$)<input id="cm-call" name="porCall" type="number" min="0" max="1000000" step="0.01" inputmode="decimal" value="${c.porCall || ''}" placeholder="Ex.: 50" data-manter data-foco></label>
    <label for="cm-venda">Bônus por venda fechada (R$, opcional)<input id="cm-venda" name="porVenda" type="number" min="0" max="10000000" step="0.01" inputmode="decimal" value="${c.porVenda || ''}" placeholder="Ex.: 200" data-manter></label>
    <label for="cm-meta">Meta de calls com comparecimento por mês<input id="cm-meta" name="meta" type="number" min="0" max="10000" step="1" value="${c.meta || ''}" placeholder="Ex.: 30" data-manter></label>
  </div>
  <p class="sub">O painel só calcula. Pagamento e acerto ficam com a agência.</p>
  <div class="botoes fim"><button class="btn pri">Salvar</button></div></form>`; });
envios['com-regras'] = (f, d) => {
  const n = k => Math.max(0, Number(String(d.get(k) || '0').replace(',', '.')) || 0);
  salvarCfg({ comissao: { porCall: n('porCall'), porVenda: n('porVenda'), meta: Math.round(n('meta')) } }).then(() => { fechar(); aviso('Regras da comissão salvas.'); }, falhou);
};
