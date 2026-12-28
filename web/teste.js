/* Só na versão de teste na internet: a faixa do topo, que explica onde ficam os dados, e o botão para recomeçar o teste. */
import { acoes, confirmar, html } from './base.js';
import { apagarTudo } from './local.js';

const estilo = document.createElement('style');
estilo.textContent = `.teste-web { display: flex; align-items: center; justify-content: center; flex-wrap: wrap; gap: 6px 14px; padding: 8px 16px; background: var(--rosa-suave); color: var(--tinta); font-size: .8125rem; line-height: 1.4; text-align: center; border-bottom: 1px solid var(--linha); }
.teste-web b { color: var(--rosa-tx); font-weight: 600; }
.teste-web .btn { padding: 4px 12px; font-size: .8125rem; }`;
document.head.append(estilo);

const faixa = document.createElement('div');
faixa.className = 'teste-web'; faixa.id = 'teste-web';
faixa.innerHTML = String(html`<span><b>Versão de teste.</b> Os dados são fictícios e ficam só neste navegador. Aqui não há IA nem rotinas do Claude.</span><button class="btn" data-a="recomecar-teste">Recomeçar o teste</button>`);
document.getElementById('corpo')?.prepend(faixa);

acoes['recomecar-teste'] = async () => {
  if (!await confirmar({ titulo: 'Recomeçar o teste?', texto: 'Os leads, números e mensagens deste navegador voltam a ser os de teste do começo. O que você mudou aqui se perde.', ok: 'Recomeçar o teste', perigo: true })) return;
  apagarTudo(); location.reload();
};
