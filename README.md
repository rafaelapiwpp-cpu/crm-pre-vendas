# CRM de pré-vendas

Mini-CRM de pré-vendas por WhatsApp para a SDR de uma agência de marketing: tarefas do dia com a mensagem pronta,
conversas, funil, comissão, números de WhatsApp, mensagens com variações, relatórios e o Claude no Chrome lendo e
enviando pelos perfis do Chrome (começa em simulação).

O mesmo código roda em dois lugares:

| Onde | Para quê | Onde ficam os dados | IA e rotinas do Claude | Google (Planilhas, Drive, Docs) |
| --- | --- | --- | --- | --- |
| Painel no Claude | uso de verdade | na conta do Claude, os mesmos em todos os perfis do Chrome | sim, o Claude de quem abre, sem custo a mais | sim, pelos conectores de quem abre, só leitura |
| Versão de teste na internet (Vercel) | o time testar e validar | só no navegador de cada pessoa (cada perfil do Chrome tem a sua cópia) | não | por arquivo baixado ou copiar e colar |

As duas começam vazias, sem dados de mentira: cada tela mostra como começar, e a tela **Dados e conexões** junta a
importação de leads (planilha do Google, Excel, CSV, Pipedrive, copiar e colar), o roteiro do Google Docs, a ligação com
o Claude e a planilha mestre.

**Para dados reais de leads, use o painel no Claude.** A versão de teste tem login e não manda os dados para servidor
nenhum, mas cada navegador guarda a própria cópia, sem cópia de segurança e sem banco compartilhado.

## Pastas

- `crm/`: o painel. São os mesmos arquivos do painel no Claude.
- `web/`: só da versão de teste. `local.js` guarda os dados no navegador (e tira, uma vez só, os dados de teste das versões antigas) e `teste.js` mostra a faixa de teste e o botão "Apagar tudo deste navegador".
- `crm/dados.js`: o que o painel lê do Google pelos conectores do Claude (só leitura) e os pedidos prontos para o Claude.
- `test/`: testes automáticos e os dados de teste que só eles usam (`semente.js`, com telefones de DDD 00, que não existe). `test/google.mjs` testa o Google com um conector de mentira.
- `scripts/build-web.mjs`: monta a versão de teste na pasta `dist/` (é o que a Vercel publica).
- `middleware.js`: a trava de login da versão de teste, que a Vercel roda no servidor dela.

## Colocar no ar pela Vercel (uma vez só)

1. Em [vercel.com/new](https://vercel.com/new), escolha o repositório `crm-pre-vendas` e clique em **Import**.
2. Clique em **Deploy**. As configurações já vêm do `vercel.json`; não precisa mudar nada.

Depois disso, cada atualização enviada para a branch `main` vai para o ar sozinha, em um ou dois minutos.

## Login da versão de teste

O site na Vercel só abre com usuário e senha. A trava é o arquivo `middleware.js`, que a Vercel roda no servidor dela antes
de entregar qualquer arquivo do site, então sem login nem os scripts do painel saem.

1. No projeto da Vercel, em **Settings > Environment Variables**, crie `CRM_USUARIO` (o nome de quem entra) e `CRM_SENHA`
   (a senha). Elas ficam só na Vercel e nunca vão para o código.
2. Sempre que mudar uma delas, publique de novo: em **Deployments**, abra o menu da última publicação e clique em
   **Redeploy**. Trocar a senha derruba os logins antigos.

Sem as duas variáveis, o site mostra "Acesso fechado" para todo mundo. O login vale 12 horas, o usuário não diferencia
maiúsculas de minúsculas, a senha diferencia, e cada senha errada demora quase um segundo para responder. Por enquanto
é um usuário só.

## Como atualizar

1. Mude os arquivos em `crm/` e rode os testes (`node test/<nome>.mjs`, por exemplo `node test/web.mjs` e `node test/login.mjs`).
2. Envie para o GitHub. A Vercel atualiza a versão de teste.
3. O painel no Claude é atualizado à parte, com os mesmos arquivos de `crm/`.

Os testes rodam com Node 22 e Playwright, no ambiente do Claude Code.

## O que falta para usar na internet com dados reais

A versão da internet ainda é só para teste. Para virar a de produção faltam três coisas, e cada uma tem custo e só entra
com aprovação:

1. Um login para cada pessoa da equipe, com permissões (hoje há um usuário só, guardado na Vercel).
2. Um banco de dados compartilhado, para todos verem os mesmos leads.
3. A IA rodando no servidor, com a chave guardada lá e nunca na página.
