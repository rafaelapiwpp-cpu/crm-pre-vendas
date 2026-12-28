/* O bloco "mensagem pronta + Abrir no WhatsApp + Enviei", usado no Modo foco e na ficha, e a leitura das respostas. */
import { C, S, ui, amb, F, html, chip, perfil, numero, lead, agora, acoes, entradas, mudancas, aviso, confirmar, salvarLead, gravar, falhou, agendar, dataHora } from './base.js';

const melhorNumero = () => { const u = F().uso, folga = n => u[n.id].resta / (u[n.id].limite || 1); return S.numeros.filter(n => C.PODE.has(n.situacao) && u[n.id].resta > 0).sort((a, b) => folga(b) - folga(a))[0]?.id || null; };
/* O que cabe enviar agora para um lead, esteja ele na fila do dia ou não. */
export function itemDe(l) {
  const naFila = F().todos.find(i => i.lead.id === l.id);
  if (naFila) return naFila;
  if (l.pend) return { tipo: 'resposta', lead: l, em: l.ultIn, num: l.numeroId };
  if (l.etapa === 'novo') return { tipo: 'novo', lead: l, em: l.criado, num: l.numeroId || melhorNumero() };
  if (l.prox && l.prox.tipo !== 'encerrar' && !C.FORA.has(l.etapa)) return { tipo: 'followup', lead: l, em: l.prox.em, num: l.numeroId };
  return { tipo: 'avulsa', lead: l, num: l.numeroId };
}
export function itemPorChave(k) {
  const naFila = F().todos.find(i => C.chaveItem(i) === k);
  if (naFila) return naFila;
  const l = lead(k.split(':')[1]), item = l && itemDe(l);
  return item && C.chaveItem(item) === k ? item : null;
}
const callDe = l => S.calls.find(c => c.leadId === l.id && ['agendada', 'confirmada'].includes(c.situacao));
/* A mensagem pronta do item: a que ela escolheu à mão, se escolheu, ou a sugerida pelo painel. */
export function sugestao(item) {
  const e = ui.escolha[C.chaveItem(item)];
  return (e && C.comModelo(S, item, e, item.call || callDe(item.lead))) || C.sugerir(S, item);
}
const linkWa = (tel, txt) => { const t = encodeURIComponent(txt); return S.cfg.modoWa === 'web' ? `https://web.whatsapp.com/send?phone=${tel}&text=${t}` : `https://wa.me/${tel}?text=${t}`; };
const relogio = ms => { const s = Math.max(0, Math.ceil(ms / 1000)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };

/* Por que não dá para enviar agora. null = pode enviar. */
function trava(item, txt) {
  const l = item.lead, n = numero(item.num), ag = agora();
  if (l.naoContatar) return { txt: 'Esta pessoa pediu para não ser contatada.' };
  if (!/^55\d{10,11}$/.test(l.tel || '')) return { txt: 'Este lead está sem telefone válido. Corrija nos dados do lead.' };
  if (!n) return { txt: S.numeros.length ? 'Escolha na ficha qual número atende este lead.' : 'Cadastre um número de WhatsApp na tela Números.' };
  if (!C.PODE.has(n.situacao)) return { txt: `O ${n.apelido} está ${n.situacao}. Reative na tela Números ou troque o número deste lead.` };
  if (!txt.trim()) return { txt: 'Escreva a mensagem.' };
  const falta = C.lacunas(txt);
  const doPainel = falta.filter(f => ['seu nome', 'nome da agência', 'link da agenda'].includes(f));
  if (doPainel.length) return { txt: `Falta ${doPainel.join(' e ')}. Preencha em Configurações ou troque o trecho entre colchetes.` };
  if (falta.length) return { txt: `Falta preencher: ${falta.join(', ')}. Troque o trecho entre colchetes.` };
  const lt = C.emLote(S, C.chaveItem(item), ag);
  if (lt) return { txt: `Esta mensagem está com o Claude no Chrome desde ${C.spHora(lt.criado)}. Cole o relatório dele em "Pedir ao Claude" ou libere o pedido lá.`, lote: true };
  const outro = doOutroPerfil(n);
  if (!C.iniciaConversa(item)) return outro;
  if (!C.aberto(S.cfg, ag) && ui.liberado < ag) return { txt: `Fora do horário comercial. Libera ${dataHora(C.abreEm(S.cfg, ag))}.`, liberar: true };
  if ((amb.espera[n.id] || 0) > ag) return { txt: `Espere ${relogio(amb.espera[n.id] - ag)} para o próximo envio pelo ${n.apelido}. A pausa protege o número.`, espera: true };
  if ((F().uso[n.id]?.resta ?? 1) <= 0) return { txt: `O ${n.apelido} chegou no limite de hoje. Este envio fica para amanhã.` };
  return outro;
}
/* Neste perfil do Chrome está outro número: abrir aqui mandaria a mensagem pelo número errado. */
function doOutroPerfil(n) {
  const p = perfil();
  return p && p.id !== n.id ? { txt: `Este lead é atendido pelo ${n.apelido}${n.aparelho ? ` (${n.aparelho})` : ''}, e este perfil do Chrome está com o ${p.apelido}. Para sair pelo número certo, envie no perfil do ${n.apelido}: abra o CRM lá, ou copie o link e cole no Chrome daquele perfil.`, outro: true } : null;
}
export { trava };
export const emEspera = item => C.iniciaConversa(item) && (amb.espera[item.num] || 0) > agora();
function acoesEnvio(item, txt) {
  const k = C.chaveItem(item), tr = trava(item, txt), foi = ui.abriu[k];
  if (amb.gravando[k] === item.lead) return html`<p class="trava"><span>Registrando o envio…</span></p>`;      // ainda não chegou o lead atualizado
  delete amb.gravando[k];
  return html`${tr ? html`<p class="trava ${tr.espera ? 'esp' : ''}"><span>${tr.txt}</span> ${tr.liberar ? html`<button class="btn min" data-a="liberar">Liberar por 1 hora</button>` : ''}</p>` : ''}
    <div class="botoes">
      ${tr?.outro ? html`<button class="btn" data-a="copiar-link">Copiar o link do WhatsApp</button>` : tr ? html`<button class="btn" disabled>Abrir no WhatsApp</button>`
        : html`<a class="btn ${foi ? '' : 'pri'}" href="${linkWa(item.lead.tel, txt)}" target="${S.cfg.modoWa === 'web' ? 'crm-whatsapp' : '_blank'}" rel="noopener" data-a="abriu">Abrir no WhatsApp</a>`}
      <button class="btn" data-a="copiar">Copiar mensagem</button>
      <button class="btn ${foi && (!tr || tr.outro) ? 'pri' : ''}" data-a="enviei" ${tr && !tr.outro ? 'disabled' : ''}>Enviei</button>
    </div>`;
}
export function blocoEnvio(item) {
  const k = C.chaveItem(item), sug = sugestao(item), txt = ui.rasc[k] ?? sug.txt, n = numero(item.num), outras = S.modelos.filter(m => m.ativo !== false && m.variantes?.length);
  return html`<div class="envio" data-k="${k}">
    <p class="por"><span>Envie pelo</span> ${chip(item.num, true)} ${n?.aparelho ? html`<small>${n.aparelho}</small>` : ''} <small>para ${C.telBonito(item.lead.tel)}</small></p>
    <div class="rot-msg"><label for="msg-${k}">Mensagem</label>
      ${sug.mod ? html`<small>${sug.escolhido ? 'Escolhida por você: ' : ''}${sug.nomeMod}${sug.nVar > 1 ? ` · variação ${C.LETRA(sug.v)}` : ''}</small>` : sug.precisa && item.tipo !== 'avulsa' ? html`<small class="precisa">Precisa de você: não há resposta pronta para este caso</small>` : ''}
      ${k in ui.rasc && sug.txt && ui.rasc[k] !== sug.txt ? html`<button class="link" data-a="restaurar">Voltar ao texto pronto</button>` : ''}
      ${outras.length ? html`<select class="outra" data-c="escolha" aria-label="Usar outra mensagem pronta"><option value="">${ui.escolha[k] ? 'Voltar à mensagem sugerida' : 'Usar outra mensagem pronta…'}</option>${outras.map(m => html`<option value="${m.id}" ${m.id === ui.escolha[k] ? 'selected' : ''}>${m.nome}</option>`)}</select>` : ''}</div>
    <textarea id="msg-${k}" data-i="rasc" rows="6" placeholder="Escreva a mensagem aqui">${txt}</textarea>
    ${/^https:\/\/\S+$/.test(sug.arquivo || '') ? html`<p class="anexo">Mande junto o material desta mensagem: <a href="${sug.arquivo}" target="_blank" rel="noopener">abrir o material</a></p>` : ''}
    <div class="ae">${acoesEnvio(item, txt)}</div>
  </div>`;
}
mudancas.escolha = el => { const k = el.closest('.envio').dataset.k; if (el.value) ui.escolha[k] = el.value; else delete ui.escolha[k]; delete ui.rasc[k]; agendar(); };
const refaz = cx => { const item = itemPorChave(cx.dataset.k); if (item) cx.querySelector('.ae').innerHTML = String(acoesEnvio(item, cx.querySelector('textarea').value)); };
entradas.rasc = el => { const cx = el.closest('.envio'); ui.rasc[cx.dataset.k] = el.value; refaz(cx); };
/* A contagem da pausa entre envios anda de segundo em segundo, sem redesenhar o resto. */
setInterval(() => {
  const ag = agora();
  for (const [k, t] of Object.entries(amb.espera)) if (t <= ag) { delete amb.espera[k]; document.querySelectorAll('.envio').forEach(refaz); agendar(); }
  document.querySelectorAll('.envio').forEach(cx => {
    const p = cx.querySelector('.trava.esp span'), item = p && itemPorChave(cx.dataset.k), tr = item && trava(item, cx.querySelector('textarea').value);
    if (tr?.espera) p.textContent = tr.txt;
  });
}, 1000);

acoes.abriu = el => { ui.abriu[el.closest('.envio').dataset.k] = true; setTimeout(() => document.querySelectorAll('.envio').forEach(refaz), 300); };
acoes.restaurar = el => { delete ui.rasc[el.closest('.envio').dataset.k]; agendar(); };
acoes.copiar = async el => {
  const ta = el.closest('.envio').querySelector('textarea');
  try { await navigator.clipboard.writeText(ta.value); aviso('Mensagem copiada.'); }
  catch { ta.focus(); ta.select(); aviso('Selecionei o texto. Aperte Ctrl+C para copiar.'); }
};
acoes['copiar-link'] = async el => {
  const cx = el.closest('.envio'), item = itemPorChave(cx.dataset.k), link = item && C.linkWeb(item.lead.tel, cx.querySelector('textarea').value);
  if (!link) return;
  ui.abriu[cx.dataset.k] = true;
  try { await navigator.clipboard.writeText(link); aviso('Link copiado. Cole na barra de endereço do Chrome do perfil certo.'); }
  catch { aviso('Não consegui copiar. Use Copiar mensagem e abra a conversa no perfil certo.'); }
  refaz(cx);
};
acoes.liberar = async () => {
  if (await confirmar({ titulo: 'Liberar envios fora do horário?', texto: 'Mensagens fora do horário comercial aumentam o risco de bloqueio do número. A liberação vale por 1 hora.', ok: 'Liberar por 1 hora' })) { ui.liberado = agora() + C.HORA; agendar(); document.querySelectorAll('.envio').forEach(refaz); }
};
acoes.enviei = async el => {
  const cx = el.closest('.envio'), k = cx.dataset.k, item = itemPorChave(k), txt = cx.querySelector('textarea').value.trim();
  const tr = item && txt && trava(item, txt);
  if (!item || !txt || (tr && !tr.outro)) return;
  const l = item.lead, ag = agora(), sug = sugestao(item), conta = C.iniciaConversa(item);
  const antes = amb.brutos.leads.get(l.id), antesCall = item.call && amb.brutos.calls.get(item.call.id);
  amb.gravando[k] = l; refaz(cx);
  try {
    await salvarLead(l, C.enviado(S, item, { txt, ...(sug.mod ? { mod: sug.mod, v: sug.v, edit: txt !== sug.txt.trim() } : {}) }, ag));
    if (item.call) await gravar('calls/' + item.call.id, { msgs: item.call.msgs.map((m, i) => i === item.idx ? { ...m, ok: true } : m) });
  } catch (e) { delete amb.gravando[k]; agendar(); return falhou(e); }
  if (conta && item.num) { const [a, b] = S.cfg.intervalo; amb.espera[item.num] = ag + (a + Math.random() * Math.max(0, b - a)) * 1000; }
  delete ui.rasc[k]; delete ui.abriu[k]; delete ui.escolha[k]; if (ui.fichaModo === 'escrever') ui.fichaModo = '';
  aviso(`Registrado: mensagem enviada para ${l.nome || 'o lead'}.`, { rotulo: 'Desfazer', acao: async () => {
    try { await gravar('leads/' + l.id, antes, 'set'); if (antesCall) await gravar('calls/' + item.call.id, antesCall, 'set'); delete amb.espera[item.num]; ui.focoQuer = k; agendar(); } catch (e) { falhou(e); }
  } });
  cx.querySelector('textarea').blur(); agendar();
};

/* ---------- a conversa ---------- */
const quem = h => h.dir === 'in' ? 'Lead' : { ela: 'Você', rotina: 'Rotina', ia: 'IA' }[h.por] || 'Você';
const nomeMod = id => S.modelos.find(m => m.id === id)?.nome || S.intencoes.find(i => 'int-' + i.id === id)?.nome || '';
export const balao = h => html`<li class="${h.dir === 'in' ? 'in' : 'out'}"><p>${h.txt}</p>
  <small>${quem(h)}${h.dir === 'out' && numero(h.num) ? ` pelo ${numero(h.num).apelido}` : ''} · ${dataHora(h.t)}${h.mod && nomeMod(h.mod) ? ` · ${nomeMod(h.mod)}${S.modelos.find(m => m.id === h.mod)?.variantes?.length > 1 ? ' ' + C.LETRA(h.v || 0) : ''}` : ''}</small></li>`;
export const conversa = (l, n) => l.hist.length ? html`<ol class="tl">${l.hist.slice(-n).map(balao)}</ol>` : '';

/* ---------- a resposta do lead ---------- */
const ICO_IA = html`<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.5l1.6 4.2a3 3 0 0 0 1.7 1.7l4.2 1.6-4.2 1.6a3 3 0 0 0-1.7 1.7L12 18.5l-1.6-4.2a3 3 0 0 0-1.7-1.7L4.5 11l4.2-1.6a3 3 0 0 0 1.7-1.7z"/><path d="M19 17v4M17 19h4"/></svg>`;
const QUEM_LEU = { IA: 'Leitura da IA', rotina: 'Leitura da IA', exemplo: 'Leitura da IA', palavras: 'Leitura por palavras-chave', ela: 'Escolhida por você', 'palavra de saída': 'Leitura por palavras-chave' };
export function blocoIntencao(l) {
  const ia = l.ia, it = S.intencoes.find(x => x.id === ia?.intencao);
  if (amb.pensando[l.id]) return html`<p class="ia"><span class="ia-t">${ICO_IA}<b>A IA está lendo a resposta…</b></span></p>`;
  if (ia?.intencao === 'sair' && ia.precisa) return html`<div class="ia duv"><p><b>Parece um pedido para sair.</b> Confira a mensagem antes de continuar.</p>
    <div class="botoes"><button class="btn per" data-a="sair-sim" data-id="${l.id}">Sim, não contatar mais</button><button class="btn" data-a="sair-nao" data-id="${l.id}">Não foi isso</button></div></div>`;
  const baixa = it && ia.por !== 'ela' && ia.conf < S.cfg.confMin;
  return html`<div class="ia ${baixa || !it ? 'duv' : ''}">
    <p class="ia-t">${ICO_IA}<b>${QUEM_LEU[ia?.por] || 'Leitura da resposta'}</b>${it && ia.por !== 'ela' ? html`<span class="conf ${baixa ? 'baixa' : ''}">${Math.round(ia.conf * 100)}% de certeza${baixa ? ': confira' : ''}</span>` : ''}</p>
    <p>${it ? html`O lead quis dizer: <b>${it.nome}</b>. A mensagem abaixo é a resposta pronta do roteiro para isso.` : ia?.rascunho ? html`Não deu para entender o que o lead quis dizer. A mensagem abaixo é um <b>rascunho da IA</b>: confira e ajuste antes de enviar, ou escolha uma resposta pronta.` : 'Não deu para entender o que o lead quis dizer. Escolha uma resposta pronta ou escreva a sua.'}</p>
    <label for="int-${l.id}">${it ? 'Não é isso? Troque a resposta pronta' : 'Respostas prontas'}<select id="int-${l.id}" data-c="intencao" data-id="${l.id}"><option value="">${it ? 'Escolher outra…' : 'Escolher…'}</option>${S.intencoes.filter(x => x.id !== 'sair').map(x => html`<option value="${x.id}" ${x.id === ia?.intencao ? 'selected' : ''}>${x.nome}</option>`)}</select></label></div>`;
}
const limpaRasc = id => { for (const k of Object.keys(ui.rasc)) if (k.split(':')[1] === id) delete ui.rasc[k]; };
mudancas.intencao = el => {
  const l = lead(el.dataset.id); if (!l || !el.value) return;
  limpaRasc(l.id); salvarLead(l, { ia: C.iaCheia({ intencao: el.value, conf: 1, por: 'ela' }) }).catch(falhou);
};
acoes['sair-sim'] = async el => {
  const l = lead(el.dataset.id); if (!l) return;
  const antes = amb.brutos.leads.get(l.id), ult = l.hist.findLast(h => h.dir === 'in');
  try { await salvarLead(l, { ...C.irPara(l, 'naocontatar', agora()), motivoSaida: `Pediu para sair: "${(ult?.txt || '').slice(0, 120)}"`, ia: C.iaCheia({ intencao: 'sair', conf: 1, por: 'ela' }) }); } catch (e) { return falhou(e); }
  aviso(`${l.nome || 'O lead'} não será mais contatado.`, { rotulo: 'Desfazer', acao: () => gravar('leads/' + l.id, antes, 'set').catch(falhou) });
};
acoes['sair-nao'] = async el => {
  const l = lead(el.dataset.id); if (!l) return;
  try { await entender(l.id, l.hist.findLast(h => h.dir === 'in')?.txt || ''); } catch (e) { falhou(e); }
};

/* Registra o que o lead respondeu e procura entender: primeiro por palavras, depois com a IA do Claude. */
export async function registrarResposta(id, txt, { em, por, quieto } = {}) {
  const l = lead(id); txt = String(txt || '').trim().slice(0, 4000);
  if (!l || !txt) return false;
  const { m, saida } = C.recebido(S, l, txt, em ?? agora(), por);
  try { await salvarLead(l, m); } catch (e) { falhou(e); return false; }
  limpaRasc(id);
  if (l.naoContatar) { if (!quieto) aviso('Resposta registrada. Esta pessoa continua como Não contatar.'); }
  else if (saida === 'certo') { if (!quieto) aviso(`${l.nome || 'O lead'} pediu para sair. Marquei como Não contatar: nenhuma mensagem será preparada para esta pessoa.`, { tempo: 9000 }); }
  else if (saida !== 'duvida') entender(id, txt).catch(falhou);
  return true;
}
export const IA_FORA = ['not_granted', 'sampling_disabled', 'not_declared', 'capability_disabled', 'capability_removed'];
/* Pede para a IA ler de novo a última resposta (ex.: foi lida só por palavras, quando a IA estava fora). */
export const releer = id => { const l = lead(id), ult = l?.hist.findLast(h => h.dir === 'in'); return ult ? entender(id, ult.txt) : Promise.resolve(); };
async function entender(id, txt) {
  const s = C.classificarSimples(S, txt);
  await gravar('leads/' + id, { ia: s.ia, ...(s.temperatura ? { temperatura: s.temperatura } : {}) });
  if (!amb.sample || amb.iaOff) return;
  amb.pensando[id] = true; agendar();
  try {
    const antes = lead(id); if (!antes) return;
    const x = C.lerIA(S, await amb.sample.json(C.pedidoIA(S, antes, txt))), l = lead(id);
    if (l?.pend && !l.naoContatar && l.hist.at(-1)?.txt === txt) await salvarLead(l, { ia: x.ia, respostas: x.respostas, ...(x.temperatura ? { temperatura: x.temperatura } : {}) });
  } catch (e) {
    if (IA_FORA.includes(e?.code)) amb.iaOff = true;
    else if (e?.code !== 'cancelled') aviso(e?.code === 'rate_limited' ? 'A IA está ocupada agora. Usei a leitura simples, por palavras.' : 'A IA não conseguiu ler esta resposta. Usei a leitura simples, por palavras.');
  } finally { delete amb.pensando[id]; limpaRasc(id); agendar(); }
}
