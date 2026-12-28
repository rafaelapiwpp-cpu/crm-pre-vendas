/* Conversas: caixa de entrada com a lista à esquerda e, à direita, a conversa, a leitura da IA e a resposta pronta. */
import { C, S, ui, amb, R, html, guia, ICO, chip, etapaTag, tempTag, sinal, nomeEtapa, lead, agora, dataHora, ha, avatar, telas, acoes, salvarLead, aviso, falhou, agendar } from './base.js';
import { blocoEnvio, blocoIntencao, balao, itemDe, releer } from './envio.js';

const FILTROS = [['pend', 'Para responder'], ['voce', 'Precisam de você'], ['feitas', 'Respondidas em 7 dias']];
const quem = l => l.nome || C.telBonito(l.tel);
const estreita = () => matchMedia('(max-width: 1180px)').matches;
/* As últimas mensagens seguidas do lead (até 3), desde a última vez que alguém da agência escreveu. */
const ultimasIn = l => { const r = []; for (let i = l.hist.length - 1; i >= 0 && l.hist[i].dir === 'in' && r.length < 3; i--) r.unshift(l.hist[i]); return r.length ? r : l.hist.filter(h => h.dir === 'in').slice(-1); };
const POR = { palavras: ', lida só por palavras', rotina: ', lida pela rotina', ela: ', escolhida por você' };
/* A leitura da IA em uma linha, para a lista. */
function leituraCurta(l) {
  if (amb.pensando[l.id]) return html`<span class="cx-tag">A IA está lendo…</span>`;
  if (!l.pend) return '';
  const it = S.intencoes.find(i => i.id === l.ia?.intencao);
  if (l.ia?.intencao === 'sair') return html`<span class="cx-tag x">Parece um pedido para sair</span>`;
  if (!it) return html`<span class="cx-tag x">Precisa de você${l.ia?.rascunho ? ' · rascunho da IA' : ''}</span>`;
  const voce = C.precisaVoce(S, l);
  return html`<span class="cx-tag ${voce ? 'a' : ''}">${it.nome}${l.ia.por === 'ela' ? '' : ` · ${Math.round(l.ia.conf * 100)}%`}${POR[l.ia.por] || ''}${voce ? ' · precisa de você' : ''}</span>`;
}

telas.respostas = () => {
  if (!S.leads.length) return html`<header class="cab"><div><h1>Conversas</h1><p class="sub">Tudo o que os leads escreverem, já lido pela IA, com a resposta pronta do roteiro.</p></div></header>
    ${guia({ icone: ICO.conversa, titulo: 'As respostas dos leads aparecem aqui', texto: 'Quando um lead responder no WhatsApp, a conversa entra nesta tela. A IA do seu Claude lê a resposta e deixa pronta a mensagem certa do roteiro. Nada é enviado sem você.',
      passos: ['Traga os leads e mande o 1º contato pela lista de Tarefas de hoje.', 'Chegou resposta? Use o botão "Chegou resposta", no alto da tela, e cole o que o lead escreveu.', 'Muitas respostas de uma vez? Em cada perfil do Chrome, peça ao Claude no Chrome para ler o WhatsApp Web e trazer as respostas para cá.'],
      botoes: html`<a class="btn pri" href="#importar">Trazer os leads</a><button class="btn" data-a="ir-sec" data-t="importar" data-s="dc-claude">Conectar o Claude no Chrome</button>` })}`;
  const pend = R(), voce = pend.filter(l => C.precisaVoce(S, l)), corte = agora() - 7 * C.DIA;
  const feitas = S.leads.filter(l => !l.pend && l.ultIn && Date.parse(l.ultIn) >= corte).sort((a, b) => a.ultIn < b.ultIn ? 1 : -1);
  const voltou = S.leads.filter(l => l.pend && l.naoContatar), n = { pend: pend.length, voce: voce.length, feitas: feitas.length };
  const f = ui.cxFiltro, lista = f === 'voce' ? voce : f === 'feitas' ? feitas : pend;
  let sel = lista.find(l => l.id === ui.cxAberto);
  if (!sel && !estreita()) sel = lista[0];
  if (!sel) ui.cxAberto = null;
  return html`<header class="cab"><div><h1>Conversas</h1><p class="sub">Tudo o que os leads escreveram, já lido pela IA, com a resposta pronta do roteiro. Nada é enviado sem você.</p></div>
    ${S.numeros.length ? html`<div class="botoes so-pc"><button class="btn" data-a="cc" data-aba="ler">Trazer respostas do WhatsApp</button></div>` : ''}</header>
    <div class="abas-num" role="group" aria-label="Quais conversas mostrar">${FILTROS.map(([k, t]) => html`<button class="${f === k ? 'on' : ''}" data-a="cx-filtro" data-v="${k}" aria-pressed="${f === k}"><b>${n[k]}</b><span>${t}</span></button>`)}</div>
    ${voltou.length ? html`<ul class="avisos">${voltou.map(l => html`<li>${sinal('critico')}<span><b>${quem(l)}</b> pediu para sair e escreveu de novo: <q>${(ultimasIn(l).at(-1)?.txt || '').slice(0, 160)}</q>. Nada é enviado a esta pessoa.
      <button class="link" data-a="ficha" data-id="${l.id}">Ver a ficha</button> · <button class="link" data-a="cx-lida" data-id="${l.id}">Marcar como lida</button></span></li>`)}</ul>` : ''}
    ${lista.length ? html`<div class="caixa-in">
        <ul class="cx" aria-label="${FILTROS.find(x => x[0] === f)[1]}" data-rol="cx">${lista.map(l => linha(l, l === sel))}</ul>
        <section class="cx-conv ${sel && estreita() ? 'aberta' : ''}" aria-label="${sel ? 'Conversa com ' + quem(sel) : 'Conversa'}">${sel ? conversaDe(sel, f) : ''}</section></div>`
      : html`<section class="vazio"><h2>${f === 'feitas' ? 'Nada respondido nos últimos 7 dias' : f === 'voce' ? 'Nada precisa de você agora' : 'Nenhuma resposta esperando'}</h2>
        <p class="sub">${f === 'feitas' ? 'As conversas respondidas aparecem aqui por 7 dias.' : f === 'voce' ? 'A IA achou resposta pronta para todas as conversas.' : 'Quando um lead escrever no WhatsApp, cole a mensagem em "Chegou resposta", ou peça ao Claude no Chrome para trazer as respostas novas.'}</p>
        ${f === 'pend' ? html`<div class="botoes"><button class="btn pri" data-a="chegou">Chegou resposta</button>${S.numeros.length ? html`<button class="btn so-pc" data-a="cc" data-aba="ler">Pedir ao Claude no Chrome</button>` : ''}</div>` : ''}</section>`}`;
};
function linha(l, sel) {
  const u = l.pend ? ultimasIn(l).at(-1) : l.hist.at(-1);
  return html`<li class="cx-i ${sel ? 'aberto' : ''}"><button class="cx-b" data-a="cx-abrir" data-id="${l.id}" ${sel ? html`aria-current="true"` : ''}>${avatar(l)}
    <span class="cx-nome"><b>${quem(l)}</b><small>${l.empresa}</small></span><span class="quando">${l.ultIn ? ha(l.ultIn) : ''}</span>
    <span class="cx-prev">${u ? html`${u.dir === 'out' ? 'Você: ' : ''}${u.txt}` : ''}</span>
    <span class="cx-pe">${leituraCurta(l)}${chip(l.numeroId)}</span></button></li>`;
}
function conversaDe(l, f) {
  const it = S.intencoes.find(i => i.id === l.ia?.intencao && i.id !== 'sair'), ult = l.hist.findLast(h => h.dir === 'in'), resp = ult && l.hist.find(h => h.dir === 'out' && h.t > ult.t);
  return html`<button class="btn min painel-volta" data-a="cx-fechar">‹ Voltar para as conversas</button>
    <header class="cx-ch">${avatar(l, 'g')}<div><h2>${quem(l)}</h2><p class="sub">${[l.empresa, l.segmento, l.cidade].filter(Boolean).join(' · ') || C.telBonito(l.tel)}</p><p class="tags">${etapaTag(l.etapa)}${tempTag(l.temperatura)}${chip(l.numeroId)}</p></div>
      <button class="btn min" data-a="ficha" data-id="${l.id}">Ver a ficha</button></header>
    <ol class="tl">${l.hist.slice(-14).map(balao)}</ol>
    ${l.pend ? html`${blocoIntencao(l)}${blocoEnvio(itemDe(l))}
      ${l.ia?.por === 'palavras' && amb.sample && !amb.iaOff ? html`<div class="botoes"><button class="btn" data-a="cx-releer" data-id="${l.id}">Pedir para a IA ler</button></div>` : ''}`
    : html`<p class="ctx">${resp ? `Você respondeu ${dataHora(resp.t)}${it ? ` com a resposta pronta de ${it.nome}` : ''}.` : l.naoContatar ? 'Não contatar: nada foi enviado.' : C.FORA.has(l.etapa) ? `Encerrado como ${nomeEtapa(l.etapa)}, sem resposta enviada.` : 'Marcada como lida, sem resposta enviada.'}</p>`}`;
}
acoes['cx-filtro'] = el => { ui.cxFiltro = el.dataset.v; ui.cxAberto = null; agendar(); };
acoes['cx-abrir'] = el => { ui.cxAberto = el.dataset.id || null; agendar(); requestAnimationFrame(() => { const t = document.querySelector('.cx-conv .tl'); if (t) t.scrollTop = t.scrollHeight; }); };
acoes['cx-fechar'] = () => { ui.cxAberto = null; agendar(); };
acoes['cx-lida'] = el => { const l = lead(el.dataset.id); if (l) salvarLead(l, { pend: false }).then(() => aviso('Marcada como lida.'), falhou); };
acoes['cx-releer'] = async el => { el.disabled = true; try { await releer(el.dataset.id); } catch (e) { falhou(e); } agendar(); };
