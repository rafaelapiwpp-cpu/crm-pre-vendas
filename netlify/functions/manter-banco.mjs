/* Uma vez por dia, no servidor da Netlify: arruma o banco online e não deixa o Supabase pausar o projeto grátis por
   falta de movimento (ele pausa depois de uma semana parado). Gasta quase nada do limite grátis da Netlify. */
import { manter } from '../../servidor/banco.js';

const env = k => globalThis.Netlify?.env?.get(k) ?? process.env[k];

export default async function manterBanco() {
  const r = await manter(env);
  console.log('manter banco:', JSON.stringify(r));
  return new Response(r.ok ? 'ok' : 'erro', { status: r.ok ? 200 : 502 });
}

export const config = { schedule: '@daily' };
