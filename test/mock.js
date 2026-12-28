/* Imitação do window.claude para testar a página fora do Claude. Recebe window.__SEED__ = [[caminho, doc], ...]. */
(() => {
  const congela = o => { if (o && typeof o === 'object' && !Object.isFrozen(o)) { Object.freeze(o); Object.values(o).forEach(congela); } return o; };
  const simples = o => o && typeof o === 'object' && !Array.isArray(o);
  const mescla = (a, b) => { const r = { ...a }; for (const [k, v] of Object.entries(b)) r[k] = simples(v) && simples(r[k]) ? mescla(r[k], v) : v; return r; };
  const copia = d => JSON.parse(JSON.stringify(d));
  const dados = new Map(), ouvintes = new Set();
  for (const [p, d] of window.__SEED__ || []) dados.set(p, congela(copia(d)));
  let sujo = new Set(), marcado = false;
  const avisa = caminho => { sujo.add(caminho); if (marcado) return; marcado = true; setTimeout(() => { marcado = false; const s = [...sujo]; sujo = new Set(); for (const o of [...ouvintes]) if (s.some(o.casa)) o.dispara(); }, 15); };
  const erro = code => Object.assign(new Error(code), { code });
  const espera = () => new Promise(r => setTimeout(r, 15 + Math.random() * 35));
  const foto = p => ({ id: p.split('/')[1], exists: dados.has(p), data: () => dados.get(p), metadata: { fromCache: false } });
  const db = {
    doc: p => ({
      async get() { await espera(); return foto(p); },
      async set(d) { await espera(); dados.set(p, congela(copia(d))); avisa(p); },
      async update(d) { await espera(); if (!dados.has(p)) throw erro('not_found'); dados.set(p, congela(mescla(dados.get(p), copia(d)))); avisa(p); },
      async delete() { await espera(); dados.delete(p); avisa(p); },
      onSnapshot(cb) { const o = { casa: c => c === p, dispara: () => cb(foto(p)) }; ouvintes.add(o); setTimeout(o.dispara, 30); return () => ouvintes.delete(o); },
    }),
    collection: nome => ({
      onSnapshot(cb) { const o = { casa: c => c.startsWith(nome + '/'), dispara: () => cb({ docs: [...dados.keys()].filter(k => k.startsWith(nome + '/')).sort().map(foto), metadata: { fromCache: false } }) }; ouvintes.add(o); setTimeout(o.dispara, 30 + Math.random() * 40); return () => ouvintes.delete(o); },
    }),
  };
  const pedidos = [], baixados = [];
  const ia = Object.assign(async txt => ({ text: 'ok', truncated: false }), { json: async txt => {
    pedidos.push(txt); await new Promise(r => setTimeout(r, 120));
    if (window.__iaFalha) throw Object.assign(new Error('x'), { code: window.__iaFalha });
    if (txt.includes('Escreva UMA versão nova')) return { texto: 'Oi, {{nome}}! Posso te mandar uma ideia rápida para trazer mais clientes para {{empresa|o seu negócio}}?', ideia: 'Mais curta e começa com uma pergunta.' };
    if (txt.includes('resumo de um lead')) return { resumo: 'Quem é: lead de teste.\nO que quer: aparecer para gente nova no bairro.\nSituação hoje: anuncia, mas sem acompanhar o resultado.\nDúvidas e objeções: não informado.\nCombinado: call marcada.\nAtenção: decide com o sócio.' };
    const ult = /ÚLTIMA MENSAGEM DO LEAD: (.*)/.exec(txt)?.[1] || '';
    if (/custa|valor|preço/i.test(ult)) return { intencao: 'preco', confianca: 0.93, temperatura: 'quente', respostas: { p3: 'Quer saber o valor antes' }, rascunho: '' };
    if (/reuni|marcar/i.test(ult)) return { intencao: 'marcar', confianca: 0.71, temperatura: 'quente', respostas: {}, rascunho: '' };
    return { intencao: null, confianca: 0, temperatura: 'morno', respostas: {}, rascunho: 'Obrigada pela mensagem! Posso te explicar melhor por aqui?' };
  } });
  const cap = { db, sample: ia, downloads: { async save({ filename, data }) { const b = data instanceof Blob ? new Uint8Array(await data.arrayBuffer()) : new TextEncoder().encode(String(data)); baixados.push({ filename, b64: btoa(Array.from(b, c => String.fromCharCode(c)).join('')) }); } } };
  window.claude = { use: async nome => cap[nome] || null };
  window.__t = { dados, pedidos, baixados };
})();
