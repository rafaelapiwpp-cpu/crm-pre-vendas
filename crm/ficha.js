/* A ficha do lead: tudo sobre uma pessoa numa janela só. Também: mudar de etapa, calls, novo lead e "chegou resposta". */
import { C, S, ui, amb, F, html, chip, avatar, opcoes, lead, nomeEtapa, agora, dataHora, ha, acoes, entradas, mudancas, envios, abrir, fechar, confirmar, aviso, gravar, salvarLead, falhou, agendar, $ } from './base.js';
import { blocoEnvio, blocoIntencao, balao, itemDe, registrarResposta, sugestao, IA_FORA } from './envio.js';

export const SUB = { confirmacao: 'Confirmação da call', lembrete_vespera: 'Lembrete da véspera', lembrete_2h: 'Lembrete de 2 horas antes' };
export const ORIGENS = ['anúncio', 'formulário', 'manual', 'indicação', 'Pipedrive'];
const TEMPS = [['', 'Sem temperatura'], ['quente', 'Quente'], ['morno', 'Morno'], ['frio', 'Frio']];
export const callAberta = l => S.calls.find(c => c.leadId === l.id && ['agendada', 'confirmada'].includes(c.situacao));
const ultimaCall = l => S.calls.filter(c => c.leadId === l.id).at(-1);
export const semProxima = l => !C.FORA.has(l.etapa) && !['fechou', 'novo'].includes(l.etapa) && !l.pend && !l.prox && !callAberta(l);
const PROX = { cadencia: 'Follow-up', retomar: 'Retomar a conversa', encerrar: 'Encerrar sem resposta' };
export function proximaTxt(l) {
  if (l.naoContatar) return 'Não contatar';
  if (C.FORA.has(l.etapa) || l.etapa === 'fechou') return '';
  if (l.pend) return 'Responder agora';
  const c = callAberta(l);
  if (c) return 'Call ' + dataHora(c.em);
  if (l.etapa === 'novo') return 'Enviar o 1º contato';
  return l.prox ? `${PROX[l.prox.tipo]} ${dataHora(l.prox.em)}` : 'Sem próxima ação';
}
const quem = l => l.nome || C.telBonito(l.tel);

/* ---------- mudar de etapa (quadro, ficha e botões) ---------- */
export async function mudarEtapa(l, etapa) {
  if (!l || l.etapa === etapa) return;
  const extra = {};
  if (l.naoContatar && etapa !== 'naocontatar') {
    if (!await confirmar({ titulo: 'Voltar a contatar esta pessoa?', texto: `Ela está marcada como Não contatar. ${l.motivoSaida || ''} Só continue se ela mesma pediu para voltar a receber mensagens.`, ok: 'Sim, ela pediu', perigo: true })) return agendar();
    Object.assign(extra, { naoContatar: false, motivoSaida: '' });
  }
  if (etapa === 'naocontatar') {
    const r = await confirmar({ titulo: `Não contatar ${quem(l)}?`, texto: 'O painel não prepara nem libera mais mensagens para esta pessoa.', ok: 'Marcar como Não contatar', perigo: true, campo: { rotulo: 'Motivo (opcional)' } });
    if (!r) return agendar();
    extra.motivoSaida = r === true ? 'Marcado por você' : r;
  }
  if (etapa === 'perdido') {
    const r = await confirmar({ titulo: `Marcar ${quem(l)} como perdido?`, ok: 'Marcar como perdido', campo: { rotulo: 'Por que perdeu? (opcional)' } });
    if (!r) return agendar();
    extra.motivoPerda = r === true ? '' : r;
  }
  const call = callAberta(l);
  if (etapa === 'callag' && !call) return abrirFicha(l.id, 'call');
  const antes = amb.brutos.leads.get(l.id), antesCall = call && amb.brutos.calls.get(call.id);
  const sit = !call || etapa === 'callag' ? null : etapa === 'callre' || etapa === 'fechou' ? 'realizada' : etapa === 'noshow' ? 'no-show' : 'cancelada';
  try {
    await salvarLead(l, { ...C.mover(S, l, etapa, agora()), ...extra });
    if (sit) await gravar('calls/' + call.id, { situacao: sit, ...(etapa === 'fechou' ? { resultado: 'fechou' } : {}) });
  } catch (e) { return falhou(e); }
  aviso(`${quem(l)} foi para ${nomeEtapa(etapa)}.`, { rotulo: 'Desfazer', acao: async () => { try { await gravar('leads/' + l.id, antes, 'set'); if (sit) await gravar('calls/' + call.id, antesCall, 'set'); } catch (e) { falhou(e); } } });
}
mudancas['lead-etapa'] = el => mudarEtapa(lead(el.dataset.id), el.value);
acoes['etapa-ir'] = el => mudarEtapa(lead(el.dataset.id), el.dataset.e);
acoes['encerrar-todos'] = async () => {
  const ls = F().encerrar;
  if (!ls.length || !await confirmar({ titulo: `Encerrar ${ls.length === 1 ? '1 lead' : ls.length + ' leads'} como Sem resposta?`, texto: 'Eles já receberam todos os follow-ups e não responderam. Você pode reabrir qualquer um depois, mudando a etapa.', ok: 'Encerrar' })) return;
  try { for (const l of ls) await salvarLead(l, C.irPara(l, 'semresposta', agora())); aviso('Leads encerrados como Sem resposta.'); } catch (e) { falhou(e); }
};

/* ---------- a ficha ---------- */
export function abrirFicha(id, modo = '') { ui.ficha = id; ui.fichaModo = modo; abrir(ficha, 'larga'); }
acoes.ficha = el => abrirFicha(el.dataset.id);
acoes.modo = el => { ui.fichaModo = el.dataset.m || ''; agendar(); };

function ficha() {
  const l = lead(ui.ficha);
  if (!l) return html`<div class="jan"><header class="jt"><h2>Este lead não existe mais</h2><button class="btn" data-a="fechar">Fechar</button></header></div>`;
  const viva = !C.FORA.has(l.etapa) && l.etapa !== 'fechou';
  return html`<div class="jan">
    <header class="jt"><div><h2>${l.nome || 'Sem nome'}</h2><p class="sub">${[l.empresa, l.segmento, l.cidade].filter(Boolean).join(' · ') || C.telBonito(l.tel)}</p></div><button class="btn" data-a="fechar" data-foco>Fechar</button></header>
    ${l.demo ? html`<p class="nota">Lead de teste. O telefone não existe, então nada chega a ninguém.</p>` : ''}
    <div class="duas">
      <div class="col">
        <section><h3>Próxima ação</h3>${proxima(l)}</section>
        <section><h3>Chegou resposta?</h3>
          <label for="resp-${l.id}" class="so-leitor">O que o lead escreveu</label>
          <textarea id="resp-${l.id}" rows="3" data-manter placeholder="Cole aqui o que o lead escreveu no WhatsApp"></textarea>
          <div class="botoes"><button class="btn" data-a="resp-ficha" data-id="${l.id}">Registrar resposta</button></div></section>
        <section><h3>Conversa e histórico</h3>${tempo(l)}</section>
      </div>
      <div class="col">
        <section class="grade">
          <label for="fi-etapa">Etapa<select id="fi-etapa" data-c="lead-etapa" data-id="${l.id}" class="e-${l.etapa}">${opcoes(S.cfg.etapas.map(e => [e.id, e.nome]), l.etapa)}</select></label>
          <label for="fi-temp">Temperatura<select id="fi-temp" data-c="lead-temp" data-id="${l.id}">${opcoes(TEMPS, l.temperatura)}</select></label>
          <label for="fi-num">Número que atende<select id="fi-num" data-c="lead-num" data-id="${l.id}">${l.numeroId && S.numeros.some(n => n.id === l.numeroId) ? '' : html`<option value="">Escolher na hora do 1º envio</option>`}${S.numeros.map(n => html`<option value="${n.id}" ${n.id === l.numeroId ? 'selected' : ''}>${n.apelido}${n.situacao === 'ativo' ? '' : ` (${n.situacao})`}</option>`)}</select></label>
          <p class="campo-fixo"><span>Telefone</span><b>${C.telBonito(l.tel)}</b></p>
          ${S.cadencias.length > 1 && viva ? html`<label for="fi-cad">Cadência de follow-up<select id="fi-cad" data-c="lead-cad" data-id="${l.id}">${opcoes(S.cadencias.map(c => [c.id, c.nome]), l.cad?.id || (S.cadencias.some(c => c.id === S.cfg.cadPadrao) ? S.cfg.cadPadrao : S.cadencias[0].id))}</select></label>` : ''}
        </section>
        ${l.etapa === 'perdido' && l.motivoPerda ? html`<p class="sub">Motivo da perda: ${l.motivoPerda}</p>` : ''}
        ${l.naoContatar ? '' : html`<section><h3>Call</h3>${blocoCall(l)}</section>`}
        ${!l.naoContatar && (callAberta(l) || ['qualificado', 'callag', 'callre', 'fechou'].includes(l.etapa) || l.resumo) ? html`<section><h3>Resumo para o closer</h3>${blocoResumo(l)}</section>` : ''}
        <section><h3>Respostas da qualificação</h3>${perguntas(l)}</section>
        <details id="det-dados"><summary>Dados do lead</summary>${formDados(l)}</details>
        <div class="botoes rodape">
          ${viva ? html`<button class="btn" data-a="etapa-ir" data-e="perdido" data-id="${l.id}">Marcar como perdido</button>` : ''}
          ${l.naoContatar ? '' : html`<button class="btn per" data-a="etapa-ir" data-e="naocontatar" data-id="${l.id}">Não contatar</button>`}
          <button class="btn per" data-a="apagar-lead" data-id="${l.id}">Apagar lead</button>
        </div>
      </div>
    </div></div>`;
}

function proxima(l) {
  if (l.naoContatar) return html`<p class="trava"><span><b>Não contatar.</b> ${l.motivoSaida || ''} O painel não prepara nem libera mensagens para esta pessoa. Para voltar a falar com ela, mude a etapa, e só se ela mesma pediu.</span></p>`;
  const item = itemDe(l), k = C.chaveItem(item), naFila = F().todos.includes(item), hoje = C.spDia(agora());
  const direto = naFila || item.tipo === 'resposta' || item.tipo === 'novo' || ui.fichaModo === 'escrever' || k in ui.rasc;
  const oque = item.tipo === 'resposta' ? `Responder o lead, que escreveu ${ha(l.ultIn)}` : item.tipo === 'call' ? `${SUB[item.sub]}: call ${dataHora(item.call.em)}` : item.tipo === 'novo' ? 'Enviar o 1º contato' : proximaTxt(l) || 'Nenhuma: este lead está encerrado';
  return html`<p class="prox-txt"><b>${oque}</b></p>
    ${item.tipo === 'resposta' ? blocoIntencao(l) : ''}
    ${direto ? blocoEnvio(item) : html`<div class="botoes">
      <button class="btn" data-a="modo" data-m="escrever">${item.tipo === 'followup' ? 'Adiantar e enviar agora' : 'Escrever uma mensagem'}</button>
      ${l.prox?.tipo === 'encerrar' ? html`<button class="btn" data-a="etapa-ir" data-e="semresposta" data-id="${l.id}">Encerrar como Sem resposta</button>` : ''}</div>`}
    ${C.FORA.has(l.etapa) || ['fechou', 'novo'].includes(l.etapa) || l.pend ? '' : html`<details id="det-retorno"><summary>Marcar um dia para retomar</summary>
      <form data-f="retorno" class="linha-form"><input type="hidden" name="id" value="${l.id}">
        <label for="r-dia">Dia<input id="r-dia" name="dia" type="date" required min="${hoje}" data-manter></label>
        <label for="r-hora">Hora<input id="r-hora" name="hora" type="time" required value="10:00" data-manter></label>
        <button class="btn">Salvar</button></form></details>`}`;
}
envios.retorno = async (form, d) => {
  const l = lead(d.get('id')), em = C.spEm(d.get('dia'), d.get('hora'));
  if (!l || !(em.getTime() > agora())) return aviso('Escolha um dia e uma hora que ainda não passaram.');
  try { await salvarLead(l, { prox: { tipo: 'retomar', em: em.toISOString() }, pularAte: null }); form.reset(); form.closest('details').open = false; aviso(`Combinado: retomar ${dataHora(em)}.`); } catch (e) { falhou(e); }
};
acoes['resp-ficha'] = async el => {
  const ta = $('resp-' + el.dataset.id);
  if (!ta.value.trim()) { ta.focus(); return aviso('Cole primeiro a mensagem do lead.'); }
  el.disabled = true;
  if (await registrarResposta(el.dataset.id, ta.value)) { ta.value = ''; ui.fichaModo = ''; }
  el.disabled = false; agendar();
};
function tempo(l) {
  const ev = [...l.hist.map(h => ({ t: h.t, h })), ...Object.entries(l.marcos || {}).map(([e, t]) => ({ t, e }))].sort((a, b) => a.t < b.t ? 1 : a.t > b.t ? -1 : 0);
  const tudo = ui.secao['tl-' + l.id], ver = tudo ? ev : ev.slice(0, 12);
  return html`<ol class="tl">${ver.map(x => x.h ? balao(x.h) : html`<li class="ev">${x.e === 'novo' ? `Entrou no CRM (${l.origem}${l.campanha ? ', ' + l.campanha : ''})` : `Foi para ${nomeEtapa(x.e)}`} · ${dataHora(x.t)}</li>`)}</ol>
    ${ev.length > 12 ? html`<button class="link" data-a="secao" data-s="tl-${l.id}">${tudo ? 'Mostrar menos' : `Mostrar tudo (${ev.length})`}</button>` : ''}`;
}
mudancas['lead-cad'] = el => { const l = lead(el.dataset.id); if (l) salvarLead(l, { cad: { ...(l.cad || { passo: 0, inicio: null }), id: el.value } }).then(() => aviso('Cadência trocada. Os próximos follow-ups seguem a nova.'), falhou); };
mudancas['lead-temp'] = el => { const l = lead(el.dataset.id); if (l) salvarLead(l, { temperatura: el.value || null }).catch(falhou); };
mudancas['lead-num'] = async el => {
  const l = lead(el.dataset.id); if (!l) return;
  if (l.numeroId && l.hist.some(h => h.dir === 'out') && !await confirmar({ titulo: 'Trocar o número que atende este lead?', texto: 'O ideal é o lead falar sempre com o mesmo número. Troque só se o número antigo parou de funcionar.', ok: 'Trocar' })) return agendar();
  salvarLead(l, { numeroId: el.value || null }).catch(falhou);
};

/* ---------- perguntas de qualificação ---------- */
function perguntas(l) {
  if (!S.perguntas.length) return html`<p class="sub">Nenhuma pergunta cadastrada ainda.</p>`;
  return html`<ul class="pergs">${S.perguntas.map(p => html`<li><label for="q-${p.id}">${p.texto}</label>
    <div class="lado"><input id="q-${p.id}" data-c="resp-q" data-id="${l.id}" data-p="${p.id}" value="${l.respostas[p.id] || ''}" maxlength="300" placeholder="Ainda sem resposta">
      ${!l.respostas[p.id] && !l.naoContatar ? html`<button class="btn min" data-a="perguntar" data-p="${p.id}">Perguntar</button>` : ''}</div></li>`)}</ul>`;
}
mudancas['resp-q'] = el => { const l = lead(el.dataset.id); if (l) salvarLead(l, { respostas: { [el.dataset.p]: el.value.trim() } }).catch(falhou); };
acoes.perguntar = el => {
  const l = lead(ui.ficha), p = S.perguntas.find(x => x.id === el.dataset.p); if (!l || !p) return;
  const k = C.chaveItem(itemDe(l)), txt = p.alt && C.hash(l.id + p.id) % 2 ? p.alt : p.texto, atual = (ui.rasc[k] ?? sugestao(itemDe(l)).txt).trim();
  ui.rasc[k] = atual.includes(txt) ? atual : (atual ? atual + '\n\n' : '') + txt; ui.fichaModo = 'escrever';
  agendar(); setTimeout(() => $('msg-' + k)?.scrollIntoView({ block: 'center', behavior: 'smooth' }), 80);
};

/* ---------- call ---------- */
function blocoCall(l) {
  const c = callAberta(l), u = ultimaCall(l), ag = agora();
  if (ui.fichaModo === 'call') {
    const d0 = C.proxUtil(S.cfg, C.maisDias(C.spDia(ag), 1));
    return html`<form data-f="call" class="grade"><input type="hidden" name="id" value="${l.id}">
      <label for="c-dia">Dia<input id="c-dia" name="dia" type="date" required min="${C.spDia(ag)}" value="${c ? C.spDia(c.em) : d0}" data-manter></label>
      <label for="c-hora">Hora<input id="c-hora" name="hora" type="time" required value="${c ? C.spHora(c.em) : '10:00'}" data-manter></label>
      <label for="c-closer" class="larga">Closer<input id="c-closer" name="closer" list="c-closers" value="${c?.closer || S.cfg.closers[0] || ''}" maxlength="60" data-manter><datalist id="c-closers">${S.cfg.closers.map(x => html`<option value="${x}"></option>`)}</datalist></label>
      <div class="botoes larga"><button class="btn pri">${c ? 'Remarcar' : 'Agendar call'}</button><button type="button" class="btn" data-a="modo" data-m="">Cancelar</button></div>
      <p class="sub larga">O painel prepara a confirmação agora e os lembretes na véspera e 2 horas antes. Nada é criado na sua agenda.</p></form>`;
  }
  if (c) {
    const passou = Date.parse(c.em) <= ag;
    return html`<p><b>Call ${dataHora(c.em)}</b>${c.closer ? ` com ${c.closer}` : ''} · ${c.situacao === 'confirmada' ? 'o lead confirmou' : 'esperando o lead confirmar'}</p>
      <ul class="msgs-call">${(c.msgs || []).map(m => html`<li>${SUB[m.tipo]}: ${m.ok ? 'enviado' : Date.parse(m.em) <= ag ? 'está na fila de hoje' : dataHora(m.em)}</li>`)}</ul>
      <div class="botoes">
        ${!passou && c.situacao === 'agendada' ? html`<button class="btn" data-a="call-conf" data-id="${c.id}">O lead confirmou</button>` : ''}
        <button class="btn ${passou ? 'pri' : ''}" data-a="etapa-ir" data-e="callre" data-id="${l.id}">A call aconteceu</button>
        <button class="btn" data-a="etapa-ir" data-e="noshow" data-id="${l.id}">Não apareceu</button>
        <button class="btn" data-a="modo" data-m="call">Remarcar</button>
        <button class="btn" data-a="etapa-ir" data-e="qualificado" data-id="${l.id}">Cancelar a call</button></div>`;
  }
  if (l.etapa === 'callre' && u) return html`<p><b>Call realizada ${dataHora(u.em)}</b>${u.closer ? ` com ${u.closer}` : ''}. ${u.resultado ? `Resultado: ${u.resultado}.` : 'Como terminou?'}</p>
    <div class="botoes"><button class="btn pri" data-a="call-res" data-r="fechou" data-id="${u.id}">Fechou</button><button class="btn" data-a="call-res" data-r="em negociação" data-id="${u.id}">Em negociação</button><button class="btn" data-a="call-res" data-r="não fechou" data-id="${u.id}">Não fechou</button></div>`;
  if (l.etapa === 'fechou') return html`<p>${u ? `Fechou depois da call de ${dataHora(u.em)}.` : 'Fechou.'}</p>`;
  return html`${l.etapa === 'noshow' ? html`<p class="sub">Não apareceu na última call. Dá para remarcar.</p>` : ''}<div class="botoes"><button class="btn" data-a="modo" data-m="call">Agendar call</button></div>`;
}
envios.call = async (form, d) => {
  const l = lead(d.get('id')), ag = agora(), em = C.spEm(d.get('dia'), d.get('hora'));
  if (!l) return;
  if (!(em.getTime() > ag)) return aviso('Escolha um dia e uma hora que ainda não passaram.');
  const velha = callAberta(l), id = C.novoId('c'), closer = String(d.get('closer') || '').trim();
  try {
    if (velha) await gravar('calls/' + velha.id, { situacao: 'remarcada' });
    await gravar('calls/' + id, { leadId: l.id, em: em.toISOString(), closer, situacao: 'agendada', resultado: '', valor: null, msgs: C.mensagensDaCall(em.getTime(), ag), criado: new Date(ag).toISOString(), ...(l.demo ? { demo: true } : {}) }, 'set');
    await salvarLead(l, { ...C.mover(S, l, 'callag', ag), prox: null, pend: false });
  } catch (e) { return falhou(e); }
  ui.fichaModo = ''; aviso(`Call marcada para ${dataHora(em)}. A confirmação já está na fila de hoje.`); agendar();
};
acoes['call-conf'] = el => gravar('calls/' + el.dataset.id, { situacao: 'confirmada' }).then(() => aviso('Call confirmada pelo lead.'), falhou);
acoes['call-res'] = async el => {
  const c = S.calls.find(x => x.id === el.dataset.id), l = c && lead(c.leadId), r = el.dataset.r, ag = agora(); if (!l) return;
  try {
    if (r === 'fechou') {
      const v = await confirmar({ titulo: `${quem(l)} fechou?`, texto: 'Que ótimo! O lead vai para a etapa Fechou.', ok: 'Marcar como Fechou', campo: { rotulo: 'Valor do contrato (opcional)', tipo: 'number' } });
      if (!v) return;
      await gravar('calls/' + c.id, { resultado: r, valor: v === true ? null : Number(v) || null }); await salvarLead(l, C.mover(S, l, 'fechou', ag));
    } else if (r === 'não fechou') {
      const m = await confirmar({ titulo: `${quem(l)} não fechou?`, ok: 'Marcar como perdido', campo: { rotulo: 'Por que não fechou? (opcional)' } });
      if (!m) return;
      await gravar('calls/' + c.id, { resultado: r }); await salvarLead(l, { ...C.mover(S, l, 'perdido', ag), motivoPerda: m === true ? 'Não fechou na call' : m });
    } else { await gravar('calls/' + c.id, { resultado: r }); await salvarLead(l, { prox: C.retomarEm(S.cfg, ag, 2) }); aviso('Anotado. O painel lembra você de retomar em 2 dias úteis.'); }
  } catch (e) { falhou(e); }
};

/* ---------- resumo do lead para o closer ---------- */
function blocoResumo(l) {
  const r = l.resumo, ia = amb.sample && !amb.iaOff;
  if (amb.pensando['res-' + l.id]) return html`<p class="ia">A IA está preparando o resumo…</p>`;
  return html`<div class="resumo">
    ${r ? html`<p class="resumo-txt">${r.txt}</p><p class="sub">${r.por === 'IA' ? 'Feito pela IA' : r.por === 'rotina' ? 'Feito pela rotina Fila do dia' : 'Montado com os dados da ficha'} ${dataHora(r.em)}.${r.por === 'IA' || r.por === 'rotina' ? ' A IA usa só o que está na ficha e na conversa, mas confira antes de mandar.' : ''}</p>`
      : html`<p class="sub">${ia ? 'A IA junta a conversa e as respostas da qualificação num texto curto para o closer, só com o que o lead disse.' : 'O painel junta os dados da ficha, as respostas da qualificação e as últimas mensagens do lead num texto curto.'}</p>`}
    <div class="botoes">${r ? html`<button class="btn min" data-a="resumo-copiar" data-id="${l.id}">Copiar resumo</button>` : ''}<button class="btn min" data-a="resumo" data-id="${l.id}">${r ? 'Fazer de novo' : 'Preparar o resumo'}</button></div></div>`;
}
acoes.resumo = async el => {
  const l = lead(el.dataset.id); if (!l) return;
  const call = callAberta(l) || ultimaCall(l), chave = 'res-' + l.id;
  let txt = '', por = 'simples';
  if (amb.sample && !amb.iaOff) {
    amb.pensando[chave] = true; agendar();
    try { txt = C.lerResumo(await amb.sample.json(C.pedidoResumo(S, l, call))); if (txt) por = 'IA'; }
    catch (e) { if (IA_FORA.includes(e?.code)) amb.iaOff = true; else if (e?.code !== 'cancelled') aviso(e?.code === 'rate_limited' ? 'A IA está ocupada agora. Montei o resumo com os dados da ficha.' : 'A IA não conseguiu fazer o resumo. Montei com os dados da ficha.'); }
    finally { delete amb.pensando[chave]; }
  }
  const atual = lead(l.id) || l;
  if (!txt) txt = C.resumoSimples(S, atual, call);
  try { await salvarLead(atual, { resumo: { txt, em: new Date(agora()).toISOString(), por } }); aviso('Resumo pronto. Use Copiar resumo para mandar ao closer.'); } catch (e) { falhou(e); }
  agendar();
};
acoes['resumo-copiar'] = async el => {
  const txt = lead(el.dataset.id)?.resumo?.txt || '';
  try { await navigator.clipboard.writeText(txt); aviso('Resumo copiado.'); }
  catch { const p = el.closest('.resumo')?.querySelector('.resumo-txt'); if (p) getSelection().selectAllChildren(p); aviso('Selecionei o resumo. Aperte Ctrl+C para copiar.'); }
};

/* ---------- dados do lead ---------- */
const soDigitos = s => String(s || '').replace(/\D/g, '');
function formDados(l) {
  const t = (k, rot, max = 120) => html`<label for="d-${k}">${rot}<input id="d-${k}" name="${k}" value="${l[k] || ''}" maxlength="${max}" data-manter></label>`;
  return html`<form data-f="dados" class="grade"><input type="hidden" name="id" value="${l.id}">
    ${t('nome', 'Nome')}<label for="d-tel">Telefone<input id="d-tel" name="tel" inputmode="tel" value="${C.telBonito(l.tel)}" maxlength="24" data-manter></label>
    ${t('empresa', 'Empresa')}${t('segmento', 'Segmento')}${t('cidade', 'Cidade')}
    <label for="d-origem">Origem<select id="d-origem" name="origem" data-manter>${opcoes([...new Set([...ORIGENS, l.origem || 'manual'])].map(o => [o, o]), l.origem || 'manual')}</select></label>
    ${t('campanha', 'Campanha')}
    <label for="d-tags">Tags, separadas por vírgula<input id="d-tags" name="tags" value="${l.tags.join(', ')}" maxlength="160" data-manter></label>
    <label for="d-notas" class="larga">Notas<textarea id="d-notas" name="notas" rows="3" maxlength="1000" data-manter>${l.notas || ''}</textarea></label>
    <div class="botoes larga"><button class="btn pri">Salvar dados</button></div></form>`;
}
export const lerTags = s => [...new Set(String(s || '').split(',').map(x => x.trim().slice(0, 30)).filter(Boolean))].slice(0, 10);
envios.dados = async (form, d) => {
  const l = lead(d.get('id')), m = {}; if (!l) return;
  for (const k of ['nome', 'empresa', 'segmento', 'cidade', 'origem', 'campanha', 'notas']) { const v = String(d.get(k) || '').trim(); if (v !== (l[k] || '')) m[k] = v; }
  const tags = lerTags(d.get('tags')); if (tags.join() !== l.tags.join()) m.tags = tags;
  if (soDigitos(d.get('tel')) !== l.tel) {
    const t = C.telefone(d.get('tel'));
    if (!t.ok) return aviso(`Telefone: ${t.erro}.`);
    if (S.leads.some(x => x.id !== l.id && x.tel === t.tel)) return aviso('Já existe outro lead com este telefone.');
    m.tel = t.tel;
  }
  if (!Object.keys(m).length) return aviso('Nada mudou.');
  try { await salvarLead(l, { ...m, upd: new Date(agora()).toISOString() }); aviso('Dados salvos.'); } catch (e) { falhou(e); }
};
acoes['apagar-lead'] = async el => {
  const l = lead(el.dataset.id); if (!l) return;
  const guarda = l.naoContatar;
  if (!await confirmar({ titulo: `Apagar ${quem(l)}?`, texto: guarda ? 'A conversa e os dados somem. Guardo só o telefone, para ninguém mandar mensagem a esta pessoa de novo por engano. Não dá para desfazer.' : 'A conversa, as respostas e as calls deste lead somem. Não dá para desfazer.', ok: 'Apagar', perigo: true })) return;
  try {
    for (const c of S.calls.filter(x => x.leadId === l.id)) await gravar('calls/' + c.id, null, 'delete');
    if (guarda) await gravar('leads/' + l.id, C.paraDoc(C.novoLead({ nome: 'Contato removido', tel: l.tel, etapa: 'naocontatar', naoContatar: true, motivoSaida: l.motivoSaida || 'Pediu para sair', marcos: {}, ...(l.demo ? { demo: true } : {}) }, agora())), 'set');
    else await gravar('leads/' + l.id, null, 'delete');
  } catch (e) { return falhou(e); }
  fechar(); aviso(guarda ? 'Dados apagados. O telefone continua bloqueado.' : 'Lead apagado.');
};

/* ---------- novo lead, à mão ---------- */
acoes['novo-lead'] = () => abrir(() => html`<form class="jan" data-f="novo-lead"><header class="jt"><h2>Novo lead</h2><button type="button" class="btn" data-a="fechar">Fechar</button></header>
  <div class="grade">
    <label for="nl-nome">Nome<input id="nl-nome" name="nome" required maxlength="120" data-manter data-foco></label>
    <label for="nl-tel">WhatsApp, com DDD<input id="nl-tel" name="tel" required inputmode="tel" maxlength="24" placeholder="(11) 91234-5678" data-manter></label>
    <label for="nl-empresa">Empresa<input id="nl-empresa" name="empresa" maxlength="120" data-manter></label>
    <label for="nl-segmento">Segmento<input id="nl-segmento" name="segmento" maxlength="120" data-manter></label>
    <label for="nl-cidade">Cidade<input id="nl-cidade" name="cidade" maxlength="120" data-manter></label>
    <label for="nl-origem">Origem<select id="nl-origem" name="origem" data-manter>${opcoes(ORIGENS.map(o => [o, o]), 'manual')}</select></label>
    <label for="nl-campanha">Campanha<input id="nl-campanha" name="campanha" maxlength="80" data-manter></label>
    <label for="nl-numero">Número que vai atender<select id="nl-numero" name="numero" data-manter><option value="">Escolher na hora do 1º envio</option>${S.numeros.map(n => html`<option value="${n.id}">${n.apelido}</option>`)}</select></label>
  </div>
  <p id="nl-erro" class="erro" role="alert"></p>
  <div class="botoes fim"><button class="btn pri">Salvar lead</button></div></form>`);
envios['novo-lead'] = async (form, d) => {
  const t = C.telefone(d.get('tel')), erro = m => { $('nl-erro').textContent = m; };
  if (!t.ok) return erro(`Telefone: ${t.erro}.`);
  const ja = S.leads.find(x => x.tel === t.tel);
  if (ja) return erro(ja.naoContatar ? 'Esta pessoa pediu para não ser contatada. Ela não pode entrar de novo.' : `Este telefone já é de ${quem(ja)}.`);
  const id = C.novoId('l'), txt = k => String(d.get(k) || '').trim();
  try { await gravar('leads/' + id, C.paraDoc(C.novoLead({ nome: txt('nome'), tel: t.tel, empresa: txt('empresa'), segmento: txt('segmento'), cidade: txt('cidade'), origem: txt('origem') || 'manual', campanha: txt('campanha'), numeroId: txt('numero') || null }, agora())), 'set'); }
  catch (e) { return falhou(e); }
  fechar(); aviso(`${txt('nome')} entrou em Novo.`);
};

/* ---------- "chegou resposta de um lead" ---------- */
function achados(q) {
  const s = C.semAcento(q.trim()), dig = soDigitos(q);
  const ls = s ? S.leads.filter(l => C.semAcento(`${l.nome} ${l.empresa}`).includes(s) || (dig.length >= 4 && l.tel.includes(dig))) : S.leads.filter(l => l.ultOut && !l.pend && !C.FORA.has(l.etapa)).sort((a, b) => a.ultOut < b.ultOut ? 1 : -1);
  if (!ls.length) return html`<li class="sub">${s ? 'Não achei ninguém com esse nome ou telefone.' : 'Você ainda não enviou mensagens.'}</li>`;
  return ls.slice(0, 8).map(l => html`<li><button class="lin" data-a="resp-escolhe" data-id="${l.id}">${avatar(l)}<span class="quem"><b>${quem(l)}</b><small>${l.empresa}</small></span><span class="oque">${C.telBonito(l.tel)}</span><span class="dir">${chip(l.numeroId)}<span class="quando">${l.ultOut ? 'você enviou ' + ha(l.ultOut) : ''}</span></span></button></li>`);
}
const janResposta = () => {
  const l = lead(ui.respId);
  return html`<div class="jan"><header class="jt"><h2>Chegou resposta de um lead</h2><button class="btn" data-a="fechar">Fechar</button></header>
    ${l ? html`<p class="escolhido"><span><b>${quem(l)}</b> ${l.empresa ? `· ${l.empresa}` : ''}</span> ${chip(l.numeroId)} <button class="link" data-a="resp-escolhe" data-id="">Trocar</button></p>
      <label for="resp-txt">O que o lead escreveu<textarea id="resp-txt" rows="5" data-manter data-foco placeholder="Cole aqui a mensagem do WhatsApp"></textarea></label>
      <div class="botoes fim"><button class="btn pri" data-a="resp-salvar">Registrar e ver a resposta pronta</button></div>`
    : html`<label for="resp-q">Quem respondeu? Digite o nome, a empresa ou o fim do telefone<input id="resp-q" type="search" data-i="resp-busca" value="${ui.respQ}" autocomplete="off" data-foco></label>
      <ul id="resp-res" class="fila">${achados(ui.respQ)}</ul>
      <p class="sub so-pc">Várias respostas de uma vez? <button class="link" data-a="cc" data-aba="ler">Peça ao Claude no Chrome para trazer</button></p>`}</div>`;
};
acoes.chegou = () => { ui.respId = null; ui.respQ = ''; abrir(janResposta); };
entradas['resp-busca'] = el => { ui.respQ = el.value; $('resp-res').innerHTML = String(html`${achados(el.value)}`); };
acoes['resp-escolhe'] = el => { ui.respId = el.dataset.id || null; abrir(janResposta); };
acoes['resp-salvar'] = async el => {
  const ta = $('resp-txt'), id = ui.respId;
  if (!ta.value.trim()) { ta.focus(); return aviso('Cole primeiro a mensagem do lead.'); }
  el.disabled = true;
  if (await registrarResposta(id, ta.value)) abrirFicha(id); else el.disabled = false;
};
