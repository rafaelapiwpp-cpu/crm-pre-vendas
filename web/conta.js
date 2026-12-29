/* Só no site de uso diário: a faixa fina do topo, com quem entrou, se o banco online está em dia e o botão Sair.
   O nome vem do cookie que a tela de login deixa (a trava de verdade fica no servidor). */
import { html } from './base.js';
import { situacaoBanco } from './online.js';

const estilo = document.createElement('style');
estilo.textContent = `.conta-web { display: flex; align-items: center; justify-content: flex-end; flex-wrap: wrap; gap: 6px 14px; padding: 6px 16px; border-bottom: 1px solid var(--linha); background: var(--sup2); color: var(--tinta2); font-size: .8125rem; line-height: 1.4; }
.conta-web b { color: var(--tinta); font-weight: 600; }
.conta-web .banco { display: inline-flex; align-items: center; gap: 6px; }
.conta-web .banco::before { content: ""; width: 8px; height: 8px; border-radius: 50%; background: var(--tinta3); }
.conta-web .banco[data-s=ok]::before { background: var(--bom); }
.conta-web .banco[data-s=sem-conexao] { color: var(--alerta-tx); font-weight: 500; }
.conta-web .banco[data-s=sem-conexao]::before { background: var(--alerta); }
.conta-web .btn { min-height: 30px; padding: 3px 12px; font-size: .8125rem; }
@media (max-width: 600px) { .conta-web { justify-content: space-between; padding: 6px 12px; } .conta-web .quem { display: none; } }`;
document.head.append(estilo);

const nome = (() => { try { const m = document.cookie.match(/(?:^|;\s*)crm_usuario=([^;]*)/); return m ? decodeURIComponent(m[1]) : ''; } catch { return ''; } })();
const TEXTO = { carregando: 'Abrindo o banco online…', ok: 'Conectado ao banco online', 'sem-conexao': 'Sem conexão com o banco. Tentando de novo…' };

const faixa = document.createElement('div');
faixa.className = 'conta-web'; faixa.id = 'conta-web';
faixa.innerHTML = String(html`${nome ? html`<span class="quem">Você entrou como <b>${nome}</b></span>` : ''}<span class="banco" role="status" aria-live="polite"></span><a class="btn" href="/sair" id="sair">Sair</a>`);
const banco = faixa.querySelector('.banco');
const mostra = s => { banco.dataset.s = s; banco.textContent = TEXTO[s] || TEXTO.carregando; };
mostra(situacaoBanco());
addEventListener('crm-banco', e => mostra(e.detail));
document.getElementById('corpo')?.prepend(faixa);

/* No plano grátis, a Netlify põe o selo "Powered by Netlify" (um iframe) fixo no canto de baixo, à direita, por cima de
   tudo. Medimos a altura dele e guardamos em --selo-h: o aviso de baixo e as barras de botões sobem isso e ficam à vista.
   Se o selo sair (plano pago), a medida volta a 0 sozinha. */
let selo = null;
const olhaTamanho = 'ResizeObserver' in globalThis ? new ResizeObserver(() => medeSelo()) : null;
const medeSelo = () => {
  const f = document.getElementById('nl-badge-frame');
  if (f !== selo) { selo = f; olhaTamanho?.disconnect(); if (f) { olhaTamanho?.observe(f); setTimeout(medeSelo, 1500); } }
  const r = f && getComputedStyle(f).display !== 'none' ? f.getBoundingClientRect() : null;
  const h = r && r.width > 0 && r.bottom >= innerHeight - 2 ? Math.min(Math.ceil(r.height), 120) : 0;
  document.documentElement.style.setProperty('--selo-h', h + 'px');
};
new MutationObserver(() => medeSelo()).observe(document.body, { childList: true });
addEventListener('resize', () => medeSelo());
medeSelo();
