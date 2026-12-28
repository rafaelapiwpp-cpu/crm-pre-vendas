/* Trava de login do site, igual na Vercel (versão de teste, middleware.js) e na Netlify (site de uso diário,
   netlify/edge-functions/site.js). Roda no servidor antes de entregar qualquer arquivo: sem um login válido, ninguém
   recebe o painel, nem os scripts dele, nem os dados.

   O usuário e a senha ficam nas variáveis CRM_USUARIO e CRM_SENHA do site, nunca no código, porque o repositório pode
   ser público. Sem as duas variáveis, o site fica fechado para todo mundo.
   O login vale por 12 horas, num cookie assinado que os scripts da página não conseguem ler.
   O usuário não diferencia maiúsculas de minúsculas; a senha diferencia. */

const ENTRAR = '/entrar', SAIR = '/sair';
const SESSAO = 'crm_sessao', NOME = 'crm_usuario';
const DURACAO = 12 * 60 * 60;                     // segundos
const ESPERA_ERRO = 800;                          // milissegundos: deixa lenta qualquer tentativa de adivinhar a senha

const bytes = s => new TextEncoder().encode(s);
const b64url = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
const igual = (a, b) => { if (a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; };
const canon = s => String(s ?? '').trim().toLocaleLowerCase('pt-BR');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const espera = ms => new Promise(r => setTimeout(r, ms));

/* A chave que assina o login sai do usuário e da senha configurados: trocar a senha derruba os logins antigos.
   Com um segredo forte no servidor (a chave secreta do banco, na Netlify), a chave sai dele com um só cálculo, rápido o
   bastante para o limite de tempo do servidor da Netlify. Sem segredo (versão de teste na Vercel), sai de 100 mil
   rodadas de PBKDF2, para que um cookie copiado não sirva para adivinhar a senha. */
let guardada = { de: null, chave: null };
async function chave(cfg) {
  const de = cfg.usuario + '\u0000' + cfg.senha + '\u0000' + cfg.segredo;
  if (guardada.de !== de) {
    let k;
    if (cfg.segredo) {
      const base = await crypto.subtle.importKey('raw', bytes(cfg.segredo), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
      const bruta = await crypto.subtle.sign('HMAC', base, bytes('crm-pre-vendas/login/v2\u0000' + cfg.usuario + '\u0000' + cfg.senha));
      k = await crypto.subtle.importKey('raw', bruta, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
    } else {
      const base = await crypto.subtle.importKey('raw', bytes(cfg.usuario + '\u0000' + cfg.senha), 'PBKDF2', false, ['deriveKey']);
      k = await crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: bytes('crm-pre-vendas/login/v1'), iterations: 100000 },
        base, { name: 'HMAC', hash: 'SHA-256', length: 256 }, false, ['sign']);
    }
    guardada = { de, chave: k };
  }
  return guardada.chave;
}
const assina = async (cfg, msg) => b64url(await crypto.subtle.sign('HMAC', await chave(cfg), bytes(msg)));

function cookie(req, nome) {
  for (const parte of (req.headers.get('cookie') || '').split(';')) {
    const i = parte.indexOf('=');
    if (i > 0 && parte.slice(0, i).trim() === nome) return parte.slice(i + 1).trim();
  }
  return '';
}
const local = url => ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
const poeCookie = (url, nome, valor, idade, soServidor) =>
  `${nome}=${valor}; Path=/; Max-Age=${idade}; SameSite=Lax${soServidor ? '; HttpOnly' : ''}${local(url) ? '' : '; Secure'}`;

async function logado(req, cfg) {
  const [exp, sig, ...resto] = cookie(req, SESSAO).split('.');
  if (resto.length || !/^\d{10}$/.test(exp || '') || !sig) return false;
  const agora = Math.floor(Date.now() / 1000);
  if (+exp <= agora || +exp > agora + DURACAO + 60) return false;
  return igual(sig, await assina(cfg, `sessao|${canon(cfg.usuario)}|${exp}`));
}

/* Compara as assinaturas, não os textos, para o tempo da resposta não dar pista da senha. */
async function confere(cfg, usuario, senha) {
  const [a, b] = await Promise.all([assina(cfg, `login|${canon(usuario)}|${senha}`), assina(cfg, `login|${canon(cfg.usuario)}|${cfg.senha}`)]);
  return igual(a, b);
}

/* Para onde voltar depois de entrar: só caminhos deste site. */
const destino = v => typeof v === 'string' && /^\/(?![/\\])/.test(v) && !/[\u0000-\u001f\\]/.test(v) && !/^\/(entrar|sair)(\/|\?|$)/.test(v) ? v : '/';

const BASE = { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'same-origin' };
const CSP = "default-src 'none'; style-src 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; form-action 'self'; frame-ancestors 'none'; base-uri 'none'";
const pagina = (corpo, status) => new Response(corpo, { status, headers: { ...BASE, 'Content-Type': 'text/html; charset=utf-8', 'Content-Security-Policy': CSP, 'X-Frame-Options': 'DENY' } });
function vai(para, status = 303, cookies = []) {
  const h = new Headers({ ...BASE, Location: para });
  for (const c of cookies) h.append('Set-Cookie', c);
  return new Response(null, { status, headers: h });
}

const LOGO = '<span class="logo"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 18.5 3.8 21l3.4-1.1A9 9 0 1 0 5 18.5z"/><path d="m8.5 12.5 2.5 2.5 4.5-5"/></svg></span>';
const molde = (titulo, miolo) => `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>${titulo} · CRM de pré-vendas</title>
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap">
<style>
:root { color-scheme: light; --fundo: #f5f5f7; --sup: #fff; --tinta: #1d1d1f; --tinta2: #6e6e73; --linha: #e8e8ed; --borda: #d2d2d7;
  --rosa: #d6336c; --rosa-forte: #be2560; --rosa-tx: #c2255f; --rosa-suave: #fdedf3; --papel: #f2f2f5;
  --fonte: "Inter", -apple-system, BlinkMacSystemFont, "SF Pro Text", "Segoe UI", system-ui, sans-serif; }
* { box-sizing: border-box; }
html { height: 100%; }
body { min-height: 100%; margin: 0; display: grid; place-items: center; padding: 32px 16px; background: var(--fundo); color: var(--tinta);
  font: 400 .9375rem/1.5 var(--fonte); letter-spacing: -.006em; -webkit-font-smoothing: antialiased; }
main { width: 100%; max-width: 380px; }
.marca { display: flex; align-items: center; gap: 10px; margin: 0 0 20px 4px; font-size: 1rem; font-weight: 700; letter-spacing: -.02em; }
.logo { flex: none; display: grid; place-items: center; width: 38px; height: 38px; border-radius: 11px; background: linear-gradient(145deg, #ec5a8f, #c2255f); color: #fff; box-shadow: 0 4px 12px rgb(214 51 108 / .3); }
.logo svg { width: 20px; height: 20px; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
.marca small { display: block; color: var(--tinta2); font-size: .75rem; font-weight: 500; letter-spacing: 0; }
.cartao { display: grid; gap: 16px; padding: 24px; background: var(--sup); border: 1px solid var(--linha); border-radius: 16px; box-shadow: 0 1px 2px rgb(16 16 20 / .04), 0 2px 10px rgb(16 16 20 / .04); }
h1 { margin: 0 0 2px; font-size: 1.25rem; font-weight: 700; letter-spacing: -.02em; }
p { margin: 0; color: var(--tinta2); font-size: .875rem; }
label { display: grid; gap: 6px; font-size: .8125rem; font-weight: 600; }
input { width: 100%; min-height: 44px; padding: 10px 12px; border: 1px solid var(--borda); border-radius: 10px; background: var(--sup); color: var(--tinta); font: 400 1rem/1.3 var(--fonte); }
input:focus { outline: none; border-color: var(--rosa); box-shadow: 0 0 0 3px rgb(214 51 108 / .18); }
button { min-height: 44px; padding: 10px 16px; border: 1px solid var(--rosa); border-radius: 10px; background: var(--rosa); color: #fff; font: 600 .9375rem/1.2 var(--fonte); cursor: pointer; }
button:hover { background: var(--rosa-forte); border-color: var(--rosa-forte); }
button:focus-visible { outline: 3px solid rgb(214 51 108 / .35); outline-offset: 2px; }
.aviso { padding: 10px 12px; border-radius: 10px; background: var(--rosa-suave); color: var(--rosa-tx); font-size: .875rem; font-weight: 500; }
.aviso.neutro { background: var(--papel); color: var(--tinta); }
.rodape { margin: 14px 0 0; text-align: center; font-size: .75rem; }
code { font: 500 .8125rem/1.4 ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; }
</style>
</head>
<body>
<main>
<div class="marca">${LOGO}<span>Pré-vendas<small>CRM do WhatsApp</small></span></div>
${miolo}
</main>
</body>
</html>`;

const AVISOS = {
  erro: '<p class="aviso" role="alert">Usuário ou senha incorretos.</p>',
  saiu: '<p class="aviso neutro" role="status">Você saiu do CRM.</p>',
  expirou: '<p class="aviso neutro" role="status">Seu acesso expirou. Entre de novo.</p>',
};
const telaLogin = ({ volta = '/', aviso = '', usuario = '', rodape = '' } = {}, status = 200) => pagina(molde('Entrar', `<form class="cartao" method="post" action="${ENTRAR}">
<div><h1>Entrar</h1><p>Use o usuário e a senha que você recebeu.</p></div>
${AVISOS[aviso] || ''}
<label>Usuário<input name="usuario" autocomplete="username" autocapitalize="none" spellcheck="false" maxlength="100" required value="${esc(usuario)}"${usuario ? '' : ' autofocus'}></label>
<label>Senha<input name="senha" type="password" autocomplete="current-password" maxlength="200" required${usuario ? ' autofocus' : ''}></label>
<input type="hidden" name="volta" value="${esc(volta)}">
<button type="submit">Entrar</button>
</form>${rodape ? `\n<p class="rodape">${esc(rodape)}</p>` : ''}`), status);
const telaFechada = () => pagina(molde('Acesso fechado', `<div class="cartao">
<div><h1>Acesso fechado</h1><p>O login deste site ainda não foi configurado.</p></div>
<p>Quem cuida do sistema precisa criar as variáveis <code>CRM_USUARIO</code> e <code>CRM_SENHA</code> nas configurações do site e publicar de novo.</p>
</div>`), 503);

async function entrar(req, url, cfg, rodape) {
  let dados;
  try { dados = await req.formData(); } catch { dados = new FormData(); }
  const usuario = String(dados.get('usuario') ?? '').slice(0, 100), senha = String(dados.get('senha') ?? '').slice(0, 200);
  const volta = destino(String(dados.get('volta') ?? ''));
  if (!usuario || !senha || !await confere(cfg, usuario, senha)) {
    await espera(ESPERA_ERRO);
    return telaLogin({ volta, aviso: 'erro', usuario, rodape }, 401);
  }
  const exp = Math.floor(Date.now() / 1000) + DURACAO;
  return vai(volta, 303, [
    poeCookie(url, SESSAO, `${exp}.${await assina(cfg, `sessao|${canon(cfg.usuario)}|${exp}`)}`, DURACAO, true),
    poeCookie(url, NOME, encodeURIComponent(cfg.usuario), DURACAO, false),
  ]);
}

async function trava(req, cfg, rodape) {
  const url = new URL(req.url);
  if (!cfg.usuario || !cfg.senha) return telaFechada();

  if (url.pathname === SAIR) return vai(`${ENTRAR}?saiu=1`, 303, [poeCookie(url, SESSAO, '', 0, true), poeCookie(url, NOME, '', 0, false)]);
  if (url.pathname === ENTRAR) {
    if (req.method === 'POST') return entrar(req, url, cfg, rodape);
    const volta = destino(url.searchParams.get('volta'));
    if (await logado(req, cfg)) return vai(volta, 302);
    return telaLogin({ volta, aviso: url.searchParams.has('saiu') ? 'saiu' : url.searchParams.has('expirou') ? 'expirou' : '', rodape });
  }
  if (await logado(req, cfg)) return;                // segue para o arquivo pedido

  const navegando = ['GET', 'HEAD'].includes(req.method) && (req.headers.get('sec-fetch-mode') === 'navigate' || (req.headers.get('accept') || '').includes('text/html'));
  if (!navegando) return new Response('Entre no CRM para continuar.', { status: 401, headers: { ...BASE, 'Content-Type': 'text/plain; charset=utf-8' } });
  const q = new URLSearchParams(), volta = destino(url.pathname + url.search);
  if (volta !== '/') q.set('volta', volta);
  if (cookie(req, SESSAO)) q.set('expirou', '1');
  const qs = q.toString();
  return vai(ENTRAR + (qs ? '?' + qs : ''), 302);
}

/* env: como ler as variáveis do site (cada servidor tem o seu jeito). rodape: a frase embaixo da tela de login.
   Devolve a trava (uma resposta, ou nada quando o login vale e o arquivo pode sair) e a conferência do login. */
export function criarLogin({ env, rodape = '' }) {
  const cfg = () => ({
    usuario: String(env('CRM_USUARIO') || '').trim(), senha: String(env('CRM_SENHA') || '').trim(),
    segredo: String(env('SUPABASE_CHAVE') || env('SUPABASE_SECRET_KEY') || env('SUPABASE_SERVICE_ROLE_KEY') || '').trim(),
  });
  return {
    trava: req => trava(req, cfg(), rodape),
    async logado(req) { const c = cfg(); return !!c.usuario && !!c.senha && logado(req, c); },
  };
}
