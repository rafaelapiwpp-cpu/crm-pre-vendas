/* Um Postgres de verdade, só para os testes, numa pasta temporária: imita o Supabase (os papéis anon, authenticated e
   service_role, com as permissões que o Supabase dá por padrão) para o arquivo supabase/banco.sql rodar como lá.
   Precisa do Postgres instalado nesta máquina (pacote postgresql) e do usuário postgres. */
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import net from 'node:net';

const BIN = ['/usr/lib/postgresql/17/bin', '/usr/lib/postgresql/16/bin', '/usr/lib/postgresql/15/bin'].find(d => fs.existsSync(path.join(d, 'postgres')));
const livre = () => new Promise(r => { const s = net.createServer().listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => r(p)); }); });
const comoPostgres = (cmd, args, opts = {}) => execFileSync('runuser', ['-u', 'postgres', '--', path.join(BIN, cmd), ...args], { stdio: ['pipe', 'pipe', 'pipe'], ...opts });

export const temPostgres = () => !!BIN && spawnSync('id', ['postgres']).status === 0;

export async function abrirBanco() {
  if (!temPostgres()) throw new Error('sem Postgres nesta máquina');
  const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'crm-pg-'));
  fs.chownSync(pasta, +execFileSync('id', ['-u', 'postgres']).toString(), +execFileSync('id', ['-g', 'postgres']).toString());
  const dados = path.join(pasta, 'dados'), porta = await livre();
  comoPostgres('initdb', ['-D', dados, '-U', 'postgres', '--auth=trust', '-E', 'UTF8', '--locale=C.UTF-8']);
  comoPostgres('pg_ctl', ['-D', dados, '-l', path.join(pasta, 'log.txt'), '-w', '-o', `-p ${porta} -k ${pasta} -c listen_addresses=127.0.0.1`, 'start']);
  const psql = (sql, { usuario = 'postgres', banco = 'postgres' } = {}) =>
    execFileSync(path.join(BIN, 'psql'), ['-X', '-q', '-At', '-v', 'ON_ERROR_STOP=1', '-h', '127.0.0.1', '-p', String(porta), '-U', usuario, '-d', banco], { input: sql, stdio: ['pipe', 'pipe', 'pipe'] }).toString();
  // O que o Supabase já traz pronto em todo projeto novo.
  psql(`
    create role anon nologin noinherit;
    create role authenticated nologin noinherit;
    create role service_role nologin noinherit bypassrls;
    create role authenticator login noinherit;
    grant anon, authenticated, service_role to authenticator;
    grant usage on schema public to anon, authenticated, service_role;
    alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
    alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
    alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;`);
  return {
    porta, psql,
    url: `postgres://authenticator@127.0.0.1:${porta}/postgres`,
    parar() { try { comoPostgres('pg_ctl', ['-D', dados, '-m', 'immediate', 'stop']); } catch { /* já parou */ } fs.rmSync(pasta, { recursive: true, force: true }); },
  };
}
