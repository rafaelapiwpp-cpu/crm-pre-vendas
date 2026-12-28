/* Liga tudo: telas, dados e o endereço (#inicio, #hoje, #funil…). */
import { ui, telas, ligar, rota, agendar, desenhar } from './base.js';
import './envio.js';
import './ficha.js';
import './telas.js';
import './graficos.js';
import './inicio.js';
import './comissao.js';
import './mensagens.js';
import './respostas.js';
import './relatorios.js';
import './rotinas.js';
import './chrome.js';

/* Se o painel for atualizado com ela no meio do trabalho, os rascunhos e os filtros voltam como estavam. */
const hot = window.claude?.hot;
hot?.snapshot?.(() => ({ rasc: ui.rasc, fil: ui.fil, modoFunil: ui.modoFunil, focoK: ui.focoK, saidas: ui.saidas, msgAba: ui.msgAba, cxFiltro: ui.cxFiltro, escolha: ui.escolha, relPer: ui.relPer, hojeFiltro: ui.hojeFiltro, comMes: ui.comMes, iniMsg: ui.iniMsg, iniNum: ui.iniNum }));

function comecar(antes = {}) {
  if (antes && typeof antes === 'object') {
    Object.assign(ui.rasc, antes.rasc || {}); Object.assign(ui.fil, antes.fil || {});
    if (antes.modoFunil === 'lista') ui.modoFunil = 'lista';
    ui.focoK = antes.focoK || null; ui.saidas = !!antes.saidas;
    if (['modelos', 'cadencias', 'roteiro'].includes(antes.msgAba)) ui.msgAba = antes.msgAba;
    if (['pend', 'voce', 'feitas'].includes(antes.cxFiltro)) ui.cxFiltro = antes.cxFiltro;
    Object.assign(ui.escolha, antes.escolha || {});
    if (['7', '30', 'mes', 'mespassado', 'tudo'].includes(antes.relPer)) ui.relPer = antes.relPer;
    if (['todos', 'resposta', 'call', 'followup', 'novo'].includes(antes.hojeFiltro)) ui.hojeFiltro = antes.hojeFiltro;
    if (/^\d{4}-\d\d$/.test(antes.comMes || '')) ui.comMes = antes.comMes;
    for (const k of ['iniMsg', 'iniNum']) if (['resp', 'call'].includes(antes[k])) ui[k] = antes[k];
  }
  const t = location.hash.slice(1);
  if (telas[t]) ui.tela = t;
  addEventListener('hashchange', rota);
  desenhar();
  ligar().catch(e => { console.error(e); });
  setInterval(agendar, 30000);          // a fila muda com a hora: follow-ups vencem, o horário comercial abre e fecha
}
hot?.ready ? hot.ready(comecar) : comecar(hot?.data ?? {});
