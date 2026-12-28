/* Só na versão de teste na internet: a faixa do topo, que explica onde ficam os dados, o botão para apagar tudo deste navegador e, com a tela de login da Vercel, quem entrou e o botão Sair. */
import { acoes, confirmar, html } from './base.js';
import { apagarTudo } from './local.js';

const estilo = document.createElement('style');
estilo.textContent = `.teste-web { display: flex; align-items: center; justify-content: center; flex-wrap: wrap; gap: 6px 14px; padding: 8px 16px; background: var(--rosa-suave); color: var(--tinta); font-size: .8125rem; line-height: 1.4; text-align: center; border-bottom: 1px solid var(--linha); }
.teste-web b { color: var(--rosa-tx); font-weight: 600; }
.teste-web .btn { padding: 4px 12px; font-size: .8125rem; }
.teste-web .teste-acoes { display: inline-flex; flex-wrap: wrap; justify-content: center; gap: 8px; }`;
document.head.append(estilo);

// Quem entrou pela tela de login da Vercel (o cookie só traz o nome; a trava de verdade fica no servidor).
const nome = (() => { try { const m = document.cookie.match(/(?:^|;\s*)crm_usuario=([^;]*)/); return m ? decodeURIComponent(m[1]) : ''; } catch { return ''; } })();

const faixa = document.createElement('div');
faixa.className = 'teste-web'; faixa.id = 'teste-web';
faixa.innerHTML = String(html`<span><b>Versão de teste.</b> Os dados ficam só neste navegador: cada perfil do Chrome guarda os seus. Aqui não há IA, Google direto nem rotinas do Claude.${nome ? html` Você entrou como <b>${nome}</b>.` : ''}</span><span class="teste-acoes"><button class="btn" data-a="recomecar-teste">Apagar tudo deste navegador</button>${nome ? html`<a class="btn" href="/sair" id="sair">Sair</a>` : ''}</span>`);
document.getElementById('corpo')?.prepend(faixa);

acoes['recomecar-teste'] = async () => {
  if (!await confirmar({ titulo: 'Apagar tudo deste navegador?', texto: 'Os leads, números, mensagens e configurações guardados neste navegador saem, e o painel volta vazio. Baixe antes a planilha mestre, em Dados e conexões, se quiser guardar uma cópia. Não dá para desfazer.', ok: 'Apagar tudo', perigo: true })) return;
  apagarTudo(); location.reload();
};
