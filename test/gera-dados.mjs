import fs from 'node:fs';
import { padroes, exemplos, documentos } from './semente.js';
const agora = Date.now(), P = padroes(), docs = documentos(P, exemplos(P, agora));
const lista = docs.map(([caminho, d]) => {
  const arq = `/home/user/test/dados/${caminho.replace('/', '__')}.json`;
  if (!d || typeof d !== 'object' || Array.isArray(d)) throw new Error('documento ruim: ' + caminho);
  fs.writeFileSync(arq, JSON.stringify(d));
  return { op: 'set', path: caminho, file_path: arq };
});
// primeiro o que a página precisa para funcionar (config, modelos, cadência, roteiro), depois os dados de teste
const base = lista.filter(x => !/^(leads|numeros|calls)\//.test(x.path)), teste = lista.filter(x => /^(leads|numeros|calls)\//.test(x.path));
fs.writeFileSync('lote1.json', JSON.stringify([...base, ...teste.filter(x => !x.path.startsWith('leads/'))]));
fs.writeFileSync('lote2.json', JSON.stringify(teste.filter(x => x.path.startsWith('leads/'))));
const tam = a => a.reduce((s, x) => s + fs.statSync(x.file_path).size, 0);
for (const n of ['lote1', 'lote2']) { const a = JSON.parse(fs.readFileSync(n + '.json')); console.log(n, a.length, 'arquivos', tam(a), 'bytes', [...new Set(a.map(x => x.path.split('/')[0]))].join(',')); }
console.log('semente em', new Date(agora).toISOString(), '| maior:', Math.max(...lista.map(x => fs.statSync(x.file_path).size)));
