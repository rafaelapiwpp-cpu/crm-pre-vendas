/* Site de uso diário (Netlify + Supabase), de ponta a ponta e sem conta nenhuma: um Postgres de verdade com o
   supabase/banco.sql, o Supabase de mentira por cima (supabase-falso.mjs), o servidor da Netlify em miniatura
   (borda.mjs, no Node e no Deno, o motor da Netlify) e a página no navegador, com dois perfis do Chrome ao mesmo tempo.
   Precisa do Postgres desta máquina e, em /tmp/crm-teste-deps, dos pacotes pg e deno (npm install pg deno). */
import { browser, ok, fim, erros } from './comum.mjs';
import { abrirBanco, temPostgres } from './banco-local.mjs';
import { abrirSupabase } from './supabase-falso.mjs';
import { spawn, execFileSync } from 'node:child_process';
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath, pathToFileURL } from 'node:url';

const raiz = fileURLToPath(new URL('../', import.meta.url)), dist = path.join(raiz, 'dist');
const DENO = path.join(process.env.CRM_TESTE_DEPS || '/tmp/crm-teste-deps/', 'node_modules/.bin/deno');
const USUARIO = 'Ellem', SENHA = 'senha-de-teste-9', SEGREDO = 'sb_secret_teste';
const espera = ms => new Promise(r => setTimeout(r, ms));
async function ate(fn, ms = 8000, passo = 100) { const t = Date.now(); for (;;) { const v = await fn(); if (v) return v; if (Date.now() - t > ms) return v; await espera(passo); } }
if (!temPostgres()) { console.log('FALHOU: sem Postgres nesta máquina'); process.exit(1); }

execFileSync(process.execPath, [path.join(raiz, 'scripts', 'build-web.mjs'), '--online'], { stdio: 'inherit' });
const pg = await abrirBanco();
const sb = await abrirSupabase(pg.url);
const ENV = { CRM_USUARIO: USUARIO, CRM_SENHA: SENHA, SUPABASE_URL: sb.url, SUPABASE_CHAVE: SEGREDO };

/* Sobe a Netlify em miniatura num processo à parte (Node ou Deno) e devolve o endereço. */
const filhos = [];
async function subir(motor = process.execPath, extra = {}) {
  const args = motor === process.execPath ? [path.join(raiz, 'test', 'borda.mjs')] : ['run', '-A', '--quiet', path.join(raiz, 'test', 'borda.mjs')];
  const f = spawn(motor, args, { env: { ...process.env, ...ENV, ...extra, NO_COLOR: '1' }, stdio: ['ignore', 'pipe', 'pipe'] });
  filhos.push(f);
  let log = '';
  f.stderr.on('data', d => { log += d; });
  const porta = await new Promise((ok, falha) => {
    let saida = '';
    f.stdout.on('data', d => { saida += d; const m = saida.match(/pronto (\d+)/); if (m) ok(+m[1]); });
    f.on('exit', c => falha(new Error(`a borda parou (${c}): ${log}`)));
    setTimeout(() => falha(new Error('a borda não subiu: ' + log)), 30000);
  });
  return { site: `http://127.0.0.1:${porta}`, log: () => log, parar: () => f.kill() };
}

async function entrar(site, senha = SENHA) {
  const r = await fetch(site + '/entrar', { method: 'POST', redirect: 'manual', headers: { 'content-type': 'application/x-www-form-urlencoded', accept: 'text/html' }, body: new URLSearchParams({ usuario: USUARIO, senha, volta: '/' }) });
  return r.headers.getSetCookie().map(c => c.split(';')[0]).join('; ');
}
const api = (site, cookie, { metodo = 'GET', qs = '', corpo, cab = {} } = {}) => fetch(site + '/api/db' + qs, {
  method: metodo, headers: { ...(cookie ? { cookie } : {}), ...(corpo !== undefined ? { 'content-type': 'application/json' } : {}), ...cab },
  body: corpo === undefined ? undefined : typeof corpo === 'string' ? corpo : JSON.stringify(corpo),
});
const grava = async (site, cookie, ops) => (await api(site, cookie, { metodo: 'POST', corpo: { ops } })).json();

try {
  const node = await subir();
  const { site } = node;
  const cookie = await entrar(site);

  console.log('--- 1. antes de rodar o SQL no Supabase');
  ok(/crm_sessao=/.test(cookie), 'o login entra e deixa o cookie da sessão');
  let r = await api(site, cookie);
  ok(r.status === 503 && (await r.json()).erro === 'semtabela', 'sem a tabela, o site avisa que falta preparar o banco');

  console.log('--- 2. o SQL roda no Postgres, duas vezes seguidas, sem erro');
  const sql = fs.readFileSync(path.join(raiz, 'supabase', 'banco.sql'), 'utf8');
  let rodou = true; try { pg.psql(sql); pg.psql(sql); } catch (e) { rodou = false; console.log(e.stderr?.toString()); }
  ok(rodou, 'supabase/banco.sql roda e pode rodar de novo');
  ok(!/(^|;)\s*(drop|delete|truncate)\s/i.test(sql.replace(/--.*$/gm, '')), 'nenhum comando do SQL apaga coisas (o Supabase pediria confirmação)');

  console.log('--- 3. a API: login, leitura e gravação');
  r = await api(site, ''); ok(r.status === 401 && (await r.json()).erro === 'unauthenticated', 'sem login, a leitura é recusada');
  r = await api(site, '', { metodo: 'POST', corpo: { ops: [{ op: 'set', caminho: 'leads/x', dados: {} }] } }); ok(r.status === 401, 'sem login, a gravação é recusada');
  r = await fetch(site + '/api/db', { headers: { cookie: 'crm_sessao=9999999999.assinatura-falsa' } }); ok(r.status === 401, 'um cookie falsificado não entra');
  r = await api(site, cookie); ok(r.status === 200 && JSON.stringify(await r.json()) === '[]', 'com login, o banco começa vazio');
  let res = await grava(site, cookie, [{ op: 'set', caminho: 'leads/l1', dados: { nome: 'Ana', tel: '5511900000001', resp: { a: 1, b: [1, 2] } } }]);
  ok(Array.isArray(res) && res[0].seq > 0 && res[0].dados.nome === 'Ana', 'set grava e devolve o número da mudança');
  const s1 = res[0].seq;
  res = await grava(site, cookie, [{ op: 'update', caminho: 'leads/l1', dados: { resp: { b: [3], c: null }, etapa: 'novo' } }]);
  ok(res[0].seq > s1 && JSON.stringify(res[0].dados.resp) === '{"a":1,"b":[3],"c":null}' && res[0].dados.etapa === 'novo' && res[0].dados.nome === 'Ana', 'update mistura como o painel: objetos juntam, listas trocam');
  res = await grava(site, cookie, [{ op: 'update', caminho: 'leads/nao-existe', dados: { a: 1 } }, { op: 'set', caminho: 'Leads/errado', dados: {} }, { op: 'set', caminho: 'leads/sem dados' }, { op: 'set', caminho: 'leads/ok2', dados: { nome: 'Bia' } }]);
  ok(res[0].erro === 'not_found' && res[1].erro === 'invalid_argument' && res[2].erro === 'invalid_argument' && res[3].seq > 0, 'no mesmo lote, o que dá errado é avisado item por item e o resto grava');
  res = await grava(site, cookie, [{ op: 'set', caminho: 'leads/grande', dados: { x: 'a'.repeat(1_000_100) } }]);
  ok(res[0]?.erro === 'quota_exceeded', 'documento acima de 1 MB é recusado com aviso de espaço');
  res = await grava(site, cookie, [{ op: 'delete', caminho: 'leads/ok2' }, { op: 'delete', caminho: 'leads/nunca-existiu' }]);
  ok(res[0].seq > 0 && res[0].dados === null && res[1].seq === null, 'delete deixa a marca de apagado; apagar o que não existe não dá erro');
  r = await api(site, cookie, { qs: '?desde=0' }); let linhas = await r.json();
  ok(linhas.length === 2 && linhas.find(l => l.caminho === 'leads/ok2').dados === null && linhas.every((l, i) => !i || l.seq > linhas[i - 1].seq), 'a leitura traz tudo em ordem, com a marca de apagado');
  r = await api(site, cookie, { qs: '?desde=' + res[0].seq }); ok(JSON.stringify(await r.json()) === '[]', 'desde o último número, nada mudou');

  console.log('--- 4. a API recusa o que não é da própria página');
  r = await api(site, cookie, { metodo: 'POST', corpo: { ops: [{ op: 'set', caminho: 'leads/x', dados: {} }] }, cab: { origin: 'https://outro-site.example' } }); ok(r.status === 403, 'gravação vinda de outro site é recusada');
  r = await api(site, cookie, { cab: { 'sec-fetch-site': 'cross-site' } }); ok(r.status === 403, 'leitura vinda de outro site é recusada');
  r = await api(site, cookie, { metodo: 'POST', corpo: '{"ops":[]}', cab: { 'content-type': 'text/plain' } }); ok(r.status === 415, 'gravação sem JSON é recusada');
  r = await api(site, cookie, { metodo: 'POST', corpo: '{"ops":' + JSON.stringify(Array.from({ length: 3 }, () => ({ op: 'set', caminho: 'leads/x', dados: { x: 'a'.repeat(900_000) } }))) + '}' }); ok(r.status === 413, 'pedido acima de 2 MB é recusado');
  r = await api(site, cookie, { metodo: 'POST', corpo: '{"ops":[]}' }); ok(r.status === 400, 'lote vazio é recusado');
  r = await api(site, cookie, { qs: '?desde=abc' }); ok(r.status === 400, 'número inválido na leitura é recusado');
  r = await api(site, cookie, { metodo: 'PUT', corpo: '{}' }); ok(r.status === 405, 'outros métodos são recusados');
  r = await fetch(site + '/api/outra', { headers: { cookie } }); ok(r.status === 404, 'só existe /api/db');

  console.log('--- 5. várias gravações ao mesmo tempo (vários perfis do Chrome)');
  await grava(site, cookie, [{ op: 'set', caminho: 'leads/junto', dados: { nome: 'Junto' } }]);
  const lotes = await Promise.all(Array.from({ length: 30 }, (_, i) => grava(site, cookie, [{ op: 'update', caminho: 'leads/junto', dados: { ['campo' + i]: i } }, { op: 'set', caminho: 'leads/par' + i, dados: { nome: 'Par ' + i } }])));
  const seqs = lotes.flatMap(l => l.map(x => x.seq));
  ok(seqs.length === 60 && new Set(seqs).size === 60, '60 gravações ao mesmo tempo, cada uma com o seu número');
  r = await api(site, cookie, { qs: '?desde=0' }); linhas = await r.json();
  const junto = linhas.find(l => l.caminho === 'leads/junto').dados;
  ok(Array.from({ length: 30 }, (_, i) => junto['campo' + i] === i).every(Boolean) && junto.nome === 'Junto', 'nenhuma mudança se perde quando dois perfis mexem no mesmo lead ao mesmo tempo');

  console.log('--- 6. a chave pública e a chave errada não chegam aos dados');
  r = await fetch(sb.url + '/rest/v1/crm_docs?select=caminho,dados,seq', { headers: { apikey: 'sb_publishable_teste' } });
  ok(r.status === 401 && /permission denied/.test((await r.json()).message), 'com a chave pública, o Supabase não deixa ler a tabela');
  r = await fetch(sb.url + '/rest/v1/rpc/crm_gravar', { method: 'POST', headers: { apikey: 'sb_publishable_teste', 'content-type': 'application/json' }, body: '{"ops":[]}' });
  ok(r.status === 401, 'com a chave pública, o Supabase não deixa gravar');
  const { criarBanco, supabase, manter } = await import(pathToFileURL(path.join(raiz, 'servidor', 'banco.js')).href);
  const pedeCom = async (env, metodo = 'GET') => { const b = criarBanco({ env: k => env[k], logado: async () => true }); const x = await b(new Request('http://127.0.0.1/api/db?desde=0', metodo === 'GET' ? {} : { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{"ops":[{"op":"set","caminho":"leads/legado","dados":{"a":1}}]}' })); return [x.status, await x.json()]; };
  let [st, corpo] = await pedeCom({ SUPABASE_URL: sb.url });
  ok(st === 503 && corpo.erro === 'semconfig', 'sem a chave nas variáveis, o site avisa que o banco não foi ligado');
  [st, corpo] = await pedeCom({ SUPABASE_URL: sb.url, SUPABASE_CHAVE: 'sb_secret_errada' });
  ok(st === 503 && corpo.erro === 'semconfig', 'com a chave errada, o mesmo aviso');
  [st, corpo] = await pedeCom({ SUPABASE_URL: sb.url, SUPABASE_CHAVE: 'sb_publishable_teste' });
  ok(st === 503 && corpo.erro === 'semconfig', 'com a chave pública no lugar da secreta, o mesmo aviso');
  [st, corpo] = await pedeCom({ SUPABASE_URL: sb.url + '/rest/v1/', SUPABASE_SERVICE_ROLE_KEY: 'eyJ-legado-servico' }, 'POST');
  ok(st === 200 && corpo[0].seq > 0, 'a chave antiga (service_role) também serve, e o endereço pode vir com /rest/v1/');
  ok(supabase(k => ({ SUPABASE_URL: 'https://abc.supabase.co/', SUPABASE_CHAVE: 'sb_secret_x' })[k])?.rest === 'https://abc.supabase.co/rest/v1' && !supabase(k => ({ SUPABASE_URL: 'abc.supabase.co', SUPABASE_CHAVE: 'x' })[k]), 'o endereço do Supabase é conferido');

  console.log('--- 7. a arrumação diária (marcas de apagado e o banco grátis acordado)');
  await grava(site, cookie, [{ op: 'set', caminho: 'leads/velho', dados: {} }, { op: 'set', caminho: 'leads/novo', dados: {} }]);
  await grava(site, cookie, [{ op: 'delete', caminho: 'leads/velho' }, { op: 'delete', caminho: 'leads/novo' }]);
  pg.psql("set session_replication_role = replica; update crm_docs set atualizado = now() - interval '8 days' where caminho = 'leads/velho';");
  process.env.SUPABASE_URL = sb.url; process.env.SUPABASE_CHAVE = SEGREDO;
  const { default: manterBanco, config: cfgManter } = await import(pathToFileURL(path.join(raiz, 'netlify', 'functions', 'manter-banco.mjs')).href);
  const rm = await manterBanco();
  const sobrou = pg.psql("select string_agg(caminho, ',' order by caminho) from crm_docs where caminho in ('leads/velho', 'leads/novo');").trim();
  ok(rm.status === 200 && sobrou === 'leads/novo', 'a marca de apagado com mais de 7 dias sai; a recente fica');
  ok(cfgManter?.schedule === '@daily', 'a arrumação roda uma vez por dia');
  ok((await manter(k => ({})[k])).ok === false, 'sem configuração, a arrumação não quebra');

  console.log('--- 8. no navegador: dois perfis do Chrome com os mesmos dados');
  await grava(site, cookie, (await (await api(site, cookie, { qs: '?desde=0' })).json()).filter(l => l.dados).map(l => ({ op: 'delete', caminho: l.caminho })));
  const perfil = async () => {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, locale: 'pt-BR', timezoneId: 'America/Sao_Paulo' });
    await ctx.route(/fonts\.(googleapis|gstatic)\.com/, x => x.abort());
    await ctx.addInitScript(() => { globalThis.__CRM_RITMO__ = { ativo: 400, escondido: 800 }; });
    const page = await ctx.newPage();
    page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|Não consegui salvar|unavailable/.test(m.text())) erros.push(m.text()); });
    page.on('pageerror', e => erros.push('PAGEERROR ' + e.message));
    return { ctx, page };
  };
  const pronto = page => page.waitForSelector('#tela .ind, #tela .heroi, #tela .comeco, #tela .cfg, #tela .conex-g', { timeout: 15000 });
  const entraPagina = async page => {
    await page.goto(site + '/#importar');
    await page.waitForSelector('input[name=usuario]');
    await page.fill('input[name=usuario]', 'ellem'); await page.fill('input[name=senha]', SENHA);
    await Promise.all([page.waitForURL(u => !u.pathname.startsWith('/entrar')), page.click('button[type=submit]')]);
    await pronto(page);
  };
  const A = await perfil(), B = await perfil();
  await entraPagina(A.page);
  await A.page.goto(site + '/#importar'); await A.page.waitForSelector('.conex-g');
  await ate(() => A.page.evaluate(() => document.querySelector('#conta-web .banco')?.dataset.s === 'ok'));
  const faixa = await A.page.innerText('#conta-web');
  ok(/Você entrou como\s+Ellem/.test(faixa) && faixa.includes('Conectado ao banco online') && faixa.includes('Sair'), 'a faixa mostra quem entrou, o banco conectado e o Sair: ' + faixa.replace(/\s+/g, ' '));
  ok(!await A.page.isVisible('#teste-web') && !await A.page.isVisible('[data-a=recomecar-teste]'), 'sem a faixa de teste e sem o botão de apagar tudo');
  ok(/Dados do painel\s*no banco online/.test(await A.page.innerText('.conex-g')), 'Dados e conexões diz que os dados ficam no banco online');
  ok(await A.page.title() === 'CRM de pré-vendas', 'o título não fala mais em teste');
  await A.page.goto(site + '/'); await pronto(A.page);
  ok(await A.page.locator('#tela .comeco li').count() === 5, 'o banco vazio mostra o Início com os 5 passos');

  await A.page.click('#barra [data-a=novo-lead]'); await A.page.waitForSelector('#nl-nome');
  await A.page.fill('#nl-nome', 'Lead Online'); await A.page.fill('#nl-tel', '11 91234-5678'); await A.page.click('#dlg form button.pri');
  await A.page.waitForFunction(() => document.querySelector('#toast')?.textContent.includes('entrou em Novo'));
  const noBanco = await ate(async () => (await sb.sql("select dados->>'nome' as n from crm_docs where caminho like 'leads/%' and dados is not null")).map(x => x.n).includes('Lead Online'));
  ok(noBanco, 'o lead criado no perfil A está no banco online');

  await entraPagina(B.page); await B.page.goto(site + '/'); await pronto(B.page);
  await B.page.fill('#busca-q', 'Lead Online'); await B.page.waitForTimeout(300);
  ok((await B.page.innerText('#busca-r')).includes('Lead Online'), 'o perfil B, em outro Chrome, já abre com o lead do A');
  await B.page.fill('#busca-q', '');

  const dbDe = page => (c, ...a) => page.evaluate(async ([c, a]) => { const db = await window.claude.use('db'), F = (async () => {}).constructor; try { return { ok: await new F('db', 'a', c)(db, a) ?? true }; } catch (e) { return { erro: e.code || String(e) }; } }, [c, a]);
  const dbA = dbDe(A.page), dbB = dbDe(B.page);
  await dbA("await db.doc('leads/sinc1').set({ nome: 'Chegou sozinho', tel: '5511900000099', etapa: 'novo', criado: '2026-12-28T13:00:00.000Z', hist: {} })");
  const chegou = await ate(async () => (await dbB("return (await db.doc('leads/sinc1').get()).data()?.nome")).ok === 'Chegou sozinho', 6000);
  ok(chegou, 'o que o A grava aparece no B sozinho, sem recarregar');
  await Promise.all([dbA("await db.doc('leads/sinc1').update({ obs: 'do A' })"), dbB("await db.doc('leads/sinc1').update({ resumo: 'do B' })")]);
  const junta = await ate(async () => { const a = (await dbA("return (await db.doc('leads/sinc1').get()).data()")).ok, b = (await dbB("return (await db.doc('leads/sinc1').get()).data()")).ok; return a?.obs === 'do A' && a?.resumo === 'do B' && b?.obs === 'do A' && b?.resumo === 'do B'; });
  ok(junta, 'A e B mexem no mesmo lead ao mesmo tempo e os dois campos ficam, nos dois perfis');
  await dbB("await db.doc('leads/sinc1').delete()");
  ok(await ate(async () => (await dbA("return (await db.doc('leads/sinc1').get()).exists")).ok === false), 'o que o B apaga some do A');
  const r404 = await dbA("await db.doc('leads/nao-tem').update({ a: 1 })");
  ok(r404.erro === 'not_found', 'mudar um documento que não existe dá not_found, como no painel do Claude');

  console.log('--- 9. muitos leads de uma vez (importação)');
  const antes = sb.estado.pedidos.filter(p => p === 'POST /rest/v1/rpc/crm_gravar').length;
  const imp = await dbA("await Promise.all(Array.from({ length: 1100 }, (_, i) => db.doc('leads/imp' + String(i).padStart(4, '0')).set({ nome: 'Importado ' + i, tel: '55119' + String(10000000 + i), etapa: 'novo', criado: '2026-12-28T13:00:00.000Z', hist: {} })))");
  const pedidosImp = sb.estado.pedidos.filter(p => p === 'POST /rest/v1/rpc/crm_gravar').length - antes;
  ok(imp.ok && pedidosImp <= 15, `1100 leads gravados em ${pedidosImp} pedidos (as gravações vão juntas)`);
  ok(+(await sb.sql("select count(*) as n from crm_docs where caminho like 'leads/imp%' and dados is not null"))[0].n === 1100, 'os 1100 estão no banco');
  ok(await ate(async () => (await dbB("return (await db.collection('leads').get()).docs.length")).ok >= 1101, 10000), 'o perfil B recebe os 1100 sem recarregar');
  const leiturasAntes = sb.estado.pedidos.filter(p => p === 'GET /rest/v1/crm_docs').length;
  await B.page.reload(); await pronto(B.page);
  const nB = (await dbB("return (await db.collection('leads').get()).docs.length")).ok;
  const leituras = sb.estado.pedidos.filter(p => p === 'GET /rest/v1/crm_docs').length - leiturasAntes;
  ok(nB === 1101 && leituras >= 3, `ao recarregar, o B lê tudo em partes de 500 (${nB} leads, ${leituras} leituras)`);
  await B.page.fill('#busca-q', 'Importado 1099'); await B.page.waitForTimeout(400);
  ok((await B.page.innerText('#busca-r')).includes('Importado 1099'), 'a busca acha o último importado');
  await B.page.fill('#busca-q', '');

  console.log('--- 10. sem conexão com o banco, e a volta');
  sb.estado.fora = true;
  ok(await ate(() => A.page.evaluate(() => document.querySelector('#conta-web .banco')?.dataset.s === 'sem-conexao'), 10000), 'sem conexão, a faixa avisa');
  ok((await A.page.innerText('#conta-web')).includes('Sem conexão com o banco'), 'o aviso diz que está sem conexão');
  const falhou = await dbA("await db.doc('leads/offline').set({ nome: 'Não foi', tel: '5511900000123', etapa: 'novo', hist: {} })");
  ok(falhou.erro === 'unavailable', 'gravar sem conexão avisa (o painel tenta de novo e mostra a mensagem)');
  ok((await dbA("return (await db.doc('leads/offline').get()).exists")).ok === false, 'e a tela não fica mostrando o que não foi salvo');
  sb.estado.fora = false;
  for (const p of [A.page, B.page]) await p.evaluate(() => dispatchEvent(new Event('online')));
  ok(await ate(() => A.page.evaluate(() => document.querySelector('#conta-web .banco')?.dataset.s === 'ok'), 20000), 'quando a conexão volta, a faixa volta a mostrar conectado');
  ok(await ate(() => B.page.evaluate(() => document.querySelector('#conta-web .banco')?.dataset.s === 'ok'), 20000), 'nos dois perfis');

  console.log('--- 11. o login vence e o Sair');
  await B.ctx.clearCookies();
  ok(await ate(() => new URL(B.page.url()).pathname === '/entrar', 8000), 'quando o login vence, a página volta para a tela de entrar');
  ok(await B.page.isVisible('text=Seu acesso expirou'), 'e avisa que o acesso expirou');
  await A.page.click('#sair'); await A.page.waitForURL(u => u.pathname === '/entrar');
  ok(await A.page.isVisible('text=Você saiu do CRM'), 'Sair fecha o site');
  r = await fetch(site + '/app.js'); ok(r.status === 401, 'sem login, nem os scripts do painel saem');

  console.log('--- 12. fotos (computador e celular)');
  await entraPagina(A.page); await A.page.goto(site + '/'); await pronto(A.page);
  await A.page.screenshot({ path: path.join(raiz, 'test', 'fotos', 'online-inicio.png') });
  await A.page.setViewportSize({ width: 390, height: 844 }); await A.page.waitForTimeout(400);
  ok(await A.page.isVisible('#conta-web') && await A.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'no celular a faixa aparece e nada passa da largura da tela');
  await A.page.screenshot({ path: path.join(raiz, 'test', 'fotos', 'online-celular.png') });
  // O plano grátis da Netlify põe o selo "Powered by Netlify" (um iframe de 197×64) fixo no canto de baixo, à direita.
  const seloH = () => A.page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--selo-h').trim());
  ok(await seloH() === '0px', 'sem o selo da Netlify, nada muda no painel');
  await A.page.evaluate(() => { const f = document.createElement('iframe'); f.id = 'nl-badge-frame'; f.style.cssText = 'position:fixed;right:0;bottom:0;width:197px;height:64px;border:0;z-index:2147483645'; document.body.append(f); });
  ok(await ate(async () => await seloH() === '64px'), 'quando o selo aparece, o painel mede a altura dele (o test/selo.mjs confere que nada fica embaixo)');
  await A.page.evaluate(() => document.getElementById('nl-badge-frame').remove());
  ok(await ate(async () => await seloH() === '0px'), 'se o selo sair (plano pago), a medida volta a zero');
  await A.ctx.close(); await B.ctx.close();

  console.log('--- 13. nenhuma chave na página');
  const naPagina = fs.readdirSync(dist).map(f => fs.readFileSync(path.join(dist, f), 'utf8')).join('\n');
  ok(!/sb_secret|sb_publishable|SUPABASE|service_role|supabase\.co/.test(naPagina), 'os arquivos que vão para o navegador não têm chave nem endereço do banco');

  console.log('--- 14. o mesmo servidor no Deno, o motor da Netlify');
  if (!fs.existsSync(DENO)) ok(false, 'falta o Deno em ' + DENO);
  else {
    const d = await subir(DENO);
    const ck = await entrar(d.site);
    r = await fetch(d.site + '/', { headers: { accept: 'text/html' }, redirect: 'manual' }); ok(r.status === 302 && r.headers.get('location') === '/entrar', 'no Deno, sem login vai para a tela de entrar');
    r = await fetch(d.site + '/entrar', { headers: { accept: 'text/html' } }); ok(r.status === 200 && (await r.text()).includes('Use o usuário e a senha'), 'no Deno, a tela de login abre');
    res = await grava(d.site, ck, [{ op: 'set', caminho: 'leads/deno', dados: { nome: 'Do Deno' } }, { op: 'update', caminho: 'leads/deno', dados: { x: { y: 1 } } }]);
    ok(res[1]?.dados?.x?.y === 1 && res[1].dados.nome === 'Do Deno', 'no Deno, a gravação funciona');
    r = await api(d.site, ck, { qs: '?desde=' + (res[0].seq - 1) }); linhas = await r.json();
    ok(linhas.some(l => l.caminho === 'leads/deno'), 'no Deno, a leitura funciona');
    r = await api(d.site, ''); ok(r.status === 401, 'no Deno, sem login a API recusa');
    ok(!/error/i.test(d.log()), 'no Deno, sem erros no servidor: ' + d.log().slice(0, 300));
    d.parar();
  }
} catch (e) {
  console.log('FALHOU: ' + (e?.stack || e)); process.exitCode = 1;
} finally {
  for (const f of filhos) f.kill();
  await sb.fechar(); pg.parar();
  await fim();
}
