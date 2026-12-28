/* Tela Mensagens: os textos prontos (com variações A e B), as cadências de follow-up e o roteiro (tipos de resposta e perguntas). */
import { C, S, ui, amb, html, guia, ICO, opcoes, plural, lead, agora, telas, acoes, entradas, mudancas, envios, abrir, fechar, confirmar, aviso, gravar, salvarCfg, falhou, agendar, emLotes, tempTag, sinal, nomeEtapa, $ } from './base.js';
import { IA_FORA } from './envio.js';
import { padroes } from './padroes.js';

const ABAS = [['modelos', 'Modelos'], ['cadencias', 'Cadências'], ['roteiro', 'Roteiro']];
const TIPO_NOME = Object.fromEntries(C.TIPOS);
const VARS = ['nome', 'nome_completo', 'empresa', 'segmento', 'cidade', 'eu', 'agencia', 'link_agenda'], VARS_CALL = ['closer', 'data_call', 'hora_call'];
const ETAPAS_INT = ['respondeu', 'qualificando', 'qualificado', 'perdido'];
const UM_SO = ['abertura', 'reativacao', 'confirmacao', 'lembrete_vespera', 'lembrete_2h'];      // tipos que o painel usa sozinho: vale a primeira da lista
const MAX_VAR = 4, MAX_PASSOS = 8, MAX_PERG = 12;
const quem = l => l.nome || C.telBonito(l.tel);

telas.mensagens = () => html`<header class="cab"><div><h1>Mensagens</h1><p class="sub">Os textos prontos, os follow-ups e o roteiro que o painel usa para preparar cada mensagem.</p></div>
    <div class="troca" role="group" aria-label="O que ver">${ABAS.map(([a, t]) => html`<button class="btn ${ui.msgAba === a ? 'on' : ''}" data-a="msg-aba" data-v="${a}" aria-pressed="${ui.msgAba === a}">${t}</button>`)}</div></header>
  ${ui.msgAba === 'cadencias' ? abaCadencias() : ui.msgAba === 'roteiro' ? abaRoteiro() : abaModelos()}`;
acoes['msg-aba'] = el => { ui.msgAba = el.dataset.v; agendar(); };

/* ---------- resultados por variação: quantos responderam em até 2 dias ---------- */
const linhas = (est, id, n) => Array.from({ length: n }, (_, v) => est.find(x => x.mod === id && x.v === v) || { mod: id, v, env: 0, base: 0, resp: 0, calls: 0 });
const veredito = v => !v ? '' : v.cedo ? `Ainda cedo para apontar a melhor: faltam ${plural(v.falta, 'envio', 'envios')} na variação que tem menos.` : v.empate ? 'Por enquanto, as variações estão empatadas.' : `A variação ${C.LETRA(v.v)} faz mais gente responder.`;
function desempenho(vs, rotulo = 'Responderam') {
  if (!vs.some(x => x.env)) return html`<p class="sub">Ainda sem envios.</p>`;
  const w = vs.length > 1 ? C.vencedor(vs) : null;
  return html`<ul class="ab">${vs.map(x => { const pct = x.base ? Math.round(x.resp / x.base * 100) : null;
    return html`<li class="${w && w.v === x.v ? 'top' : ''}"><span class="ab-l">${vs.length > 1 ? C.LETRA(x.v) : rotulo}</span><span class="barra" style="--c:var(--e-respondeu)"><i style="width:${pct ?? 0}%"></i></span>
      <span class="ab-n">${pct == null ? '–' : pct + '%'} <small>${x.base ? `de ${x.base}` : x.env ? 'medindo' : 'sem envios'}</small></span></li>`; })}</ul>
    ${vs.length > 1 ? html`<p class="sub">${veredito(C.vencedor(vs))}</p>` : ''}`;
}
/* O texto do modelo, fácil de ler: {{nome}} vira uma etiqueta "nome" e {Oi|Olá} mostra só o primeiro trecho. */
function legivel(t) {
  const vs = [];
  const s = String(t || '').replace(/\{\{\s*(\w+)\s*(?:\|[^}]*)?\}\}/g, (_, k) => { vs.push(C.ROTULO_VAR[k] || k); return `\u0001${vs.length - 1}\u0002`; }).replace(/\{([^{}]*\|[^{}]*)\}/g, (_, o) => o.split('|')[0]);
  return s.split(/\u0001(\d+)\u0002/).map((p, i) => i % 2 ? html`<span class="v">${vs[+p]}</span>` : p);
}
const exemplos = () => html`<section class="bloco"><h2>Começar com os exemplos</h2><p class="sub">Grava as mensagens, a cadência e o roteiro de exemplo, só no que ainda estiver vazio. Depois é só ajustar ao seu jeito.</p>
  <div class="botoes"><button class="btn pri" data-a="msg-exemplo">Usar as mensagens de exemplo</button></div></section>`;

/* ================= Modelos ================= */
function abaModelos() {
  if (!S.modelos.length) return guia({ icone: ICO.mensagem, titulo: 'Nenhuma mensagem pronta ainda', texto: 'As mensagens prontas são o roteiro do painel: o 1º contato, os follow-ups e os avisos da call. O painel preenche o nome do lead e da empresa sozinho.',
    passos: ['Comece com as mensagens de exemplo: abertura, 3 follow-ups, convite, confirmação e lembretes da call.', 'Ajuste cada uma ao jeito da agência. Você pode ter até 4 variações de cada mensagem, e o painel mostra qual responde mais.', 'O seu roteiro está num Google Docs? Em Dados e conexões, o painel lê o documento e o seu Claude ajuda a montar as mensagens.'],
    botoes: html`<button class="btn pri" data-a="msg-exemplo">Usar as mensagens de exemplo</button><button class="btn" data-a="mod-abrir" data-id="">Nova mensagem</button><button class="btn" data-a="ir-sec" data-t="importar" data-s="dc-roteiro">Trazer o roteiro do Google Docs</button>` });
  const est = C.porModelo(S, null, agora()), pos = t => C.TIPOS.findIndex(([k]) => k === C.tipoBase(t));
  const ms = [...S.modelos].sort((a, b) => pos(a.tipo) - pos(b.tipo) || (a.tipo < b.tipo ? -1 : a.tipo > b.tipo ? 1 : 0) || (a.ordem ?? 99) - (b.ordem ?? 99));
  return html`<div class="lado"><p class="sub intro">Com duas variações ou mais, cada lead recebe uma delas, sempre a mesma. As barras mostram quantos responderam em até 2 dias.</p><button class="btn pri" data-a="mod-abrir" data-id="">Nova mensagem</button></div>
    <ul class="mods">${ms.map(m => cartaoMod(m, est, melhor(est)))}</ul>
    ${!S.cadencias.length || !S.intencoes.length || !S.perguntas.length ? exemplos() : ''}`;
}
/* A mensagem que mais faz o lead responder, entre as que já têm 20 envios medidos ou mais (só aponta com duas ou mais). */
function melhor(est) {
  const por = {}; for (const x of est) { const g = por[x.mod] ||= { base: 0, resp: 0 }; g.base += x.base; g.resp += x.resp; }
  const ok = Object.entries(por).filter(([id, g]) => !id.startsWith('int-') && g.base >= 20);
  if (ok.length < 2) return null;
  return ok.reduce((m, [id, g]) => !m || g.resp / g.base > m.t ? { id, t: g.resp / g.base } : m, null).id;
}
function cartaoMod(m, est, melhorId) {
  const u = C.usoModelo(S, m.id);
  return html`<li class="mod-c ${m.ativo === false ? 'off' : ''} ${m.id === melhorId ? 'campea' : ''}"><header class="lado"><span class="sit">${TIPO_NOME[C.tipoBase(m.tipo)]}${m.ativo === false ? ' · fora de uso' : ''}</span>${m.id === melhorId ? html`<span class="pill r">Mais responde</span>` : ''}<h3>${m.nome}</h3></header>
    <p class="modelo-txt">${legivel(m.variantes?.[0])}</p>
    <p class="sub">${plural(m.variantes?.length || 0, 'variação', 'variações')}${u.cad.length ? ` · ${u.cad.join('; ')}` : ''}${m.arquivo ? ' · com material' : ''}</p>
    ${desempenho(linhas(est, m.id, m.variantes?.length || 0))}
    <div class="botoes"><button class="btn min" data-a="mod-abrir" data-id="${m.id}">Editar</button></div></li>`;
}

/* ---------- a janela de edição: serve para as mensagens e para as respostas prontas do roteiro ---------- */
const EX = [{ id: 'ex-1', nome: 'Ana Souza', empresa: 'Padaria Pão Quente', segmento: 'padaria', cidade: 'Campinas' }, { id: 'ex-2', nome: 'Carlos Lima', empresa: '', segmento: '', cidade: '' }];
const opcoesLead = () => [['ex-1', 'Lead de exemplo, com empresa'], ['ex-2', 'Lead de exemplo, sem empresa'],
  ...S.leads.filter(l => !l.naoContatar).sort((a, b) => a.upd < b.upd ? 1 : -1).slice(0, 15).map(l => [l.id, quem(l)])];
const leadPrevia = () => EX.find(x => x.id === ui.ed.lead) || lead(ui.ed.lead) || EX[0];
function abrirEditor(kind, id) {
  const f = kind === 'mod' ? S.modelos.find(m => m.id === id) : S.intencoes.find(i => i.id === id);
  ui.ed = { kind, id: f ? id : null, nome: f?.nome || '', tipo: f ? C.tipoBase(f.tipo) : 'followup', variantes: f?.variantes?.length ? [...f.variantes] : [''], arquivo: f?.arquivo || '', ativo: f ? f.ativo !== false : true,
    sinais: (f?.sinais || []).join('\n'), etapa: f ? f.etapa || '' : 'qualificando', temperatura: f?.temperatura || '', lead: 'ex-1', sorteio: 0, mexeu: false, erro: '', ideia: '' };
  abrir(editor, 'larga');
}
acoes['mod-abrir'] = el => abrirEditor('mod', el.dataset.id);
acoes['int-abrir'] = el => abrirEditor('int', el.dataset.id);
const deCall = d => d.kind === 'mod' && C.DE_CALL.has(d.tipo);
const callExemplo = () => ({ closer: S.cfg.closers[0] || '', em: C.spEm(C.proxUtil(S.cfg, C.maisDias(C.spDia(agora()), 1)), '15:00').toISOString() });

function editor() {
  const d = ui.ed; if (!d) return '';
  const mod = d.kind === 'mod', f = mod ? S.modelos.find(m => m.id === d.id) : S.intencoes.find(i => i.id === d.id);
  if (d.id && !f) return html`<div class="jan"><header class="jt"><h2>Isto foi apagado</h2><button class="btn" data-a="fechar">Fechar</button></header></div>`;
  const chave = mod ? d.id : 'int-' + d.id, est = d.id ? linhas(C.porModelo(S, null, agora()), chave, f.variantes?.length || 0) : [], u = d.id ? C.usoModelo(S, chave) : { cad: [], env: 0 };
  const vars = [...VARS, ...(deCall(d) ? VARS_CALL : [])];
  const titulo = d.id ? (mod ? 'Editar mensagem' : 'Editar tipo de resposta') : (mod ? 'Nova mensagem' : 'Novo tipo de resposta');
  const stat = i => { const x = est[i]; return x?.env && f.variantes[i] === d.variantes[i] ? html`<small>${x.base ? `${Math.round(x.resp / x.base * 100)}% ${mod ? 'responderam' : 'continuaram'}, de ${x.base}` : `${plural(x.env, 'envio', 'envios')}, medindo`}</small>` : ''; };
  return html`<form class="jan" data-f="ed-salvar">
    <header class="jt"><div><h2>${titulo}</h2>${d.id ? html`<p class="sub">${[...u.cad, u.env ? `usada ${plural(u.env, 'vez', 'vezes')}` : 'ainda não foi usada'].join(' · ')}</p>` : ''}</div><button type="button" class="btn" data-a="fechar">Fechar</button></header>
    <div class="duas">
      <div class="col">
        <div class="grade">
          <label for="ed-nome">${mod ? 'Nome da mensagem' : 'Quando o lead…'}<input id="ed-nome" data-i="ed" data-k="nome" value="${d.nome}" maxlength="60" required placeholder="${mod ? 'Ex.: Abertura curta' : 'Ex.: Pediu preço'}" ${d.id ? '' : 'data-foco'}></label>
          ${mod ? html`<label for="ed-tipo">Para que serve<select id="ed-tipo" data-c="ed" data-k="tipo">${opcoes(C.TIPOS, d.tipo)}</select></label>` : ''}
        </div>
        ${mod ? '' : html`<label for="ed-sinais">Exemplos do que o lead escreve, um por linha<textarea id="ed-sinais" data-i="ed" data-k="sinais" rows="4" maxlength="1500">${d.sinais}</textarea></label>
          <p class="sub">A IA usa estes exemplos para reconhecer o tipo de resposta. Sem a IA, o painel procura estas palavras na mensagem do lead.</p>`}
        <fieldset class="vars"><legend>${mod ? 'Texto da mensagem' : 'Resposta pronta'}</legend>
          ${d.variantes.map((v, i) => html`<div class="var"><div class="lado"><label for="ed-v${i}">${d.variantes.length > 1 ? `Variação ${C.LETRA(i)}` : 'Texto'}</label>${stat(i)}
              ${d.variantes.length > 1 ? html`<button type="button" class="link" data-a="ed-tirar" data-v="${i}">Tirar a variação ${C.LETRA(i)}</button>` : ''}</div>
            <textarea id="ed-v${i}" data-i="ed" data-v="${i}" data-campo rows="5" maxlength="1500" placeholder="${mod ? 'Escreva a mensagem' : 'Deixe vazio se este caso sempre precisa de você'}">${v}</textarea></div>`)}
        </fieldset>
        <div class="inserir"><p class="sub">Inserir no texto, onde está o cursor:</p>
          <div class="botoes">${vars.map(k => html`<button type="button" class="btn min" data-a="ed-var" data-x="{{${k}}}" data-semfoco>${C.ROTULO_VAR[k]}</button>`)}<button type="button" class="btn min" data-a="ed-var" data-x="{Oi|Olá}" data-semfoco>trecho que muda</button></div></div>
        <div class="botoes">
          ${d.variantes.length < MAX_VAR ? html`<button type="button" class="btn" data-a="ed-mais">Adicionar a variação ${C.LETRA(d.variantes.length)}</button>` : ''}
          ${amb.sample && !amb.iaOff && d.variantes.length < MAX_VAR ? html`<button type="button" class="btn" data-a="ed-ia" ${d.pensando ? 'disabled' : ''}>${d.pensando ? 'A IA está escrevendo…' : 'Pedir uma variação à IA'}</button>` : ''}</div>
        ${d.ideia ? html`<p class="nota">A IA escreveu a variação ${C.LETRA(d.variantes.length - 1)}: ${d.ideia} Leia e ajuste antes de salvar.</p>` : ''}
        ${mod ? html`<label for="ed-arq">Link de um material para mandar junto (opcional)<input id="ed-arq" data-i="ed" data-k="arquivo" type="url" value="${d.arquivo}" maxlength="300" placeholder="https://"></label>
          <label class="marca-c" for="ed-ativo"><input id="ed-ativo" type="checkbox" data-c="ed" data-k="ativo" ${d.ativo ? 'checked' : ''}>Em uso</label>`
        : html`<div class="grade">
          <label for="ed-etapa">Depois que você responde, o lead vai para<select id="ed-etapa" data-c="ed" data-k="etapa">${opcoes([['', 'Continua na mesma etapa'], ...ETAPAS_INT.map(e => [e, nomeEtapa(e)])], d.etapa)}</select></label>
          <label for="ed-temp">Temperatura do lead<select id="ed-temp" data-c="ed" data-k="temperatura">${opcoes([['', 'Não muda'], ['quente', 'Quente'], ['morno', 'Morno'], ['frio', 'Frio']], d.temperatura)}</select></label></div>`}
      </div>
      <div class="col">
        <section><div class="lado"><h3>Prévia</h3><button type="button" class="link" data-a="ed-sortear">Sortear os trechos de novo</button></div>
          <label for="ed-lead">Como fica para<select id="ed-lead" data-c="ed-lead">${opcoes(opcoesLead(), d.lead)}</select></label>
          <div id="ed-previa">${previa()}</div></section>
        <div id="ed-checa">${checagem()}</div>
        <section class="regras"><h3>Como escrever</h3><ul>
          <li><b>{{nome}}</b> vira o primeiro nome do lead. Use os botões de inserir para não errar.</li>
          <li><b>{{empresa|o seu negócio}}</b>: quando o lead não tem empresa, entra o texto depois da barra.</li>
          <li><b>{Oi|Olá}</b>: o painel sorteia um dos trechos para cada lead. As mensagens não saem todas iguais, o que ajuda a proteger os números.</li>
          <li>${mod ? 'Com duas variações ou mais, cada lead recebe uma, sempre a mesma, e o painel compara qual faz mais gente responder.' : 'A IA só escolhe entre as respostas prontas. Ela nunca inventa preço, prazo ou promessa.'}</li></ul></section>
      </div>
    </div>
    <p id="ed-erro" class="erro" role="alert">${d.erro}</p>
    <div class="botoes fim">${d.id ? html`<button type="button" class="btn per" data-a="ed-apagar">Apagar</button>` : ''}<button type="button" class="btn" data-a="fechar">Cancelar</button><button class="btn pri">Salvar</button></div></form>`;
}
function previa() {
  const d = ui.ed, l = leadPrevia(), extra = deCall(d) ? C.extraCall(callExemplo()) : {};
  return d.variantes.map((v, i) => {
    const t = C.montar(v, l, S.cfg, extra, `${l.id}${d.id || 'novo'}${i}:${d.sorteio}`), falta = C.lacunas(t);
    return html`<div class="pv-var">${d.variantes.length > 1 ? html`<p class="sit">Variação ${C.LETRA(i)}</p>` : ''}
      ${v.trim() ? html`<ol class="tl"><li class="out"><p>${t}</p></li></ol>` : html`<p class="sub">${d.kind === 'mod' ? 'Ainda sem texto.' : 'Sem resposta pronta: quando o lead responder assim, a resposta fica como "precisa de você".'}</p>`}
      ${falta.length ? html`<p class="sub">Faltou: ${falta.join(', ')}. ${falta.some(x => ['seu nome', 'nome da agência', 'link da agenda'].includes(x)) ? 'Preencha em Configurações. ' : ''}${falta.some(x => ['empresa', 'segmento', 'cidade', 'nome', 'nome completo'].includes(x)) ? 'Para um lead sem esse dado, escreva um texto reserva, assim: {{empresa|o seu negócio}}.' : ''}</p>` : ''}</div>`;
  });
}
function checagem() {
  const d = ui.ed, itens = [];
  d.variantes.forEach((v, i) => {
    if (!v.trim()) return;
    const c = C.checarTexto(v, deCall(d)), pre = d.variantes.length > 1 ? `Variação ${C.LETRA(i)}: ` : '';
    c.erros.forEach(e => itens.push(['critico', pre + e])); c.avisos.forEach(a => itens.push(['alerta', pre + a]));
  });
  if (d.kind === 'mod' && d.ativo) {
    const outra = UM_SO.includes(d.tipo) && S.modelos.find(m => m.id !== d.id && m.ativo !== false && C.tipoBase(m.tipo) === d.tipo);
    if (outra) itens.push(['info', `Já existe outra mensagem de "${TIPO_NOME[d.tipo]}" em uso: ${outra.nome}. O painel usa a primeira da lista. Para testar textos diferentes, use variações na mesma mensagem.`]);
    if (d.tipo === 'followup' && !(d.id && C.usoModelo(S, d.id).cad.length)) itens.push(['info', 'Para sair sozinha na lista do dia, coloque esta mensagem num passo da cadência, na aba Cadências.']);
    if (['convite', 'outro'].includes(d.tipo)) itens.push(['info', 'Esta mensagem não entra sozinha na lista do dia. Na hora de enviar, escolha em "Usar outra mensagem pronta".']);
  }
  return itens.length ? html`<ul class="avisos">${itens.map(([n, t]) => html`<li>${sinal(n)}<span>${t}</span></li>`)}</ul>` : '';
}
const vivo = () => { if ($('ed-previa')) $('ed-previa').innerHTML = String(html`${previa()}`); if ($('ed-checa')) $('ed-checa').innerHTML = String(checagem()); };
entradas.ed = el => {
  const d = ui.ed; if (!d) return;
  if (el.dataset.v != null) d.variantes[+el.dataset.v] = el.value; else d[el.dataset.k] = el.value;
  d.mexeu = true; d.erro = ''; $('ed-erro').textContent = ''; vivo();
};
mudancas.ed = el => { const d = ui.ed; if (!d) return; d[el.dataset.k] = el.type === 'checkbox' ? el.checked : el.value; d.mexeu = true; agendar(); };
mudancas['ed-lead'] = el => { if (ui.ed) { ui.ed.lead = el.value; vivo(); } };
acoes['ed-sortear'] = () => { if (ui.ed) { ui.ed.sorteio++; vivo(); } };
acoes['ed-mais'] = () => {
  const d = ui.ed; if (!d || d.variantes.length >= MAX_VAR) return;
  d.variantes.push(''); d.mexeu = true; agendar(); setTimeout(() => $('ed-v' + (d.variantes.length - 1))?.focus(), 80);
};
acoes['ed-tirar'] = async el => {
  const d = ui.ed, i = +el.dataset.v; if (!d || d.variantes.length < 2) return;
  if (d.variantes[i].trim() && !await confirmar({ titulo: `Tirar a variação ${C.LETRA(i)}?`, texto: 'O texto dela sai quando você salvar, e os números dela deixam de aparecer.', ok: 'Tirar' })) return;
  d.variantes.splice(i, 1); d.mexeu = true; d.ideia = ''; agendar();
};
/* Insere {{nome}} e companhia onde está o cursor, no último texto em que ela clicou. */
acoes['ed-var'] = el => {
  let ta = document.activeElement;
  if (!ta?.matches?.('textarea[data-campo]')) {
    const u = ui.ultCampo; ta = (u && $(u.id)) || $('ed-v0'); if (!ta) return;
    ta.focus(); if (u?.id === ta.id) ta.setSelectionRange(u.ini, u.fim); else ta.setSelectionRange(ta.value.length, ta.value.length);
  }
  ta.setRangeText(el.dataset.x, ta.selectionStart, ta.selectionEnd, 'end');
  ta.dispatchEvent(new Event('input', { bubbles: true }));
};
acoes['ed-ia'] = async () => {
  const d = ui.ed; if (!d || !amb.sample || amb.iaOff || d.pensando) return;
  const atuais = d.variantes.map(v => v.trim()).filter(Boolean);
  if (!atuais.length) return aviso('Escreva primeiro o texto. A IA cria a variação a partir dele.');
  const mod = d.kind === 'mod', f = d.id && (mod ? S.modelos.find(m => m.id === d.id) : S.intencoes.find(i => i.id === d.id));
  const est = f && atuais.every((v, i) => f.variantes?.[i] === v) ? linhas(C.porModelo(S, null, agora()), mod ? d.id : 'int-' + d.id, atuais.length) : [];
  const objetivo = mod ? `${d.nome || 'Mensagem'}: ${TIPO_NOME[d.tipo] || 'mensagem'}` : `Resposta para quando o lead: ${d.nome || 'responde'}`;
  d.pensando = true; agendar();
  try {
    const r = C.lerVariacao(await amb.sample.json(C.pedidoVariacao(objetivo, atuais, est)), deCall(d));
    if (!r) aviso('A IA não trouxe uma variação que dê para usar. Tente de novo.');
    else if (ui.ed === d) { d.variantes = [...atuais, r.texto].slice(0, MAX_VAR); d.ideia = r.ideia; d.mexeu = true; }
  } catch (e) {
    if (IA_FORA.includes(e?.code)) { amb.iaOff = true; aviso('A IA não está disponível neste painel.'); }
    else if (e?.code !== 'cancelled') aviso(e?.code === 'rate_limited' ? 'A IA está ocupada agora. Tente daqui a pouco.' : 'A IA não conseguiu escrever agora. Tente de novo.');
  } finally { d.pensando = false; agendar(); }
};
envios['ed-salvar'] = async () => {
  const d = ui.ed; if (!d) return;
  const erro = m => { d.erro = m; $('ed-erro').textContent = m; }, mod = d.kind === 'mod', lista = mod ? S.modelos : S.intencoes;
  const nome = d.nome.trim().slice(0, 60), variantes = d.variantes.map(v => v.trim());
  if (!nome) return erro('Dê um nome.');
  if (lista.some(x => x.id !== d.id && C.semAcento(x.nome) === C.semAcento(nome))) return erro('Já existe outra com este nome.');
  const vazia = variantes.findIndex(v => !v);
  if (vazia >= 0 && variantes.length > 1) return erro(`A variação ${C.LETRA(vazia)} está vazia. Escreva ou tire.`);
  if (mod && !variantes[0]) return erro('Escreva o texto da mensagem.');
  for (const [i, v] of variantes.entries()) { const c = C.checarTexto(v, deCall(d)); if (v && c.erros.length) return erro((variantes.length > 1 ? `Variação ${C.LETRA(i)}: ` : '') + c.erros[0]); }
  const velho = lista.find(x => x.id === d.id), ag = agora(), textos = variantes.filter(Boolean);
  let doc;
  if (mod) {
    const arquivo = d.arquivo.trim(), cad = d.id ? C.usoModelo(S, d.id).cad : [];
    if (arquivo && !/^https:\/\/\S+$/.test(arquivo)) return erro('O link do material precisa começar com https://');
    if (!d.ativo && cad.length) return erro(`Esta mensagem está na cadência (${cad.join('; ')}). Troque lá antes de tirar de uso.`);
    doc = { nome, tipo: velho && C.tipoBase(velho.tipo) === d.tipo ? velho.tipo : d.tipo, variantes: textos, desde: C.desdeNovo(velho, textos, ag), arquivo, ativo: !!d.ativo };
  } else doc = { nome, sinais: [...new Set(d.sinais.split('\n').map(x => x.trim()).filter(Boolean))].slice(0, 30), variantes: textos, desde: C.desdeNovo(velho, textos, ag), etapa: ETAPAS_INT.includes(d.etapa) ? d.etapa : '', temperatura: d.temperatura || null };
  const col = mod ? 'modelos' : 'intencoes';
  try {
    if (velho) await gravar(`${col}/${velho.id}`, doc);
    else await gravar(`${col}/${C.novoId(mod ? 'm' : 't')}`, { ...doc, ordem: Math.max(-1, ...lista.map(x => x.ordem ?? 0)) + 1 }, 'set');
  } catch (e) { return falhou(e); }
  ui.ed = null; fechar(); aviso(mod ? `Mensagem "${nome}" salva.` : `Tipo de resposta "${nome}" salvo.`);
};
acoes['ed-apagar'] = async () => {
  const d = ui.ed; if (!d?.id) return;
  const mod = d.kind === 'mod', cad = mod ? C.usoModelo(S, d.id).cad : [], esperam = mod ? 0 : S.leads.filter(l => l.pend && l.ia?.intencao === d.id).length;
  if (cad.length) return aviso(`Esta mensagem está na cadência (${cad.join('; ')}). Troque lá antes de apagar.`);
  if (!await confirmar({ titulo: `Apagar "${d.nome}"?`, ok: 'Apagar', perigo: true,
    texto: mod ? 'A mensagem sai da lista e os números dela deixam de aparecer. O que já foi enviado continua na conversa de cada lead. Não dá para desfazer.' : `Este tipo de resposta sai do roteiro.${esperam ? ` ${plural(esperam, 'lead que espera resposta vai', 'leads que esperam resposta vão')} aparecer como "precisa de você".` : ''} Não dá para desfazer.` })) return;
  try { await gravar(`${mod ? 'modelos' : 'intencoes'}/${d.id}`, null, 'delete'); } catch (e) { return falhou(e); }
  ui.ed = null; fechar(); aviso('Apagado.');
};

/* ================= Cadências ================= */
const padraoAtual = () => S.cadencias.find(c => c.id === S.cfg.cadPadrao)?.id || S.cadencias[0]?.id;
const nomeMod = id => S.modelos.find(m => m.id === id)?.nome || 'mensagem apagada';
function abaCadencias() {
  if (!S.cadencias.length) return html`<section class="vazio"><h2>Nenhuma cadência ainda</h2><p>A cadência diz quando sai cada follow-up para quem ainda não respondeu.</p>
    <div class="botoes">${!S.modelos.length ? html`<button class="btn pri" data-a="msg-exemplo">Usar as mensagens de exemplo</button>` : ''}<button class="btn ${S.modelos.length ? 'pri' : ''}" data-a="cad-abrir" data-id="">Nova cadência</button></div></section>`;
  const p = padraoAtual();
  return html`<div class="lado"><p class="sub intro">Quem responde sai da cadência na hora. Um follow-up que cairia num dia sem envio passa para o próximo dia de envio.</p><button class="btn" data-a="cad-abrir" data-id="">Nova cadência</button></div>
    <div class="cads">${S.cadencias.map(c => cartaoCad(c, c.id === p))}</div>`;
}
function cartaoCad(c, padrao) {
  const agoraNela = S.leads.filter(l => (l.cad?.id || padraoAtual()) === c.id && l.prox?.tipo === 'cadencia' && !C.FORA.has(l.etapa)).length;
  return html`<section class="bloco cad-c"><header class="lado"><h2>${c.nome}</h2>${padrao ? html`<span class="sit">usada nos leads novos</span>` : html`<button class="link" data-a="cad-padrao" data-id="${c.id}">Usar nos leads novos</button>`}</header>
    <ol class="passos">${(c.passos || []).map((p, i) => html`<li><b class="dia">${i ? 'D+' + p.dia : 'D0'}</b><div><b>${i ? `Follow-up ${i}` : '1º contato'}</b>
        <span class="sub">${i ? `${plural(p.dia, 'dia', 'dias')} depois do 1º contato, às ${p.hora}` : 'assim que o lead entra, no horário de envio'}</span><span>${nomeMod(p.modelo)}</span></div></li>`)}
      <li class="fim"><b class="dia">Fim</b><div><span class="sub">Sem resposta 3 dias depois do último follow-up, o painel sugere encerrar como Sem resposta.</span></div></li></ol>
    <p class="sub">${plural(agoraNela, 'lead está', 'leads estão')} nesta cadência agora.</p>
    <div class="botoes"><button class="btn" data-a="cad-abrir" data-id="${c.id}">Editar</button></div></section>`;
}
function abrirCad(id) {
  const c = S.cadencias.find(x => x.id === id), ab = S.modelos.find(m => m.tipo === 'abertura' && m.ativo !== false)?.id || '';
  ui.edCad = c ? { id, nome: c.nome, passos: (c.passos || []).map(p => ({ ...p })), padrao: id === padraoAtual(), mexeu: false, erro: '' }
    : { id: null, nome: '', passos: [{ dia: 0, hora: S.cfg.horario.ini, modelo: ab }, { dia: 1, hora: '10:30', modelo: '' }, { dia: 3, hora: '14:30', modelo: '' }], padrao: !S.cadencias.length, mexeu: false, erro: '' };
  abrir(edCad, 'larga');
}
acoes['cad-abrir'] = el => abrirCad(el.dataset.id);
function edCad() {
  const d = ui.edCad; if (!d) return '';
  if (d.id && !S.cadencias.some(c => c.id === d.id)) return html`<div class="jan"><header class="jt"><h2>Esta cadência foi apagada</h2><button class="btn" data-a="fechar">Fechar</button></header></div>`;
  const ops = [['', 'Escolha a mensagem'], ...S.modelos.filter(m => m.ativo !== false && m.variantes?.length).map(m => [m.id, m.nome])], eh = d.id && d.id === padraoAtual();
  return html`<form class="jan" data-f="cad-salvar"><header class="jt"><h2>${d.id ? 'Editar cadência' : 'Nova cadência'}</h2><button type="button" class="btn" data-a="fechar">Fechar</button></header>
    <label for="cd-nome">Nome da cadência<input id="cd-nome" data-i="cad" data-k="nome" value="${d.nome}" maxlength="60" required ${d.id ? '' : 'data-foco'}></label>
    <ol class="passos-ed">${d.passos.map((p, i) => html`<li><h3>${i ? `Follow-up ${i}` : '1º contato'}</h3>
      ${i ? '' : html`<p class="sub">Sai assim que o lead entra, dentro do horário de envio.</p>`}
      <div class="linha-form">
        ${i ? html`<label for="cd-dia${i}">Dias depois do 1º contato<input id="cd-dia${i}" type="number" min="1" max="60" required data-i="cad" data-n="${i}" data-k="dia" value="${p.dia}"></label>
          <label for="cd-hora${i}">Horário<input id="cd-hora${i}" type="time" required data-i="cad" data-n="${i}" data-k="hora" value="${p.hora}"></label>` : ''}
        <label for="cd-mod${i}" class="largo">Mensagem<select id="cd-mod${i}" data-c="cad" data-n="${i}" data-k="modelo">${opcoes(ops, p.modelo)}</select></label>
        ${i ? html`<button type="button" class="btn" data-a="cad-tirar" data-n="${i}">Tirar</button>` : ''}</div></li>`)}</ol>
    ${d.passos.length < MAX_PASSOS ? html`<div class="botoes"><button type="button" class="btn" data-a="cad-mais">Adicionar follow-up</button></div>` : ''}
    ${eh ? html`<p class="sub">Esta é a cadência usada nos leads novos.</p>` : html`<label class="marca-c" for="cd-padrao"><input id="cd-padrao" type="checkbox" data-c="cad" data-k="padrao" ${d.padrao ? 'checked' : ''}>Usar nos leads novos</label>`}
    <p class="sub">As mudanças valem para os próximos envios. Quem já está na cadência continua do passo em que está.</p>
    <p id="cd-erro" class="erro" role="alert">${d.erro}</p>
    <div class="botoes fim">${d.id ? html`<button type="button" class="btn per" data-a="cad-apagar">Apagar cadência</button>` : ''}<button type="button" class="btn" data-a="fechar">Cancelar</button><button class="btn pri">Salvar</button></div></form>`;
}
const poe = (el, v) => { const d = ui.edCad; if (!d) return; if (el.dataset.n != null) d.passos[+el.dataset.n][el.dataset.k] = v; else d[el.dataset.k] = v; d.mexeu = true; d.erro = ''; if ($('cd-erro')) $('cd-erro').textContent = ''; };
entradas.cad = el => poe(el, el.dataset.k === 'dia' ? Math.round(Number(el.value)) : el.value);
mudancas.cad = el => poe(el, el.type === 'checkbox' ? el.checked : el.value);
acoes['cad-mais'] = () => {
  const d = ui.edCad; if (!d || d.passos.length >= MAX_PASSOS) return;
  const u = d.passos.at(-1); d.passos.push({ dia: Math.min(60, (u?.dia || 0) + (d.passos.length > 1 ? 4 : 1)), hora: '10:00', modelo: '' }); d.mexeu = true; agendar();
};
acoes['cad-tirar'] = el => { const d = ui.edCad; if (!d) return; d.passos.splice(+el.dataset.n, 1); d.mexeu = true; agendar(); };
envios['cad-salvar'] = async () => {
  const d = ui.edCad; if (!d) return;
  const erro = m => { d.erro = m; $('cd-erro').textContent = m; }, nome = d.nome.trim().slice(0, 60);
  if (!nome) return erro('Dê um nome para a cadência.');
  if (S.cadencias.some(c => c.id !== d.id && C.semAcento(c.nome) === C.semAcento(nome))) return erro('Já existe outra cadência com este nome.');
  const passos = d.passos.map((p, i) => ({ dia: i ? Math.round(Number(p.dia)) : 0, hora: i ? p.hora : S.cfg.horario.ini, modelo: p.modelo }));
  const e = C.checarCadencia(S, passos); if (e) return erro(e);
  const velha = S.cadencias.find(c => c.id === d.id), id = velha?.id || C.novoId('k');
  if (velha && passos.length < (velha.passos || []).length) {
    const alem = S.leads.filter(l => (l.cad?.id || padraoAtual()) === id && l.prox?.tipo === 'cadencia' && l.cad?.passo >= passos.length && !C.FORA.has(l.etapa)).length;
    if (alem && !await confirmar({ titulo: 'Encurtar a cadência?', texto: `${plural(alem, 'lead já passou', 'leads já passaram')} do último follow-up que fica. Na data do próximo follow-up, ${alem === 1 ? 'ele aparece' : 'eles aparecem'} para encerrar como Sem resposta.`, ok: 'Encurtar' })) return;
  }
  try {
    await (velha ? gravar('cadencias/' + id, { nome, passos }) : gravar('cadencias/' + id, { nome, passos, ordem: S.cadencias.length }, 'set'));
    if (d.padrao && S.cfg.cadPadrao !== id) await salvarCfg({ cadPadrao: id });
  } catch (x) { return falhou(x); }
  ui.edCad = null; fechar(); aviso('Cadência salva.');
};
acoes['cad-apagar'] = async () => {
  const d = ui.edCad; if (!d?.id) return;
  if (d.id === padraoAtual()) return aviso('Esta é a cadência dos leads novos. Escolha outra para os leads novos antes de apagar.');
  const usam = S.leads.filter(l => l.cad?.id === d.id && !C.FORA.has(l.etapa) && l.etapa !== 'fechou').length;
  if (usam) return aviso(`${plural(usam, 'lead ainda usa', 'leads ainda usam')} esta cadência. Troque na ficha de cada um antes de apagar.`);
  if (!await confirmar({ titulo: `Apagar a cadência "${d.nome}"?`, texto: 'Não dá para desfazer.', ok: 'Apagar', perigo: true })) return;
  try { await gravar('cadencias/' + d.id, null, 'delete'); } catch (e) { return falhou(e); }
  ui.edCad = null; fechar(); aviso('Cadência apagada.');
};
acoes['cad-padrao'] = el => salvarCfg({ cadPadrao: el.dataset.id }).then(() => aviso('Pronto: os leads novos seguem esta cadência.'), falhou);

/* ================= Roteiro: tipos de resposta e perguntas ================= */
function abaRoteiro() {
  const ints = S.intencoes.filter(i => i.id !== 'sair'), est = C.porModelo(S, null, agora());
  return html`<section><div class="cab"><div><h2>Tipos de resposta do lead</h2><p class="sub intro">Quando um lead responde, a IA escolhe um destes tipos e prepara a resposta pronta. Se nenhum servir, a resposta aparece como "precisa de você", com um rascunho da IA.</p></div>
      <button class="btn" data-a="int-abrir" data-id="">Novo tipo de resposta</button></div>
    ${ints.length ? html`<ul class="mods">${ints.map(i => cartaoInt(i, est))}</ul>` : html`<p class="sub">Nenhum tipo de resposta ainda.</p>`}
    <p class="saida">${sinal('info')}<span><b>Pediu para sair</b> é fixo: a pessoa vira Não contatar na hora e nada mais é preparado para ela. As palavras que contam como pedido de saída ficam em <a href="#config">Configurações</a>.</span></p></section>
    ${formPerguntas()}
    ${!S.modelos.length || !S.cadencias.length || !S.intencoes.length || !S.perguntas.length ? exemplos() : ''}`;
}
function cartaoInt(i, est) {
  const u = C.usoModelo(S, 'int-' + i.id), n = i.variantes?.length || 0;
  return html`<li class="mod-c"><header class="lado"><h3>${i.nome}</h3>${tempTag(i.temperatura)}</header>
    ${n ? html`<p class="modelo-txt">${legivel(i.variantes[0])}</p>` : html`<p class="precisa">Sem resposta pronta: fica como "precisa de você".</p>`}
    <p class="sub">${i.sinais?.length ? `Exemplos: ${i.sinais.slice(0, 4).join(', ')}${i.sinais.length > 4 ? '…' : ''}` : 'Sem exemplos ainda'}</p>
    <p class="sub">${i.etapa ? `Depois da resposta, vai para ${nomeEtapa(i.etapa)}` : 'Continua na mesma etapa'}${n > 1 ? ` · ${plural(n, 'variação', 'variações')}` : ''}</p>
    ${u.env ? desempenho(linhas(est, 'int-' + i.id, n), 'Continuaram') : ''}
    <div class="botoes"><button class="btn min" data-a="int-abrir" data-id="${i.id}">Editar</button></div></li>`;
}
const pergs = () => ui.pergs ||= S.perguntas.map(p => ({ id: p.id, texto: p.texto, alt: p.alt || '' }));
function formPerguntas() {
  const ps = ui.pergs || S.perguntas.map(p => ({ id: p.id, texto: p.texto, alt: p.alt || '' }));
  return html`<section><h2>Perguntas de qualificação</h2><p class="sub">Aparecem na ficha de cada lead. A IA preenche as respostas quando o lead conta algo na conversa. O botão Perguntar, na ficha, usa uma das duas formas.</p>
    <form data-f="pergs" class="pergs-ed"><ol>${ps.map((p, i) => html`<li><b class="n" aria-hidden="true">${i + 1}</b><div class="grade">
        <label for="pg-t${i}">Pergunta ${i + 1}<input id="pg-t${i}" data-i="pg" data-n="${i}" data-k="texto" value="${p.texto}" maxlength="200"></label>
        <label for="pg-a${i}">Outra forma de perguntar (opcional)<input id="pg-a${i}" data-i="pg" data-n="${i}" data-k="alt" value="${p.alt}" maxlength="200"></label></div>
      <div class="botoes"><button type="button" class="btn min" data-a="pg-mover" data-n="${i}" data-d="-1" aria-label="Subir a pergunta ${i + 1}" ${i ? '' : 'disabled'}>↑</button><button type="button" class="btn min" data-a="pg-mover" data-n="${i}" data-d="1" aria-label="Descer a pergunta ${i + 1}" ${i < ps.length - 1 ? '' : 'disabled'}>↓</button><button type="button" class="btn min" data-a="pg-tirar" data-n="${i}">Tirar</button></div></li>`)}</ol>
    ${ps.length ? '' : html`<p class="sub">Nenhuma pergunta ainda.</p>`}
    <div class="botoes">${ps.length < MAX_PERG ? html`<button type="button" class="btn" data-a="pg-mais">Adicionar pergunta</button>` : ''}<button class="btn pri">Salvar perguntas</button>${ui.pergs ? html`<button type="button" class="link" data-a="pg-descartar">Descartar as mudanças</button>` : ''}</div></form></section>`;
}
entradas.pg = el => { pergs()[+el.dataset.n][el.dataset.k] = el.value; };
acoes['pg-mais'] = () => { const ps = pergs(); if (ps.length >= MAX_PERG) return; ps.push({ id: null, texto: '', alt: '' }); agendar(); setTimeout(() => $('pg-t' + (ps.length - 1))?.focus(), 80); };
acoes['pg-mover'] = el => { const ps = pergs(), i = +el.dataset.n, j = i + Number(el.dataset.d); if (j < 0 || j >= ps.length) return; [ps[i], ps[j]] = [ps[j], ps[i]]; agendar(); };
acoes['pg-tirar'] = async el => {
  const ps = pergs(), i = +el.dataset.n, p = ps[i], n = p?.id ? S.leads.filter(l => l.respostas?.[p.id]).length : 0;
  if (n && !await confirmar({ titulo: 'Tirar esta pergunta?', texto: `${plural(n, 'lead já tem', 'leads já têm')} resposta para ela. As respostas ficam guardadas, mas deixam de aparecer na ficha quando você salvar.`, ok: 'Tirar' })) return;
  ps.splice(i, 1); agendar();
};
acoes['pg-descartar'] = () => { ui.pergs = null; agendar(); };
envios.pergs = async () => {
  if (!ui.pergs) return aviso('Nada mudou.');
  const ps = ui.pergs.map(p => ({ ...p, texto: p.texto.trim(), alt: p.alt.trim() })).filter(p => p.texto || p.alt);
  if (ps.some(p => !p.texto)) return aviso('Toda pergunta precisa do texto principal.');
  const fica = new Set(ps.map(p => p.id).filter(Boolean)), sai = S.perguntas.filter(p => !fica.has(p.id));
  const tarefas = [...ps.map((p, ordem) => {
    const v = S.perguntas.find(x => x.id === p.id);
    if (!v) return () => gravar('perguntas/' + C.novoId('p'), { texto: p.texto, alt: p.alt, ordem }, 'set');
    return v.texto === p.texto && (v.alt || '') === p.alt && v.ordem === ordem ? null : () => gravar('perguntas/' + v.id, { texto: p.texto, alt: p.alt, ordem });
  }), ...sai.map(p => () => gravar('perguntas/' + p.id, null, 'delete'))].filter(Boolean);
  try { await emLotes(tarefas, t => t()); } catch (e) { return falhou(e); }
  ui.pergs = null; aviso(tarefas.length ? 'Perguntas salvas.' : 'Nada mudou.'); agendar();
};

/* ---------- mensagens de exemplo, só no que estiver vazio ---------- */
acoes['msg-exemplo'] = async el => {
  const P = padroes(), docs = [], semModelos = !S.modelos.length;
  if (semModelos) docs.push(...P.modelos.map(m => ['modelos/' + m.id, m]));
  if (!S.cadencias.length) { const ids = new Set((semModelos ? P.modelos : S.modelos).map(m => m.id)); if (P.cadencias[0].passos.every(p => ids.has(p.modelo))) docs.push(...P.cadencias.map(c => ['cadencias/' + c.id, c])); }
  if (!S.intencoes.length) docs.push(...P.intencoes.map(i => ['intencoes/' + i.id, i]));
  if (!S.perguntas.length) docs.push(...P.perguntas.map(p => ['perguntas/' + p.id, p]));
  if (!docs.length) return aviso(S.cadencias.length ? 'Já está tudo preenchido.' : 'As mensagens atuais não têm os nomes da cadência de exemplo. Crie a cadência na aba Cadências.');
  el.disabled = true;
  try { await emLotes(docs, ([p, { id, ...d }]) => gravar(p, d, 'set')); aviso('Mensagens de exemplo gravadas. Agora é só ajustar ao seu jeito.'); } catch (e) { falhou(e); }
  el.disabled = false;
};

/* ---------- sair de uma janela de edição sem salvar ---------- */
const sujo = () => $('dlg').open && ((ui.ed?.mexeu && $('dlg-c').querySelector('[data-f="ed-salvar"]')) || (ui.edCad?.mexeu && $('dlg-c').querySelector('[data-f="cad-salvar"]')));
const fecharAntes = acoes.fechar;
acoes.fechar = async el => {
  if (sujo() && !await confirmar({ titulo: 'Sair sem salvar?', texto: 'O que você mudou nesta janela vai se perder.', ok: 'Sair sem salvar', perigo: true })) return;
  fecharAntes(el);
};
$('dlg').addEventListener('cancel', e => { if (sujo()) { e.preventDefault(); acoes.fechar(); } });
