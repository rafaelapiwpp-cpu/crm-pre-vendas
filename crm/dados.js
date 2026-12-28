/* Dados e conexões: o que o painel lê do Google pelo Claude de quem abre o painel, e os pedidos prontos para o Claude.
   O Google (Drive, Planilhas e Docs) entra pela capacidade mcp do artifact: o painel chama os conectores da própria
   pessoa, com a permissão dela na primeira vez, e SÓ LÊ. Nenhum arquivo do Google é criado, mudado ou apagado daqui.
   Fora do Claude (na versão de teste da internet), use('mcp') devolve null e a tela mostra o caminho por arquivo ou pelo Claude. */
import { C, S, amb, agora } from './base.js';

export const SERV = { drive: 'Google Drive', planilhas: 'Google Sheets', docs: 'Google Docs' };

/* O link (ou o código) de um arquivo do Google: devolve o id, ou '' se não reconhecer. */
export function idDe(txt) {
  const t = String(txt || '').trim();
  const m = t.match(/\/(?:spreadsheets|document|presentation|file)\/(?:u\/\d+\/)?d\/([a-zA-Z0-9_-]{20,})/) || t.match(/[?&]id=([a-zA-Z0-9_-]{20,})/);
  if (m) return m[1];
  return /^[a-zA-Z0-9_-]{25,}$/.test(t) ? t : '';
}

/* O que o Google devolveu: o payload, ou cada bloco de texto lido como JSON. */
const blocos = r => (r?.content || []).filter(b => b?.type === 'text' && typeof b.text === 'string').map(b => { try { return JSON.parse(b.text); } catch { return b.text; } });
const dados = r => r?.payload !== undefined ? r.payload : blocos(r)[0];
const chamar = (srv, tool, input) => amb.mcp.callTool(srv, tool, input);

const ERROS = {
  server_not_connected: s => `O ${s} não está conectado no seu Claude. No Claude, abra Configurações, Conectores, ligue o ${s} e tente de novo.`,
  needs_reauth: s => `A conexão do ${s} no seu Claude expirou. Entre de novo em Configurações, Conectores, no Claude.`,
  consent_required: s => `O Claude precisa da sua permissão para o painel ler o ${s}. Clique de novo e escolha Permitir.`,
  approval_required: s => `O acesso ao ${s} não foi permitido. Clique de novo e escolha Permitir quando o Claude perguntar.`,
  not_granted: () => 'Este painel não recebeu acesso ao Google aqui. Abra o painel pelo Claude no computador.',
  capability_disabled: () => 'Este painel não recebeu acesso ao Google aqui. Abra o painel pelo Claude no computador.',
  blocked_by_policy: () => 'A sua organização não deixa este painel usar o Google.',
  rate_limited: () => 'Muitas leituras seguidas. Espere um minuto e tente de novo.',
  response_too_large: () => 'O arquivo é grande demais para ler de uma vez. Baixe como Excel e use "Arquivo do computador".',
  tool_error: () => 'O Google não deixou ler este arquivo. Confira o link e se a sua conta Google tem acesso a ele.',
  bad_request: () => 'O Google não entendeu o pedido. Confira o link e tente de novo.',
  vazio: () => 'Não achei nenhuma linha preenchida nesta planilha.',
  formato: () => 'Não consegui ler este arquivo. Use uma planilha do Google, Excel (.xlsx) ou CSV.',
};
export const erroGoogle = (e, srv) => (ERROS[e?.code] || (() => 'Não consegui falar com o Google agora. Tente de novo em instantes.'))(srv);
const falha = code => Object.assign(new Error(code), { code });

/* Uma planilha do Google, aba por aba (até 8 abas), no mesmo formato que a leitura de arquivos usa. */
const aspas = nome => `'${String(nome).replace(/'/g, "''")}'`;
export async function lerPlanilha(id) {
  const info = dados(await chamar(SERV.planilhas, 'get_spreadsheet', { spreadsheetId: id, fields: ['properties.title', 'sheets.properties.title'] }));
  const titulo = typeof info?.properties?.title === 'string' ? info.properties.title : 'Planilha do Google';
  const nomes = (Array.isArray(info?.sheets) ? info.sheets : []).map(s => s?.properties?.title).filter(x => typeof x === 'string' && x).slice(0, 8);
  const abas = [];
  for (const nome of nomes.length ? nomes : ['']) {
    const r = dados(await chamar(SERV.planilhas, 'get_values', { spreadsheetId: id, range: nome ? aspas(nome) : 'A1:ZZ5001' }));
    const v = Array.isArray(r?.values) ? r.values : Array.isArray(r) ? r : [];
    abas.push({ nome: nome || titulo, linhas: v.slice(0, 5001).map(l => Array.isArray(l) ? l.map(c => c == null ? '' : String(c)) : []) });
  }
  if (!abas.some(a => a.linhas.some(l => l.some(c => c.trim())))) throw falha('vazio');
  return { nome: titulo, abas };
}

/* Procura planilhas (do Google, Excel ou CSV) ou documentos no Drive dela, os mais recentes primeiro. */
const PLANILHAS = ["mimeType = 'application/vnd.google-apps.spreadsheet'", "mimeType = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'", "mimeType = 'text/csv'"];
export const EH_PLANILHA_G = t => t === 'application/vnd.google-apps.spreadsheet';
export async function procurar(qual, termo) {
  const t = String(termo || '').replace(/[\\\n\r]/g, ' ').trim().replace(/'/g, "\\'").slice(0, 60);
  const tipo = qual === 'doc' ? "mimeType = 'application/vnd.google-apps.document'" : `(${PLANILHAS.join(' or ')})`;
  const r = await chamar(SERV.drive, 'search_files', { query: `${tipo} and trashed = false${t ? ` and title contains '${t}'` : ''}`, orderBy: 'modifiedTime desc', pageSize: 12, excludeContentSnippets: true });
  const achados = [], vistos = new Set();
  const olha = x => {
    if (Array.isArray(x)) { x.forEach(olha); return; }
    if (!x || typeof x !== 'object') return;
    const id = x.id ?? x.fileId, nome = x.title ?? x.name;
    if (typeof id === 'string' && typeof nome === 'string') { if (!vistos.has(id)) { vistos.add(id); achados.push({ id, nome, tipo: String(x.mimeType || x.mime_type || ''), quando: String(x.modifiedTime || x.modified_time || x.modifiedDate || '') }); } return; }
    for (const v of Object.values(x)) if (v && typeof v === 'object') olha(v);
  };
  olha(r?.payload); olha(blocos(r));
  return achados.slice(0, 12);
}

/* Um Excel ou CSV guardado no Drive: baixa e devolve como arquivo, para a mesma leitura do computador. */
export async function baixarDoDrive(arq) {
  const r = await chamar(SERV.drive, 'download_file_content', { fileId: arq.id });
  let b64 = '';
  for (const c of [r?.payload, ...blocos(r)]) {
    if (typeof c === 'string' && /^[A-Za-z0-9+/=\s]{8,}$/.test(c)) { b64 = c; break; }
    if (c && typeof c === 'object') { const k = ['content', 'data', 'base64', 'blob', 'fileContent', 'bytes'].find(k => typeof c[k] === 'string'); if (k) { b64 = c[k]; break; } }
  }
  if (!b64) for (const b of r?.content || []) if (typeof b?.resource?.blob === 'string') { b64 = b.resource.blob; break; }
  if (!b64) throw falha('formato');
  let bin; try { bin = atob(b64.replace(/\s/g, '')); } catch { throw falha('formato'); }
  const bytes = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  const csv = /csv/.test(arq.tipo), nome = /\.(xlsx|csv|tsv|txt)$/i.test(arq.nome) ? arq.nome : arq.nome + (csv ? '.csv' : '.xlsx');
  return new File([bytes], nome);
}

/* O texto de um Google Docs (o roteiro, por exemplo), sem a formatação. */
export async function lerDoc(id) {
  const d = dados(await chamar(SERV.docs, 'read_doc', { documentId: id }));
  if (typeof d === 'string') return { titulo: 'Documento do Google', texto: d.trim().slice(0, 20000) };
  const partes = [];
  const anda = x => {
    if (Array.isArray(x)) { x.forEach(anda); return; }
    if (!x || typeof x !== 'object') return;
    if (typeof x.textRun?.content === 'string') partes.push(x.textRun.content);
    for (const [k, v] of Object.entries(x)) if (k !== 'textRun' && v && typeof v === 'object') anda(v);
  };
  anda(d?.tabs || d?.body || d);
  const texto = partes.join('').replace(/\u000b/g, '\n').replace(/\n{3,}/g, '\n\n').trim().slice(0, 20000);
  if (!texto) throw falha('formato');
  return { titulo: typeof d?.title === 'string' ? d.title : 'Documento do Google', texto };
}

/* ---------- pedidos prontos para o Claude dela (no aplicativo ou no site do Claude) ---------- */
const quemSou = () => [S.cfg.eu, S.cfg.agencia && `(${S.cfg.agencia})`].filter(Boolean).join(' ');
const ondeEstao = () => S.cfg.rotinas.link
  ? `Os dados ficam no banco do artifact "CRM de pré-vendas" (${S.cfg.rotinas.link}), nesta conta. Use as ferramentas de banco de dados de artifacts só para LER (db_list e db_get). Não grave nada no painel.`
  : 'Abaixo está o resumo dos últimos 30 dias, só com números.';
export const PEDIDOS = {
  analise: { nome: 'Analisar os resultados', faz: 'O seu Claude lê os números do painel e diz onde o funil perde leads, qual mensagem funciona e o que fazer na semana.' },
  planilha: { nome: 'Trazer leads de uma planilha do Google', faz: 'O seu Claude abre a planilha no seu Drive e devolve uma tabela pronta para colar em "Copiar e colar".' },
  roteiro: { nome: 'Montar as mensagens a partir do roteiro', faz: 'O seu Claude lê o roteiro no seu Google Docs e escreve as mensagens curtas de WhatsApp para você conferir.' },
};
export function pedido(tipo, extra = '') {
  const de = quemSou();
  if (tipo === 'planilha') return `Preciso trazer leads para o meu CRM de pré-vendas${de ? ` (${de})` : ''}.
1. No meu Google Drive, abra a planilha "<troque pelo nome ou pelo link da planilha>".
2. Leia a aba com os leads e me devolva uma tabela só com estas colunas, nesta ordem: Nome, Telefone (com DDD), Empresa, Segmento, Cidade, Origem, Campanha.
3. Uma linha por lead, colunas separadas por tabulação e a primeira linha com os títulos, dentro de um bloco de código para eu copiar.
4. Não invente nada: deixe vazio o que não existir na planilha. Não mude a planilha nem nenhum outro arquivo.
Depois eu colo a tabela no CRM, em Dados e conexões, "Copiar e colar".`;
  if (tipo === 'roteiro') return `Preciso das mensagens de WhatsApp do meu CRM de pré-vendas${de ? ` (${de})` : ''}.
1. ${extra ? 'Use o roteiro que está no fim deste pedido.' : 'No meu Google Drive, abra o documento "<troque pelo nome ou pelo link do roteiro>".'}
2. Transforme o roteiro em mensagens curtas de WhatsApp: 1º contato, Follow-up 1, Follow-up 2, Follow-up 3 (último), Convite para a call, Confirmação da call, Lembrete na véspera e Lembrete 2 horas antes.
3. Use só o que está no roteiro. Nada de preço, prazo, promessa ou resultado garantido que não esteja escrito lá.
4. Onde entra o nome do lead, escreva {{nome}}; a empresa dele, {{empresa}}; o meu nome, {{eu}}; a agência, {{agencia}}. Nas mensagens da call, use {{data_call}}, {{hora_call}} e {{closer}}.
5. Devolva cada mensagem com o título numa linha e o texto embaixo. Não mude o documento.
Depois eu crio cada uma no CRM, em Mensagens, "Nova mensagem".${extra ? `\n\nROTEIRO\n${extra}` : ''}`;
  const R = C.relatorio(S, C.periodo('30', agora()), agora());
  return `Você é o analista do meu CRM de pré-vendas por WhatsApp${de ? ` (${de})` : ''}.
${ondeEstao()}
Analise, em palavras simples:
1. Onde o funil mais perde leads e o que pode estar causando isso.
2. Quais mensagens e variações têm mais respostas. Só aponte uma vencedora com 30 envios ou mais em cada variação.
3. Como está cada número de WhatsApp: respostas, envios do dia e restrições.
4. Três ações simples para esta semana.
Regras: não invente números; não copie nomes, telefones ou conversas para fora; não mande mensagem para ninguém.

RESUMO DOS ÚLTIMOS 30 DIAS
${C.resumoTexto(S, R)}`;
}
