// As trilhas de conhecimento: livros em etapas, do começo ao avançado, para aprender um assunto.
// Pesquisadas e conferidas fora do app. As páginas e o ISBN são da edição em português à venda em 2026.
import { sameAuthor, sameWork, titleKey } from "./title";

export type TrailBook = { title: string; author: string; pages: number; isbn: string; /** Por que ele está nesta etapa. */ why: string };
export type KnowledgeTrail = { id: string; name: string; about: string; stages: { name: string; books: TrailBook[] }[] };

export const TRAILS: KnowledgeTrail[] = [
  {
    id: "programacao",
    name: "Aprender a programar",
    about: "Do zero até escrever bem em Python. Não precisa saber nada antes.",
    stages: [
      {
        name: "Pensar como programador",
        books: [{ title: "Lógica de Programação", author: "André Luiz Villar Forbellone, Henri Frederico Eberspächer", pages: 332, isbn: "9788582605721", why: "Ensina a montar um algoritmo passo a passo, com exercícios resolvidos." }],
      },
      {
        name: "Escrever os primeiros programas",
        books: [{ title: "Introdução à Programação com Python", author: "Nilo Ney Coutinho Menezes", pages: 552, isbn: "9788575228869", why: "Uma linguagem desde o começo, feito para quem estuda sozinho." }],
      },
      {
        name: "Resolver melhor e escrever melhor",
        books: [
          { title: "Entendendo Algoritmos", author: "Aditya Y. Bhargava", pages: 328, isbn: "9788575229293", why: "Mostra com desenhos como resolver um problema mais rápido." },
          { title: "Código Limpo", author: "Robert C. Martin", pages: 456, isbn: "9788576082675", why: "Como deixar o código fácil de ler. Os exemplos são em Java, então vale mais pelas ideias." },
        ],
      },
      {
        name: "Aprofundar",
        books: [{ title: "Python Fluente", author: "Luciano Ramalho", pages: 1014, isbn: "9798341641235", why: "O mais difícil e o mais longo. Para quem já programa em Python." }],
      },
    ],
  },
];

type Work = { title: string; author: string };
export const trailOf = (id: string) => TRAILS.find((t) => t.id === id);

/** O livro da trilha, mesmo que na estante ele esteja com o subtítulo ou a edição no nome. */
export const isTrailBook = (book: Work, wanted: Work) =>
  sameWork(book, wanted) || (Boolean(book.author.trim()) && titleKey(book.title).startsWith(titleKey(wanted.title)) && sameAuthor(book.author, wanted.author));

/** Quantas páginas tem um livro das trilhas, para não depender dos catálogos. */
export const trailPages = (book: Work) => TRAILS.flatMap((t) => t.stages.flatMap((s) => s.books)).find((b) => sameWork(b, book))?.pages ?? null;
