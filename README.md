# CRM de pré-vendas

Mini-CRM de pré-vendas por WhatsApp para a SDR de uma agência de marketing: tarefas do dia com a mensagem pronta,
conversas, funil, comissão, números de WhatsApp, mensagens com variações, relatórios e o Claude no Chrome lendo e
enviando pelos perfis do Chrome (começa em simulação).

O mesmo código roda em três lugares:

| Onde | Para quê | Onde ficam os dados | IA e rotinas do Claude | Google (Planilhas, Drive, Docs) |
| --- | --- | --- | --- | --- |
| Site de uso diário (Netlify + Supabase) | uso de verdade, com dados reais | no banco online (Supabase, em São Paulo), os mesmos em todos os perfis do Chrome | o Claude no Chrome dela, sem custo a mais; as rotinas agendadas ainda não leem este banco | por arquivo baixado ou copiar e colar |
| Painel no Claude | uso de verdade dentro do Claude | na conta do Claude, os mesmos em todos os perfis do Chrome | sim, o Claude de quem abre, sem custo a mais | sim, pelos conectores de quem abre, só leitura |
| Versão de teste na internet (Vercel) | o time testar e validar | só no navegador de cada pessoa (cada perfil do Chrome tem a sua cópia) | não | por arquivo baixado ou copiar e colar |

Os três começam vazios, sem dados de mentira: cada tela mostra como começar, e a tela **Dados e conexões** junta a
importação de leads (planilha do Google, Excel, CSV, Pipedrive, copiar e colar), o roteiro do Google Docs, a ligação com
o Claude e a planilha mestre.

## Pastas

- `crm/`: o painel. São os mesmos arquivos nos três lugares.
- `crm/dados.js`: o que o painel lê do Google pelos conectores do Claude (só leitura) e os pedidos prontos para o Claude.
- `web/`: o banco que a página usa fora do Claude.
  - Site de uso diário: `online.js` fala com o banco online pelo servidor do site (lê tudo ao abrir, depois pergunta o que mudou a cada 15 segundos com a aba à vista e a cada minuto com ela escondida) e `conta.js` mostra a faixa fina do topo, com quem entrou, se o banco está conectado e o botão Sair.
  - Versão de teste: `local.js` guarda os dados no navegador (e tira, uma vez só, os dados de teste das versões antigas) e `teste.js` mostra a faixa de teste e o botão "Apagar tudo deste navegador".
- `servidor/`: o que roda no servidor, nunca na página. `login.js` é a trava de login (a mesma na Netlify e na Vercel) e `banco.js` é o banco online: confere o login e repassa ao Supabase com a chave secreta.
- `netlify/`: a ligação com a Netlify. `edge-functions/site.js` roda antes de cada pedido (login e banco) e `functions/manter-banco.mjs` roda uma vez por dia (tira as marcas de apagado com mais de 7 dias e não deixa o Supabase grátis pausar o banco).
- `supabase/banco.sql`: a tabela do banco online. Roda uma vez no SQL Editor do Supabase e pode rodar de novo sem apagar nada.
- `middleware.js`: a trava de login da versão de teste, que a Vercel roda no servidor dela (usa `servidor/login.js`).
- `scripts/build-web.mjs`: monta o site na pasta `dist/`. Com `--online`, o site de uso diário (é o que a Netlify publica, pelo `netlify.toml`); sem, a versão de teste (o que a Vercel publica, pelo `vercel.json`).
- `test/`: testes automáticos e os dados de teste que só eles usam (`semente.js`, com telefones de DDD 00, que não existe). `test/google.mjs` testa o Google com um conector de mentira e `test/online.mjs` testa o site de uso diário de ponta a ponta.

## Site de uso diário: Netlify + Supabase (uma vez só)

Já está no ar desde 28/12/2026, nos planos grátis da Netlify e do Supabase (o endereço e as contas ficam com quem cuida do
sistema). O passo a passo com as telas está no documento "Passo a passo: colocar o CRM no ar (Netlify + Supabase)". Em resumo:

1. **Supabase**: crie o projeto `crm-pre-vendas` na região **South America (São Paulo)**, no plano Free. Em **SQL Editor**,
   rode o arquivo `supabase/banco.sql` inteiro. Copie o endereço do projeto (`https://….supabase.co`) e a chave secreta
   (`sb_secret_…`, em **Settings > API Keys**).
2. **Netlify**: em **Import from Git > GitHub**, dê acesso só ao repositório `crm-pre-vendas` e clique em **Import**. Em
   **Change**, troque **Branch to publish** para **`producao`** (o resto vem do `netlify.toml`). Crie quatro chaves:
   `CRM_USUARIO`, `CRM_SENHA`, `SUPABASE_URL` e `SUPABASE_CHAVE`, as duas do meio e a última marcadas como
   **Contains secret values**. Elas ficam só na Netlify e nunca vão para o código nem para a página.
3. Em **Manage > Who can see it**, deixe a produção aberta e as prévias fechadas (**Private**, aplicado a **Previews only**):
   projeto novo na Netlify começa fechado só para a equipe da Netlify. Quem protege o site é o login do CRM.
4. Publique e entre no endereço `….netlify.app` com o usuário e a senha.

Segurança e LGPD: o banco fica em São Paulo; a tabela tem a segurança por linha ligada e sem regras, então a chave
pública do Supabase não lê nem grava nada; só o servidor do site chega aos dados, com a chave secreta; a página só fala
com `/api/db`, que exige login; o registro do servidor nunca guarda dados de leads.

### O limite grátis da Netlify

O plano grátis da Netlify dá 300 créditos por mês e não cobra nada: se acabar, o site pausa até o mês seguinte. Cada
publicação gasta 15 créditos; o uso do dia a dia gasta pouco (cada 10 mil pedidos custam 2 créditos, e a página pergunta
"o que mudou?" a cada 15 segundos só com a aba à vista). Por isso a Netlify publica a branch `producao`, e não a `main`:
as melhorias se juntam na `main` e vão para o ar de uma vez, quando a `producao` é atualizada
(`git push origin main:producao`). Dá para ver o gasto em **Manage > Team plan and usage**, na Netlify.

No plano grátis, a Netlify mostra o selo "Powered by Netlify" no canto de baixo, à direita, por cima de tudo. O
`web/conta.js` mede o selo e guarda a altura em `--selo-h`, e o CSS sobe o aviso de baixo e as barras de botões e dá
espaço no fim das telas cheias do celular, para nenhum botão ficar embaixo dele (o `test/selo.mjs` confere). Esconder
o selo só com um plano pago.

O Supabase grátis guarda até 500 MB (sobra para dezenas de milhares de leads) e pausa um projeto parado por uma semana;
a arrumação diária faz uma leitura por dia para isso não acontecer. Se pausar, **Resume project**, no Supabase, volta tudo
como estava.

## Versão de teste na Vercel (uma vez só)

1. Em [vercel.com/new](https://vercel.com/new), escolha o repositório `crm-pre-vendas` e clique em **Import**.
2. Clique em **Deploy**. As configurações já vêm do `vercel.json`; não precisa mudar nada.

Depois disso, cada atualização enviada para a branch `main` vai para o ar sozinha, em um ou dois minutos.

## Login

Os dois sites só abrem com usuário e senha. A trava (`servidor/login.js`) roda no servidor antes de entregar qualquer
arquivo do site, então sem login nem os scripts do painel saem. Na Netlify, as variáveis ficam em **Project configuration >
Environment variables** (no painel novo, **Manage > Keys and secrets**); na Vercel, como abaixo.

1. No projeto da Vercel, em **Settings > Environment Variables**, crie `CRM_USUARIO` (o nome de quem entra) e `CRM_SENHA`
   (a senha). Elas ficam só na Vercel e nunca vão para o código.
2. Sempre que mudar uma delas, publique de novo: em **Deployments**, abra o menu da última publicação e clique em
   **Redeploy**. Trocar a senha derruba os logins antigos. Na Netlify, o mesmo: mudar uma variável pede uma publicação nova
   (em **Activity**, abra a última publicação e use **… > Retry with latest branch commit**).

Sem as duas variáveis, o site mostra "Acesso fechado" para todo mundo. O login vale 12 horas, o usuário não diferencia
maiúsculas de minúsculas, a senha diferencia, e cada senha errada demora quase um segundo para responder. Por enquanto
é um usuário só.

## Como atualizar

1. Mude os arquivos em `crm/` e rode os testes (`node test/<nome>.mjs`, por exemplo `node test/web.mjs`, `node test/login.mjs`,
   `node test/online.mjs` e `node test/selo.mjs`).
2. Envie para o GitHub, na `main`. A Vercel atualiza a versão de teste sozinha.
3. Para o site de uso diário, junte as melhorias e atualize a `producao` de uma vez (`git push origin main:producao`).
4. O painel no Claude é atualizado à parte, com os mesmos arquivos de `crm/`.

Os testes rodam com Node 22 e Playwright, no ambiente do Claude Code. O `test/online.mjs` usa um Postgres de verdade
(o desta máquina) e, na pasta `/tmp/crm-teste-deps`, os pacotes `pg` e `deno` (`npm install pg deno`): ele imita a API do
Supabase em cima do Postgres e roda o servidor da Netlify no Node e no Deno, o mesmo motor da Netlify.

## O que falta

1. Um login para cada pessoa da equipe, com permissões (hoje há um usuário só, guardado nas variáveis do site).
2. As rotinas agendadas do Claude lendo o banco do site de uso diário (hoje elas leem só o painel no Claude).
3. O Google direto no site (hoje, no site, a planilha entra por arquivo baixado ou copiar e colar).
