/* Site de uso diário na Netlify: este código roda no servidor da Netlify antes de cada pedido.
   /api/db é o banco online (servidor/banco.js); o resto passa pela trava de login (servidor/login.js) e, com o login
   valendo, a Netlify entrega o arquivo do painel. As variáveis (usuário, senha e chave do banco) ficam nas
   configurações do site na Netlify, nunca no código nem na página. */
import { criarLogin } from '../../servidor/login.js';
import { criarBanco } from '../../servidor/banco.js';

const env = k => globalThis.Netlify?.env?.get(k);
const login = criarLogin({ env });
const banco = criarBanco({ env, logado: login.logado });

export default async function site(req) {
  const { pathname } = new URL(req.url);
  if (pathname === '/api' || pathname.startsWith('/api/')) return banco(req);
  return login.trava(req);                        // nada: o login vale, segue para o arquivo pedido
}

export const config = { path: '/*' };
