# lib-indie

App de celular para organizar a biblioteca de casa: o que você tem, com quem está cada livro e a estante da família em um lugar só.

- **Estante**: as capas dos livros, com busca e filtros por situação, autor, lista e dono. Livro emprestado mostra na capa quem levou, quanto falta para voltar e quanto do prazo já passou (`src/components/lent.tsx`).
- **Gênero e tema**: saem dos assuntos do Open Library ou do prompt da foto (`src/lib/genres.ts`), e o dono pode mudar.
- **Privacidade do livro**: aberto, bloqueado (só o dono empresta) ou escondido (só o dono vê).
- **PDF**: fica só no aparelho, no IndexedDB, e abre no leitor do app (pdf.js). Nada vai para o servidor.
- **Capas**: vêm do Open Library e, para edições brasileiras com ISBN, da BrasilAPI, grátis e sem chave. O Google Livros entra por último. No Chrome do Android dá para ler o código de barras, que acha a edição certa, e `/capas` passa pelos livros sem capa um por um. Sem capa em nenhum catálogo, o dono tira uma foto, guardada em `cover_photo`. O app procura sozinho as que faltam e o dono pode escolher outra. `/capa/<id>` entrega a imagem com cache.
- **Sugestões**: "Para ler agora" sai da estante e das notas, e "Para comprar" traz do Open Library os livros mais procurados em português dos autores e gêneros da estante, com busca pronta nas lojas (`src/lib/suggestions.ts`).
- **Empréstimos**: busca de quem pegou, entre a família, os amigos, qualquer pessoa com conta no app ou só um nome, para quem não tem conta. Sem data, o livro volta em 14 dias, ou no prazo que o dono dele escolher. Passado o prazo, ou se alguém pedir de volta, o aviso fica na tela inicial de quem está com ele. Quem quer ler entra na fila do livro (`src/lib/lending.ts`).
- **Histórico**: tudo que saiu e voltou, por pessoa e por livro.
- **Listas**: agrupam livros da estante. Só quem criou vê. A lista Quero ler já vem pronta e junta o que a pessoa salva no marcador, esteja o livro na estante ou não (`src/lib/wishes.ts`).
- **Descobrir**: `/descobrir` procura nos catálogos um livro que não está na estante e o guarda em Quero ler, com sugestões embaixo (`src/components/discover.tsx`). A lista separa o que está em casa, com a família e em lugar nenhum (`place` em `src/lib/wishes.ts`).
- **Box e continuações**: livros da casa ficam juntos e em ordem, e a página de cada um mostra os outros (`src/lib/book-sets.ts`).
- **Ajuste da foto da capa**: a pessoa marca os quatro cantos do livro e o aparelho recorta e endireita (`src/lib/warp.ts`).
- **Casa e família**: cada pessoa cria a própria casa, se quiser, e a leva junto quando entra em uma família. A mesma casa pode fazer parte de várias famílias: os livros de quem mora nela aparecem em todas, mas uma família não vê os livros, as casas nem as pessoas da outra. Quem já tem conta é achado pela busca e responde pelo sino de avisos; para os outros há um link. Na família, todos emprestam e dão baixa. Só o dono e quem mora na mesma casa editam ou tiram um livro; quando é outra pessoa que mexe, o dono recebe um aviso com o que mudou e escolhe desfazer ou manter (`src/lib/house-edits.ts`). O responsável pela casa pode tornar os livros de todos que moram nela: aí qualquer morador vale como dono (`ownedBy` em `src/lib/library.ts`), menos nos escondidos, e só a saída de um livro espera quem o adicionou. Cada casa tem um responsável, que é quem a criou (`src/lib/house-owner.ts`): ele edita a casa, aceita ou tira quem mora nela, esconde da família livros da casa e pode passar isso para outra pessoa. Quem está em mais de uma família vê todas juntas em um grafo só, ligadas pelas casas em comum (`/familia/todas`). Cada família tem um dono (`src/lib/family-roles.ts`): só ele muda o nome, apaga e dá admin. O dono e os admins convidam, tiram pessoas e cuidam das casas. Dá para entrar em uma família sem mostrar os livros e mostrar depois.
- **Primeiro acesso**: em `/casa`, a pessoa escolhe entre entrar em uma família que já existe (por link ou pedindo para alguém dela), criar a própria casa ou usar só como catálogo (`src/lib/setup.ts`). Sem casa nem família, a aba Família dá lugar a Listas; entrar em uma casa ou família desliga esse modo.
- **Perfil de leitor**: `/leitor` mostra capas para a pessoa tocar nas que ama (`src/lib/loved-books.ts`) e pergunta gêneros, assuntos, autores e jeito de ler (`src/lib/taste.ts`). A leitura bíblica só aparece para quem marca cristianismo ali, ou já usava. Toda conta passa por ele uma vez, também as antigas, e pode pular. As respostas pesam em "Para ler agora" e "Para comprar".
- **Exemplares**: livros com o mesmo título e autor viram um cartão só, e a página do livro mostra em qual casa está cada um.
- **Juntar casas**: na página da família, duas casas que são a mesma viram uma. Se outras contas moram nas duas, quem mora na outra recebe um pedido.
- **Morar na mesma casa**: quem responde por uma casa convida pela busca ou por link. Quem aceita entra na casa e nas famílias dela, sem criar nada.
- **Juntar famílias**: quem tem família e recebe um convite para outra compara as duas (`/familia/juntar`) e diz quais casas, pessoas e livros são os mesmos. Quem mais estava na família antiga recebe um convite e decide.
- **Lendo e avaliações**: o que cada um está lendo e, no fim, perguntas com peso (`src/lib/review-score.ts`) que viram uma nota de 0 a 10, com texto e áudio de até 2 minutos, guardado no banco. A nota da família é a média. A primeira tela já salva com nota, texto ou áudio, um só basta; as perguntas são opcionais, e sem nota `review.score` fica vazio. Se a pessoa leva o que contou a uma IA de fora, a resposta colada preenche parte das perguntas e traz outras, guardadas em `review.questions`; cada uma divide o peso da pergunta fixa do mesmo assunto.
- **Resenhas**: a aba Resenhas do livro (`/livro/<id>/resenhas`) junta a avaliação de cada pessoa da família e a resenha dela, com título e texto, como um post de blog (`src/lib/essays.ts`). A pessoa escreve, ou grava um áudio e leva a uma IA de fora com um prompt pronto, e muda o rascunho antes de publicar. Esse áudio não sai do aparelho. Os amigos também leem.
- **Retrospectiva**: `/retrospectiva` junta o que a pessoa leu no mês, no ano ou desde sempre em imagens de 1080 × 1920 para os stories. São desenhadas no aparelho (`src/lib/retro-draw.ts`), e o vídeo em MP4 também é gravado nele (`src/lib/retro-video.ts`), e nada é publicado sem a pessoa mandar.
- **Planos de leitura**: `/planos` junta livros em um ritmo (1 por semana, por exemplo) e capítulos da Bíblia até uma data. O plano guarda só as escolhas: metas do dia e datas são refeitas a cada visita com o que falta (`src/lib/roadmap.ts` e `src/lib/bible.ts`, sem banco). Livros grandes e pequenos se alternam para manter as páginas por dia, e séries ficam em ordem. As páginas vêm dos catálogos (`src/lib/book-info.ts`), e a pessoa pode corrigir.
- **Bíblia**: `/biblia` tem um quadradinho por capítulo. Leitura sem dia quer dizer que a pessoa já tinha lido antes.
- **Leitor da Bíblia**: `/biblia/ler` traz os 66 livros da Bíblia Livre (CC BY 3.0 Brasil, com o crédito no próprio leitor), em `public/textos/biblia-livre`, feitos por `scripts/biblia-livre.mjs`. Com `?plano=<id>`, abre na leitura de hoje do plano, trecho por trecho (`src/lib/bible-reader.ts`). Lugar, grifos e tamanho da letra ficam só no aparelho. As palavras no original ficam em `src/lib/bible-words.ts`, conferidas por `scripts/palavras.py`, e os livros da estante ligados à leitura saem da lista de obras (`src/lib/bible-links.ts`) ou do título (`src/lib/bible-shelf.ts`). Eles aparecem só no leitor; na página do livro, a seção "Na Bíblia" faz o caminho contrário e abre o leitor com `?livro=<id>&capitulo=<n>`.
- **Livros novos e a Bíblia**: o app não fala com nenhuma IA. Uma vez por dia, a rotina `.github/workflows/livros-novos.yml` pergunta a `/api/biblia/novos` se entrou na estante algum livro que não está na lista de obras nem foi pesquisado (`src/lib/bible-research.ts`). Ela se identifica com o token OIDC do GitHub, e só esta rotina, no ramo de produção, é aceita (`src/lib/github-routine.ts`). Só quando há livro novo ela aciona uma tarefa do Claude (segredo `CLAUDE_TASK_TOKEN` do repositório) com até 30 títulos e autores e uma senha que vale 24 horas, só para eles. A tarefa pesquisa e devolve em `/api/biblia/relacoes`, no formato da lista. Livro sem relação também fica anotado e não volta a ser pesquisado; sem resposta, são até 3 pedidos. Livros escondidos nunca saem. O repositório é público: nada disso pode aparecer no registro da rotina.
- **NVI no leitor**: com `YOUVERSION_APP_KEY`, a pessoa pode trocar a Bíblia Livre pela NVI. O servidor pede um capítulo por vez à YouVersion Platform (`src/lib/nvi.ts` e `/api/nvi`), e `src/lib/nvi-text.ts` vira o HTML em linhas sem mudar o texto. A YouVersion limita os pedidos por chave (200 por hora em dezembro de 2026; 429 com `Retry-After`), então o servidor guarda cada capítulo por uma hora, o prazo do `Cache-Control` dela, e, no limite, para de pedir até a hora indicada. Nunca teste muitos capítulos seguidos com a chave de produção. No aparelho o texto não é guardado: sem internet, aparece a Bíblia Livre. As notas, o aviso de direitos e o link da Biblica ficam sempre na tela. Antes de mexer nisto, releia a licença da NVI na YouVersion Platform.
- **Leitura em grupo**: em `/leitura`, check-in por dia, sequência, pontos e nível, calendário do ano em quadradinhos, disputas em que quem cria escolhe o período, o que conta e quantos pontos vale (`src/lib/rules.ts`), quiz por livro e por capítulo da trilha, criado uma vez por obra por quem já leu, à mão ou com uma IA de fora (`src/lib/quiz.ts`), platina para quem passa em todos, e badges calculadas dos números (`src/lib/checkins.ts`, `src/lib/badges.ts`). Só conta como livro do período o que passou por Estou lendo.
- **Metas**: capítulos, minutos ou páginas por dia em um livro, que vira uma trilha de capítulos (`src/lib/goals.ts`).
- **Concentração**: pomodoro em `/leitura/foco`. O relógio sai da hora de início e fica salvo no aparelho, então fechar o app não perde a conta (`src/lib/focus-clock.ts`).
- **Tempo por página**: em `/leitura/ritmo`, um toque por página mede o ritmo da pessoa (`src/lib/page-clock.ts`), e a página do livro mostra quantas horas e dias ele leva (`src/lib/page-pace.ts`). Sem medida naquele livro, vale a média dela. O convite aparece no fim do perfil de leitor, ao marcar Estou lendo e no carrossel de quem nunca mediu.
- **Novidades e funções**: `/novidades` é pública e mostra o que mudou em cada dia (`src/lib/news.ts`, que o botão da tela inicial conta) e tudo o que o app faz (`src/lib/features.ts`, que a apresentação também usa). Função nova entra nas duas listas quando vai ao ar.
- **Amigos**: alguém de fora da família, com conta no app (`src/lib/friends.ts`). Um vê o que o outro leu, quer ler e tem, com as notas, e pode pedir um livro emprestado, que entra na fila do dono. O que o amigo leu pode ser de outra pessoa: aparece o livro, e nunca de quem é, com quem está, nem casas e endereços. A tela `/amigos` é um mapa com zoom: a minha família no meio e os amigos em volta (`src/lib/map-layout.ts`).
- **Recomendar por link**: página pública (`/r/<código>`) com o livro e a avaliação de quem mandou, que pode desligar o link quando quiser.
- **Dados de teste**: `/teste` cria e apaga pessoas, casas, famílias e livros inventados na conta de quem abre (`src/lib/demo.ts`).
- **Foto da estante**: o app dá um prompt pronto. A pessoa manda o prompt e a foto para a IA que já usa (Gemini, ChatGPT, Claude), cola o JSON da resposta e confere a lista antes de salvar.
- **Painel de uso**: `/painel` mostra acessos, funções mais usadas e limites grátis (`src/lib/usage.ts`). Só abre para a conta mais antiga, ou para a do e-mail em `ADMIN_EMAIL`, se a variável existir.
- **Vários livros de uma vez**: por foto (`/foto`) ou colando títulos (`/adicionar/lista`). O que já está em casa, meu ou de quem mora comigo, não entra de novo, a não ser que a pessoa diga que é outra cópia (`src/lib/copies.ts`). Quando o título só parece, ela escolhe qual dos dois fica (`src/lib/near.ts`). Cada cópia é um livro na tabela `book`.
- **Sem IA no app**: o app não chama nenhuma IA. Onde ela ajuda (foto da estante, quiz, perguntas da avaliação, resenha e várias capas), ele dá um prompt para copiar e lê a resposta colada (`src/components/outside-ai.tsx`, `src/lib/shelf-import.ts`, `quiz-import.ts`, `review-import.ts`, `essay-import.ts` e `cover-match.ts`). As tabelas `ai_pause` e `ai_quota` ficaram sem uso.

## Sem internet

Só no app instalado. `src/lib/offline.ts` guarda no aparelho as telas da lista de `/api/offline`, com os arquivos delas, os textos da Bíblia e o leitor de PDF, a cada 2 horas de uso. `public/sw.js` entrega a cópia quando a rede falha ou passa de 8 segundos. Capítulos marcados sem sinal esperam em `src/lib/offline-marks.ts` e chegam por `/api/leitura-guardada`. Sair da conta apaga as telas. O `next dev` não liga nada disto: teste com `npm run build && npm start`. Não ligue o `experimental.useOffline` do Next: ele segura a navegação até a rede voltar, em vez de abrir a cópia.

## Rodar no computador

Precisa de Node 22+ e um Postgres.

```bash
npm install
cp .env.example .env.local   # preencha DATABASE_URL e BETTER_AUTH_SECRET
node --env-file=.env.local scripts/migrate.mjs
npm run dev
```

Testes: `npm test`. Tipos: `npm run typecheck`. Depois de mudar `src/db/schema.ts`, rode `npm run db:generate`.

## Vercel

O build aplica as migrações sozinho. Só a branch de produção gera deploy (`vercel.json`): o plano grátis tem limite por dia, e a prévia de outra branch migraria o mesmo banco. Se a branch de produção mudar na Vercel, troque também ali.

1. **Banco**: em Storage, crie um Neon no plano Free e conecte ao projeto (preenche `DATABASE_URL`).
2. **Sessão**: `BETTER_AUTH_SECRET` com um texto aleatório (`openssl rand -base64 32`).
3. **Google** (opcional): crie um cliente OAuth "Aplicativo da Web" no Google Cloud com o endereço de retorno `https://SEU-DOMINIO/api/auth/callback/google` e preencha `GOOGLE_CLIENT_ID` e `GOOGLE_CLIENT_SECRET`. O botão aparece no próximo deploy.

## Limitações

- Quem cria conta com e-mail e senha não recupera a senha sem ajuda, porque o app não envia e-mails: o administrador cria um link de senha nova em `/painel`.
