import { addDays } from "./dates";

// As 100 badges do ano: coisas para ir fazendo de janeiro a dezembro. Em cada ano elas recomeçam.
// Umas o app percebe sozinho, pelos números do ano. Das outras só a pessoa sabe, e ela marca cada vez que faz.

/** O primeiro ano com badges do ano. */
export const FIRST_YEAR = 2027;
/** O ano em que o app começou a guardar leituras. */
export const APP_YEAR = 2026;
/** O ano que está valendo. Antes do primeiro, a tela já mostra o que vem. */
export const yearOn = (day: string) => Math.max(FIRST_YEAR, Number(day.slice(0, 4)));

/** O que o app conta sozinho em um ano. */
export type YearCounts = Record<
  "added" | "wished" | "january" | "finished" | "thick" | "thin" | "newAuthor" | "newGenre" | "oneWord" | "again" | "lent" | "borrowed" | "joined" | "streak" | "days" | "months" | "sundays" | "essays" | "dawn" | "friday13",
  number
>;

const UNITS = {
  vez: "vezes", livro: "livros", dia: "dias", domingo: "domingos", resenha: "resenhas", mês: "meses", disputa: "disputas", empréstimo: "empréstimos", ano: "anos",
};

type YearGoal = {
  id: string;
  name: string;
  about: string;
  icon: string;
  /** O que o app conta sozinho. Sem isto, só a pessoa pode marcar. */
  auto?: keyof YearCounts;
  /** Quantas vezes para cada nível, quando não são as do grupo. */
  tiers?: number[];
  /** Só dá para ganhar uma vez por ano, ao chegar neste número. */
  once?: number;
  unit?: keyof typeof UNITS;
  /** O app pode não saber, por falta de páginas, gênero ou autor no cadastro. Aí também dá para marcar. */
  byHand?: boolean;
  /** O dia dela, em mês e dia, ou o nome de uma data que muda de ano para ano. Antes dele não dá para marcar. */
  on?: string;
  /** Fala de empréstimo, que só a família vê. */
  loans?: boolean;
};

/** O domingo de Páscoa de um ano, pelo cálculo de Meeus. */
function easter(year: number) {
  const [a, b, c] = [year % 19, Math.floor(year / 100), year % 100];
  const h = (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30;
  const l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - h - (c % 4)) % 7;
  const n = h + l - 7 * Math.floor((a + 11 * h + 22 * l) / 451) + 114;
  return `${year}-${String(Math.floor(n / 31)).padStart(2, "0")}-${String((n % 31) + 1).padStart(2, "0")}`;
}
const secondSunday = (year: number, month: string) => {
  const first = `${year}-${month}-01`;
  return addDays(first, ((7 - new Date(`${first}T12:00:00Z`).getUTCDay()) % 7) + 7);
};

/** O dia em que uma data cai no ano. */
export function feastDay(on: string, year: number) {
  if (on === "pascoa") return easter(year);
  // O sábado, quando a folia começa.
  if (on === "carnaval") return addDays(easter(year), -50);
  if (on === "maes") return secondSunday(year, "05");
  if (on === "pais") return secondSunday(year, "08");
  return `${year}-${on}`;
}

export const YEAR_GROUPS: { id: string; title: string; tone: string; /** Quantas vezes para cada nível. */ tiers: number[]; items: YearGoal[] }[] = [
  {
    id: "feriados", title: "Feriados e datas", tone: "main", tiers: [1],
    items: [
      { id: "ano-novo", name: "Primeira página do ano", about: "Leia no primeiro dia do ano", on: "01-01", icon: "M4 18h16M7 18a5 5 0 0 1 10 0M12 4v5M9.5 6.5L12 4l2.5 2.5M4 21h16" },
      { id: "carnaval", name: "Bloco do eu sozinho", about: "Troque uma folia de Carnaval por um livro no sofá", on: "carnaval", icon: "M3 9c3-2 6-1 9 1 3-2 6-3 9-1 0 5-2 8-5 8-2 0-3-1.5-4-3-1 1.5-2 3-4 3-3 0-5-3-5-8M7 12h2.5M14.5 12H17" },
      { id: "mulher", name: "Ela escreveu", about: "Leia uma autora no Dia da Mulher", on: "03-08", icon: "M12 14a5 5 0 1 0 0-10 5 5 0 0 0 0 10M12 14v7M9 18h6" },
      { id: "pascoa", name: "Domingo de recomeço", about: "Leia na Páscoa sobre a Páscoa ou uma história de recomeço", on: "pascoa", icon: "M3 19h18M6 19a6 6 0 0 1 12 0M12 3v6M9.5 5.5h5" },
      { id: "mentira", name: "Pinóquio", about: "Leia uma história de mentiroso no 1º de abril", on: "04-01", icon: "M10 20a7 7 0 1 1 5-12M15 8l6.5 1.5L15 12M15 12a7 7 0 0 1-5 8M10.5 9.5h.01" },
      { id: "infantil", name: "Tamanho 36, alma 6", about: "Leia um livro infantil no dia dele", on: "04-18", icon: "M12 4a4.5 4.5 0 0 1 4.5 4.5c0 3-2.5 6-4.5 6s-4.5-3-4.5-6A4.5 4.5 0 0 1 12 4M12 14.5c0 2.5-2 3-1 6" },
      { id: "indigena", name: "Raiz funda", about: "Leia um autor indígena no Dia dos Povos Indígenas", on: "04-19", icon: "M12 21V11M12 11C9 9 9 6 12 3c3 3 3 6 0 8M12 15c-4 1-6-1-7-5 4-.5 6 1 7 5M12 15c4 1 6-1 7-5-4-.5-6 1-7 5" },
      { id: "tiradentes", name: "Livro de história", about: "Leia algo da história do Brasil em Tiradentes", on: "04-21", icon: "M6 21V4M6 5c4-2 7 2 12 0v9c-5 2-8-2-12 0M10 9.5h4" },
      { id: "dia-do-livro", name: "Grudado no livro", about: "Ande com um livro o dia inteiro no Dia Mundial do Livro", on: "04-23", icon: "M7 4h10v13H7zM7 13h10M10 17v4M14 17v4M4 8l3 2M20 8l-3 2" },
      { id: "trabalho", name: "Outro crachá", about: "Leia no 1º de maio sobre uma profissão que não é a sua", on: "05-01", icon: "M4 8h16v11H4zM9 8V5h6v3M4 13h16M12 12v2.5" },
      { id: "maes", name: "Mãe só tem uma", about: "Leia no Dia das Mães um livro com uma mãe inesquecível", on: "maes", icon: "M12 12.5c-2-3-6-1-4 2 1 1.5 4 3.5 4 3.5s3-2 4-3.5c2-3-2-5-4-2M4 10l8-6 8 6v10H4z" },
      { id: "namorados", name: "Página dos namorados", about: "Leia uma história de amor no Dia dos Namorados", on: "06-12", icon: "M12 20S4 15 4 9.5a4 4 0 0 1 8-1 4 4 0 0 1 8 1C20 15 12 20 12 20M7.5 9.5a1.5 1.5 0 0 1 1.5-1.5" },
      { id: "sao-joao", name: "Pula a fogueira", about: "Leia em junho perto da fogueira ou comendo milho", on: "06-01", icon: "M5 20l14-4M5 16l14 4M12 4c1 3 4 4 4 7.5a4 4 0 0 1-8 0C8 9.5 10.5 8 12 4" },
      { id: "amigo", name: "Troca de reféns", about: "Troque de livro com alguém no Dia do Amigo", on: "07-20", icon: "M3 5h7v9H3zM14 10h7v9h-7zM14 5h5v2.5M10 19H5v-2.5" },
      { id: "escritor", name: "Hoje o autor sou eu", about: "Escreva uma página sua no Dia do Escritor", on: "07-25", icon: "M20 4C12 4 7 9 6 17M20 4c0 7-4 11-11 11M4 21l2-4M12 20h8" },
      { id: "pais", name: "Piada de pai", about: "Conte no Dia dos Pais uma piada ruim tirada de um livro", on: "pais", icon: "M4 10c3-3 6-2.5 8 0 2-2.5 5-3 8 0-1 4-6 5-8 1.5C10 15 5 14 4 10M8 18.5c2.5 1.5 5.5 1.5 8 0" },
      { id: "folclore", name: "Quem tem medo do Saci?", about: "Leia uma lenda brasileira no Dia do Folclore", on: "08-22", icon: "M6 11c0-5 5-8 11-6-2 1-2 3-1.5 6zM5 11h12M11 11v6a2 2 0 0 0 2 2h1.5M13 15h5v2h-5" },
      { id: "sete-setembro", name: "Independência ou leitura", about: "Leia um clássico brasileiro no 7 de setembro", on: "09-07", icon: "M5 20L17 8M14 5l5 5M16.5 3.5l4 4M5 20l1-4M5 20l4-1M4 8h5M6.5 5.5v5" },
      { id: "criancas", name: "Faz a voz do lobo", about: "Leia para uma criança, fazendo as vozes, no Dia das Crianças", on: "10-12", icon: "M6 10L5 4l5 3h4l5-3-1 6c1 5-2 9-6 10-4-1-7-5-6-10M9.5 12h.01M14.5 12h.01M10.5 16h3" },
      { id: "livro-nacional", name: "Visita guiada", about: "Mostre a sua estante a alguém no Dia Nacional do Livro", on: "10-29", icon: "M4 4h16v16H4zM4 12h16M7.5 6.5V12M10.5 6.5V12M14 12l2-5M8 15v5M15 15v5" },
      { id: "susto", name: "Noite do susto", about: "Leia uma história de dar medo na noite de 31 de outubro", on: "10-31", icon: "M6 20V10a6 6 0 0 1 12 0v10l-3-2-3 2-3-2zM10 10h.01M14 10h.01M12 13v1.5" },
      { id: "consciencia", name: "Voz que ecoa", about: "Leia um autor negro no Dia da Consciência Negra", on: "11-20", icon: "M8 21v-6M8 15a2.5 2.5 0 0 1-2.5-2.5V8A1.5 1.5 0 0 1 8.5 8V5a1.5 1.5 0 0 1 3 0V4.5a1.5 1.5 0 0 1 3 0V6a1.5 1.5 0 0 1 3 0v6c0 2-1 3-2.5 4v5" },
      { id: "natal", name: "Natal com capa e lombada", about: "Leia um livro de Natal no Natal, na véspera ou no dia", on: "12-24", icon: "M12 3l4.5 6H14l4 5h-3l4 4.5H5L9 14H6l4-5H7.5zM12 18.5V22" },
      { id: "ultima-pagina", name: "Apaga a luz do ano", about: "Leia na última semana do ano", on: "12-26", icon: "M9 17h6M10 20h4M8 14a5.5 5.5 0 1 1 8 0v0M4 4l16 16" },
      { id: "aniversario", name: "Parabéns pra mim", about: "Leia no dia do seu aniversário", icon: "M4 13h16v7H4zM4 16.5c2.5 2 5.5-2 8 0s5.5-2 8 0M12 13V9M12 6.5V5" },
    ],
  },
  {
    id: "malucas", title: "Malucas", tone: "lilac", tiers: [1, 3, 7],
    items: [
      { id: "ponta-cabeca", name: "Morcego", about: "Leia uma página de cabeça para baixo", icon: "M12 7c-2-3-6-3-9 0 2 0 3 1.5 3 4 2-1 3.5 0 6 4 2.5-4 4-5 6-4 0-2.5 1-4 3-4-3-3-7-3-9 0M10.5 7V4.5M13.5 7V4.5" },
      { id: "vilao", name: "Mua-ha-ha", about: "Leia uma cena inteira com voz de vilão", icon: "M5 8l4 2M19 8l-4 2M8 12.5h.01M16 12.5h.01M7 16c3 3 7 3 10 0M9 17.5V19M15 17.5V19" },
      { id: "plateia", name: "Plateia exigente", about: "Leia em voz alta para um bicho ou uma planta", icon: "M12 19c-3 0-5-1-5-3s2.5-4 5-4 5 2 5 4-2 3-5 3M6 11.5a1.5 2 0 1 0 0-4 1.5 2 0 0 0 0 4M18 11.5a1.5 2 0 1 0 0-4 1.5 2 0 0 0 0 4M10 8.5a1.5 2 0 1 0 0-4 1.5 2 0 0 0 0 4M14.5 8.5a1.5 2 0 1 0 0-4 1.5 2 0 0 0 0 4" },
      { id: "trono", name: "Leitura no trono", about: "Termine um capítulo inteiro no banheiro", icon: "M6 4h5v8M6 4v8h13a6 6 0 0 1-6 6v3H8v-4.5A7 7 0 0 1 6 12" },
      { id: "combinando", name: "Look do dia", about: "Vista a cor da capa do livro que está lendo", icon: "M8 4L3 7.5 5 11l2-1v10h10V10l2 1 2-3.5L16 4c-1 2.5-7 2.5-8 0" },
      { id: "fantasia", name: "Saiu da página", about: "Fantasie-se de um personagem, nem que seja com um lençol", icon: "M12 3l7 13H5zM3 16c5 3 13 3 18 0M12 8v.01M10.5 12h.01M14 13h.01M5 19.5c4 2 10 2 14 0" },
      { id: "cozinha", name: "Sabor capítulo", about: "Cozinhe uma comida que aparece em um livro", icon: "M5 11h14v5a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4zM2.5 12.5H5M19 12.5h2.5M7 8.5h10M12 8.5V6.5" },
      { id: "espelho", name: "Ohlepse", about: "Leia uma página pelo espelho", icon: "M12 16a6 6.5 0 1 0 0-13 6 6.5 0 0 0 0 13M12 16v5M8.5 21h7M10 7l3-1M9.5 10.5l5-2" },
      { id: "pagina-42", name: "A resposta é 42", about: "Abra seis livros na página 42 e junte uma frase de cada em uma história", icon: "M4 4h16v16H4zM10 8l-3 5h4.5M10 11v5M13.5 9.5c1-2 3.5-1 3 1-.5 1.5-3 3-3 5.5H17" },
      { id: "lombadas", name: "Poema de lombadas", about: "Empilhe livros até os títulos virarem um poema e tire uma foto", icon: "M4 17h13v3.5H4zM7 13.5h13V17H7zM5 10h12v3.5H5zM12 7c-2-2.5 0-4 0-2 0-2 2-.5 0 2" },
      { id: "marcador", name: "Marcador de respeito", about: "Use por uma semana o marcador mais absurdo que achar", icon: "M7 3h10v18H7zM12 8c-1.5 0-1.5 2 0 2s1.5 2 0 2-1.5 2 0 2 1.5 2 0 2M3 8h4M17 14h4" },
      { id: "olhos-fechados", name: "Roleta da estante", about: "Escolha a próxima leitura de olhos fechados e não reclame", icon: "M3 11c4 5 14 5 18 0M6 13.5L4.5 16M10 15l-.5 3M14 15l.5 3M18 13.5l1.5 2.5" },
      { id: "madrugada", name: "Só mais um capítulo", about: "Faça um check-in entre 2h e 5h da manhã", auto: "dawn", tiers: [1, 3, 10], byHand: true, icon: "M19 14.5A8 8 0 1 1 10 4.5a6.5 6.5 0 0 0 9 10M15 4h4l-4 4.5h4" },
      { id: "sexta-13", name: "Gato preto", about: "Leia em uma sexta-feira 13", auto: "friday13", once: 1, byHand: true, icon: "M6 20V9l-1-5 4 3h6l4-3-1 5v11zM9.5 11.5v1M14.5 11.5v1M12 15v1M3 14l4 .5M21 14l-4 .5" },
      { id: "cabana", name: "Proibida a entrada de adultos", about: "Monte uma cabana de lençol e leia lá dentro", icon: "M12 4L3 20h18zM12 11l-4 9M12 11l4 9M12 4V2" },
      { id: "andando", name: "Mil passos", about: "Leia um capítulo inteiro andando pela casa", icon: "M8 13c-2 0-3-2-3-4.5S6 4 8 4s2.5 2 2.5 4.5S10 13 8 13M6.5 15h3v2a1.5 1.5 0 0 1-3 0zM16 16c-2 0-2.5-2-2.5-4S14 7 16 7s3 2 3 4.5-1 4.5-3 4.5M14.5 18h3v1.5a1.5 1.5 0 0 1-3 0z" },
      { id: "trilha", name: "Trilha sonora", about: "Monte uma playlist para um livro", icon: "M9 18V5l10-2v13M9 18a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0M19 16a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0M9 9l10-2" },
      { id: "carta-personagem", name: "Caro personagem", about: "Escreva uma carta para um personagem, mesmo sem endereço", icon: "M4 9h16v11H4zM4 10l8 5 8-5M9 6c0-4 6-4 6-1 0 2-3 2-3 3.5" },
      { id: "final", name: "Eu faria diferente", about: "Invente outro final para um livro e conte a alguém", icon: "M12 21v-7M12 14c0-4-6-3-6-9M12 14c0-4 6-3 6-9M3.5 7.5L6 5l2.5 2.5M15.5 7.5L18 5l2.5 2.5" },
      { id: "idioma", name: "Entendi nada", about: "Leia uma página em uma língua que você não fala", icon: "M4 6h9M8.5 4v2M11 6c-1 4-3 6.5-7 8M6 9c1 2 3 4 5 5M13 20l4-10 4 10M14.5 17h5" },
      { id: "solto", name: "Livro à solta", about: "Deixe um livro com um bilhete em um lugar público", icon: "M8 9h12v10H8zM8 15.5h12M11 12h5M2 10h3M1.5 13.5H5M3 17h2" },
      { id: "de-tras", name: "Spoiler de propósito", about: "Leia o último capítulo antes do primeiro", icon: "M20 12H5M10 6l-6 6 6 6M20 5v14" },
      { id: "outra-capa", name: "Capa autoral", about: "Desenhe outra capa para um livro que você leu", icon: "M5 3h10v18H5zM8 15l3-4 4 5M20 4v10M18.5 14h3l-1.5 6z" },
      { id: "sem-tela", name: "Fora do ar", about: "Passe um dia sem rede social, só com livro", icon: "M4 9a12 12 0 0 1 16 0M7 12.5a7.5 7.5 0 0 1 10 0M10 16a3 3 0 0 1 4 0M12 19h.01M5 4l14 16" },
      { id: "comodos", name: "Volta ao lar em cinco leituras", about: "Leia em cinco cômodos da casa no mesmo dia", icon: "M4 4h16v16H4zM4 11h9M13 4v10M13 17v3M9 11v9M16.5 11H20" },
    ],
  },
  {
    id: "lugares", title: "Em outro lugar", tone: "sky", tiers: [1, 5, 15],
    items: [
      { id: "cafeteria", name: "Café com livro", about: "Leia em uma cafeteria", icon: "M5 9h11v6a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4zM16 10.5h1.5a2.5 2.5 0 0 1 0 5H16M8 3.5V6M12.5 3.5V6" },
      { id: "praca", name: "Sombra boa", about: "Leia em uma praça ou em um parque", icon: "M12 21v-9M12 16l2.5-2.5M12 3a5 5 0 0 1 4.6 7A4 4 0 0 1 15 17H9a4 4 0 0 1-1.6-7A5 5 0 0 1 12 3" },
      { id: "estrada", name: "Pé na estrada", about: "Leia no meio de uma viagem", icon: "M5 5h14v12H5zM5 12h14M7.5 17v2.5M16.5 17v2.5M8 14.5h.01M16 14.5h.01" },
      { id: "agua", name: "Livro à beira d'água", about: "Leia perto do mar, de um rio ou de uma piscina", icon: "M3 15c2-1.5 4-1.5 6 0s4 1.5 6 0 4-1.5 6 0M3 19c2-1.5 4-1.5 6 0s4 1.5 6 0 4-1.5 6 0M12 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7" },
      { id: "biblioteca", name: "Silêncio, por favor", about: "Visite uma biblioteca pública", icon: "M4 9l8-5 8 5zM6 9v8M10 9v8M14 9v8M18 9v8M4 20h16" },
      { id: "rede", name: "Balanço", about: "Leia em uma rede ou em uma cadeira de balanço", icon: "M4 4v16M20 4v16M4 8c3 8 13 8 16 0M4 8c4 4.5 12 4.5 16 0" },
      { id: "fila", name: "Que fila?", about: "Leia enquanto espera, em uma fila ou no consultório", icon: "M7 4h10M7 20h10M8 4c0 6 8 8 8 16M16 4c0 6-8 8-8 16" },
      { id: "chuva", name: "Barulho de chuva", about: "Leia em um dia de chuva, sem pressa", icon: "M7 14a4 4 0 0 1 .5-8A5 5 0 0 1 17 7.5a3.3 3.3 0 0 1 0 6.5zM8.5 17l-1 3M12.5 17l-1 3M16.5 17l-1 3" },
      { id: "vela", name: "Acabou a luz", about: "Leia à luz de vela ou de lanterna", icon: "M9 11h6v10H9zM12 11V9.5M12 3c2 2 2.5 3 2.5 4a2.5 2.5 0 0 1-5 0c0-1 .5-2 2.5-4" },
      { id: "celular", name: "Antes do celular", about: "Comece o dia com o livro, antes de olhar o celular", icon: "M8 3h8a1.5 1.5 0 0 1 1.5 1.5v15A1.5 1.5 0 0 1 16 21H8a1.5 1.5 0 0 1-1.5-1.5v-15A1.5 1.5 0 0 1 8 3M3.5 4.5l17 15" },
    ],
  },
  {
    id: "estante", title: "Para a estante", tone: "coral", tiers: [1, 3, 10],
    items: [
      { id: "novo", name: "Cheiro de livro novo", about: "Compre um livro novo", icon: "M6 8h12l1 12H5zM9 10V7a3 3 0 0 1 6 0v3" },
      { id: "sebo", name: "Caça ao tesouro", about: "Ache um livro em um sebo", icon: "M11 17a6 6 0 1 0 0-12 6 6 0 0 0 0 12M15.5 15.5L20 20M8.5 9.5h5M8.5 12.5h3" },
      { id: "ganhei", name: "Veio com laço", about: "Ganhe um livro de presente", icon: "M4 9h16v4H4zM5.5 13h13v7h-13zM12 9v11M12 9C8 9 7 7.5 7.5 6s3-1.5 4.5 3c1.5-4.5 4-4.5 4.5-3S16 9 12 9" },
      { id: "presente", name: "Embrulha para presente", about: "Dê um livro de presente", icon: "M12 10L5 6v8zM12 10l7-4v8zM10.5 12L8 20M13.5 12l2.5 8" },
      { id: "doar", name: "Passa adiante", about: "Doe um livro que já cumpriu o papel dele", icon: "M4 11v9h16v-9M12 15V4M8 8l4-4 4 4" },
      { id: "faxina", name: "Dia de faxina", about: "Tire tudo da estante, limpe e arrume de novo", icon: "M14.5 3L12 11M7 11h9l1.5 9H5zM9 15.5V20M13 15.5V20" },
      { id: "dez-novos", name: "Prateleira apertada", about: "Coloque 10 livros na estante do app", auto: "added", tiers: [10, 25, 50], unit: "livro", icon: "M4 4v13M8 4v13M12 4v13M3 20h18M18 7v6M15 10h6" },
      { id: "dez-desejos", name: "Olho grande", about: "Guarde 10 livros em Quero ler", auto: "wished", tiers: [10, 25, 50], unit: "livro", icon: "M6 3h12v18l-6-4-6 4zM12 7.5v5M9.5 10h5" },
    ],
  },
  {
    id: "livros", title: "Livros diferentes", tone: "pink", tiers: [1, 3, 6],
    items: [
      { id: "janeiro", name: "Largou na frente", about: "Termine um livro em janeiro", auto: "january", tiers: [1, 2, 4], unit: "livro", byHand: true, icon: "M5 5.5h14V20H5zM5 10h14M9 3.5v4M15 3.5v4M11 13.5l1.5-1v5" },
      { id: "doze", name: "Uma dúzia", about: "Termine 12 livros", auto: "finished", tiers: [12, 24, 52], unit: "livro", icon: "M5 16h14v4H5zM6.5 12h12v4h-12zM5 8h13v4H5zM8 4h9v4H8z" },
      { id: "tijolao", name: "Tijolão", about: "Termine um livro com 500 páginas ou mais", auto: "thick", tiers: [1, 3, 6], unit: "livro", byHand: true, icon: "M4 7h16v11H4zM4 12.5h16M10 7v5.5M15 12.5V18" },
      { id: "curto", name: "Peso-pluma", about: "Termine um livro com até 150 páginas", auto: "thin", tiers: [1, 5, 12], unit: "livro", byHand: true, icon: "M5 19c0-9 5-14 14-14 0 8-4 12-11 12M5 19l8-8" },
      { id: "secular", name: "Mais velho que a vovó", about: "Leia um livro escrito há mais de 100 anos", icon: "M7 4h10a2 2 0 0 1 2 2v1.5h-4M15 7v11a2.5 2.5 0 0 1-2.5 2.5H6A2 2 0 0 1 4 18.5V17h8M7 4a2 2 0 0 0-2 2v11" },
      { id: "forno", name: "Saiu do forno", about: "Leia um livro lançado neste ano", icon: "M5 11h14a7 7 0 0 1-14 0M3.5 11h17M9 8c-1-1.5 1-2.5 0-4M14.5 8c-1-1.5 1-2.5 0-4" },
      { id: "brasil", name: "Prata da casa", about: "Leia um autor brasileiro", icon: "M3.5 5.5h17v13h-17zM12 7.5l6.5 4.5-6.5 4.5L5.5 12zM12 14a2 2 0 1 0 0-4 2 2 0 0 0 0 4" },
      { id: "passaporte", name: "Carimbo no passaporte", about: "Leia um autor de um país que você nunca leu", icon: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18M3 12h18M12 3c3.5 3 3.5 15 0 18M12 3c-3.5 3-3.5 15 0 18" },
      { id: "autor-novo", name: "Prazer em conhecer", about: "Termine um livro de um autor novo para você", auto: "newAuthor", tiers: [1, 5, 12], unit: "livro", byHand: true, icon: "M10 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7M3.5 20a6.5 6.5 0 0 1 13 0M18 8v6M15 11h6" },
      { id: "genero-novo", name: "Fora da bolha", about: "Termine um livro de um gênero que você nunca lê", auto: "newGenre", tiers: [1, 3, 5], unit: "livro", byHand: true, icon: "M12 3v18M12 5h6l2 2-2 2h-6M12 11H6l-2 2 2 2h6" },
      { id: "poesia", name: "Rimou", about: "Leia um livro de poesia", icon: "M5 8h5v5c0 2-1.5 3.5-4 4M14 8h5v5c0 2-1.5 3.5-4 4" },
      { id: "quadrinhos", name: "Quadro a quadro", about: "Leia uma HQ ou um mangá", icon: "M4 5h16v11h-8l-4 4v-4H4zM12 7.5v4M12 13.5h.01" },
      { id: "capa", name: "Julgou pela capa", about: "Escolha um livro só pela capa e leia", icon: "M3 12c4-7 14-7 18 0-4 7-14 7-18 0M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6" },
      { id: "uma-palavra", name: "Uma palavra só", about: "Termine um livro com uma palavra só no título", auto: "oneWord", tiers: [1, 3, 6], unit: "livro", byHand: true, icon: "M5 19l7-15 7 15M8 13h8" },
      { id: "segunda-chance", name: "Segunda chance", about: "Volte a um livro que você largou e vá até o fim", icon: "M19 12a7 7 0 1 1-2.5-5.4M17 3v4h-4" },
      { id: "releitura", name: "Déjà vu", about: "Releia um livro de que você gosta", auto: "again", tiers: [1, 3, 6], unit: "livro", byHand: true, icon: "M12 12c-2-3-3.5-4-5.5-4a4 4 0 0 0 0 8c2 0 3.5-1 5.5-4s3.5-4 5.5-4a4 4 0 0 1 0 8c-2 0-3.5-1-5.5-4" },
      { id: "filme", name: "O livro é melhor", about: "Leia o livro e veja o filme ou a série", icon: "M4 10h16v10H4zM4 10V5h16v5M9 5l-2 5M14 5l-2 5" },
      { id: "biografia", name: "Vida dos outros", about: "Leia uma biografia ou um livro de memórias", icon: "M5 3.5h14v17H5zM12 12a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5M8 17.5c.5-3.5 7.5-3.5 8 0" },
      { id: "adiado", name: "Agora vai", about: "Leia aquele livro que você adia há anos", icon: "M3 19l7-12 4 6 2-3 5 9zM10 7V3l4 1.5L10 6" },
    ],
  },
  {
    id: "gente", title: "Com gente", tone: "leaf", tiers: [1, 3, 10],
    items: [
      { id: "voz-alta", name: "Em voz alta", about: "Leia um trecho em voz alta para alguém", icon: "M4 10v4h3l8 4V6l-8 4zM18 9.5c1.3 1.5 1.3 3.5 0 5M8 14.5V19h2.5" },
      { id: "empresta", name: "Cuida bem dele", about: "Empreste um livro seu", auto: "lent", tiers: [1, 5, 10], unit: "empréstimo", loans: true, icon: "M4 8h15l-4-4M20 16H5l4 4" },
      { id: "de-outro", name: "Estante alheia", about: "Termine um livro que é de outra pessoa", auto: "borrowed", tiers: [1, 3, 8], unit: "livro", byHand: true, icon: "M4 11l8-7 8 7v9H4zM9 20v-6h6v6" },
      { id: "indicacao", name: "Aceito sugestões", about: "Leia um livro que alguém indicou", icon: "M9 17a6 6 0 1 1 6 0v1.5H9zM10 21h4" },
      { id: "disputa", name: "Desafio aceito", about: "Entre em uma disputa de leitura", auto: "joined", tiers: [1, 3, 6], unit: "disputa", icon: "M6 21V4M6 5h12l-3 4 3 4H6" },
      { id: "junto", name: "Leitura a dois", about: "Leia o mesmo livro junto com alguém", icon: "M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6M3.5 19a5.5 5.5 0 0 1 11 0M16 5.5a3 3 0 0 1 0 5.5M17 14a5.5 5.5 0 0 1 3.5 5" },
      { id: "evento", name: "Crachá no peito", about: "Vá a uma feira, um lançamento ou um clube do livro", icon: "M4 7h16v3.5a1.5 1.5 0 0 0 0 3V17H4v-3.5a1.5 1.5 0 0 0 0-3zM14 7v2M14 11v2M14 15v2" },
      { id: "carta", name: "Oi, autor", about: "Mande uma mensagem para um autor ou ganhe um autógrafo", icon: "M4 6h16v12H4zM4 7l8 6 8-6" },
    ],
  },
  {
    id: "ritmo", title: "No ritmo", tone: "yellow", tiers: [1, 3, 10],
    items: [
      { id: "trinta", name: "Corrente inteira", about: "Leia 30 dias seguidos dentro do ano", auto: "streak", tiers: [30, 60, 100], unit: "dia", icon: "M9.5 14.5l5-5M11 7l2-2a4 4 0 0 1 6 6l-2 2M13 17l-2 2a4 4 0 0 1-6-6l2-2" },
      { id: "cem-dias", name: "Clube dos cem", about: "Leia em 100 dias do ano", auto: "days", tiers: [100, 200, 300], unit: "dia", icon: "M12 3l2 3.5L18 6l-.5 4 3.5 2-3.5 2 .5 4-4-.5-2 3.5-2-3.5-4 .5.5-4L3 12l3.5-2L6 6l4 .5z" },
      { id: "doze-meses", name: "Folhinha completa", about: "Leia em todos os meses do ano", auto: "months", once: 12, unit: "mês", icon: "M5 5.5h14V20H5zM5 10h14M9 3.5v4M15 3.5v4M9 13.5h.01M12 13.5h.01M15 13.5h.01M9 16.5h.01M12 16.5h.01M15 16.5h.01" },
      { id: "domingos", name: "Domingo de livro", about: "Leia em 10 domingos", auto: "sundays", tiers: [10, 25, 52], unit: "domingo", icon: "M4 17h16M7 17a5 5 0 0 1 10 0M12 8V5M5.5 10.5L7 12M18.5 10.5L17 12M7 20.5h10" },
      { id: "resenhas", name: "Uma por estação", about: "Escreva 4 resenhas, com 200 letras ou mais", auto: "essays", tiers: [4, 8, 12], unit: "resenha", icon: "M5 19l1-4L16 5l3 3L9 18zM14 7l3 3M12 20h7" },
    ],
  },
];
export const YEAR_GOALS = YEAR_GROUPS.flatMap((g) =>
  g.items.map((i) => ({ ...i, tone: g.tone, group: g.id, once: i.once ?? (i.on || i.id === "aniversario" ? 1 : undefined), tiers: i.once ? [i.once] : (i.tiers ?? g.tiers) })),
);
type Goal = (typeof YEAR_GOALS)[number];

/** Uma vez em que a pessoa marcou. key separa a segunda vez da primeira. */
export type Mark = { key: string; year: number; day: string; note: string };
/** Em year_mark, a primeira vez de uma badge leva o id dela, e as outras, o id e o número: "cafeteria", "cafeteria:2". */
export const goalOf = (key: string) => key.split(":")[0]!;
export const nextKey = (id: string, keys: string[]) => {
  const last = Math.max(0, ...keys.filter((k) => goalOf(k) === id).map((k) => Number(k.split(":")[1] ?? 1)));
  return last ? `${id}:${last + 1}` : id;
};

/** Em que nível está uma badge, do mesmo jeito das que crescem com a leitura. */
function leveled(g: Goal, now: number, { tiers = g.tiers, unit = g.unit ?? "vez" }: { tiers?: number[]; unit?: keyof typeof UNITS } = {}) {
  const level = tiers.filter((goal) => now >= goal).length;
  return { ...g, tiers, now, level, next: tiers[level] ?? null, done: level > 0, one: unit as string, many: UNITS[unit] };
}

/** Cada badge do ano com o que já foi feito. */
export const yearBadges = (year: number, counts: YearCounts, marks: Mark[]) =>
  YEAR_GOALS.map((g) => {
    const times = marks.filter((m) => goalOf(m.key) === g.id).sort((a, b) => a.day.localeCompare(b.day));
    // Marcar com a mão completa o que o app não percebeu.
    const now = (g.auto ? counts[g.auto] : 0) + times.length * (g.once ?? 1);
    return { ...leveled(g, g.once ? Math.min(now, g.once) : now), day: g.on ? feastDay(g.on, year) : null, times };
  });
export type YearBadge = ReturnType<typeof yearBadges>[number];

/** Os anos somados. O que só se ganha uma vez por ano conta em anos, e a sequência vale a maior. */
export const joinYears = (years: YearBadge[][]): YearBadge[] =>
  YEAR_GOALS.map((g, i) => {
    const all = years.map((y) => y[i]!);
    const times = all.flatMap((b) => b.times);
    const rest = { day: null, times };
    if (g.once) return { ...leveled(g, all.filter((b) => b.done).length, { tiers: [1, 3, 5, 10], unit: "ano" }), ...rest };
    return { ...leveled(g, g.auto === "streak" ? Math.max(0, ...all.map((b) => b.now)) : all.reduce((n, b) => n + b.now, 0)), ...rest };
  });

/** Os feriados ficam na ordem do calendário, e o que não tem dia vai para o fim. */
export const byDay = (a: YearBadge, b: YearBadge) => (a.day ?? "9").localeCompare(b.day ?? "9");

/** A pessoa pode marcar esta com a mão. */
export const canMark = (g: Pick<YearGoal, "auto" | "byHand">) => !g.auto || g.byHand === true;
