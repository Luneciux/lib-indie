# lib-indie

App de celular para organizar a biblioteca de casa: o que você tem, com quem está cada livro e a estante da família em um lugar só.

- **Estante**: as capas dos livros, com busca e filtros por situação, autor, lista e dono. Livro emprestado fica apagado, com o nome de quem levou.
- **Gênero e tema**: saem dos assuntos do Open Library ou do prompt da foto (`src/lib/genres.ts`), e o dono pode mudar.
- **Privacidade do livro**: aberto, bloqueado (só o dono empresta) ou escondido (só o dono vê).
- **PDF**: fica só no aparelho, no IndexedDB, e abre no leitor do app (pdf.js). Nada vai para o servidor.
- **Capas**: vêm do Open Library, grátis e sem chave. O app procura sozinho as que faltam e o dono pode escolher outra. `/capa/<id>` entrega a imagem com cache.
- **Empréstimos**: busca de quem pegou, entre a família, os amigos, qualquer pessoa com conta no app ou só um nome, para quem não tem conta.
- **Histórico**: tudo que saiu e voltou, por pessoa e por livro.
- **Listas**: agrupam livros da estante. Só quem criou vê.
- **Casa e família**: cada pessoa cria a própria casa ao entrar e a leva junto quando entra em uma família. A mesma casa pode fazer parte de várias famílias: os livros de quem mora nela aparecem em todas, mas uma família não vê os livros, as casas nem as pessoas da outra. Quem já tem conta é achado pela busca e responde pelo sino de avisos; para os outros há um link. Na família, todos emprestam e dão baixa. Só o dono edita ou apaga um livro. Quem está em mais de uma família vê todas juntas em um grafo só, ligadas pelas casas em comum (`/familia/todas`).
- **Amigos**: veem sua estante e quais livros estão livres, mas não com quem estão.
- **Foto da estante**: o app dá um prompt pronto. A pessoa manda o prompt e a foto para a IA que já usa (Gemini, ChatGPT, Claude), cola o JSON da resposta e confere a lista antes de salvar. O app não chama nenhuma IA.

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

O build aplica as migrações sozinho.

1. **Banco**: em Storage, crie um Neon no plano Free e conecte ao projeto (preenche `DATABASE_URL`).
2. **Sessão**: `BETTER_AUTH_SECRET` com um texto aleatório (`openssl rand -base64 32`).
3. **Google** (opcional): crie um cliente OAuth "Aplicativo da Web" no Google Cloud com o endereço de retorno `https://SEU-DOMINIO/api/auth/callback/google` e preencha `GOOGLE_CLIENT_ID` e `GOOGLE_CLIENT_SECRET`. O botão aparece no próximo deploy.

## Limitações

- Quem cria conta com e-mail e senha ainda não consegue recuperar a senha, porque o app não envia e-mails.
