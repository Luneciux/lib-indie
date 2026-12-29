export type News = { /** Dia em que foi ao ar. */ day: string; title: string; text: string; href?: string };

/** As novidades do app, mostradas na tela inicial. Para contar uma nova, acrescente no começo da lista. */
export const NEWS: News[] = [
  { day: "2026-12-29", title: "Plano da Bíblia", text: "Cada capítulo é um quadradinho que acende quando você lê. Marque o que já leu e crie um plano só com o que falta.", href: "/biblia" },
  { day: "2026-12-29", title: "Planos de leitura", text: "Escolha um ritmo, como um livro por semana. O app olha as páginas, monta o seu roadmap e diz quanto ler por dia.", href: "/planos" },
  { day: "2026-12-29", title: "Perfil", text: "A sua página, com nome, foto e uma frase que você edita, e a de cada pessoa da família e amigo.", href: "/perfil" },
  { day: "2026-12-29", title: "Resenhas", text: "Cada livro tem uma aba para a família contar o que achou. Fale em um áudio, e a IA escreve a resenha para você revisar.", href: "/listas/ja-li" },
  { day: "2026-12-29", title: "Perguntas sobre o que você contou", text: "Na avaliação, a IA ouve o seu áudio e pergunta sobre o que você falou.", href: "/listas/ja-li?ver=avaliar" },
  { day: "2026-12-29", title: "Retrospectiva", text: "Os livros que você leu no mês ou no ano, em imagens prontas para os stories.", href: "/retrospectiva" },
  { day: "2026-12-29", title: "Sobre o livro", text: "Páginas, sinopse, a história do livro e quem escreveu, na página de cada um.", href: "/buscar" },
  { day: "2026-12-29", title: "Sugestões pelo gosto da família", text: "Para ler agora e Para comprar usam as notas e os livros de todos." },
  { day: "2026-12-28", title: "Box, coleção e continuações", text: "Junte livros que andam juntos no menu da página do livro." },
];

/** Quantas aparecem na tela inicial. */
export const SHOWN = 6;
