/* As telas: Tarefas de hoje, Funil, Números, Dados e conexões e Configurações. */
import { C, S, ui, amb, F, html, guia, ICO, cor, chip, perfil, doPerfil, definirPerfil, etapaTag, tempTag, sinal, opcoes, plural, numero, lead, agora, dataHora, diaSemana, ha, avatar, telas, acoes, entradas, mudancas, envios, abrir, fechar, confirmar, aviso, gravar, salvarLead, salvarCfg, falhou, agendar, ir, emLotes, emUso, $ } from './base.js';
import { comeco, funilCard, maiorQueda } from './inicio.js';
import { barras, pct } from './graficos.js';
import { blocoEnvio, blocoIntencao, conversa, emEspera } from './envio.js';
import { SUB, ORIGENS, proximaTxt, semProxima, mudarEtapa, lerTags } from './ficha.js';
import { lerArquivo, lerCsv, gravarXlsx } from './arquivos.js';
import { PEDIDOS, pedido, idDe, lerPlanilha, procurar, baixarDoDrive, lerDoc, erroGoogle, SERV, EH_PLANILHA_G } from './dados.js';

const TIPO = { resposta: 'Responder', call: 'Aviso de call', followup: 'Follow-up', novo: 'Novo contato' };
const quem = l => l.nome || C.telBonito(l.tel);
acoes.secao = el => { ui.secao[el.dataset.s] = !ui.secao[el.dataset.s]; agendar(); };

/* ================= Tarefas de hoje: a lista do dia e, ao lado, o painel de envio ================= */
const FILTROS = [['todos', 'Tudo para agora'], ['resposta', 'Responder'], ['call', 'Avisos de call'], ['followup', 'Follow-ups'], ['novo', 'Novos contatos']];
const GRUPOS = [['resposta', 'Responder agora'], ['call', 'Avisos de call'], ['followup', 'Follow-ups de hoje'], ['novo', 'Novos contatos']];
/* Num perfil do Chrome com número escolhido, a lista mostra só o que sai por aquele número (a não ser que ela peça para ver todos). */
const daqui = t => ui.hojeTodos ? t : doPerfil(t);
const visivel = () => { const t = daqui(F().todos); return ui.hojeFiltro === 'todos' ? t : t.filter(i => i.tipo === ui.hojeFiltro); };
const estreita = () => matchMedia('(max-width: 1180px)').matches;
/* O item que aparece no painel: o que ela escolheu, ou o próximo da fila que não esteja em pausa. */
function escolhido(fila) {
  const volta = ui.focoQuer ? fila.findIndex(x => C.chaveItem(x) === ui.focoQuer) : -1;      // depois de um Desfazer, volta para o item desfeito
  if (volta >= 0) { ui.focoK = ui.focoQuer; ui.focoQuer = null; }
  let i = fila.findIndex(x => C.chaveItem(x) === ui.focoK);
  if (i < 0) {                              // o item anterior saiu da fila: segue para o próximo que não esteja em pausa
    i = Math.min(ui.focoI, fila.length - 1);
    const livre = fila.findIndex((x, j) => j >= i && !emEspera(x));
    if (livre >= 0) i = livre;
  }
  ui.focoI = i; ui.focoK = C.chaveItem(fila[i]);
  return i;
}
telas.hoje = () => tarefas();
telas.foco = () => tarefas();
function tarefas() {
  if (!S.leads.length) return comeco();
  const f = F(), ag = agora(), todos = daqui(f.todos), n = todos.length, fila = visivel(), p = perfil();
  const cont = { todos: n }; for (const [k] of FILTROS.slice(1)) cont[k] = todos.filter(i => i.tipo === k).length;
  const outros = p ? f.todos.length - doPerfil(f.todos).length : 0;
  const i = fila.length ? escolhido(fila) : -1, item = fila[i];
  return html`
    <header class="cab"><div><h1>Tarefas de hoje</h1><p class="sub">${diaSemana(ag)} · ${n ? plural(n, 'ação para fazer agora', 'ações para fazer agora') : 'nada pendente neste momento'}</p></div>
      ${S.numeros.length ? html`<div class="botoes so-pc"><button class="btn" data-a="cc" data-aba="enviar">Pedir ao Claude no Chrome</button></div>` : ''}</header>
    ${p ? html`<p class="perfil-nota">${ui.hojeTodos ? html`Mostrando as tarefas de todos os números. <button class="link" data-a="hoje-perfil">Mostrar só o ${p.apelido}</button>`
      : html`Mostrando só o ${chip(p.id)}, o número deste perfil do Chrome.${outros ? ` Os outros números têm ${plural(outros, 'ação', 'ações')} nos perfis deles.` : ''} <button class="link" data-a="hoje-perfil">Ver todos os números</button>`}</p>` : ''}
    <section class="heroi" aria-label="Filtrar as tarefas">${FILTROS.map(([k, t]) => html`<button class="${ui.hojeFiltro === k ? 'on' : ''}" data-a="hoje-filtro" data-t="${k}" aria-pressed="${ui.hojeFiltro === k}"><b>${cont[k]}</b><span>${t}</span></button>`)}</section>
    ${avisos(f, ag)}
    ${S.numeros.length ? html`<ul class="meds" aria-label="Os seus números hoje">${S.numeros.map(x => medidor(x, f.uso[x.id]))}</ul>` : ''}
    <div class="split">
      <div class="lista-t">
        ${fila.length ? GRUPOS.map(([tipo, titulo]) => grupo(tipo, titulo, fila.filter(x => x.tipo === tipo), item))
          : html`<section class="vazio"><h2>${n ? 'Nada deste tipo agora' : 'Tudo feito por agora'}</h2><p class="sub">${n ? 'Escolha outro filtro acima.' : 'Quando um lead responder ou chegar a hora de um follow-up, ele aparece aqui.'}</p></section>`}
        ${f.callsHoje.length ? html`<section aria-label="Calls de hoje"><div class="grupo-t"><h2>Calls de hoje</h2><small>${f.callsHoje.length}</small></div><ul class="fila">${f.callsHoje.map(({ call, lead: l }) => html`<li><button class="lin" data-a="ficha" data-id="${l.id}">${avatar(l)}
          <span class="quem"><b>${quem(l)}</b><small>${l.empresa}</small></span><span class="oque">${C.spHora(call.em)}${call.closer ? ` com ${call.closer}` : ''} · ${call.situacao === 'confirmada' ? 'confirmada' : 'esperando confirmação'}</span><span class="dir">${chip(l.numeroId)}</span></button></li>`)}</ul></section>` : ''}
      </div>
      <aside class="painel" aria-label="Enviar a mensagem">${item ? painel(item, i, fila.length)
        : html`<a class="btn min painel-volta" href="#hoje">‹ Voltar para a lista</a><div class="vazio"><h2>Tudo feito por agora</h2><p class="sub">Não há mensagem para enviar neste momento.</p><div class="botoes"><button class="btn" data-a="chegou">Chegou resposta de um lead</button></div></div>`}</aside>
    </div>`;
}
function grupo(tipo, titulo, its, sel) {
  if (!its.length) return '';
  const tudo = ui.secao[tipo], ver = tudo || its.length <= 8 ? its : its.slice(0, 8);
  return html`<section aria-label="${titulo}"><div class="grupo-t"><h2>${titulo}</h2><small>${its.length}</small></div><ul class="fila">${ver.map(x => linha(x, x === sel))}</ul>
    ${its.length > 8 ? html`<button class="link" data-a="secao" data-s="${tipo}">${tudo ? 'Mostrar menos' : `Mostrar todos (${its.length})`}</button>` : ''}</section>`;
}
function painel(item, i, total) {
  const l = item.lead;
  return html`<a class="btn min painel-volta" href="#hoje">‹ Voltar para a lista</a>
    <div class="foco-nav"><span class="sub"><b>${i + 1} de ${total}</b> · ${TIPO[item.tipo]}</span>
      <div class="botoes"><button class="btn min" data-a="foco-ir" data-d="-1" ${total > 1 ? '' : 'disabled'}>‹ Anterior</button><button class="btn min" data-a="foco-ir" data-d="1" ${total > 1 ? '' : 'disabled'}>Próximo ›</button></div></div>
    <div class="prog" role="progressbar" aria-valuemin="1" aria-valuemax="${total}" aria-valuenow="${i + 1}" aria-label="Posição na lista"><i style="width:${(i + 1) / total * 100}%"></i></div>
    <article class="foco">
      <header>${avatar(l, 'g')}<h2>${quem(l)}</h2><p class="sub">${[l.empresa, l.segmento, l.cidade].filter(Boolean).join(' · ') || C.telBonito(l.tel)}</p><p class="tags">${etapaTag(l.etapa)}${tempTag(l.temperatura)}</p></header>
      ${contexto(item)}
      ${blocoEnvio(item)}
      <footer class="botoes"><button class="btn" data-a="pular" data-id="${l.id}">Pular para amanhã</button><button class="btn" data-a="ficha" data-id="${l.id}">Ver a ficha completa</button></footer>
    </article>`;
}
function avisos(f, ag) {
  const a = [], velhas = f.respostas.filter(i => ag - Date.parse(i.em) > 2 * C.HORA).length, nomes = ls => ls.map(l => html` <button class="link" data-a="ficha" data-id="${l.id}">${quem(l)}</button>`);
  if (f.voltou.length) a.push(['critico', html`${plural(f.voltou.length, 'pessoa que pediu para sair escreveu de novo', 'pessoas que pediram para sair escreveram de novo')}. Nada é enviado a elas:${nomes(f.voltou)}`]);
  if (f.callsSemResultado.length) a.push(['alerta', html`${plural(f.callsSemResultado.length, 'call já passou e está sem resultado', 'calls já passaram e estão sem resultado')}:${nomes(f.callsSemResultado.map(x => x.lead))}`]);
  if (velhas) a.push(['alerta', `${plural(velhas, 'resposta espera', 'respostas esperam')} há mais de 2 horas.`]);
  const atrasados = f.followups.filter(i => C.spDia(i.em) < C.spDia(ag)).length;
  if (atrasados) a.push(['alerta', `${plural(atrasados, 'follow-up está atrasado', 'follow-ups estão atrasados')}: era para ter saído em dias anteriores.`]);
  if (f.presos) a.push(['alerta', html`${plural(f.presos, 'lead está', 'leads estão')} em números parados. <a href="#numeros">Ver os números</a>`]);
  if (f.semNumero) a.push(['alerta', html`Não há número ativo para os leads novos. <a href="#numeros">Cadastrar ou reativar um número</a>`]);
  if (f.encerrar.length) a.push(['info', html`${plural(f.encerrar.length, 'lead terminou', 'leads terminaram')} os follow-ups sem responder. <button class="link" data-a="encerrar-todos">Encerrar como Sem resposta</button>`]);
  if (f.amanha) a.push(['info', `${plural(f.amanha, 'envio ficou', 'envios ficaram')} para amanhã, porque os números chegaram no limite de hoje.`]);
  if (!C.aberto(S.cfg, ag) && (f.followups.length || f.novos.length)) a.push(['info', `Fora do horário comercial. Novos contatos e follow-ups liberam ${dataHora(C.abreEm(S.cfg, ag))}.`]);
  return a.length ? html`<ul class="avisos">${a.map(([nivel, t]) => html`<li>${sinal(nivel)}<span>${t}</span></li>`)}</ul>` : '';
}
function barra(n, x) {
  const pct = x.limite ? Math.min(100, Math.round(x.hoje / x.limite * 100)) : 0;
  return html`<div class="barra" role="meter" aria-valuemin="0" aria-valuemax="${x.limite}" aria-valuenow="${x.hoje}" aria-label="Envios de hoje pelo ${n.apelido}" style="--c:${cor(n.cor)}"><i style="width:${pct}%"></i></div>`;
}
const medidor = (n, x) => html`<li class="med"><div class="lado">${chip(n.id)}<span class="sit">${n.situacao}</span></div>${barra(n, x)}
  <p><b>${x.hoje}</b> de ${x.limite} envios hoje${C.PODE.has(n.situacao) ? x.resta ? ` · restam ${x.resta}` : ' · limite atingido' : ''}</p></li>`;
function linha(i, sel) {
  const l = i.lead, ult = i.tipo === 'resposta' ? l.hist.findLast(h => h.dir === 'in') : null;
  const oque = i.tipo === 'resposta' ? html`<q>${(ult?.txt || '').slice(0, 110)}</q>${C.precisaVoce(S, l) ? html` <b class="precisa">precisa de você</b>` : ''}` : i.tipo === 'call' ? `${SUB[i.sub]} · call ${dataHora(i.call.em)}` : i.tipo === 'followup' ? (l.prox.tipo === 'cadencia' ? `Follow-up ${l.cad?.passo || ''}` : 'Retomar a conversa') : [l.origem, l.campanha].filter(Boolean).join(' · ');
  const quando = i.tipo === 'resposta' ? ha(i.em) : i.tipo === 'novo' ? 'chegou ' + ha(i.em) : i.tipo === 'followup' ? (C.spDia(i.em) < C.spDia(agora()) ? 'atrasado' : Date.parse(i.em) <= agora() ? 'para agora' : 'às ' + C.spHora(i.em)) : '';
  return html`<li><button class="lin ${sel ? 'sel' : ''}" data-a="focar" data-k="${C.chaveItem(i)}" ${sel ? html`aria-current="true"` : ''}>${avatar(l)}<span class="quem"><b>${quem(l)}</b><small>${l.empresa}</small></span><span class="oque">${oque}</span>
    <span class="dir">${chip(i.num)}<span class="quando">${quando}</span></span></button></li>`;
}
acoes['hoje-filtro'] = el => { ui.hojeFiltro = el.dataset.t; ui.focoK = null; ui.focoI = 0; agendar(); };
acoes['hoje-perfil'] = () => { ui.hojeTodos = !ui.hojeTodos; ui.focoK = null; ui.focoI = 0; agendar(); };
acoes.focar = el => { ui.focoQuer = null; ui.focoK = el.dataset.k; if (estreita()) ir('foco'); else { agendar(); requestAnimationFrame(() => document.querySelector('.painel')?.scrollTo(0, 0)); } };
function contexto(item) {
  const l = item.lead;
  if (item.tipo === 'resposta') return html`${conversa(l, 4)}${blocoIntencao(l)}`;
  if (item.tipo === 'call') return html`<p class="ctx"><b>${SUB[item.sub]}.</b> Call ${dataHora(item.call.em)}${item.call.closer ? ` com ${item.call.closer}` : ''}.</p>`;
  if (item.tipo === 'followup') return html`${conversa(l, 2)}<p class="ctx">${l.prox.tipo === 'cadencia' ? `Follow-up ${l.cad?.passo || ''}: o lead ainda não respondeu.` : 'Hora de retomar a conversa.'}</p>`;
  return html`<p class="ctx">Lead novo, chegou ${ha(l.criado)} por ${l.origem || 'cadastro manual'}${l.campanha ? `, campanha ${l.campanha}` : ''}.</p>`;
}
acoes['foco-ir'] = el => { const fila = visivel(), n = fila.length; if (!n) return; ui.focoQuer = null; ui.focoI = (ui.focoI + Number(el.dataset.d) + n) % n; ui.focoK = C.chaveItem(fila[ui.focoI]); document.querySelector('.painel')?.scrollTo(0, 0); if (estreita()) scrollTo(0, 0); agendar(); };
acoes.pular = async el => {
  const l = lead(el.dataset.id); if (!l) return;
  const antes = l.pularAte || null;
  try { await salvarLead(l, { pularAte: C.maisDias(C.spDia(agora()), 1) }); } catch (e) { return falhou(e); }
  aviso(`${quem(l)} ficou para amanhã.`, { rotulo: 'Desfazer', acao: () => salvarLead(l, { pularAte: antes }).catch(falhou) });
};

/* ================= Funil: o caminho de cada lead, no estilo de quadro ================= */
const temFiltro = () => { const f = ui.fil; return !!(f.etapa || f.num || f.origem || f.campanha || f.tag || f.temp || f.semProx || f.parado); };
function filtrados() {
  const f = ui.fil, q = C.semAcento(f.q.trim()), dig = f.q.replace(/\D/g, ''), ag = agora();
  return S.leads.filter(l => (!q || C.semAcento(`${l.nome} ${l.empresa} ${l.segmento} ${l.cidade} ${l.tags.join(' ')}`).includes(q) || (dig.length >= 4 && l.tel.includes(dig)))
    && (!f.etapa || l.etapa === f.etapa) && (!f.num || (f.num === '-' ? !l.numeroId : l.numeroId === f.num)) && (!f.origem || l.origem === f.origem) && (!f.campanha || l.campanha === f.campanha)
    && (!f.tag || l.tags.includes(f.tag)) && (!f.temp || l.temperatura === f.temp) && (!f.semProx || semProxima(l))
    && (!f.parado || (f.parado === 'prazo' ? C.parado(S, l, ag) > 0 : ag - Date.parse(l.upd) >= f.parado * C.DIA && !C.FORA.has(l.etapa) && l.etapa !== 'fechou')));
}
telas.funil = () => {
  if (!S.leads.length) return html`<header class="cab"><div><h1>Funil</h1><p class="sub">O caminho de cada lead, do 1º contato ao fechamento.</p></div><button class="btn" data-a="funil-editar">Editar funil</button></header>
    ${guia({ icone: ICO.funil, titulo: 'O funil ainda está vazio', texto: 'Cada lead entra na etapa Novo e anda sozinho pelo funil conforme a conversa: 1º contato, resposta, qualificação, call e fechamento.',
      passos: ['Traga a lista de leads: planilha do Google, Excel, CSV, Pipedrive ou copiar e colar.', 'Confira a prévia. O painel tira os repetidos e os telefones errados antes de gravar.', 'Os leads aparecem aqui, no quadro, e a lista de Tarefas de hoje já mostra o 1º contato de cada um.'],
      botoes: html`<a class="btn pri" href="#importar">Trazer os leads</a><button class="btn" data-a="novo-lead">Cadastrar um lead à mão</button>` })}`;
  const f = ui.fil, ag = agora(), un = k => [...new Set(S.leads.map(l => l[k]).filter(Boolean))].sort(), tags = [...new Set(S.leads.flatMap(l => l.tags))].sort(), camp = un('campanha');
  const sel = (k, rot, ops) => html`<label for="f-${k}">${rot}<select id="f-${k}" data-c="filtro" data-k="${k}"><option value="">Todos</option>${opcoes(ops, f[k])}</select></label>`;
  const fu = C.funil(S), queda = maiorQueda(fu), ativos = S.leads.filter(l => !C.FORA.has(l.etapa) && l.etapa !== 'fechou'), parados = ativos.filter(l => C.parado(S, l, ag)).length;
  const contatados = S.leads.filter(l => C.chegou(l, 'contato')).length, chegaramCall = S.leads.filter(l => C.chegou(l, 'callag')).length, fecharam = S.leads.filter(l => l.etapa === 'fechou').length;
  const saidas = S.cfg.etapas.filter(e => C.FORA.has(e.id)).map(e => ({ ...e, n: S.leads.filter(l => l.etapa === e.id).length })), totSaidas = saidas.reduce((a, x) => a + x.n, 0);
  return html`
    <header class="cab"><div><h1>Funil</h1><p class="sub">${plural(S.leads.length, 'lead', 'leads')} no total · ${ativos.length} em andamento</p></div>
      <div class="botoes"><div class="troca" role="group" aria-label="Como ver">${[['quadro', 'Quadro'], ['lista', 'Lista']].map(([m, t]) => html`<button class="btn ${ui.modoFunil === m ? 'on' : ''}" data-a="modo-funil" data-m="${m}" aria-pressed="${ui.modoFunil === m}">${t}</button>`)}</div>
        <button class="btn" data-a="funil-editar">Editar funil</button><button class="btn pri" data-a="novo-lead">Novo lead</button></div></header>
    <ul class="ind resumo-f" aria-label="Resumo do funil">
      <li><span class="rot-i">Em andamento</span><b>${ativos.length}</b><span class="delta">leads nas etapas do funil</span></li>
      <li class="${parados ? 'alerta-i' : ''}"><span class="rot-i">Parados além do prazo</span><b>${parados}</b>${parados ? html`<button class="link" data-a="filtra-parados">Ver quem está parado</button>` : html`<span class="delta">nenhum lead esquecido</span>`}</li>
      <li class="dest"><span class="rot-i">Chegaram à call</span><b>${pct(contatados ? chegaramCall / contatados : null)}</b><span class="delta">${chegaramCall} de ${plural(contatados, 'lead contatado', 'leads contatados')}</span></li>
      <li><span class="rot-i">Fecharam</span><b>${fecharam}</b><span class="delta">${pct(chegaramCall ? fecharam / chegaramCall : null)} de quem chegou à call</span></li>
    </ul>
    <section class="filtros" aria-label="Busca e filtros">
      <div class="linha-f"><label for="f-q"><span class="so-leitor">Buscar</span><input id="f-q" type="search" data-i="busca" value="${f.q}" placeholder="Buscar por nome, empresa, cidade ou telefone" autocomplete="off"></label></div>
      <details id="det-filtros"><summary>Filtros${temFiltro() ? ' (ligados)' : ''}</summary><div class="grade">
        ${sel('etapa', 'Etapa', S.cfg.etapas.map(e => [e.id, e.nome]))}
        ${sel('num', 'Número', [...S.numeros.map(n => [n.id, n.apelido]), ['-', 'Sem número']])}
        ${sel('temp', 'Temperatura', [['quente', 'Quente'], ['morno', 'Morno'], ['frio', 'Frio']])}
        ${sel('origem', 'Origem', un('origem').map(v => [v, v]))}
        ${camp.length ? sel('campanha', 'Campanha', camp.map(v => [v, v])) : ''}
        ${tags.length ? sel('tag', 'Tag', tags.map(v => [v, v])) : ''}
        ${sel('parado', 'Parado', [['prazo', 'Além do prazo da etapa'], [3, 'Sem mudança há 3 dias ou mais'], [7, 'Sem mudança há 7 dias ou mais'], [14, 'Sem mudança há 14 dias ou mais'], [30, 'Sem mudança há 30 dias ou mais']])}
        <label class="marca-c" for="f-semprox"><input id="f-semprox" type="checkbox" data-c="filtro" data-k="semProx" ${f.semProx ? 'checked' : ''}>Só sem próxima ação</label>
        ${temFiltro() ? html`<button class="link" data-a="limpar-filtros">Limpar filtros</button>` : ''}</div></details>
    </section>
    <p class="nota-q">${ui.modoFunil === 'quadro' ? 'Arraste o cartão para outra etapa. A etapa também muda sozinha quando o lead responde e quando você envia a resposta pronta.' : 'Clique num lead para abrir a ficha.'}</p>
    <div id="res">${resultado()}</div>
    <div class="mosaico analise-f" aria-label="Análise do funil">
      <article class="card c7"><header><div><h2>Onde os leads param</h2><p class="sub">Todos os leads, desde o começo. Passe o mouse em cada etapa para ver os detalhes.</p></div></header>
        ${queda ? html`<p class="chamada">${sinal('alerta')}<span>A maior queda está entre <b>${queda.de}</b> e <b>${queda.para}</b>: só ${pct(queda.taxa)} avançam.</span></p>` : ''}
        ${funilCard(fu, queda?.i, 'fun')}</article>
      <article class="card c5"><header><div><h2>Por que saíram</h2><p class="sub">${totSaidas ? plural(totSaidas, 'lead saiu', 'leads saíram') + ' do funil' : 'Nenhum lead saiu do funil'}</p></div></header>
        ${totSaidas ? barras(saidas.map(x => ({ nome: x.nome, valor: x.n, txt: String(x.n), txt2: pct(x.n / totSaidas), cls: 'e-' + x.id, dica: `${x.nome}\n${plural(x.n, 'lead', 'leads')} (${pct(x.n / totSaidas)} das saídas)` }))) : html`<p class="sub">Quando um lead ficar sem resposta, for perdido, faltar à call ou pedir para sair, ele aparece aqui.</p>`}</article>
    </div>`;
};
/* O gráfico simples de etapas (usado também nos relatórios). */
export function grafico(fu, titulo = 'Onde os leads param') {
  const q = maiorQueda(fu);
  return html`<section class="card"><header><div><h2>${titulo}</h2></div></header>
    ${q ? html`<p class="chamada">${sinal('alerta')}<span>A maior queda está entre <b>${q.de}</b> e <b>${q.para}</b>: só ${pct(q.taxa)} avançam.</span></p>` : ''}
    ${funilCard(fu, q?.i, 'rel')}
    ${fu.furo ? html`<p class="furo">${sinal('info')}<span>Mais saídas: <b>${plural(fu.furo.saiu, 'lead saiu', 'leads saíram')}</b> do funil depois de chegar em ${fu.furo.nome}.</span></p>` : html`<p class="sub">Até agora nenhum lead saiu do funil.</p>`}</section>`;
}
function resultado() {
  const ls = filtrados();
  if (!ls.length) return html`<p class="sub vazio-p">Nenhum lead com esta busca e estes filtros.</p>`;
  return ui.modoFunil === 'quadro' ? quadro(ls) : lista(ls);
}
function cartao(l, ag) {
  const p = C.parado(S, l, ag), c = l.etapa === 'callag' && S.calls.find(x => x.leadId === l.id && ['agendada', 'confirmada'].includes(x.situacao));
  return html`<li class="cartao ${p ? 'parado' : ''}" draggable="true" tabindex="0" role="button" data-a="ficha" data-id="${l.id}">
    <div class="topo-c">${avatar(l, 'p')}<div><b>${quem(l)}</b><small>${l.empresa || C.telBonito(l.tel)}</small></div></div>
    <span class="lado">${l.numeroId ? chip(l.numeroId) : html`<span></span>`}${tempTag(l.temperatura)}</span>
    <small class="px ${l.pend ? 'agora' : p ? 'parou' : ''}">${p ? `Parado há ${p} dias · ` : ''}${c ? `Call ${dataHora(c.em)}` : proximaTxt(l)}</small></li>`;
}
function quadro(ls) {
  const por = {}, ag = agora(); for (const l of ls) (por[l.etapa] ||= []).push(l);
  for (const k in por) por[k].sort((a, b) => (b.pend ? 1 : 0) - (a.pend ? 1 : 0) || (C.parado(S, b, ag) ? 1 : 0) - (C.parado(S, a, ag) ? 1 : 0) || (a.upd < b.upd ? 1 : -1));
  const fora = S.cfg.etapas.filter(e => C.FORA.has(e.id)), nFora = fora.reduce((s, e) => s + (por[e.id]?.length || 0), 0);
  return html`<div class="quadro" data-rol="quadro">${S.cfg.etapas.filter(e => ui.saidas || !C.FORA.has(e.id)).map(e => {
    const todos = por[e.id] || [], max = ui.secao['col-' + e.id] ? 400 : 20, prazo = C.prazoDe(S.cfg, e.id), nPar = todos.filter(l => C.parado(S, l, ag)).length;
    return html`<section class="coluna e-${e.id}" data-etapa="${e.id}" aria-label="${e.nome}"><h3>${e.nome} <small>${todos.length}</small></h3>
      <p class="col-sub">${C.FORA.has(e.id) ? 'Saiu do funil' : e.id === 'fechou' ? 'Virou cliente' : prazo ? html`Prazo: ${plural(prazo, 'dia', 'dias')}${nPar ? html` · <b class="px parou">${nPar} ${nPar === 1 ? 'parado' : 'parados'}</b>` : ''}` : 'Sem prazo'}</p>
      <ul>${todos.slice(0, max).map(l => cartao(l, ag))}</ul>${todos.length > max ? html`<button class="link" data-a="secao" data-s="col-${e.id}">Mostrar mais ${todos.length - max}</button>` : ''}</section>`; })}</div>
    <p class="sub">${ui.saidas ? html`O quadro está mostrando as saídas (${fora.map(e => e.nome).join(', ')}). <button class="link" data-a="saidas">Esconder as saídas</button>`
      : html`As saídas (${fora.map(e => e.nome).join(', ')}) somam ${nFora}. <button class="link" data-a="saidas">Mostrar no quadro</button>`}</p>`;
}
function lista(ls) {
  const ord = [...ls].sort((a, b) => a.upd < b.upd ? 1 : -1), n = 50 * (ui.pag + 1), ag = agora();
  return html`<div class="tabela-cx"><table class="tabela"><thead><tr><th>Lead</th><th>Etapa</th><th>Número</th><th>Próxima ação</th><th>Última mensagem</th><th>Origem</th></tr></thead>
    <tbody>${ord.slice(0, n).map(l => { const u = l.hist.at(-1), p = C.parado(S, l, ag); return html`<tr data-a="ficha" data-id="${l.id}"><td><span class="quem-t">${avatar(l, 'p')}<span><button class="link nome" data-a="ficha" data-id="${l.id}">${quem(l)}</button><small>${l.empresa}</small></span></span></td>
      <td>${etapaTag(l.etapa)}${tempTag(l.temperatura)}${p ? html`<small class="px parou">parado há ${p} dias</small>` : ''}</td><td>${l.numeroId ? chip(l.numeroId) : ''}</td><td>${proximaTxt(l)}</td><td>${u ? `${u.dir === 'in' ? 'Recebida' : 'Enviada'} ${dataHora(u.t)}` : 'Nenhuma'}</td><td>${[l.origem, l.campanha].filter(Boolean).join(' · ')}</td></tr>`; })}</tbody></table></div>
    ${ord.length > n ? html`<p><button class="btn" data-a="mais-lista">Mostrar mais ${Math.min(50, ord.length - n)} de ${ord.length - n}</button></p>` : ''}`;
}
acoes['filtra-parados'] = () => { Object.assign(ui.fil, { etapa: '', num: '', origem: '', campanha: '', tag: '', temp: '', semProx: false, parado: 'prazo' }); ui.modoFunil = 'quadro'; agendar(); requestAnimationFrame(() => document.getElementById('res')?.scrollIntoView({ block: 'start', behavior: 'smooth' })); };

/* Editar o funil: o nome de cada etapa e quantos dias o lead pode ficar nela antes de aparecer como parado. */
acoes['funil-editar'] = () => abrir(() => html`<form class="jan" data-f="funil-editar"><header class="jt"><h2>Editar funil</h2><button type="button" class="btn" data-a="fechar">Fechar</button></header>
  <p class="sub">Mude o nome de cada etapa e o prazo: depois desse número de dias sem andar, o lead aparece como parado no quadro e no Início. Use 0 para não ter prazo. A ordem das etapas é fixa, porque os follow-ups e os relatórios dependem dela.</p>
  <div class="etapas-ed">${S.cfg.etapas.map(e => html`<div class="etapa-ed e-${e.id}"><span class="etp"><i></i>${C.CFG.etapas.find(x => x.id === e.id).nome}</span>
    <label for="fe-${e.id}">Nome<input id="fe-${e.id}" name="n-${e.id}" value="${e.nome}" maxlength="30" required data-manter></label>
    ${e.id in C.PRAZOS ? html`<label for="fp-${e.id}">Prazo em dias<input id="fp-${e.id}" name="p-${e.id}" type="number" min="0" max="90" value="${C.prazoDe(S.cfg, e.id)}" data-manter ${e.id === 'callag' ? 'disabled' : ''}></label>` : html`<p class="sub">${C.FORA.has(e.id) ? 'Saída do funil' : 'Fim do funil'}</p>`}</div>`)}</div>
  <p class="sub">Call agendada não tem prazo: quando a call passa sem resultado, o painel avisa em Tarefas de hoje e em Comissão.</p>
  <div class="botoes fim"><button class="btn pri">Salvar o funil</button></div></form>`);
envios['funil-editar'] = (f, d) => {
  const etapas = C.CFG.etapas.map(e => ({ id: e.id, nome: String(d.get('n-' + e.id) || '').trim().slice(0, 30) || e.nome }));
  const prazos = {}; for (const k of Object.keys(C.PRAZOS)) { const v = d.get('p-' + k); if (v != null && v !== '') prazos[k] = Math.min(90, Math.max(0, Math.round(Number(v)) || 0)); }
  salvarCfg({ etapas, prazos }).then(() => { fechar(); aviso('Funil salvo.'); }, falhou);
};
entradas.busca = el => { ui.fil.q = el.value; ui.pag = 0; $('res').innerHTML = String(resultado()); };
mudancas.filtro = el => { ui.fil[el.dataset.k] = el.type === 'checkbox' ? el.checked : el.value; ui.pag = 0; agendar(); };
acoes['limpar-filtros'] = () => { Object.assign(ui.fil, { etapa: '', num: '', origem: '', campanha: '', tag: '', temp: '', semProx: false, parado: '' }); agendar(); };
acoes['modo-funil'] = el => { ui.modoFunil = el.dataset.m; agendar(); };
acoes.saidas = () => { ui.saidas = !ui.saidas; agendar(); };
acoes['mais-lista'] = () => { ui.pag++; agendar(); };

/* arrastar um cartão de uma etapa para outra (no celular, a etapa muda dentro da ficha) */
let alvo = null;
const solta = () => { emUso.arrastando = null; alvo?.classList.remove('alvo'); alvo = null; document.querySelector('.cartao.indo')?.classList.remove('indo'); agendar(); };
document.addEventListener('dragstart', e => { const c = e.target.closest?.('.cartao'); if (!c) return; emUso.arrastando = c.dataset.id; e.dataTransfer.setData('text/plain', c.dataset.id); e.dataTransfer.effectAllowed = 'move'; c.classList.add('indo'); });
document.addEventListener('dragover', e => { const col = emUso.arrastando && e.target.closest?.('.coluna'); if (!col) return; e.preventDefault(); e.dataTransfer.dropEffect = 'move'; if (alvo !== col) { alvo?.classList.remove('alvo'); (alvo = col).classList.add('alvo'); } });
document.addEventListener('drop', e => { const col = e.target.closest?.('.coluna'), id = emUso.arrastando; if (!col || !id) return; e.preventDefault(); solta(); mudarEtapa(lead(id), col.dataset.etapa); });
document.addEventListener('dragend', solta);

/* ================= Números ================= */
const SITS = [['ativo', 'Ativo'], ['aquecendo', 'Aquecendo (número novo)'], ['pausado', 'Pausado'], ['restrito', 'Restrito pelo WhatsApp'], ['banido', 'Banido']];
const SIT_PILL = { ativo: ['v', 'Ativo'], aquecendo: ['a', 'Aquecendo'], pausado: ['', 'Pausado'], restrito: ['x', 'Restrito'], banido: ['x', 'Banido'] };
const sitPill = s => { const [c, t] = SIT_PILL[s] || ['', s]; return html`<span class="pill ${c}">${t}</span>`; };
telas.numeros = () => {
  const u = F().uso, ag = agora(), R = C.relatorio(S, C.periodo('30', ag), ag), porNum = Object.fromEntries(R.nums.map(x => [x.id, x])), comEnvio = R.nums.filter(x => x.contatos > 0);
  const taxa = (a, b) => b ? a / b : null;
  return html`<header class="cab"><div><h1>Números</h1><p class="sub">Cada lead fala sempre com o mesmo número, do começo ao fim.</p></div><button class="btn pri" data-a="num-form" data-id="">Novo número</button></header>
    ${comEnvio.length ? html`<section class="card"><header><div><h2>Retorno de cada número nos últimos 30 dias</h2><p class="sub">Quantos responderam, de quem recebeu o 1º contato por ele. Passe o mouse para ver calls e fechamentos.</p></div><a class="link" href="#relatorios">Ver relatório</a></header>
      ${barras([...comEnvio].sort((a, b) => (taxa(b.resp, b.contatos) ?? 0) - (taxa(a.resp, a.contatos) ?? 0)).map(x => ({ nome: x.apelido, valor: taxa(x.resp, x.contatos) || 0, txt: pct(taxa(x.resp, x.contatos)), txt2: `${x.resp} de ${x.contatos} · ${plural(x.calls, 'call', 'calls')}`, cor: cor(numero(x.id)?.cor),
        dica: `${x.apelido}\n${plural(x.contatos, '1º contato', '1º contatos')}\n${x.resp} responderam (${pct(taxa(x.resp, x.contatos))})\n${plural(x.qualif, 'qualificado', 'qualificados')} · ${plural(x.calls, 'call', 'calls')} · ${x.fecharam} ${x.fecharam === 1 ? 'fechou' : 'fecharam'}` })), 1)}</section>` : ''}
    ${S.numeros.length ? html`<ul class="nums">${S.numeros.map(n => cartaoNum(n, u[n.id], porNum[n.id]))}</ul>` : guia({ icone: ICO.numero, titulo: 'Cadastre os seus números de WhatsApp', texto: 'O painel divide os leads novos entre os números e mostra sempre por qual enviar. Cada lead fala com o mesmo número do começo ao fim.',
      passos: ['Clique em Novo número e anote o apelido (por exemplo, Chip Azul), o número com DDD e onde ele está conectado: o perfil do Chrome ou o celular.', 'Número novo começa em "aquecendo": poucas mensagens por dia, subindo aos poucos, para não ser bloqueado.', 'Usa um perfil do Chrome para cada número? Abra o painel em cada perfil e clique em "Qual número está aqui?", no alto da tela.'],
      botoes: html`<button class="btn pri" data-a="num-form" data-id="">Novo número</button>` })}
    <section class="card regras"><h2>Como o painel protege os seus números</h2><ul>
      <li><b>Limite por dia.</b> Novos contatos e follow-ups param quando o número chega no limite. Respostas a quem já escreveu não contam.</li>
      <li><b>Número novo começa devagar.</b> Em "aquecendo", o limite começa em ${S.cfg.aquecInicio} por dia e sobe ${S.cfg.aquecPasso} a cada dia.</li>
      <li><b>Pausa entre envios.</b> De ${S.cfg.intervalo[0]} a ${S.cfg.intervalo[1]} segundos, sorteada, com pequenas variações no texto.</li>
      <li><b>Só no horário comercial.</b> ${S.cfg.horario.ini} às ${S.cfg.horario.fim}, nos dias que você escolheu em Configurações.</li>
      <li><b>Quem pede para sair, sai.</b> A pessoa vira "Não contatar" e nenhuma mensagem é preparada para ela.</li>
      <li>${S.cfg.envioIA === 'envio' ? html`<b>Quem aperta enviar: você, ou o Claude no Chrome nos pedidos que você aprova.</b> Robô no WhatsApp Web vai contra as regras do WhatsApp e pode bloquear o número: mantenha poucos envios por dia pelo Claude.`
        : html`<b>Você aperta enviar.</b> O painel abre a conversa com a mensagem pronta. O Claude no Chrome está em simulação: ele abre as conversas e não envia. Robôs no WhatsApp Web vão contra as regras do WhatsApp e podem bloquear o número.`}</li></ul></section>`;
};
function cartaoNum(n, x, r) {
  const s = C.saude(n, x), taxa = x.env14 ? Math.round(x.resp14 / x.env14 * 100) + '%' : '–';
  return html`<li class="num-c"><header class="lado">${chip(n.id, true)}${perfil()?.id === n.id ? html`<span class="aqui">Neste perfil do Chrome</span>` : ''}${sitPill(n.situacao)}</header>
    <p class="sub">${C.telBonito(n.tel)}${n.aparelho ? ` · ${n.aparelho}` : ''}</p>
    <div class="uso-h"><div class="lado"><span><b>${x.hoje}</b> de ${x.limite} envios hoje</span><small>${C.PODE.has(n.situacao) ? x.resta ? `restam ${x.resta}` : 'limite atingido' : 'parado'}</small></div>${barra(n, x)}
      ${n.situacao === 'aquecendo' && x.limite < n.limite ? html`<small>O limite cheio é ${n.limite}. Ele sobe um pouco a cada dia.</small>` : ''}</div>
    <ul class="fatos"><li><b>${x.leads}</b><span>leads em andamento</span></li><li><b>${taxa}</b><span>${x.env14 ? 'responderam em 14 dias' : 'sem envios em 14 dias'}</span></li><li><b>${r ? r.calls : 0}</b><span>calls em 30 dias</span></li></ul>
    <p class="saude">${sinal(s.nivel === 'ruim' ? 'critico' : s.nivel)}<span>${s.txt}</span></p>
    ${n.obs ? html`<p class="sub">${n.obs}</p>` : ''}
    <div class="botoes"><button class="btn" data-a="num-form" data-id="${n.id}">Editar</button>
      ${C.PODE.has(n.situacao) ? html`<button class="btn" data-a="num-sit" data-id="${n.id}" data-s="pausado">Pausar</button><button class="btn per" data-a="num-sit" data-id="${n.id}" data-s="restrito">O WhatsApp avisou restrição</button>` : n.situacao === 'banido' ? '' : html`<button class="btn" data-a="num-sit" data-id="${n.id}" data-s="ativo">Reativar</button>`}</div></li>`;
}
acoes['num-sit'] = async el => {
  const n = numero(el.dataset.id), s = el.dataset.s; if (!n) return;
  let m = { situacao: s };
  if (s === 'restrito' && !await confirmar({ titulo: `Parar os envios do ${n.apelido}?`, texto: 'Use quando o WhatsApp mostrar aviso de restrição, denúncia ou bloqueio temporário. Os leads deste número ficam esperando até você reativar.', ok: 'Parar os envios', perigo: true })) return;
  if (s === 'ativo' && n.situacao === 'restrito') {
    if (!await confirmar({ titulo: `Reativar o ${n.apelido}?`, texto: 'Só reative depois que o WhatsApp liberar o número. Ele volta em "aquecendo", com limite baixo, e sobe aos poucos.', ok: 'Reativar devagar' })) return;
    m = { situacao: 'aquecendo', inicio: C.spDia(agora()) };
  }
  gravar('numeros/' + n.id, m).then(() => aviso(`${n.apelido}: ${m.situacao}.`), falhou);
};
function formNumero() {
  const n = numero(ui.numId) || { apelido: '', cor: C.CORES.find(c => !S.numeros.some(x => x.cor === c)) || C.CORES[0], tel: '', aparelho: '', situacao: 'aquecendo', limite: 30, inicio: C.spDia(agora()), obs: '' };
  return html`<form class="jan" data-f="numero"><header class="jt"><h2>${ui.numId ? 'Editar número' : 'Novo número'}</h2><button type="button" class="btn" data-a="fechar">Fechar</button></header>
    <div class="grade">
      <label for="n-apelido">Apelido<input id="n-apelido" name="apelido" required maxlength="30" value="${n.apelido}" placeholder="Ex.: Chip Azul" data-manter></label>
      <label for="n-tel">Número do WhatsApp, com DDD<input id="n-tel" name="tel" required inputmode="tel" maxlength="24" value="${n.tel ? C.telBonito(n.tel) : ''}" placeholder="(11) 91234-5678" data-manter></label>
      <fieldset class="cores larga"><legend>Cor do chip</legend>${C.CORES.map((c, i) => html`<label style="--c:${c}" for="n-cor${i}"><input type="radio" name="cor" value="${c}" id="n-cor${i}" ${c === n.cor ? 'checked' : ''} data-manter><i></i><span class="so-leitor">Cor ${i + 1}</span></label>`)}</fieldset>
      <label for="n-aparelho" class="larga">Onde ele está conectado<input id="n-aparelho" name="aparelho" maxlength="60" value="${n.aparelho || ''}" placeholder="Ex.: perfil Comercial 2 do Chrome, celular da agência" data-manter></label>
      <label for="n-sit">Situação<select id="n-sit" name="situacao" data-manter>${opcoes(SITS, n.situacao)}</select></label>
      <label for="n-limite">Limite por dia (novos contatos e follow-ups)<input id="n-limite" name="limite" type="number" min="1" max="300" required value="${n.limite}" data-manter></label>
      <label for="n-inicio">Começou a ser usado em<input id="n-inicio" name="inicio" type="date" value="${n.inicio || ''}" data-manter></label>
      <label for="n-obs" class="larga">Observações<textarea id="n-obs" name="obs" rows="2" maxlength="300" data-manter>${n.obs || ''}</textarea></label>
    </div>
    <p id="n-erro" class="erro" role="alert"></p>
    <div class="botoes fim">${ui.numId ? html`<button type="button" class="btn per" data-a="num-apagar" data-id="${ui.numId}">Apagar número</button>` : ''}<button class="btn pri">Salvar</button></div></form>`;
}
acoes['num-form'] = el => { ui.numId = el.dataset.id || null; abrir(formNumero); };

/* Qual número está conectado no WhatsApp Web deste perfil do Chrome (guardado só neste navegador). */
const janPerfil = () => {
  const p = perfil();
  return html`<div class="jan"><header class="jt"><h2>Qual WhatsApp está neste perfil do Chrome?</h2><button class="btn" data-a="fechar">Fechar</button></header>
    <p class="sub">Se você usa um perfil do Chrome para cada número, abra o CRM também em cada perfil e escolha aqui o número conectado no WhatsApp Web deste perfil. A lista de hoje passa a mostrar só os leads dele, e o botão Abrir no WhatsApp nunca abre o número errado. A escolha fica guardada só neste navegador.</p>
    <ul class="perfis">${S.numeros.map(n => html`<li><button class="lin ${p?.id === n.id ? 'on' : ''}" data-a="perfil-usar" data-id="${n.id}" aria-pressed="${p?.id === n.id}"><span class="ava cor" style="--c:${cor(n.cor)}" aria-hidden="true"><i></i></span><span class="quem"><b>${n.apelido}</b></span><span class="oque">${C.telBonito(n.tel)} · ${n.aparelho || 'onde está conectado: não anotado'}</span>${p?.id === n.id ? html`<span class="dir">Este perfil</span>` : ''}</button></li>`)}
      <li><button class="lin ${p ? '' : 'on'}" data-a="perfil-usar" data-id="" aria-pressed="${!p}"><span class="ava n" aria-hidden="true">∗</span><span class="quem"><b>Todos os números</b></span><span class="oque">Uso um navegador só, ou o celular</span>${p ? '' : html`<span class="dir">Agora</span>`}</button></li></ul>
    ${S.cfg.modoWa === 'web' ? '' : html`<p class="nota">Dica: em <a href="#config" data-a="fechar">Configurações</a>, escolha abrir "Direto no WhatsApp Web". Assim o botão abre a conversa no WhatsApp Web deste perfil, sem passar pela página do wa.me.</p>`}</div>`;
};
acoes.perfil = () => abrir(janPerfil);
acoes['perfil-usar'] = el => {
  definirPerfil(el.dataset.id); ui.hojeTodos = false; ui.focoK = null; ui.focoI = 0; fechar();
  const p = perfil(); aviso(p ? `Pronto: este perfil do Chrome ficou com o ${p.apelido}.` : 'Pronto: este navegador mostra todos os números.'); agendar();
};
envios.numero = async (form, d) => {
  const velho = numero(ui.numId), erro = m => { $('n-erro').textContent = m; }, txt = k => String(d.get(k) || '').trim();
  let tel = velho?.tel;
  if (!velho || txt('tel').replace(/\D/g, '') !== velho.tel) {
    const t = C.telefone(d.get('tel'));
    if (!t.ok) return erro(`Número: ${t.erro}.`);
    if (S.numeros.some(x => x.id !== velho?.id && x.tel === t.tel)) return erro('Este número já está cadastrado.');
    tel = t.tel;
  }
  const limite = Math.round(Number(d.get('limite')));
  if (!(limite >= 1 && limite <= 300)) return erro('O limite por dia vai de 1 a 300.');
  const m = { apelido: txt('apelido'), cor: cor(d.get('cor')), tel, aparelho: txt('aparelho'), situacao: SITS.some(([v]) => v === d.get('situacao')) ? d.get('situacao') : 'ativo', limite, inicio: /^\d{4}-\d\d-\d\d$/.test(d.get('inicio')) ? d.get('inicio') : C.spDia(agora()), obs: txt('obs') };
  try { await (velho ? gravar('numeros/' + velho.id, m) : gravar('numeros/' + C.novoId('n'), { ...m, ordem: S.numeros.length }, 'set')); } catch (e) { return falhou(e); }
  fechar(); aviso(`${m.apelido} salvo.`);
};
acoes['num-apagar'] = async el => {
  const n = numero(el.dataset.id); if (!n) return;
  const usa = S.leads.filter(l => l.numeroId === n.id).length;
  if (usa) return aviso(`O ${n.apelido} atende ${plural(usa, 'lead', 'leads')}. Em vez de apagar, pause o número.`);
  if (!await confirmar({ titulo: `Apagar o ${n.apelido}?`, texto: 'Não dá para desfazer.', ok: 'Apagar', perigo: true })) return;
  gravar('numeros/' + n.id, null, 'delete').then(() => { fechar(); aviso('Número apagado.'); }, falhou);
};

/* ================= Dados e conexões: importar leads e ligar o painel ao Google e ao Claude ================= */
const emLista = a => a.length > 1 ? a.slice(0, -1).join(', ') + ' e ' + a.at(-1) : a[0] || '';
const novoImp = () => ({ nome: '', abas: null, aba: 0, cab: true, mapa: {}, origem: 'anúncio', campanha: '', tags: '', numero: '', cad: '', ver: 'todos', andando: null, erro: '', feito: null });
ui.imp = novoImp();
const ERRO_ARQ = { grande: 'Arquivo grande demais. O máximo é 20 MB.', xls: 'Este é um Excel antigo (.xls). Abra no Excel e salve como .xlsx ou CSV.', formato: 'Não consegui ler este arquivo. Use CSV ou Excel (.xlsx).' };
const temTel = c => /(\d\D*){10,}/.test(String(c ?? ''));
function usarAba(i) {
  const im = ui.imp, linhas = im.abas[i].linhas; im.aba = i; im.ver = 'todos';
  im.cab = !(linhas[0] || []).some(temTel);
  if (im.cab) { im.mapa = C.adivinhar((linhas[0] || []).map(String)); if (im.mapa.pipedrive) im.origem = 'Pipedrive'; }
  else {                                       // sem títulos: descobre pelo conteúdo
    const am = linhas.slice(0, 30), taxa = (c, f) => am.filter(l => f(l[c])).length / am.length, nCol = Math.max(0, ...am.map(l => l.length));
    im.mapa = Object.fromEntries(C.CAMPOS.map(([k]) => [k, -1]));
    for (let c = 0; c < nCol; c++) if (im.mapa.tel < 0 && taxa(c, temTel) > 0.6) im.mapa.tel = c; else if (im.mapa.nome < 0 && taxa(c, v => /^[^\d@]{3,}$/.test(String(v ?? '').trim())) > 0.6) im.mapa.nome = c;
  }
}
function recebeAbas(nome, abas) {
  abas = abas.filter(a => a.linhas.length);
  if (!abas.length) { ui.imp.erro = 'Não achei nenhuma linha preenchida.'; return agendar(); }
  ui.imp = { ...novoImp(), nome, abas }; usarAba(0); agendar();
}
mudancas['imp-arq'] = async el => {
  const arq = el.files[0]; if (!arq) return;
  try { recebeAbas(arq.name, await lerArquivo(arq)); } catch (e) { console.error(e); ui.imp = { ...novoImp(), erro: ERRO_ARQ[e?.message] || ERRO_ARQ.formato }; agendar(); }
};
acoes['imp-colar'] = () => { const t = $('imp-colar').value; if (!t.trim()) return aviso('Cole primeiro as linhas da planilha.'); $('imp-colar').value = ''; recebeAbas('Texto colado', [{ nome: 'Texto colado', linhas: lerCsv(t) }]); };
acoes['imp-trocar'] = () => { ui.imp = novoImp(); agendar(); };
mudancas['imp-aba'] = el => { usarAba(Number(el.value)); agendar(); };
mudancas['imp-cab'] = el => { ui.imp.cab = el.checked; agendar(); };
mudancas['imp-mapa'] = el => { ui.imp.mapa = { ...ui.imp.mapa, [el.dataset.k]: Number(el.value) }; agendar(); };
mudancas['imp-campo'] = el => { ui.imp[el.dataset.k] = el.value; agendar(); };
entradas['imp-campo'] = el => { ui.imp[el.dataset.k] = el.value; };
acoes['imp-ver'] = el => { ui.imp.ver = el.dataset.v; agendar(); };
let memoPv = {};
function previaAtual() {
  const im = ui.imp, linhas = im.abas[im.aba].linhas, chave = im.aba + '|' + im.cab + '|' + JSON.stringify(im.mapa);
  if (memoPv.abas !== im.abas || memoPv.chave !== chave || memoPv.leads !== S.leads) memoPv = { abas: im.abas, chave, leads: S.leads, pv: C.previa(S, im.cab ? linhas.slice(1) : linhas, im.mapa) };
  return memoPv.pv;
}
telas.importar = () => {
  const im = ui.imp;
  const cab = html`<header class="cab"><div><h1>Dados e conexões</h1><p class="sub">Tudo o que entra no painel e tudo o que ele conecta, num lugar só. Nada é gravado sem você conferir.</p></div><button class="btn" data-a="novo-lead">Cadastrar um lead à mão</button></header>`;
  if (im.andando) return html`${cab}<section class="passo"><h2>Gravando os leads…</h2><div class="prog" role="progressbar" aria-valuemin="0" aria-valuemax="${im.andando.total}" aria-valuenow="${im.andando.feitos}" aria-label="Leads gravados"><i style="width:${im.andando.feitos / im.andando.total * 100}%"></i></div><p>${im.andando.feitos} de ${im.andando.total}. Não feche esta página.</p></section>`;
  if (im.abas) return html`${cab}${passoColunas(im)}${passoPrevia(im)}`;
  return html`${cab}
    ${situacaoConexoes()}
    ${passoOrigem(im)}
    ${blocoRoteiro()}
    ${blocoClaude()}
    <section class="passo" id="dc-copia"><h2>Cópia de segurança e relatórios</h2>
      <p class="sub">A planilha mestre tem tudo do painel, uma aba para cada coisa: leads, números, mensagens, conversas e calls. Baixe quando quiser guardar uma cópia${amb.local && !amb.online ? ' (nesta versão de teste, os dados ficam só neste navegador)' : ' ou levar para o seu Drive'}.</p>
      <div class="botoes"><button class="btn" data-a="planilha">Baixar a planilha mestre (.xlsx)</button><a class="btn" href="#relatorios">Ver os relatórios</a></div></section>
    ${S.importacoes.length ? html`<section><h2>Importações feitas</h2><ul class="fila">${S.importacoes.map(i => { const resta = S.leads.filter(l => l.imp === i.id && !l.hist.length).length;
      return html`<li class="lin fixa"><span class="ava n ic" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M6.5 3.5h7l4 4v13h-11z"/><path d="M13.5 3.5v4h4M9 13h6M9 16.5h4"/></svg></span><span class="quem"><b>${i.arquivo}</b><small>${dataHora(i.em)}</small></span><span class="oque">${plural(i.ok, 'lead novo', 'leads novos')} · ${plural(i.dup, 'repetido', 'repetidos')} · ${i.erro} com erro${i.campanha ? ` · ${i.campanha}` : ''}${i.desfeita ? ' · desfeita' : ''}</span>
        ${resta ? html`<button class="btn min" data-a="imp-desfazer" data-id="${i.id}">Desfazer (${plural(resta, 'lead', 'leads')} sem contato)</button>` : ''}</li>`; })}</ul></section>` : ''}`;
};
/* Como está cada ligação do painel, em uma olhada. */
function situacaoConexoes() {
  const p = perfil(), reais = S.execucoes.some(e => !e.demo), ia = amb.sample && !amb.iaOff;
  const g = amb.mcp ? ['bom', 'pelo seu Claude', 'Planilhas, Drive e Docs da conta Google conectada no seu Claude. Só leitura.'] : amb.mcp === undefined ? ['info', 'conferindo…', 'Vendo se este painel pode usar os conectores do Google do seu Claude.'] : ['info', 'por arquivo', amb.local ? 'Nesta versão de teste, traga a planilha baixada ou copie e cole. No painel do Claude, ele lê o Google direto.' : 'Abra o painel pelo Claude no computador para ler o Google direto. Aqui, use arquivo ou copiar e colar.'];
  const it = (nivel, nome, estado, txt) => html`<li>${sinal(nivel)}<div><b>${nome}</b> <span class="sit">${estado}</span><p class="sub">${txt}</p></div></li>`;
  return html`<section class="passo" aria-label="Situação das conexões"><h2>Situação das conexões</h2><ul class="conex conex-g">
    ${it('bom', 'Dados do painel', amb.online ? 'no banco online' : amb.local ? 'neste navegador' : 'na sua conta do Claude', amb.online ? 'Os mesmos dados em todos os perfis do Chrome em que você entrar no site.' : amb.local ? 'Versão de teste: cada navegador guarda os seus dados.' : 'Os mesmos dados em todos os perfis do Chrome em que você abrir o painel.')}
    ${it(ia ? 'bom' : 'info', 'IA', ia ? 'Claude da sua conta' : 'leitura simples', ia ? 'Lê as respostas e sugere a mensagem certa do roteiro. Sem outra IA e sem custo a mais.' : 'Sem o Claude aqui, o painel lê as respostas por palavras-chave e você confere.')}
    ${it(g[0], 'Google', g[1], g[2])}
    ${it(p ? 'bom' : 'info', 'Claude no Chrome', p ? html`neste perfil: ${p.apelido}` : S.numeros.length > 1 ? 'escolha o número' : 'pronto', p ? 'Pedidos deste perfil saem só pelo número dele.' : S.numeros.length > 1 ? 'Diga em "Qual número está aqui?" qual WhatsApp está neste perfil do Chrome.' : 'Em Tarefas de hoje, use "Pedir ao Claude no Chrome".')}
    ${amb.local ? it('info', 'Rotinas', 'só no painel do Claude', amb.online ? 'As rotinas agendadas do Claude ainda não leem o banco do site. Por enquanto, use o Claude no Chrome aqui no site.' : 'As rotinas do Claude leem os dados do painel na conta do Claude. Aqui os dados ficam neste navegador.') : it(reais ? 'bom' : 'info', 'Rotinas', reais ? 'ligadas' : S.cfg.rotinas.link ? 'link salvo' : 'não ligadas', reais ? 'O Claude confere a fila, lê respostas e faz os relatórios nos horários.' : 'Crie as tarefas agendadas no seu Claude, em Rotinas.')}
    ${it('bom', 'WhatsApp', 'envio assistido', 'Você aperta enviar. A API oficial fica para depois, só com a sua aprovação.')}</ul></section>`;
}
const passoOrigem = im => html`<section class="passo" id="dc-leads"><h2>Trazer os leads</h2>
  <p class="sub">Escolha de onde vêm. Na prévia, o painel tira os repetidos e os telefones errados antes de gravar.</p>
  ${im.feito != null ? html`<p class="ok-msg">${sinal('bom')}<span>Importação concluída: ${plural(im.feito, 'lead novo', 'leads novos')}. <a href="#hoje">Ver a lista de hoje</a></span></p>` : ''}
  ${im.erro ? html`<p class="erro" role="alert">${im.erro}</p>` : ''}
  <div class="fontes">
    <div id="dc-google"><h3>Planilha do Google</h3>${fonteGoogle()}</div>
    <div><h3>Arquivo do computador</h3><p class="sub">Excel (.xlsx) ou CSV. Uma planilha do Google também serve: Arquivo, Fazer download, Microsoft Excel.</p>
      <label class="btn pri arq" for="imp-arq">Escolher arquivo<input id="imp-arq" type="file" accept=".csv,.txt,.tsv,.xlsx" data-c="imp-arq"></label></div>
    <div><h3>Copiar e colar</h3><label for="imp-colar" class="sub">Copie as linhas na planilha (ou a tabela que o seu Claude devolver) e cole aqui.</label><textarea id="imp-colar" rows="4" data-manter placeholder="Nome   Telefone   Empresa"></textarea><div class="botoes"><button class="btn" data-a="imp-colar">Usar o que colei</button></div></div>
    <div><h3>Do Pipedrive</h3><p class="sub">No Pipedrive, abra o menu da conta (canto de cima, à direita) e vá em Ferramentas e aplicativos, Exportar dados. Baixe os negócios ou as pessoas em Excel e escolha o arquivo aqui: o painel reconhece as colunas sozinho.</p>
      <label class="btn arq" for="imp-arq-p">Escolher o arquivo do Pipedrive<input id="imp-arq-p" type="file" accept=".csv,.txt,.tsv,.xlsx" data-c="imp-arq"></label></div>
  </div></section>`;
function fonteGoogle() {
  const g = ui.g;
  if (amb.mcp) return html`<p class="sub">Cole o link da planilha ou procure no seu Drive. O painel lê pela conta Google conectada no seu Claude, só para ler.</p>
    <form data-f="g-planilha" class="linha-f g-form"><label for="g-link"><span class="so-leitor">Link da planilha do Google</span><input id="g-link" name="link" inputmode="url" autocomplete="off" placeholder="https://docs.google.com/spreadsheets/…" value="${g.link}" data-manter></label><button class="btn pri" ${g.lendo ? 'disabled' : ''}>${g.lendo ? 'Lendo…' : 'Ler a planilha'}</button></form>
    ${g.erro && g.onde === 'planilha' ? html`<p class="erro" role="alert">${g.erro}</p>` : ''}
    <div class="botoes"><button class="btn" data-a="g-procurar" data-q="planilha">Procurar no meu Drive</button></div>`;
  return html`<p class="sub">${amb.mcp === undefined ? 'Conferindo se este painel pode ler o seu Google… ' : ''}No Google Planilhas: Arquivo, Fazer download, Microsoft Excel, e use "Arquivo do computador". Ou peça ao seu Claude, que já tem o seu Google conectado, para trazer a tabela.</p>
    <div class="botoes"><button class="btn" data-a="pedido" data-p="planilha">Pedido pronto para o Claude</button></div>`;
}
function blocoRoteiro() {
  return html`<section class="passo" id="dc-roteiro"><h2>Roteiro e mensagens</h2>
    <p class="sub">As mensagens prontas ficam em Mensagens. O seu roteiro está num Google Docs? ${amb.mcp ? 'O painel lê o documento e você copia os trechos, ou o seu Claude monta as mensagens.' : 'Peça ao seu Claude para ler o documento e montar as mensagens.'}</p>
    ${ui.g.erro && ui.g.onde === 'doc' ? html`<p class="erro" role="alert">${ui.g.erro}</p>` : ''}
    <div class="botoes">${amb.mcp ? html`<button class="btn" data-a="g-procurar" data-q="doc">Abrir o roteiro do Google Docs</button>` : ''}<button class="btn" data-a="pedido" data-p="roteiro">Pedido pronto para o Claude</button><a class="btn" href="#mensagens">${S.modelos.length ? 'Abrir Mensagens' : 'Usar as mensagens de exemplo'}</a></div></section>`;
}
function blocoClaude() {
  const p = perfil();
  return html`<section class="passo" id="dc-claude"><h2>Conectar o Claude</h2>
    <p class="sub">A inteligência do painel é o próprio Claude da sua conta: não usa outra IA e não tem custo a mais.</p>
    <div class="grade-c">
      <div><span class="fonte-ic" aria-hidden="true">${ICO.claude}</span><h3>Claude no Chrome, em cada perfil</h3><ol class="passos-c">
        <li>Em cada perfil do Chrome (um para cada número), instale a extensão Claude e entre com a sua conta do Claude.</li>
        <li>Abra este painel no mesmo perfil e diga qual WhatsApp está nele, em "Qual número está aqui?".</li>
        <li>Em Tarefas de hoje, "Pedir ao Claude no Chrome" monta o pedido: ele lê as respostas novas e prepara as mensagens no WhatsApp Web. Você confere tudo.</li></ol>
        <div class="botoes">${S.numeros.length > 1 ? html`<button class="btn" data-a="perfil">${p ? `Este perfil: ${p.apelido}` : 'Escolher o número deste perfil'}</button>` : html`<a class="btn" href="#numeros">${S.numeros.length ? 'Ver os números' : 'Cadastrar os números'}</a>`}</div></div>
      <div><span class="fonte-ic" aria-hidden="true">${ICO.rotina}</span><h3>Rotinas agendadas</h3><p class="sub">Nos horários marcados, o seu Claude confere a fila do dia, lê as respostas com a IA, prepara o resumo de cada call e monta o relatório da semana. Elas não mandam mensagem para lead.</p>
        <div class="botoes"><a class="btn" href="#rotinas">Ligar as rotinas</a></div></div>
      <div><span class="fonte-ic" aria-hidden="true">${ICO.mensagem}</span><h3>Pedidos prontos para o seu Claude</h3><p class="sub">Copie e cole numa conversa do Claude, no aplicativo ou no site. Ele usa os conectores do Google da sua conta.</p>
        <div class="botoes coluna-b">${Object.entries(PEDIDOS).map(([k, x]) => html`<button class="btn" data-a="pedido" data-p="${k}">${x.nome}</button>`)}</div></div>
    </div></section>`;
}
/* ---------- o Google pelo Claude dela: ler uma planilha, procurar no Drive, ler o roteiro ---------- */
ui.g = { link: '', busca: '', qual: 'planilha', lista: null, procurando: false, lendo: false, erro: '', onde: '', doc: null };
async function lerDaPlanilha(id) {
  ui.g = { ...ui.g, lendo: true, erro: '', onde: 'planilha' }; agendar();
  try { const r = await lerPlanilha(id); ui.g = { ...ui.g, lendo: false, link: '' }; fechar(); if (ui.tela !== 'importar') ir('importar'); recebeAbas(r.nome + ' (planilha do Google)', r.abas); }
  catch (e) { console.warn('Google:', e?.code || e); ui.g = { ...ui.g, lendo: false, erro: erroGoogle(e, SERV.planilhas), onde: 'planilha' }; agendar(); }
}
envios['g-planilha'] = (f, d) => {
  const link = String(d.get('link') || '').trim(), id = idDe(link);
  ui.g.link = link; document.activeElement?.blur?.(); // com o campo em foco a tela não se redesenha: sem isso o aviso não aparece
  if (!id) { ui.g = { ...ui.g, erro: 'Cole o link da planilha do Google. Ele começa com https://docs.google.com/spreadsheets/', onde: 'planilha' }; return agendar(); }
  lerDaPlanilha(id);
};
async function buscarDrive() {
  const g = ui.g; g.procurando = true; g.erro = ''; agendar();
  try { g.lista = await procurar(g.qual, g.busca); } catch (e) { console.warn('Google:', e?.code || e); g.lista = null; g.erro = erroGoogle(e, SERV.drive); }
  g.procurando = false; agendar();
}
const janDrive = () => {
  const g = ui.g, doc = g.qual === 'doc';
  return html`<div class="jan"><header class="jt"><h2>${doc ? 'Escolha o roteiro no seu Drive' : 'Escolha a planilha no seu Drive'}</h2><button class="btn" data-a="fechar">Fechar</button></header>
    <p class="sub">${doc ? 'Documentos do Google, os mais recentes primeiro.' : 'Planilhas do Google, Excel e CSV, as mais recentes primeiro.'} O painel só lê o arquivo que você escolher.</p>
    <form data-f="g-busca" class="linha-f"><label for="g-q"><span class="so-leitor">Buscar pelo nome</span><input id="g-q" name="q" type="search" value="${g.busca}" placeholder="Buscar pelo nome" autocomplete="off" data-manter></label><button class="btn">Buscar</button></form>
    ${g.erro ? html`<p class="erro" role="alert">${g.erro}</p>` : ''}
    ${g.procurando ? html`<p class="sub">Procurando no seu Drive…</p>` : g.lendo ? html`<p class="sub">Lendo o arquivo…</p>`
      : g.lista ? g.lista.length ? html`<ul class="fila g-lista">${g.lista.map(a => html`<li><button class="lin" data-a="g-abrir" data-id="${a.id}" ${g.lendo ? 'disabled' : ''}><span class="ava n ic" aria-hidden="true">${doc ? ICO.google : ICO.dados}</span><span class="quem"><b>${a.nome}</b></span><span class="oque">${/spreadsheet|document/.test(a.tipo) ? (doc ? 'Documento do Google' : 'Planilha do Google') : /csv/.test(a.tipo) ? 'CSV' : 'Excel'}${a.quando && !isNaN(Date.parse(a.quando)) ? ` · mudou ${dataHora(a.quando)}` : ''}</span></button></li>`)}</ul>`
        : html`<p class="sub">Nada encontrado${g.busca ? ' com este nome' : ''}.</p>` : ''}</div>`;
};
acoes['g-procurar'] = el => { ui.g = { ...ui.g, qual: el.dataset.q === 'doc' ? 'doc' : 'planilha', busca: '', lista: null, erro: '', onde: '' }; abrir(janDrive); buscarDrive(); };
envios['g-busca'] = (f, d) => { ui.g.busca = String(d.get('q') || '').trim(); document.activeElement?.blur?.(); buscarDrive(); };
acoes['g-abrir'] = async el => {
  const a = (ui.g.lista || []).find(x => x.id === el.dataset.id); if (!a || ui.g.lendo) return;
  if (ui.g.qual === 'doc') {
    ui.g = { ...ui.g, lendo: true, erro: '' }; agendar();
    try { ui.g = { ...ui.g, lendo: false, doc: await lerDoc(a.id) }; abrir(janDoc, 'larga'); }
    catch (e) { console.warn('Google:', e?.code || e); ui.g = { ...ui.g, lendo: false, erro: erroGoogle(e, SERV.docs) }; agendar(); }
    return;
  }
  if (EH_PLANILHA_G(a.tipo)) return lerDaPlanilha(a.id);
  ui.g = { ...ui.g, lendo: true, erro: '' }; agendar();
  try { const arq = await baixarDoDrive(a), abas = await lerArquivo(arq); ui.g = { ...ui.g, lendo: false }; fechar(); recebeAbas(arq.name, abas); }
  catch (e) { console.warn('Google:', e?.code || e); ui.g = { ...ui.g, lendo: false, erro: ERRO_ARQ[e?.message] || erroGoogle(e, SERV.drive) }; agendar(); }
};
const janDoc = () => {
  const d = ui.g.doc; if (!d) return '';
  return html`<div class="jan"><header class="jt"><h2>${d.titulo}</h2><button class="btn" data-a="fechar">Fechar</button></header>
    <p class="sub">O texto do documento, para você copiar os trechos para as mensagens. Ou copie o pedido pronto e cole no seu Claude: ele monta as mensagens curtas a partir deste roteiro.</p>
    <textarea id="g-doc-txt" class="instr" rows="14" readonly>${d.texto}</textarea>
    <div class="botoes"><button class="btn pri" data-a="copiar-campo" data-de="g-doc-txt" data-ok="Texto copiado.">Copiar o texto</button><button class="btn" data-a="pedido" data-p="roteiro" data-com="doc">Pedido pronto para o Claude</button><a class="btn" href="#mensagens" data-a="fechar">Abrir Mensagens</a></div></div>`;
};
/* Os pedidos prontos para colar no Claude dela. */
const janPedido = () => {
  const t = ui.pedido, x = PEDIDOS[t]; if (!x) return '';
  return html`<div class="jan"><header class="jt"><h2>${x.nome}</h2><button class="btn" data-a="fechar">Fechar</button></header>
    <p class="sub">${x.faz} Cole numa conversa do Claude, no aplicativo ou no site.${t === 'analise' && !S.cfg.rotinas.link ? ' O pedido já leva o resumo dos últimos 30 dias, só com números.' : ''}</p>
    <textarea id="pedido-txt" class="instr" rows="14" readonly>${pedido(t, ui.pedidoCom === 'doc' ? ui.g.doc?.texto?.slice(0, 12000) : '')}</textarea>
    <div class="botoes"><button class="btn pri" data-a="copiar-campo" data-de="pedido-txt" data-ok="Pedido copiado. Cole numa conversa do Claude.">Copiar o pedido</button></div></div>`;
};
acoes.pedido = el => { ui.pedido = el.dataset.p; ui.pedidoCom = el.dataset.com || ''; abrir(janPedido, 'larga'); };
acoes['copiar-campo'] = async el => {
  const t = $(el.dataset.de); if (!t) return;
  try { await navigator.clipboard.writeText(t.value); aviso(el.dataset.ok || 'Copiado.'); }
  catch { t.focus(); t.select(); aviso('Selecionei o texto. Aperte Ctrl+C para copiar.'); }
};

function passoColunas(im) {
  const linhas = im.abas[im.aba].linhas, nCol = Math.max(0, ...linhas.slice(0, 50).map(l => l.length));
  const cols = Array.from({ length: nCol }, (_, j) => [j, im.cab ? String(linhas[0]?.[j] || `Coluna ${j + 1}`).slice(0, 40) : `Coluna ${j + 1}: ${String(linhas[0]?.[j] ?? '').slice(0, 24)}`]);
  return html`<section class="passo"><h2>2. O que é cada coluna</h2>
    <p class="sub">Arquivo: <b>${im.nome}</b>, com ${plural(linhas.length, 'linha', 'linhas')}. <button class="link" data-a="imp-trocar">Trocar de arquivo</button></p>
    ${im.abas.length > 1 ? html`<label for="imp-aba">Aba da planilha<select id="imp-aba" data-c="imp-aba">${im.abas.map((a, i) => html`<option value="${i}" ${i === im.aba ? 'selected' : ''}>${a.nome} (${plural(a.linhas.length, 'linha', 'linhas')})</option>`)}</select></label>` : ''}
    <label class="marca-c" for="imp-cab"><input id="imp-cab" type="checkbox" data-c="imp-cab" ${im.cab ? 'checked' : ''}>A primeira linha tem os títulos das colunas</label>
    ${im.cab && im.mapa.pipedrive ? html`<p class="nota pd-nota">Reconheci uma planilha exportada do Pipedrive: as colunas já foram escolhidas, e a origem ficou como Pipedrive. Confira abaixo.${im.mapa.extras?.length ? ` ${emLista(im.mapa.extras.map(([r]) => r))} ${im.mapa.extras.length === 1 ? 'vai' : 'vão'} para as observações de cada lead.` : ''}</p>` : ''}
    <div class="grade">${C.CAMPOS.map(([k, rot]) => html`<label for="imp-m-${k}">${rot}${k === 'tel' ? ' (obrigatório)' : ''}<select id="imp-m-${k}" data-c="imp-mapa" data-k="${k}"><option value="-1">Não tem</option>${opcoes(cols, im.mapa[k])}</select></label>`)}</div>
    <h3>Para todos os leads desta lista</h3>
    <div class="grade">
      <label for="imp-origem">Origem<select id="imp-origem" data-c="imp-campo" data-k="origem">${opcoes(ORIGENS.map(o => [o, o]), im.origem)}</select></label>
      <label for="imp-campanha">Campanha, se não vier na planilha<input id="imp-campanha" data-i="imp-campo" data-k="campanha" value="${im.campanha}" maxlength="80"></label>
      <label for="imp-tags">Tags, separadas por vírgula<input id="imp-tags" data-i="imp-campo" data-k="tags" value="${im.tags}" maxlength="120"></label>
      <label for="imp-numero">Número que vai atender<select id="imp-numero" data-c="imp-campo" data-k="numero"><option value="">Dividir entre os números ativos</option>${opcoes(S.numeros.map(n => [n.id, n.apelido]), im.numero)}</select></label>
      ${S.cadencias.length > 1 ? html`<label for="imp-cad">Cadência de follow-up<select id="imp-cad" data-c="imp-campo" data-k="cad">${opcoes(S.cadencias.map(c => [c.id, c.nome + (c.id === S.cfg.cadPadrao ? ' (a dos leads novos)' : '')]), im.cad || S.cfg.cadPadrao)}</select></label>` : ''}
    </div></section>`;
}
function passoPrevia(im) {
  if (!(im.mapa.tel >= 0)) return html`<section class="passo"><h2>3. Confira antes de gravar</h2><p class="erro">Escolha acima qual coluna tem o telefone.</p></section>`;
  const pv = previaAtual(), n = { ok: 0, dup: 0, erro: 0 }, ST = { ok: 'Entra', dup: 'Repetido', erro: 'Com erro' };
  for (const r of pv) n[r.st]++;
  const filtro = pv.filter(r => im.ver === 'todos' || r.st === im.ver), ver = filtro.slice(0, 60);
  return html`<section class="passo"><h2>3. Confira antes de gravar</h2>
    <ul class="partes conta"><li><b>${n.ok}</b><span>${n.ok === 1 ? 'lead novo entra' : 'leads novos entram'}</span></li><li><b>${n.dup}</b><span>${n.dup === 1 ? 'repetido fica de fora' : 'repetidos ficam de fora'}</span></li><li><b>${n.erro}</b><span>com telefone errado ${n.erro === 1 ? 'fica' : 'ficam'} de fora</span></li></ul>
    <div class="troca" role="group" aria-label="Quais linhas mostrar">${[['todos', 'Todas'], ['ok', 'Entram'], ['dup', 'Repetidos'], ['erro', 'Com erro']].map(([v, t]) => html`<button class="btn ${im.ver === v ? 'on' : ''}" data-a="imp-ver" data-v="${v}" aria-pressed="${im.ver === v}">${t}</button>`)}</div>
    <div class="tabela-cx"><table class="tabela pv"><thead><tr><th>Situação</th><th>Nome</th><th>Telefone</th><th>Empresa</th><th>Cidade</th><th>Campanha</th></tr></thead>
      <tbody>${ver.map(r => html`<tr><td><span class="st st-${r.st}">${ST[r.st]}</span>${r.msg ? html`<small>${r.msg}</small>` : ''}</td><td>${r.nome}</td><td>${r.st === 'erro' ? r.bruto || 'vazio' : C.telBonito(r.tel)}</td><td>${r.empresa}</td><td>${r.cidade}</td><td>${r.campanha || im.campanha}</td></tr>`)}</tbody></table></div>
    ${filtro.length > ver.length ? html`<p class="sub">Mostrando as primeiras ${ver.length} de ${filtro.length} linhas.</p>` : ''}
    ${n.ok > 5000 ? html`<p class="erro">São muitos leads de uma vez. Importe até 5.000 por arquivo.</p>` : ''}
    <div class="botoes"><button class="btn pri g" data-a="imp-gravar" ${n.ok && n.ok <= 5000 ? '' : 'disabled'}>Importar ${plural(n.ok, 'lead', 'leads')}</button><button class="btn" data-a="imp-trocar">Cancelar</button></div>
    <p class="sub">Os leads entram na etapa Novo. Nenhuma mensagem é enviada sozinha.</p></section>`;
}
acoes['imp-gravar'] = async () => {
  const im = ui.imp, pv = previaAtual(), ok = pv.filter(r => r.st === 'ok'), ag = agora(), id = C.novoId('i'), tags = lerTags(im.tags);
  if (!ok.length || !await confirmar({ titulo: `Importar ${plural(ok.length, 'lead', 'leads')}?`, texto: 'Eles entram na etapa Novo. Você pode desfazer a importação enquanto não tiver enviado mensagem para eles.', ok: 'Importar' })) return;
  im.andando = { feitos: 0, total: ok.length }; agendar();
  try {
    await gravar('importacoes/' + id, { em: new Date(ag).toISOString(), arquivo: im.nome, total: pv.length, ok: ok.length, dup: pv.filter(r => r.st === 'dup').length, erro: pv.filter(r => r.st === 'erro').length, origem: im.origem, campanha: im.campanha.trim() }, 'set');
    await emLotes(ok, r => gravar('leads/' + C.novoId('l'), C.paraDoc(C.novoLead({ nome: r.nome, tel: r.tel, empresa: r.empresa, segmento: r.segmento, cidade: r.cidade, campanha: r.campanha || im.campanha.trim(), notas: r.notas, origem: im.origem, tags, numeroId: im.numero || null, imp: id, ...(im.cad && S.cadencias.some(c => c.id === im.cad) ? { cad: { id: im.cad, passo: 0, inicio: null } } : {}) }, ag)), 'set'), n => { im.andando.feitos = n; if (n % 10 === 0) agendar(); });
    ui.imp = { ...novoImp(), feito: ok.length }; aviso(`${plural(ok.length, 'lead importado', 'leads importados')}.`);
  } catch (e) { ui.imp = { ...im, andando: null }; falhou(e); }
  agendar();
};
acoes['imp-desfazer'] = async el => {
  const ls = S.leads.filter(l => l.imp === el.dataset.id && !l.hist.length);
  if (!ls.length || !await confirmar({ titulo: `Apagar ${plural(ls.length, 'lead', 'leads')} desta importação?`, texto: 'Só saem os leads que ainda não receberam mensagem. Não dá para desfazer.', ok: 'Apagar', perigo: true })) return;
  try { await emLotes(ls, l => gravar('leads/' + l.id, null, 'delete')); await gravar('importacoes/' + el.dataset.id, { desfeita: true }); aviso('Importação desfeita.'); } catch (e) { falhou(e); }
};

/* ================= Configurações ================= */
const DIAS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
telas.config = () => {
  const c = S.cfg, teste = S.leads.filter(l => l.demo).length + S.numeros.filter(n => n.demo).length;
  return html`<header class="cab"><div><h1>Configurações</h1><p class="sub">Ajuste o painel ao seu jeito de trabalhar.</p></div></header>
  <div class="cfg">
    <form class="bloco" data-f="cfg-eu"><h2>Você e a agência</h2><div class="grade">
      <label for="cf-eu">Seu nome, como aparece nas mensagens<input id="cf-eu" name="eu" value="${c.eu}" maxlength="40" data-manter></label>
      <label for="cf-agencia">Nome da agência<input id="cf-agencia" name="agencia" value="${c.agencia}" maxlength="60" data-manter></label>
      <label for="cf-closers">Closers, separados por vírgula<input id="cf-closers" name="closers" value="${c.closers.join(', ')}" maxlength="200" data-manter></label>
      <label for="cf-link">Link da agenda (opcional)<input id="cf-link" name="linkAgenda" type="url" value="${c.linkAgenda}" maxlength="200" placeholder="https://" data-manter></label></div>
      <div class="botoes"><button class="btn pri">Salvar</button></div></form>

    <form class="bloco" data-f="cfg-horario"><h2>Horário de envio</h2><p class="sub">Novos contatos e follow-ups só são liberados neste horário.</p><div class="grade">
      <label for="cf-ini">Começa às<input id="cf-ini" name="ini" type="time" required value="${c.horario.ini}" data-manter></label>
      <label for="cf-fim">Termina às<input id="cf-fim" name="fim" type="time" required value="${c.horario.fim}" data-manter></label>
      <fieldset class="dias larga"><legend>Dias da semana</legend>${DIAS.map((d, i) => html`<label for="cf-d${i}" class="marca-c"><input id="cf-d${i}" type="checkbox" name="dias" value="${i}" ${c.horario.dias.includes(i) ? 'checked' : ''} data-manter>${d}</label>`)}</fieldset></div>
      <div class="botoes"><button class="btn pri">Salvar</button></div></form>

    <form class="bloco" data-f="cfg-protecao"><h2>Proteção dos números</h2><div class="grade">
      <label for="cf-i0">Pausa mínima entre envios, em segundos<input id="cf-i0" name="i0" type="number" min="10" max="900" required value="${c.intervalo[0]}" data-manter></label>
      <label for="cf-i1">Pausa máxima entre envios, em segundos<input id="cf-i1" name="i1" type="number" min="10" max="900" required value="${c.intervalo[1]}" data-manter></label>
      <label for="cf-aq0">Número novo começa com quantos envios por dia<input id="cf-aq0" name="aquecInicio" type="number" min="1" max="100" required value="${c.aquecInicio}" data-manter></label>
      <label for="cf-aq1">E sobe quantos por dia<input id="cf-aq1" name="aquecPasso" type="number" min="0" max="50" required value="${c.aquecPasso}" data-manter></label>
      <label for="cf-saida" class="larga">Palavras que significam "quero sair", uma por linha<textarea id="cf-saida" name="saida" rows="5" data-manter>${c.saida.join('\n')}</textarea></label></div>
      <p class="sub">Quando um lead escreve uma destas palavras, ele vira "Não contatar" na hora.</p>
      <div class="botoes"><button class="btn pri">Salvar</button></div></form>

    <section class="bloco"><h2>Como abrir o WhatsApp</h2>
      <fieldset class="radios"><legend class="so-leitor">Como abrir o WhatsApp</legend>
        <label for="cf-wa1" class="marca-c"><input id="cf-wa1" type="radio" name="modoWa" value="wa" data-c="cfg-wa" ${c.modoWa === 'web' ? '' : 'checked'}>Pelo link wa.me: abre o aplicativo no celular, ou o WhatsApp do computador</label>
        <label for="cf-wa2" class="marca-c"><input id="cf-wa2" type="radio" name="modoWa" value="web" data-c="cfg-wa" ${c.modoWa === 'web' ? 'checked' : ''}>Direto no WhatsApp Web, no navegador</label></fieldset>
      <p class="sub">Usa um perfil do Chrome para cada número? Escolha "Direto no WhatsApp Web" e abra o CRM também em cada perfil, com a mesma conta do Claude. Em cada um, clique em "Qual número está aqui?", no alto da tela, e escolha o número conectado no WhatsApp Web daquele perfil. A lista de hoje passa a mostrar só os leads dele, e o botão nunca abre o número errado.</p></section>

    <section class="bloco"><h2>Claude no Chrome</h2>
      <p class="sub">Em Tarefas de hoje, "Pedir ao Claude no Chrome" monta o pedido para o Claude ler as respostas novas e enviar as mensagens do dia no WhatsApp Web do perfil. O relatório dele só vira registro depois que você confere.</p>
      <fieldset class="radios"><legend>Envio pelo Claude</legend>
        <label for="cf-ia1" class="marca-c"><input id="cf-ia1" type="radio" name="envioIA" value="simulacao" data-c="cfg-envioia" ${c.envioIA === 'envio' ? '' : 'checked'}>Simulação: ele abre cada conversa com a mensagem pronta e não aperta enviar</label>
        <label for="cf-ia2" class="marca-c"><input id="cf-ia2" type="radio" name="envioIA" value="envio" data-c="cfg-envioia" ${c.envioIA === 'envio' ? 'checked' : ''}>Envio de verdade: ele aperta enviar nas mensagens que você aprovar</label></fieldset>
      <label for="cf-lote" class="curto">Mensagens por pedido, no máximo<input id="cf-lote" type="number" min="1" max="30" value="${c.loteMax}" data-c="cfg-lote"></label>
      <p class="nota av">Robô enviando no WhatsApp Web vai contra os termos do WhatsApp e pode bloquear o número. Para diminuir o risco, cada pedido respeita o limite do dia de cada número, a pausa entre envios e o horário comercial. Comece com poucos envios por dia e acompanhe a saúde dos números.</p></section>

    <form class="bloco" data-f="cfg-ia"><h2>Leitura das respostas pela IA</h2>
      <label for="cf-conf">Abaixo desta certeza, o painel pede para você conferir<select id="cf-conf" name="confMin" data-manter>${opcoes([[0.6, '60%'], [0.7, '70%'], [0.8, '80% (recomendado)'], [0.9, '90%']], c.confMin)}</select></label>
      <p class="sub">A IA só escolhe uma resposta pronta do roteiro. Ela nunca inventa preço, prazo ou promessa, e nada é enviado sem você.</p>
      <div class="botoes"><button class="btn pri">Salvar</button></div></form>

    <section class="bloco"><h2>Etapas do funil</h2><p class="sub">Os nomes das etapas e quantos dias cada lead pode ficar parado nelas antes de virar alerta. A ordem é fixa, porque as regras do painel dependem dela.</p>
      <div class="botoes"><button class="btn" data-a="funil-editar">Editar o funil</button></div></section>

    <section class="bloco"><h2>Dados e conexões</h2><p class="sub">Importar leads, ler planilhas e documentos do Google, conectar o Claude e baixar a planilha mestre ficam todos juntos numa tela só.</p>
      <div class="botoes"><a class="btn" href="#importar">Abrir Dados e conexões</a></div></section>

    ${teste ? html`<section class="bloco"><h2>Dados de teste</h2><p class="sub">O painel veio com leads e números de mentira, para você conhecer as telas. Apague quando for começar de verdade.</p>
      <div class="botoes"><button class="btn per" data-a="apagar-teste">Apagar os dados de teste</button></div></section>` : ''}
  </div>`;
};
const salvaCfg = (m, msg = 'Configurações salvas.') => salvarCfg(m).then(() => aviso(msg), falhou);
envios['cfg-eu'] = (f, d) => {
  const link = String(d.get('linkAgenda') || '').trim();
  if (link && !/^https:\/\/\S+$/.test(link)) return aviso('O link da agenda precisa começar com https://');
  salvaCfg({ demo: false, eu: String(d.get('eu') || '').trim(), agencia: String(d.get('agencia') || '').trim(), closers: String(d.get('closers') || '').split(',').map(x => x.trim()).filter(Boolean).slice(0, 12), linkAgenda: link });
};
envios['cfg-horario'] = (f, d) => {
  const ini = d.get('ini'), fim = d.get('fim'), dias = d.getAll('dias').map(Number);
  if (!(ini < fim)) return aviso('O horário de começo precisa ser antes do horário de término.');
  if (!dias.length) return aviso('Escolha pelo menos um dia da semana.');
  salvaCfg({ horario: { ini, fim, dias } });
};
envios['cfg-protecao'] = (f, d) => {
  const n = k => Math.round(Number(d.get(k))), i0 = n('i0'), i1 = n('i1'), saida = [...new Set(String(d.get('saida') || '').split(/[\n,]/).map(x => x.trim().toLowerCase()).filter(Boolean))].slice(0, 40);
  if (!(i0 >= 10 && i1 >= i0 && i1 <= 900)) return aviso('A pausa vai de 10 a 900 segundos, e a máxima não pode ser menor que a mínima.');
  if (!saida.length) return aviso('Deixe pelo menos uma palavra de saída.');
  salvaCfg({ intervalo: [i0, i1], aquecInicio: Math.min(100, Math.max(1, n('aquecInicio') || 10)), aquecPasso: Math.min(50, Math.max(0, n('aquecPasso') || 0)), saida });
};
mudancas['cfg-wa'] = el => salvaCfg({ modoWa: el.value === 'web' ? 'web' : 'wa' });
mudancas['cfg-envioia'] = async el => {
  if (el.value !== 'envio') return salvaCfg({ envioIA: 'simulacao' }, 'Pronto: o Claude volta a só simular, sem enviar.');
  const ok = await confirmar({ titulo: 'Ligar o envio de verdade pelo Claude?', texto: 'O Claude vai apertar enviar no WhatsApp Web nas mensagens que você aprovar em "Pedir ao Claude no Chrome". Isso vai contra os termos do WhatsApp e pode bloquear o número. Faça antes uma simulação e comece com poucos envios por dia.', ok: 'Ligar o envio', perigo: true });
  if (ok) salvaCfg({ envioIA: 'envio' }, 'Envio de verdade ligado. Cada pedido ainda precisa da sua aprovação.'); else agendar();
};
mudancas['cfg-lote'] = el => { const n = Math.round(Number(el.value)); if (!(n >= 1 && n <= 30)) { el.value = S.cfg.loteMax; return aviso('Use um número de 1 a 30.'); } salvaCfg({ loteMax: n }); };
envios['cfg-ia'] = (f, d) => salvaCfg({ confMin: Math.min(0.95, Math.max(0.5, Number(d.get('confMin')) || 0.8)) });
envios['cfg-etapas'] = (f, d) => salvaCfg({ etapas: C.CFG.etapas.map(e => ({ id: e.id, nome: String(d.get(e.id) || '').trim().slice(0, 30) || e.nome })) }, 'Nomes das etapas salvos.');
acoes.planilha = async el => {
  if (!amb.downloads) return aviso('Aqui não dá para baixar arquivos. Abra o painel pelo Claude no computador.');
  el.disabled = true;
  try { const nome = `crm-pre-vendas-${C.spDia(agora())}.xlsx`; await amb.downloads.save({ filename: nome, data: await gravarXlsx(C.abas(S)) }); aviso(`Planilha pronta: ${nome}`); }
  catch (e) { console.error(e); if (e?.code !== 'declined') aviso('Não consegui baixar a planilha. Tente de novo.'); }
  el.disabled = false;
};
acoes['apagar-teste'] = async () => {
  const docs = [...S.calls.filter(x => x.demo).map(x => 'calls/' + x.id), ...S.leads.filter(x => x.demo).map(x => 'leads/' + x.id), ...S.numeros.filter(x => x.demo).map(x => 'numeros/' + x.id), ...S.execucoes.filter(x => x.demo).map(x => 'execucoes/' + x.id)];
  if (!docs.length || !await confirmar({ titulo: 'Apagar os dados de teste?', texto: `Saem ${plural(S.leads.filter(x => x.demo).length, 'lead', 'leads')}${S.execucoes.some(x => x.demo) ? ', ' : ' e '}${plural(S.numeros.filter(x => x.demo).length, 'número', 'números')}${S.execucoes.some(x => x.demo) ? ' e as execuções de exemplo das rotinas' : ''}, tudo de mentira. As mensagens prontas e as suas configurações ficam. Não dá para desfazer.`, ok: 'Apagar os dados de teste', perigo: true })) return;
  try {
    await emLotes(docs, p => gravar(p, null, 'delete'));
    if (S.cfg.demo) {                                                                          // os nomes e o valor de exemplo saem junto
      const k = S.cfg.comissao, exemplo = k.porCall === 50 && !k.porVenda && k.meta === 12;
      await salvarCfg({ demo: false, eu: '', agencia: '', closers: [], ...(exemplo ? { comissao: { porCall: 0, porVenda: 0, meta: 0 } } : {}) });
    }
    aviso('Dados de teste apagados. Agora preencha o seu nome e o da agência, logo acima.', { tempo: 9000 });
  } catch (e) { falhou(e); }
};
