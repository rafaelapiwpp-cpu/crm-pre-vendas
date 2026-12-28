/* Monta o site para a internet na pasta dist: os arquivos do painel (crm/) e, de web/, o banco que a página usa.
     node scripts/build-web.mjs            versão de teste (Vercel): o banco fica dentro do navegador (local.js) e a faixa de teste
     node scripts/build-web.mjs --online   site de uso diário (Netlify): o banco online (online.js) e a faixa de quem entrou
   Os dois começam vazios: sem dados de mentira. */
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), dist = path.join(raiz, 'dist');
fs.rmSync(dist, { recursive: true, force: true }); fs.mkdirSync(dist);
const online = process.argv.includes('--online');
const WEB = online ? ['online.js', 'conta.js'] : ['local.js', 'teste.js'];
for (const pasta of ['crm', 'web']) for (const f of fs.readdirSync(path.join(raiz, pasta))) {
  if (f.startsWith('.') || pasta === 'web' && !WEB.includes(f)) continue;
  if (fs.existsSync(path.join(dist, f))) throw new Error(`${pasta}/${f}: já existe um arquivo com esse nome`);
  fs.copyFileSync(path.join(raiz, pasta, f), path.join(dist, f));
}
// A página: o banco antes do painel, a faixa depois, e nada de aparecer em buscadores.
const app = '<script type="module" src="app.js"></script>';
let pagina = fs.readFileSync(path.join(dist, 'index.html'), 'utf8');
if (!pagina.includes(app) || !pagina.includes('<title>CRM de pré-vendas</title>')) throw new Error('index.html: mudou o jeito de carregar o painel');
pagina = pagina.replace(app, `<script type="module" src="${WEB[0]}"></script>\n${app}\n<script type="module" src="${WEB[1]}"></script>`)
  .replace('<title>CRM de pré-vendas</title>', `<title>CRM de pré-vendas${online ? '' : ' · teste'}</title>\n<meta name="robots" content="noindex, nofollow">`);
fs.writeFileSync(path.join(dist, 'index.html'), pagina);
console.log(`dist pronta (${online ? 'site de uso diário, banco online' : 'versão de teste, banco no navegador'}): ${fs.readdirSync(dist).length} arquivos`);
