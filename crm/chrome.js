/* Claude no Chrome: o pedido pronto para o Claude ler as respostas novas e enviar as mensagens do dia no WhatsApp Web
   deste perfil do Chrome, e a conferência do relatório que ele devolve. Nada vira registro sem ela conferir. */
import { C, S, ui, F, html, chip, perfil, lead, agora, acoes, entradas, abrir, confirmar, aviso, gravar, salvarLead, falhou, plural, $ } from './base.js';
import { sugestao, trava, registrarResposta } from './envio.js';

ui.cc = { aba: 'ler', txt: '', rel: null, mostrar: '', ultimo: '' };
const ABAS = [['ler', 'Ler as respostas'], ['enviar', 'Enviar as mensagens'], ['colar', 'Colar o relatório']];
const TIPO = { resposta: 'Responder', call: 'Aviso de call', followup: 'Follow-up', novo: 'Novo contato' };
const numDaqui = () => perfil() || (S.numeros.length === 1 ? S.numeros[0] : null);
const quem = l => l.nome || C.telBonito(l.tel);
const quando = t => C.spDia(t) === C.spDia(agora()) ? 'às ' + C.spHora(t) : C.diaHora(t);
const aberto = lt => lt.modo === 'envio' && !lt.cancelado && Date.parse(lt.criado) >= agora() - C.LOTE_HORAS * C.HORA && lt.itens?.some(i => !i.feito && !i.nao);

/* O que pode ir para o Claude agora: a fila de hoje deste número, com mensagem pronta, dentro do limite do dia. */
function candidatos(num) {
  const u = F().uso[num.id], vai = [], fora = [], leads = new Set();
  let resta = u?.resta ?? 0;
  for (const item of F().todos.filter(i => i.num === num.id)) {
    const k = C.chaveItem(item), sug = sugestao(item), txt = String(ui.rasc[k] ?? sug.txt ?? '').trim();
    if (vai.length >= S.cfg.loteMax) { fora.push([item, 'fica para o próximo pedido']); continue; }
    if (leads.has(item.lead.id)) { fora.push([item, 'uma mensagem por lead em cada pedido']); continue; }
    if (sug.precisa && !(k in ui.rasc)) { fora.push([item, 'precisa de você: não há resposta pronta']); continue; }
    const tr = trava(item, txt);
    if (tr && !tr.espera) { fora.push([item, tr.lote ? 'já está com o Claude' : tr.txt]); continue; }
    if (C.iniciaConversa(item)) { if (resta <= 0) { fora.push([item, 'passa do limite de hoje do número']); continue; } resta--; }
    leads.add(item.lead.id); vai.push({ item, k, sug, txt });
  }
  return { vai, fora };
}
async function criarLote(num) {
  const { vai } = candidatos(num);
  if (!vai.length) return null;
  const usados = new Set((S.lotes || []).flatMap(l => (l.itens || []).map(i => i.cod)));
  const itens = vai.map(({ item, k, sug, txt }) => {
    const cod = C.codigoNovo(usados), l = item.lead; usados.add(cod);
    return { cod, chave: k, leadId: l.id, nome: l.nome || '', tel: l.tel, tipo: item.tipo, txt, ...(sug.mod ? { mod: sug.mod, v: sug.v || 0, edit: txt !== String(sug.txt || '').trim() } : {}) };
  });
  const id = C.novoId('lt'), lote = { num: num.id, modo: S.cfg.envioIA, criado: new Date(agora()).toISOString(), itens };
  await gravar('lotes/' + id, lote, 'set');
  return { id, ...lote };
}

const janCC = () => {
  const num = numDaqui(), a = ui.cc.aba;
  return html`<div class="jan cc"><header class="jt"><h2>Pedir ao Claude no Chrome</h2><button class="btn" data-a="fechar">Fechar</button></header>
    <p class="sub">O Claude trabalha no WhatsApp Web deste perfil do Chrome. Copie o pedido, cole no painel do Claude dentro deste perfil e, no fim, cole aqui o relatório que ele devolver. Nada é gravado sem você conferir.</p>
    ${!num && S.numeros.length > 1 ? html`<p class="nota av">Antes, diga qual número está conectado no WhatsApp deste perfil do Chrome. <button class="link" data-a="perfil">Escolher o número</button></p>` : ''}
    <div class="troca" role="group" aria-label="O que pedir ao Claude">${ABAS.map(([k, t]) => html`<button class="btn ${a === k ? 'on' : ''}" data-a="cc-aba" data-v="${k}" aria-pressed="${a === k}">${t}</button>`)}</div>
    ${ui.cc.mostrar ? html`<div class="cc-p"><p class="nota av">Não consegui copiar sozinho. Selecionei o pedido abaixo: aperte Ctrl+C para copiar.</p><textarea id="cc-pedido" rows="8" readonly>${ui.cc.mostrar}</textarea></div>` : ''}
    ${a === 'ler' ? abaLer(num) : a === 'enviar' ? abaEnviar(num) : abaColar()}</div>`;
};
function abaLer(num) {
  const ls = C.leadsParaLer(S, num?.id);
  return html`<section class="cc-p"><p>O Claude abre só as conversas ${num ? html`do ${chip(num.id)}` : 'deste perfil'} com ${plural(ls.length, 'lead em andamento', 'leads em andamento')}, copia o que chegou de novo e não envia nada.</p>
    ${ls.length ? html`<div class="botoes"><button class="btn pri" data-a="cc-copiar" data-t="ler">Copiar o pedido de leitura</button></div>
      <details class="cc-ver"><summary>Ver o pedido</summary><pre>${C.pedidoLer(S, num, agora())}</pre></details>`
      : html`<p class="sub">Ainda não há conversas em andamento${num ? ` no ${num.apelido}` : ''}.</p>`}</section>`;
}
function abaEnviar(num) {
  if (!num) return html`<section class="cc-p"><p class="sub">Para enviar, escolha primeiro o número deste perfil do Chrome.</p></section>`;
  const real = S.cfg.envioIA === 'envio', { vai, fora } = candidatos(num), lt = (S.lotes || []).find(x => x.num === num.id && aberto(x));
  return html`<section class="cc-p">
    <p class="nota ${real ? 'av' : ''}">${real ? html`<b>Envio de verdade ligado.</b> O Claude aperta enviar, espera de ${S.cfg.intervalo[0]} a ${S.cfg.intervalo[1]} segundos entre um envio e outro e para às ${S.cfg.horario.fim}.`
      : html`<b>Simulação.</b> O Claude abre cada conversa com a mensagem pronta e não aperta enviar. O envio de verdade se liga em <a href="#config" data-a="fechar">Configurações</a>.`}</p>
    ${lt ? html`<p class="nota">Há um pedido em aberto desde ${C.spHora(lt.criado)}, com ${plural(lt.itens.filter(i => !i.feito && !i.nao).length, 'mensagem reservada', 'mensagens reservadas')} para o Claude. Quando ele devolver o relatório, cole na aba "Colar o relatório". <button class="link" data-a="cc-liberar" data-id="${lt.id}">Liberar o pedido</button></p>
      <details class="cc-ver"><summary>Ver o pedido em aberto</summary><pre>${C.pedidoEnviar(S, num, lt, agora())}</pre></details>` : ''}
    ${vai.length ? html`<h3>${plural(vai.length, 'mensagem pronta', 'mensagens prontas')} do ${chip(num.id)}</h3>
      <ul class="cc-lista">${vai.map(({ item, sug }) => html`<li><span class="quem"><b>${quem(item.lead)}</b><small>${C.telBonito(item.lead.tel)}</small></span><span class="oque">${TIPO[item.tipo] || 'Mensagem'}${sug.nomeMod ? ` · ${sug.nomeMod}${sug.nVar > 1 ? ` (${C.LETRA(sug.v)})` : ''}` : ''}</span></li>`)}</ul>
      <div class="botoes"><button class="btn pri" data-a="cc-copiar" data-t="enviar">${real ? `Aprovar e copiar o pedido (${vai.length})` : `Copiar o pedido de simulação (${vai.length})`}</button></div>`
      : html`<p class="sub">Nenhuma mensagem pronta para o Claude agora.</p>`}
    ${fora.length ? html`<details class="cc-ver"><summary>${plural(fora.length, 'mensagem ficou', 'mensagens ficaram')} de fora deste pedido</summary><ul class="cc-fora">${fora.map(([item, motivo]) => html`<li><b>${quem(item.lead)}</b>: ${motivo}</li>`)}</ul></details>` : ''}
  </section>`;
}
const EST_R = { ok: ['Entra', 'ok'], ja: ['Já estava', 'n'], fora: ['Fora do CRM', 'n'], erro: ['Com erro', 'x'] };
const EST_E = { ok: ['Registrar envio', 'ok'], ja: ['Já registrado', 'n'], nao: ['Não enviada', 'a'], sim: ['Simulação', 'n'], erro: ['Com erro', 'x'] };
const contaR = r => ({ r: r.respostas.filter(x => x.est === 'ok').length, e: r.envios.filter(x => x.est === 'ok').length, n: r.envios.filter(x => x.est === 'nao').length, s: r.envios.filter(x => x.est === 'sim').length });
function abaColar() {
  return html`<section class="cc-p">${ui.cc.ultimo ? html`<details class="cc-ver"><summary>Ver o pedido copiado</summary><pre>${ui.cc.ultimo}</pre></details>` : ''}<label for="cc-txt">Relatório do Claude<textarea id="cc-txt" rows="8" data-i="cc-txt" data-manter placeholder="Código: ...&#10;Enviada: 28/12 14:35&#10;---&#10;Telefone: +55 00 90000-0000&#10;Recebida: 28/12 14:32&#10;Mensagem: ...&#10;---">${ui.cc.txt}</textarea></label>
    <div class="botoes"><button class="btn" data-a="cc-conferir">Conferir</button></div>
    <div id="cc-conf">${ui.cc.rel ? conferencia(ui.cc.rel) : ''}</div></section>`;
}
function conferencia(r) {
  if (!r.respostas.length && !r.envios.length) return html`<p class="nota av">Não achei nenhum bloco no formato do pedido. Confira se o texto tem as linhas "Código:", "Telefone:" e "Mensagem:", e os blocos separados por ---.</p>`;
  const n = contaR(r);
  return html`<ul class="conta"><li><b>${n.r}</b><span>${n.r === 1 ? 'resposta entra' : 'respostas entram'}</span></li><li><b>${n.e}</b><span>${n.e === 1 ? 'envio para registrar' : 'envios para registrar'}</span></li>${n.s ? html`<li><b>${n.s}</b><span>na simulação</span></li>` : ''}${n.n ? html`<li><b>${n.n}</b><span>${n.n === 1 ? 'não enviada' : 'não enviadas'}</span></li>` : ''}</ul>
    ${n.s && !n.e ? html`<p class="nota">Simulação conferida: nada foi enviado e nada é gravado.</p>` : ''}
    <ul class="cc-lista">${r.envios.map(e => html`<li><span class="quem"><b>${e.nome || 'Código ' + e.cod}</b><small>código ${e.cod}${e.est === 'ok' ? ` · enviada ${quando(e.em)}` : ''}</small></span><span class="oque">${e.motivo || ''}</span><span class="dir"><span class="cx-tag ${EST_E[e.est][1]}">${EST_E[e.est][0]}</span></span></li>`)}${r.respostas.map(x => html`<li><span class="quem"><b>${x.nome || C.telBonito(x.tel)}</b><small>${x.est !== 'ok' ? x.motivo : x.em ? 'recebida ' + quando(x.em) : 'sem hora: fica com a hora de agora'}</small></span><span class="oque"><q>${x.txt.slice(0, 140)}</q></span><span class="dir"><span class="cx-tag ${EST_R[x.est][1]}">${EST_R[x.est][0]}</span></span></li>`)}</ul>
    <div class="botoes fim"><button class="btn pri" data-a="cc-gravar" ${n.r + n.e + n.n ? '' : 'disabled'}>${rotuloGravar(n)}</button></div>`;
}
const rotuloGravar = n => n.r + n.e + n.n ? 'Registrar ' + [n.r && plural(n.r, 'resposta', 'respostas'), n.e && plural(n.e, 'envio', 'envios'), n.n && plural(n.n, 'não enviada', 'não enviadas')].filter(Boolean).join(', ') : 'Nada para registrar';

acoes.cc = el => { if (el.dataset.aba) ui.cc.aba = el.dataset.aba; ui.cc.mostrar = ''; abrir(janCC); };
acoes['cc-aba'] = el => { ui.cc.aba = el.dataset.v; ui.cc.mostrar = ''; abrir(janCC); };
entradas['cc-txt'] = el => { ui.cc.txt = el.value; if (ui.cc.rel) { ui.cc.rel = null; const c = $('cc-conf'); if (c) c.innerHTML = ''; } };
acoes['cc-conferir'] = () => {
  ui.cc.txt = $('cc-txt').value;
  if (!ui.cc.txt.trim()) { $('cc-txt').focus(); return aviso('Cole primeiro o relatório do Claude.'); }
  ui.cc.rel = C.lerRelatorio(S, ui.cc.txt, agora()); abrir(janCC);
};
acoes['cc-copiar'] = async el => {
  const num = numDaqui(), enviar = el.dataset.t === 'enviar';
  let txt;
  if (!enviar) txt = C.pedidoLer(S, num, agora());
  else {
    if (!num) return;
    const n = candidatos(num).vai.length;
    if (S.cfg.envioIA === 'envio' && !await confirmar({ titulo: 'Aprovar o envio pelo Claude?', texto: `O Claude vai apertar enviar em ${plural(n, 'conversa', 'conversas')} do ${num.apelido}, com as mensagens desta lista. Elas ficam reservadas para ele: ninguém envia de novo pelo painel até o relatório voltar.`, ok: 'Aprovar e copiar' })) return;
    el.disabled = true;
    let lote;
    try { lote = await criarLote(num); } catch (e) { el.disabled = false; return falhou(e); }
    if (!lote) { el.disabled = false; return aviso('Nenhuma mensagem pronta agora.'); }
    txt = C.pedidoEnviar(S, num, lote, agora());
  }
  ui.cc.ultimo = txt;
  let copiou = true;
  try { await navigator.clipboard.writeText(txt); } catch { copiou = false; }
  ui.cc.mostrar = copiou ? '' : txt;
  if (enviar) ui.cc.aba = 'colar';
  abrir(janCC);
  if (copiou) aviso('Pedido copiado. Cole no painel do Claude dentro deste perfil do Chrome.', { tempo: 7000 });
  else { const t = $('cc-pedido'); t?.focus(); t?.select(); }
};
acoes['cc-liberar'] = async el => {
  if (!await confirmar({ titulo: 'Liberar o pedido do Claude?', texto: 'As mensagens reservadas voltam para a lista de hoje. Só libere se o Claude não enviou, ou depois de colar o relatório dele.', ok: 'Liberar' })) return;
  try { await gravar('lotes/' + el.dataset.id, { cancelado: new Date(agora()).toISOString() }); aviso('Pedido liberado.'); abrir(janCC); } catch (e) { falhou(e); }
};
/* Espera o lead voltar do banco com a gravação anterior, antes de gravar de novo nele. */
async function fresco(id, n) { for (let i = 0; i < 30 && (lead(id)?.hist.length || 0) < n; i++) await new Promise(r => setTimeout(r, 100)); return lead(id); }
acoes['cc-gravar'] = async el => {
  const r = ui.cc.rel; if (!r) return;
  const n = contaR(r);
  if (!n.r && !n.e && !n.n) return;
  if (!await confirmar({ titulo: rotuloGravar(n) + '?', texto: 'Confira a lista antes. Cada resposta entra na conversa do lead e a IA lê de novo. Cada envio entra no histórico como enviado pelo Claude.', ok: 'Registrar' })) return;
  el.disabled = true;
  const ag = agora(), marcas = new Map(), tamanho = {};
  let feitos = 0;
  for (const e of r.envios) {
    if (e.est === 'nao') { (marcas.get(e.loteId) || marcas.set(e.loteId, new Map()).get(e.loteId)).set(e.cod, { nao: e.motivo.slice(0, 160) }); continue; }
    if (e.est !== 'ok') continue;
    const lt = S.lotes.find(x => x.id === e.loteId), l = await fresco(e.leadId, tamanho[e.leadId] || 0);
    if (!lt || !l) continue;
    const item = F().todos.find(i => C.chaveItem(i) === e.it.chave) || { tipo: 'avulsa', lead: l, num: lt.num }, em = Math.min(Math.max(e.em, Date.parse(lt.criado)), ag);
    try {
      await salvarLead(l, C.enviado(S, item, { txt: e.it.txt, ...(e.it.mod ? { mod: e.it.mod, v: e.it.v || 0, edit: !!e.it.edit } : {}) }, em, 'ia'));
      if (item.call) await gravar('calls/' + item.call.id, { msgs: item.call.msgs.map((m, i) => i === item.idx ? { ...m, ok: true } : m) });
    } catch (err) { falhou(err); continue; }
    tamanho[e.leadId] = l.hist.length + 1; feitos++;
    (marcas.get(e.loteId) || marcas.set(e.loteId, new Map()).get(e.loteId)).set(e.cod, { feito: new Date(em).toISOString() });
  }
  for (const [id, m] of marcas) { const lt = S.lotes.find(x => x.id === id); if (lt) await gravar('lotes/' + id, { itens: lt.itens.map(i => m.has(i.cod) ? { ...i, ...m.get(i.cod) } : i) }).catch(falhou); }
  let resp = 0;
  for (const x of r.respostas) {
    if (x.est !== 'ok') continue;
    const l = await fresco(x.leadId, tamanho[x.leadId] || 0), ult = l?.hist.at(-1)?.t;
    if (!l) continue;
    if (await registrarResposta(x.leadId, x.txt, { em: x.em && (!ult || x.em > Date.parse(ult)) ? Math.min(x.em, ag) : ag, por: 'claude-chrome', quieto: true })) { resp++; tamanho[x.leadId] = l.hist.length + 1; }
  }
  ui.cc = { ...ui.cc, txt: '', rel: null, ultimo: '' };
  abrir(janCC);
  aviso(`Registrado: ${[resp && plural(resp, 'resposta', 'respostas'), feitos && plural(feitos, 'envio', 'envios'), n.n && plural(n.n, 'não enviada', 'não enviadas')].filter(Boolean).join(', ') || 'nada'}.${resp ? ' A IA está lendo as respostas em Conversas.' : ''}`, { tempo: 8000 });
};
