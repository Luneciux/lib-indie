export type Feature = { title: string; text: string; /** Onde abre, para quem já entrou na conta. */ href?: string };
export type FeatureGroup = { id: string; title: string; about: string; tone: string; icon: string; items: Feature[] };

/** Tudo o que o app faz, na página de novidades e na apresentação. Só entra aqui o que já está no ar. */
export const FEATURES: FeatureGroup[] = [
  {
    id: "estante", title: "Montar a estante", about: "Do primeiro livro à prateleira inteira", tone: "coral",
    icon: "M5 4v16M10 4v16M14.5 5l4 15",
    items: [
      { title: "Busca de livros", text: "Digite o título, o autor ou o ISBN, e os dados vêm prontos.", href: "/adicionar" },
      { title: "Código de barras", text: "No Chrome do Android, aponte a câmera para a contracapa.", href: "/adicionar" },
      { title: "Foto da prateleira", text: "O app dá um pedido pronto para a IA que você já usa. Você manda a foto para ela e cola a resposta aqui.", href: "/foto" },
      { title: "Conferir arrastando", text: "Cada livro da foto é um cartão: para a direita ele entra, para a esquerda ele sai.", href: "/foto" },
      { title: "Lista de títulos", text: "Cole vários títulos, um por linha.", href: "/adicionar/lista" },
      { title: "Sem livro repetido", text: "Na importação, o que já está em casa não entra de novo, a não ser que seja outra cópia." },
    ],
  },
  {
    id: "organizar", title: "Achar e organizar", about: "Busca, listas, coleções e capas", tone: "sky",
    icon: "M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14M16 16l5 5",
    items: [
      { title: "Busca com filtros", text: "Por situação, gênero, tema, autor, dono, casa ou lista. Os livros aparecem por casa, agrupados por autor e série.", href: "/buscar" },
      { title: "Listas prontas", text: "Quero ler, Estou lendo e Já li já vêm no app. No menu de cada uma, edite ou adicione vários livros.", href: "/listas" },
      { title: "Listas suas", text: "Crie quantas quiser. Só você vê.", href: "/listas" },
      { title: "Box, coleção e continuações", text: "Livros que andam juntos ficam em ordem na página de cada um." },
      { title: "Quantas cópias", text: "Livros iguais viram um cartão só, que mostra em qual casa está cada um." },
      { title: "Sobre o livro", text: "Páginas, sinopse, a história do livro e quem escreveu." },
      { title: "Capas automáticas", text: "O app procura a capa em vários catálogos, e você pode escolher outra.", href: "/capas" },
      { title: "Capa pela sua foto", text: "Fotografe ou cole uma imagem e marque os quatro cantos. O app recorta e endireita.", href: "/capas" },
      { title: "Várias capas de uma vez", text: "Mande as fotos juntas, e a IA descobre de que livro é cada uma.", href: "/capas" },
      { title: "Quem pode ver cada livro", text: "Aberto para a família, bloqueado, em que só você empresta, ou escondido." },
    ],
  },
  {
    id: "emprestar", title: "Emprestar", about: "Com quem está, até quando e quem é o próximo", tone: "yellow",
    icon: "M4 8h15l-4-4M20 16H5l4 4",
    items: [
      { title: "Quem está com o livro", text: "Empreste para a família, um amigo, outra conta do app ou só um nome.", href: "/emprestados" },
      { title: "Prazo de devolução", text: "São 14 dias, ou o prazo que você escolher. Passou, o aviso aparece para quem está com o livro." },
      { title: "Pedir de volta", text: "Mande um mandado de busca antes do prazo." },
      { title: "Fila para ler", text: "Quem quer o livro entra na fila, e você vê de quem é a vez." },
      { title: "Histórico", text: "Tudo o que saiu e voltou, por pessoa e por livro.", href: "/emprestados/historico" },
    ],
  },
  {
    id: "familia", title: "Casa, família e amigos", about: "Várias casas, uma biblioteca só", tone: "leaf",
    icon: "M12 8a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5M5.5 21a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5M18.5 21a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5M12 8v4M5.5 16v-4h13v4",
    items: [
      { title: "Árvore da família", text: "A família, as casas e quem mora em cada uma, em um desenho só.", href: "/familia" },
      { title: "Pessoas sem conta", text: "Cadastre quem mora na casa ou pega livros só com o nome, e ponha uma foto ou um personagem.", href: "/familia" },
      { title: "Mais de uma família", text: "Sua casa pode estar em várias, e uma não vê os livros da outra.", href: "/familia" },
      { title: "Convites", text: "Chame pela busca ou por link, para a família ou para morar na sua casa.", href: "/familia" },
      { title: "Livros da casa", text: "Quem mora junto pode ter os livros em comum." },
      { title: "Responsável e admins", text: "A casa tem um responsável. A família tem um dono e os admins que ele escolher." },
      { title: "Juntar casas ou famílias", text: "Compare as duas lado a lado e diga o que é igual antes de juntar." },
      { title: "Amigos", text: "Veja o que eles leram, querem ler e têm, e peça um livro emprestado.", href: "/amigos" },
      { title: "Só o catálogo", text: "Dá para usar o app sem casa nem família." },
      { title: "Perfil", text: "Uma página com a sua foto ou um personagem, os seus livros, o nível e as badges.", href: "/perfil" },
    ],
  },
  {
    id: "leitura", title: "Ler todo dia", about: "Planos, metas, disputas e badges", tone: "main",
    icon: "M12 3c1 4 5.5 5.5 5.5 10.5a5.5 5.5 0 0 1-11 0c0-2 1-3.5 2-4.5.3 1.7 1.2 2.5 2 2.5C12 9 10.5 6.5 12 3",
    items: [
      { title: "Li hoje e sequência", text: "Marque o dia em que você leu e não deixe a sequência acabar.", href: "/leitura" },
      { title: "Festa ao terminar", text: "Os dias, os minutos, os pontos e as badges de cada livro que você acaba, com sugestões do próximo." },
      { title: "Metas por livro", text: "Capítulos, minutos ou páginas por dia. O livro vira uma trilha.", href: "/leitura/meta" },
      { title: "Planos de leitura", text: "Escolha um ritmo, como um livro por semana. O app olha as páginas e diz quanto ler por dia.", href: "/planos" },
      { title: "Bíblia por capítulo", text: "Um quadradinho por capítulo lido, e um plano só com o que falta, na ordem dos livros ou dos acontecimentos. Aparece para quem marca cristianismo no perfil de leitor.", href: "/biblia" },
      { title: "Disputas", text: "Crie um grupo e escolha as regras: páginas, livros, metas, capítulos, quiz, avaliações ou resenhas. O placar fica só lá dentro.", href: "/leitura#disputas" },
      { title: "Quiz do livro", text: "Até cinco perguntas sobre o livro que você terminou. Quem chega primeiro escolhe: a IA do app cria, outra IA cria ou a pessoa escreve.", href: "/leitura/quiz" },
      { title: "Quiz por capítulo", text: "Perguntas a cada capítulo da trilha, ou tudo no final. A IA cria, ou quem já leu.", href: "/leitura/quiz" },
      { title: "Platina", text: "Leia todos os capítulos da trilha e passe nos quizzes para platinar o livro.", href: "/leitura#badges" },
      { title: "Badges e níveis", text: "Você ganha por sequência, livros, horas, quizzes, resenhas e mais.", href: "/leitura#badges" },
      { title: "Seu ano em quadradinhos", text: "Um por dia, mais forte quanto mais você lê.", href: "/leitura" },
      { title: "Modo concentração", text: "Um pomodoro para ler, que continua contando com o app fechado.", href: "/leitura/foco" },
      { title: "Pomodoro", text: "Só o cronômetro, sem escolher livro nem anotar nada.", href: "/pomodoro" },
      { title: "Perfil de leitor", text: "Toque nas capas que você ama e conte os gêneros, os autores e o jeito que você lê. As sugestões seguem o seu gosto, e o resultado fica no seu perfil.", href: "/leitor" },
      { title: "Sugestões", text: "O que ler agora, da sua estante, e o que comprar." },
    ],
  },
  {
    id: "opiniao", title: "Contar o que achou", about: "Notas, resenhas e retrospectiva", tone: "lilac",
    icon: "M5 5h14v10h-8l-4 4v-4H5z",
    items: [
      { title: "Nota de 0 a 10", text: "Sai das suas respostas a perguntas rápidas. A nota da família é a média.", href: "/listas/ja-li?ver=avaliar" },
      { title: "Avaliação em áudio", text: "Grave até dois minutos. A IA pergunta sobre o que você contou.", href: "/listas/ja-li?ver=avaliar" },
      { title: "Resenhas", text: "Escreva, ou fale e revise o rascunho da IA antes de publicar.", href: "/listas/ja-li" },
      { title: "Histórico com o livro", text: "Dias lidos, cronômetro, badges e nota, na página de cada livro. Só você vê, e dá para limpar.", href: "/buscar" },
      { title: "Recomendar por link", text: "Mande um livro com a sua avaliação para qualquer pessoa, mesmo sem conta. Você desliga o link quando quiser." },
      { title: "Retrospectiva", text: "Os livros do mês, do ano ou de sempre em imagens ou em vídeo para os stories.", href: "/retrospectiva" },
    ],
  },
  {
    id: "aparelho", title: "No seu aparelho", about: "No celular e no computador", tone: "pink",
    icon: "M8 3h8a1.5 1.5 0 0 1 1.5 1.5v15A1.5 1.5 0 0 1 16 21H8a1.5 1.5 0 0 1-1.5-1.5v-15A1.5 1.5 0 0 1 8 3M11 18h2",
    items: [
      { title: "Instalar como app", text: "Ele vai para a tela inicial e abre em tela cheia." },
      { title: "Claro ou escuro", text: "Você escolhe, ou o app segue o aparelho." },
      { title: "Leitor de PDF", text: "Abra o PDF de um livro e continue da página em que parou. O arquivo fica só no seu aparelho." },
      { title: "Avisos no sino", text: "Convites e pedidos ficam em um lugar só.", href: "/avisos" },
    ],
  },
];
