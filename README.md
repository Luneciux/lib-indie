# lib-indie

App de celular para organizar a biblioteca de casa: o que você tem, com quem está cada livro e a estante da família em um lugar só.

- **Estante**: os livros aparecem na prateleira; livro emprestado deixa um vão com o nome de quem levou.
- **Empréstimos**: para um amigo ou familiar com conta, ou para qualquer pessoa pelo nome, com contato, endereço e prazo.
- **Família**: todos veem a mesma estante, emprestam e dão baixa. Só o dono edita ou apaga um livro.
- **Amigos**: veem sua estante e quais livros estão livres, mas não com quem estão.
- **Foto da estante**: a IA lê as lombadas e você confere a lista antes de salvar. Limite de 10 fotos por pessoa por dia. A foto não é guardada pelo app.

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

1. **Banco**: em Storage, crie um Neon e conecte ao projeto (preenche `DATABASE_URL`).
2. **Sessão**: `BETTER_AUTH_SECRET` com um texto aleatório (`openssl rand -base64 32`).
3. **Google** (opcional): crie um cliente OAuth "Aplicativo da Web" no Google Cloud com o endereço de retorno `https://SEU-DOMINIO/api/auth/callback/google` e preencha `GOOGLE_CLIENT_ID` e `GOOGLE_CLIENT_SECRET`. O botão aparece no próximo deploy.
4. **Foto da estante**: usa o AI Gateway do Vercel com a identidade do projeto, sem chave. Precisa de créditos no AI Gateway.

## Limitações

- Quem cria conta com e-mail e senha ainda não consegue recuperar a senha, porque o app não envia e-mails.
