/* Trava de login da versão de teste na Vercel. A Vercel roda este arquivo (Routing Middleware) no servidor dela antes
   de entregar qualquer arquivo do site: sem um login válido, ninguém recebe o painel. O código da trava fica em
   servidor/login.js, o mesmo do site de uso diário na Netlify. */
import { criarLogin } from './servidor/login.js';

const { trava } = criarLogin({ env: k => process.env[k], rodape: 'Versão de teste: os dados ficam só neste navegador.' });
export default trava;
