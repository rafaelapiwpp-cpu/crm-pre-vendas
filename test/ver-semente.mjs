import * as C from '../crm/core.js';
import { padroes, exemplos, documentos } from './semente.js';
const agora = Date.parse(process.argv[2] || new Date().toISOString());
const P = padroes(), D = exemplos(P, agora);
const S = { cfg: C.montaCfg(P.config[0]), ...P, ...D, execucoes: [], importacoes: [] };
const f = d => new Date(d).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', weekday: 'short', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
console.log('semente em', f(agora));
for (const quando of process.argv.slice(3).length ? process.argv.slice(3) : [new Date(agora).toISOString()]) {
  const t = Date.parse(quando), q = C.fila(S, t);
  console.log('\n== visto em', f(t), '| aberto:', C.aberto(S.cfg, t));
  console.log('respostas', q.respostas.length, '| avisos de call', q.calls.map(c => c.sub).join(','), '| follow-ups', q.followups.length, q.followups.map(x => f(x.em)).join(' ; '));
  console.log('novos', q.novos.length, '| calls hoje', q.callsHoje.map(c => f(c.call.em)).join(','), '| sem resultado', q.callsSemResultado.length, '| encerrar', q.encerrar.length, '| amanhã', q.amanha, '| total', q.todos.length);
}
console.log('\ncalls:', D.calls.map(c => `${c.id} ${f(c.em)} ${c.situacao} msgs=${c.msgs.map(m => m.tipo + '@' + f(m.em)).join('|')}`).join('\n       '));
console.log('docs:', documentos(P, D).length);
