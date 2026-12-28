/* Monta a versão de teste para a internet na pasta dist, que a Vercel publica.
   dist = os arquivos do painel (crm/) + o banco dentro do navegador (web/) + os dados de teste (test/semente.js). */
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), dist = path.join(raiz, 'dist');
fs.rmSync(dist, { recursive: true, force: true }); fs.mkdirSync(dist);
for (const pasta of ['crm', 'web']) for (const f of fs.readdirSync(path.join(raiz, pasta))) {
  if (f.startsWith('.')) continue;
  if (fs.existsSync(path.join(dist, f))) throw new Error(`${pasta}/${f}: já existe um arquivo com esse nome`);
  fs.copyFileSync(path.join(raiz, pasta, f), path.join(dist, f));
}
// Os dados de teste: o mesmo arquivo que os testes usam, com os caminhos da pasta dist.
const semente = fs.readFileSync(path.join(raiz, 'test', 'semente.js'), 'utf8').replaceAll("'../crm/", "'./");
if (semente.includes('../')) throw new Error('semente.js: ficou um caminho de fora da pasta dist');
fs.writeFileSync(path.join(dist, 'semente.js'), semente);
// A página: o banco do navegador antes do painel, a faixa de teste depois, e nada de aparecer em buscadores.
const app = '<script type="module" src="app.js"></script>';
let pagina = fs.readFileSync(path.join(dist, 'index.html'), 'utf8');
if (!pagina.includes(app) || !pagina.includes('<title>CRM de pré-vendas</title>')) throw new Error('index.html: mudou o jeito de carregar o painel');
pagina = pagina.replace(app, `<script type="module" src="local.js"></script>\n${app}\n<script type="module" src="teste.js"></script>`)
  .replace('<title>CRM de pré-vendas</title>', '<title>CRM de pré-vendas · teste</title>\n<meta name="robots" content="noindex, nofollow">');
fs.writeFileSync(path.join(dist, 'index.html'), pagina);
console.log(`dist pronta: ${fs.readdirSync(dist).length} arquivos`);
