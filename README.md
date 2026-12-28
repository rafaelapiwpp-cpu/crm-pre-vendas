# CRM de pré-vendas

Mini-CRM de pré-vendas por WhatsApp para a SDR de uma agência de marketing: tarefas do dia com a mensagem pronta,
conversas, funil, comissão, números de WhatsApp, mensagens com variações, relatórios e o Claude no Chrome lendo e
enviando pelos perfis do Chrome (começa em simulação).

O mesmo código roda em dois lugares:

| Onde | Para quê | Onde ficam os dados | IA e rotinas do Claude |
| --- | --- | --- | --- |
| Painel no Claude | uso de verdade | na conta do Claude, só para quem tem acesso ao painel | sim |
| Versão de teste na internet (Vercel) | o time testar e validar | fictícios, só no navegador de cada pessoa | não |

**Não coloque dados reais de leads na versão de teste.** Ela não tem login, e cada navegador guarda a própria cópia.

## Pastas

- `crm/`: o painel. São os mesmos arquivos do painel no Claude.
- `web/`: só da versão de teste. `local.js` guarda os dados no navegador e `teste.js` mostra a faixa de teste e o botão "Recomeçar o teste".
- `test/`: testes automáticos e os dados de teste (`semente.js`, com telefones de DDD 00, que não existe).
- `scripts/build-web.mjs`: monta a versão de teste na pasta `dist/` (é o que a Vercel publica).

## Colocar no ar pela Vercel (uma vez só)

1. Em [vercel.com/new](https://vercel.com/new), escolha o repositório `crm-pre-vendas` e clique em **Import**.
2. Clique em **Deploy**. As configurações já vêm do `vercel.json`; não precisa mudar nada.

Depois disso, cada atualização enviada para a branch `main` vai para o ar sozinha, em um ou dois minutos.

## Como atualizar

1. Mude os arquivos em `crm/` e rode os testes (`node test/<nome>.mjs`, por exemplo `node test/web.mjs`).
2. Envie para o GitHub. A Vercel atualiza a versão de teste.
3. O painel no Claude é atualizado à parte, com os mesmos arquivos de `crm/`.

Os testes rodam com Node 22 e Playwright, no ambiente do Claude Code.

## O que falta para usar na internet com dados reais

A versão da internet ainda é só para teste. Para virar a de produção faltam três coisas, e cada uma tem custo e só entra
com aprovação:

1. Login, para só a equipe entrar.
2. Um banco de dados compartilhado, para todos verem os mesmos leads.
3. A IA rodando no servidor, com a chave guardada lá e nunca na página.
