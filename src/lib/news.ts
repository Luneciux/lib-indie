export type News = { /** Dia em que foi ao ar. */ day: string; title: string; text: string; href?: string };

/** As novidades do app, mostradas na tela inicial. Para contar uma nova, acrescente no começo da lista. */
export const NEWS: News[] = [
  { day: "2026-12-29", title: "Seu histórico com cada livro", text: "Dias lidos, cronômetro, badges e notas, na aba Histórico do livro. Dá para limpar o de um livro ou, no Perfil, o da conta.", href: "/buscar" },
  { day: "2026-12-29", title: "Disputas com as suas regras", text: "Crie um grupo, chame as pessoas e escolha o que vale ponto: páginas, livros, metas, capítulos ou quiz.", href: "/leitura#disputas" },
  { day: "2026-12-29", title: "Quiz do livro", text: "Terminou um livro? Responda cinco perguntas sobre ele. Na disputa, cada acerto pode valer pontos.", href: "/listas/ja-li" },
  { day: "2026-12-29", title: "Pomodoro", text: "Só o cronômetro, sem escolher livro nem anotar nada.", href: "/pomodoro" },
  { day: "2026-12-29", title: "Personagens", text: "Uma coruja, uma capivara, um astronauta: escolha um dos vinte no lugar da foto, em Editar perfil.", href: "/perfil" },
  { day: "2026-12-29", title: "Sua leitura no perfil", text: "Nível, sequência, badges, resenhas e os quadradinhos do ano, com a leitura bíblica à parte.", href: "/perfil" },
  { day: "2026-12-29", title: "Seu perfil de leitor", text: "Conte os gêneros, os autores e o jeito que você lê. As sugestões do início passam a seguir o seu gosto.", href: "/leitor" },
  { day: "2026-12-29", title: "Só o seu catálogo", text: "Dá para usar o app sem casa nem família: as listas entram no lugar da aba Família. Quem já tem casa liga no fim da tela Família." },
  { day: "2026-12-29", title: "Plano da Bíblia", text: "Cada capítulo é um quadradinho que acende quando você lê. Marque o que já leu e crie um plano só com o que falta.", href: "/biblia" },
  { day: "2026-12-29", title: "Planos de leitura", text: "Escolha um ritmo, como um livro por semana. O app olha as páginas, monta o seu roadmap e diz quanto ler por dia.", href: "/planos" },
  { day: "2026-12-29", title: "Perfil", text: "A sua página, com nome, foto e uma frase que você edita, e a de cada pessoa da família e amigo.", href: "/perfil" },
  { day: "2026-12-29", title: "Resenhas", text: "Cada livro tem uma aba para a família contar o que achou. Fale em um áudio, e a IA escreve a resenha para você revisar.", href: "/listas/ja-li" },
  { day: "2026-12-29", title: "Perguntas sobre o que você contou", text: "Na avaliação, a IA ouve o seu áudio e pergunta sobre o que você falou.", href: "/listas/ja-li?ver=avaliar" },
  { day: "2026-12-29", title: "Leitura em grupo", text: "Faça check-in quando ler, mantenha a sequência e dispute o ranking ou uma disputa com a família e os amigos.", href: "/leitura" },
  { day: "2026-12-29", title: "Metas por livro", text: "Um capítulo por dia, vinte minutos ou dez páginas: o livro vira uma trilha para você seguir.", href: "/leitura" },
  { day: "2026-12-29", title: "Seu ano em quadradinhos", text: "Um por dia, mais forte quanto mais você lê. Toque em um para ver o que leu.", href: "/leitura" },
  { day: "2026-12-29", title: "Modo concentração", text: "Um pomodoro para ler. A capa ganha cor enquanto você lê.", href: "/leitura/foco" },
  { day: "2026-12-29", title: "Badges", text: "São treze tipos, com níveis. Algumas você já pode ter ganhado.", href: "/leitura#badges" },
  { day: "2026-12-29", title: "Retrospectiva", text: "Os livros que você leu no mês ou no ano, em imagens prontas para os stories.", href: "/retrospectiva" },
  { day: "2026-12-29", title: "Sobre o livro", text: "Páginas, sinopse, a história do livro e quem escreveu, na página de cada um.", href: "/buscar" },
  { day: "2026-12-29", title: "Sugestões pelo gosto da família", text: "Para ler agora e Para comprar usam as notas e os livros de todos." },
  { day: "2026-12-28", title: "Box, coleção e continuações", text: "Junte livros que andam juntos no menu da página do livro." },
];

/** Quantas aparecem na tela inicial. */
export const SHOWN = 10;
