import { addDays } from "./dates";

// As badges de coisas para fazer, que se somam às que crescem com a leitura (badges.ts). Valem para sempre, sem recomeçar.
// Umas o app percebe sozinho. Das outras só a pessoa sabe, e ela marca cada vez que faz.

/** O ano em que elas começaram. Feriado de antes disso não conta. */
const FIRST_YEAR = 2027;

/** O que o app conta sozinho. */
export type TodoCounts = Record<
  "january" | "thick" | "thin" | "newAuthor" | "newGenre" | "oneWord" | "again" | "borrowed" | "fullYears" | "sundays" | "dawn" | "friday13" | "bibleBooks" | "bibleChapters",
  number
>;

const UNITS = { vez: "vezes", livro: "livros", domingo: "domingos", ano: "anos", capítulo: "capítulos" };

type Todo = {
  id: string;
  name: string;
  about: string;
  icon: string;
  /** O livro de onde saiu a ideia. */
  from?: string;
  /** O que o app conta sozinho. Sem isto, só a pessoa pode marcar. */
  auto?: keyof TodoCounts;
  /** Quantas vezes para cada nível, quando não são as do grupo. */
  tiers?: number[];
  unit?: keyof typeof UNITS;
  /** O app pode não saber, por falta de páginas, gênero ou autor no cadastro, ou por ter sido fora da data. Aí também dá para marcar. */
  byHand?: boolean;
  /** O dia dela, em mês e dia, ou o nome de uma data que muda de ano para ano. Antes dele não dá para marcar. */
  on?: string;
  /** Só dá para marcar uma vez por ano. */
  yearly?: boolean;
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

/** O assunto que só aparece para quem usa a leitura bíblica. */
export const FAITH = "fe";

export const TODO_GROUPS: { id: string; title: string; tone: string; /** Quantas vezes para cada nível. */ tiers: number[]; items: Todo[] }[] = [
  {
    id: "feriados", title: "Feriados e datas", tone: "main", tiers: [1, 3, 5, 10],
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
      { id: "aniversario", name: "Parabéns pra mim", about: "Leia no dia do seu aniversário", yearly: true, icon: "M4 13h16v7H4zM4 16.5c2.5 2 5.5-2 8 0s5.5-2 8 0M12 13V9M12 6.5V5" },
    ],
  },
  {
    id: "historias", title: "Saídas dos livros", tone: "yellow", tiers: [1, 3, 7],
    items: [
      { id: "guarda-roupa", name: "Casacos de pele", about: "Leia dentro de um guarda-roupa", from: "O Leão, a Feiticeira e o Guarda-Roupa, de C. S. Lewis", icon: "M5 3h14v16H5zM12 3v16M10 10v2M14 10v2M7 19v2M17 19v2" },
      { id: "segundo-cafe", name: "Segundo café da manhã", about: "Leia tomando um segundo café da manhã", from: "O Hobbit, de J. R. R. Tolkien", icon: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18M12 3c-2 5-2 13 0 18M15.5 12h.01M5 21h14" },
      { id: "embaixo-da-escada", name: "Quarto embaixo da escada", about: "Leia embaixo de uma escada", from: "Harry Potter e a Pedra Filosofal, de J. K. Rowling", icon: "M3 20h18V4h-4v4h-4v4H9v4H5v4M13 20v-4h4v4" },
      { id: "por-do-sol", name: "Mais um pôr do sol", about: "Leia vendo o pôr do sol e mude a cadeira de lugar para ver mais um pouco", from: "O Pequeno Príncipe, de Antoine de Saint-Exupéry", icon: "M3 16h18M7 16a5 5 0 0 1 10 0M12 4v4M9.5 6L12 8.5 14.5 6M9 19.5h6" },
      { id: "cha-maluco", name: "Chá maluco", about: "Leia tomando chá em um horário que não faz sentido", from: "Alice no País das Maravilhas, de Lewis Carroll", icon: "M7 15V5h10v10M4 15h16M7 11.5h10M14 8h1.5M8 19h8" },
      { id: "laranja-lima", name: "Conversa com a laranjeira", about: "Leia em voz alta para uma árvore", from: "O Meu Pé de Laranja Lima, de José Mauro de Vasconcelos", icon: "M12 21v-7M12 14a5.5 5.5 0 1 0 0-11 5.5 5.5 0 0 0 0 11M10 7.5h.01M13.5 9.5h.01M17 18h3M18.5 16.5v3" },
      { id: "bolinho", name: "Bolinho de chuva", about: "Leia comendo bolinho de chuva", from: "Reinações de Narizinho, de Monteiro Lobato", icon: "M3 15h18c-1 3.5-4 5-9 5s-8-1.5-9-5M8 15a3 3 0 0 1 0-5.5M7 10a3 3 0 0 1 5.5-2 3 3 0 0 1 4.5 3M16 15a3 3 0 0 0 1-4M12 12h.01" },
      { id: "moinho", name: "Gigantes à vista", about: "Leia na frente de um ventilador e chame ele de gigante", from: "Dom Quixote, de Miguel de Cervantes", icon: "M10 21l1-10h2l1 10zM12 9L6 3M12 9l6-6M12 9l-6 6M12 9l6 6" },
      { id: "ilha-deserta", name: "Ilha deserta", about: "Passe uma tarde lendo sem falar com ninguém", from: "Robinson Crusoé, de Daniel Defoe", icon: "M4 19c2-4 14-4 16 0M12 16c0-4 0-6 1-9M13 7c-2-3-5-3-7-1M13 7c2-3 5-3 7-1M13 7c-3 0-4 2-4 4M13 7c3 0 4 2 4 4" },
      { id: "mapa-do-tesouro", name: "O X marca o livro", about: "Esconda um livro em casa e faça um mapa para alguém achar", from: "A Ilha do Tesouro, de Robert Louis Stevenson", icon: "M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2zM6 9c2 0 2 4 5 4M14.5 11.5l3 3M17.5 11.5l-3 3" },
      { id: "volta-ao-mundo", name: "Próxima parada", about: "Leia em um meio de transporte em que você nunca leu", from: "A Volta ao Mundo em 80 Dias, de Júlio Verne", icon: "M12 14a6 6 0 1 0-6-6c0 3 3 5 4 7h4c1-2 4-4 4-7M10 18h4v3h-4zM12 2v12" },
      { id: "elementar", name: "Elementar", about: "Descubra o culpado antes de o livro contar", from: "Um Estudo em Vermelho, de Arthur Conan Doyle", icon: "M4 9h7v3a4 4 0 0 1-7 0zM11 10c3 0 4-1 5-4M8 19c5 1 9-2 9-7M17 6h3M15 3h4" },
      { id: "retiro-o-que-disse", name: "Retiro o que eu disse", about: "Mude de ideia sobre um livro que você tinha julgado mal", from: "Orgulho e Preconceito, de Jane Austen", icon: "M4 9h12a4 4 0 0 1 0 8H8M4 9l4-4M4 9l4 4M8 21h8" },
      { id: "grande-irmao", name: "Longe do Grande Irmão", about: "Leia em um lugar sem nenhuma tela nem câmera", from: "1984, de George Orwell", icon: "M3 8l12-3 2 6-12 3zM9 13l1 7M6 20h8M19 9l2-.5M4 4l16 16" },
      { id: "homem-livro", name: "Livro de cor", about: "Decore um trecho de um livro e recite para alguém", from: "Fahrenheit 451, de Ray Bradbury", icon: "M9 21v-3H6v-4l-2-1 2-3a6.5 6.5 0 1 1 11 4v7M9 8h3v5H9zM12 8h3v5h-3" },
      { id: "capitu", name: "Traiu ou não traiu?", about: "Discuta com alguém se Capitu traiu Bentinho", from: "Dom Casmurro, de Machado de Assis", icon: "M3 4h11v8H8l-3 3v-3H3zM17 9h4v8h-2v3l-3-3h-6v-2M7 7.5c.5-1.5 3-1 2 .5l-.5.7M8.5 10.2h.01" },
      { id: "porao", name: "Leitura no porão", about: "Leia no canto mais escondido da casa", from: "A Menina que Roubava Livros, de Markus Zusak", icon: "M4 4h5v4h4v4h4v4h3M12 21h8M14 21v-2M4 12v9M4 15h4" },
      { id: "so-sei", name: "Só sei que foi assim", about: "Conte a alguém uma história de livro como se tivesse acontecido com você", from: "Auto da Compadecida, de Ariano Suassuna", icon: "M12 10a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7M6 21v-3a6 6 0 0 1 12 0v3M4 10l-2-2M20 10l2-2M3 14H1.5M21 14h1.5" },
      { id: "peregrino", name: "Fardo nas costas", about: "Leve um livro na mochila em uma caminhada longa e leia no caminho", from: "O Peregrino, de John Bunyan", icon: "M7 9a5 5 0 0 1 10 0v11H7zM10 4.5V3h4v1.5M7 13h10M10 13v3h4v-3M4.5 12v6M19.5 12v6" },
      { id: "lago-das-aguas", name: "Lugar com nome novo", about: "Dê um nome bonito a um lugar do seu caminho e leia nele", from: "Anne de Green Gables, de L. M. Montgomery", icon: "M12 21V5M12 5h7l2 2.5-2 2.5h-7M12 11H6l-2 2.5L6 16h6M9 21h6" },
      { id: "bilhete-dourado", name: "Bilhete dourado", about: "Abra um chocolate só quando terminar o capítulo", from: "A Fantástica Fábrica de Chocolate, de Roald Dahl", icon: "M6 3h12v10H6zM10 3v10M14 3v10M6 8h12M5 13l1.5 8h11L19 13l-2.5 1.5L14 13l-2 1.5L10 13l-2.5 1.5z" },
      { id: "como-o-lar", name: "Não há lugar como o lar", about: "Chegue em casa e leia antes de fazer qualquer outra coisa", from: "O Mágico de Oz, de L. Frank Baum", icon: "M4 15c4 0 6-2 8-6h4l1 6 3 2v2H4zM17 19v2M8 5l.5 1.5L10 7l-1.5.5L8 9l-.5-1.5L6 7l1.5-.5z" },
      { id: "janela-aberta", name: "Segunda estrela à direita", about: "Leia de noite perto de uma janela aberta", from: "Peter Pan, de J. M. Barrie", icon: "M4 4h16v16H4zM12 4v16M4 12h8M16 7l.7 1.8 1.8.7-1.8.7L16 12l-.7-1.8-1.8-.7 1.8-.7z" },
      { id: "inseto", name: "Acordei inseto", about: "Passe a manhã na cama, de barriga para cima, lendo", from: "A Metamorfose, de Franz Kafka", icon: "M12 20a5 6 0 0 0 5-6c0-4-2-6-5-6s-5 2-5 6a5 6 0 0 0 5 6M12 8v12M10 8L8 4M14 8l2-4M7 12l-4-2M7 15H3M17 12l4-2M17 15h4" },
      { id: "cobertor", name: "Escondido no sótão", about: "Leia escondido, enrolado em um cobertor", from: "A História sem Fim, de Michael Ende", icon: "M12 4a4 4 0 0 1 4 4c3 2 5 7 5 12H3c0-5 2-10 5-12a4 4 0 0 1 4-4M9 14h6v4H9zM12 14v4M10.5 8h.01M13.5 8h.01" },
    ],
  },
  {
    id: "dia-a-dia", title: "Do dia a dia", tone: "coral", tiers: [1, 3, 7],
    items: [
      { id: "centrifugando", name: "Centrifugando", about: "Leia enquanto a máquina de lavar faz um ciclo inteiro", icon: "M5 3h14v18H5zM12 18a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9M8 6h.01M11 6h4M8.5 13.5c2-1.5 4 1.5 7 0" },
      { id: "panela", name: "Não queimou", about: "Leia com a panela no fogo sem queimar a comida", icon: "M4 12h12v4a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3zM16 13.5h6M8 9c-1-1.5 1-2 0-4M12 9c-1-1.5 1-2 0-4M6 21.5h8" },
      { id: "embaixo-da-mesa", name: "Bunker", about: "Leia embaixo de uma mesa", icon: "M3 7h18M5 7v13M19 7v13M9 14h6v5H9zM12 14v5" },
      { id: "elevador", name: "Sobe ou desce?", about: "Leia no elevador ou na escada do prédio", icon: "M5 3h14v18H5zM12 3v18M7.5 11L8.5 9l1 2M14.5 13l1 2 1-2" },
      { id: "estacionado", name: "Já estou entrando", about: "Chegue em casa e termine o capítulo dentro do carro parado", icon: "M4 16v-4l2-5h12l2 5v4zM4 12h16M6 16v2.5M18 16v2.5M7.5 14h.01M16.5 14h.01" },
      { id: "ponto", name: "Quase perdi o ponto", about: "Fique tão preso na leitura que quase passou do ponto", icon: "M6 21V3M6 4h9v7H6M9 7.5h3M17 15l4 3-4 3M10 18h11" },
      { id: "escova", name: "Três minutos de hortelã", about: "Leia enquanto escova os dentes", icon: "M3 17L17 5l2.5 2.5L6 20zM14 7.5l-2-2M16 5.8l-2-2M12 9.3l-2-2M18 14.5v.010M21 17v.010M17.5 19v.010" },
      { id: "nivel-do-mar", name: "Nível do chão", about: "Leia deitado no chão da sala", icon: "M3 18h18M5.5 15a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3M8.5 15H20M8.5 12.5h5l3 2.5M10 8l2-3 2 3" },
      { id: "acrescimos", name: "Nos acréscimos", about: "Leia no intervalo de um jogo", icon: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18M12 8l3.5 2.5-1.3 4H9.8L8.5 10.5zM12 8V3.5M15.5 10.5l4.5-1.5M14.2 14.5l2.5 4M9.8 14.5l-2.5 4M8.5 10.5L4 9" },
      { id: "corredor-7", name: "Corredor 7", about: "Leia uma página no corredor do supermercado", icon: "M3 4h2.5l2.5 11h10l2-8H6.5M9 19.5h.01M17 19.5h.01" },
      { id: "meias", name: "Pé de lá, pé de cá", about: "Leia com uma meia de cada cor", icon: "M5 3h5v9l-3 4a2.5 2.5 0 0 1-4-3l2-3zM14 3h5v9l2 3a2.5 2.5 0 0 1-4 3l-3-4zM5 6.5h5M14 6.5h5M14 9.5h5" },
      { id: "guarda-chuva", name: "Previsão de capítulo", about: "Leia embaixo de um guarda-chuva aberto", icon: "M3 12a9 8 0 0 1 18 0zM12 12v6.5a2 2 0 0 1-4 0M12 4V2.5" },
      { id: "livro-na-cara", name: "Caiu na cara", about: "Pegue no sono com o livro na mão ou no rosto", icon: "M4 17h16M7 13a5 5 0 0 1 10 0M5 13l7-4 7 4M15 3h3.5L15 7h3.5M10 4h2L10 6.5h2" },
      { id: "cafe-na-cama", name: "Café na cama", about: "Leia tomando café da manhã na cama", icon: "M3 20V7M3 17h18v3M21 17v-4H3M10 10h5V7h-5zM15 8h1.5v1H15M8 10h9M12.5 5V3.5" },
      { id: "flamingo", name: "Flamingo", about: "Leia uma página inteira em um pé só", icon: "M10 21h5M12.5 21v-7M12.5 14l-3 2 2 2M17 11c0 2-2 3-4.5 3S7 13 7 11s3-3 6-2V5.5A2.5 2.5 0 0 0 8 5v2" },
      { id: "sotaque", name: "Sotaque emprestado", about: "Leia uma página com o sotaque de outro estado", icon: "M5 12a7 7 0 0 1 14 0c0 2-1 4-3 5l-4 4v-4a7 7 0 0 1-7-5M9 10.5c1-1 2-1 3 0s2 1 3 0M9 13.5c1-1 2-1 3 0s2 1 3 0" },
      { id: "opera", name: "Ópera de banheiro", about: "Cante um parágrafo em vez de ler", icon: "M9 12a4 4 0 1 1 5.5-3.5M9 12l-5 7 1 1 7-5M9 12l3 3M12 15a4 4 0 0 0 2.5-6.5M18 5v6M18 5l3 1M18 11a1.5 1.5 0 1 1-1.5-1.5" },
      { id: "sussurro", name: "Segredo", about: "Leia uma página inteira sussurrando", icon: "M12 3v9M12 12c-2 0-3 1-3 3v6M12 12h3.5a1.5 1.5 0 0 1 0 3H13M15.5 15a1.5 1.5 0 0 1 0 3H13M15 18a1.5 1.5 0 0 1 0 3H9M5 6c-1 2-1 4 0 6M19 6c1 2 1 4 0 6" },
      { id: "geladeira", name: "Assalto à geladeira", about: "Leia em pé, comendo alguma coisa na frente da geladeira", icon: "M6 3h12v17H6zM6 10h12M9 6v2M9 12.5v3M8 20v1.5M16 20v1.5" },
      { id: "um-minutinho", name: "Só um minutinho", about: "Diga que já vai e leia mais uma página inteira", icon: "M8 21c-2-1-4-4-4-6l1.5-.5L8 17V5a1.5 1.5 0 0 1 3 0v6l5 1.5c2 .5 2.5 2 2 4L17 21zM15 4h5M17.5 4v4" },
    ],
  },
  {
    id: "musica", title: "De música", tone: "lilac", tiers: [1, 3, 7],
    items: [
      { id: "virou-musica", name: "Virou música", about: "Ouça uma música inspirada em um livro", icon: "M3 5h9v15H5a2 2 0 0 1-2-2zM16 17V6l5-1.5v3L16 9M12 17a2 2 0 1 0 4 0 2 2 0 0 0-4 0" },
      { id: "letra-poema", name: "Letra ou poema?", about: "Leia a letra de uma música em voz alta, como se fosse um poema", icon: "M8 11V6a4 4 0 0 1 8 0v5a4 4 0 0 1-8 0zM5 11a7 7 0 0 0 14 0M12 18v3M8 21h8M8 8h3M8 11h3" },
      { id: "vida-de-musico", name: "Bastidores do show", about: "Leia a biografia de um músico ou de uma banda", icon: "M12 3l2 4.5 5 .5-3.7 3.3 1 5L12 13.8 7.7 16.3l1-5L5 8l5-.5zM4 20h16" },
      { id: "refrao", name: "Refrão próprio", about: "Escreva um refrão sobre o livro que você está lendo", icon: "M3 20l1-4L15 5l3 3L7 19zM13 7l3 3M20 20v-7l-2 1M16 20a2 2 0 1 0 4 0 2 2 0 0 0-4 0" },
      { id: "disco-inteiro", name: "Lado A, lado B", about: "Leia ouvindo um disco inteiro, da primeira à última faixa", icon: "M3 12a9 9 0 1 0 18 0 9 9 0 0 0-18 0M9 12a3 3 0 1 0 6 0 3 3 0 0 0-6 0M12 12h.01M6 12a6 6 0 0 1 6-6M18 12a6 6 0 0 1-6 6" },
      { id: "instrumental", name: "Sem letra, só leitura", about: "Leia um capítulo ouvindo música instrumental", icon: "M3 5h18v14H3zM7.5 12v7M12 12v7M16.5 12v7M6 5v7h3V5M10.5 5v7h3V5M15 5v7h3V5" },
      { id: "musica-tema", name: "Música-tema", about: "Escolha uma música para um personagem e explique a alguém", icon: "M4 9a4 4 0 1 0 8 0 4 4 0 0 0-8 0M2 21c0-4 2-6 6-6s6 2 6 6M18 12V4l3 1.5M14.5 12a1.8 1.8 0 1 0 3.5 0 1.8 1.8 0 0 0-3.5 0" },
      { id: "violao", name: "Um acorde, um capítulo", about: "Toque ou cante uma música e leia um capítulo logo depois", icon: "M13 11l6-6M18 3l3 3M14.5 9.5c2 2 .5 3.5-1 4.5-.5 4-3 7-6.5 6.5C3.5 20 3 17 4 15c1-1.8 3-2 5-3 1-1.5 3.5-4.5 5.5-2.5zM8 15l1.5 1.5" },
      { id: "som-de-epoca", name: "Som de época", about: "Leia ouvindo música do tempo em que a história se passa", icon: "M4 15h12v6H4zM10 15v-3c-5 0-6-4-6-8 3 3 8 3 13 0 0 5-2 8-7 8M16 18h4v-3" },
      { id: "chiclete", name: "Música chiclete", about: "Leia um capítulo com uma música grudada na cabeça", icon: "M9 21v-3H7a2 2 0 0 1-2-2v-2l-2-1 2-3a7 7 0 1 1 11 6v5M11 13V7l4-1v6M8.5 13a1.3 1.3 0 1 0 2.5 0 1.3 1.3 0 0 0-2.5 0" },
    ],
  },
  {
    id: "audiobooks", title: "De audiobook", tone: "sky", tiers: [1, 3, 7],
    items: [
      { id: "audiobook", name: "Lido com os ouvidos", about: "Ouça um audiobook até o fim", tiers: [1, 5, 12], unit: "livro", icon: "M4 17v-4a8 8 0 0 1 16 0v4M4 14h3v6H5a1 1 0 0 1-1-1zM20 14h-3v6h2a1 1 0 0 0 1-1zM10 14v3M12 12v7M14 14v3" },
      { id: "louca", name: "Pia cheia, ouvido ocupado", about: "Ouça um audiobook enquanto lava a louça", icon: "M3 12h18l-2 8H5zM8 12V7a3 3 0 0 1 6 0v1M12.5 8h3M9 16h.01M12 17h.01M15 15.5h.01M14 10.5v.01" },
      { id: "engarrafamento", name: "Engarrafamento bom", about: "Ouça um audiobook no trânsito", icon: "M3 17v-4l2-1 2-5h10l2 5 2 1v4zM6 12h12M6.5 17v2.5M17.5 17v2.5M7 14.5h.01M17 14.5h.01M10 14.5h4" },
      { id: "caminhada", name: "Cada passo, uma linha", about: "Ouça um audiobook caminhando, correndo ou pedalando", icon: "M3 18v-8l4 1 3-4 3 4c1 2 3 3 6 3a2 2 0 0 1 2 2v2zM3 18v2h18v-2M11 11l2-1.5M13 13l2-1.5" },
      { id: "acelerado", name: "Modo esquilo", about: "Ouça um capítulo na velocidade 1,5 ou mais", icon: "M3 6l8 6-8 6zM12 6l8 6-8 6z" },
      { id: "voz-do-autor", name: "Na voz de quem escreveu", about: "Ouça um livro narrado pelo próprio autor", icon: "M4 20 14 6c2-3 5-3 7-3 0 3-1 5-3 7l-7 5H8M4 20l5-7M14 18c1-1 1-2 0-3M17 20c2-2 2-5 0-7" },
      { id: "fone-dividido", name: "Um fone para cada um", about: "Ouça um capítulo junto com alguém", icon: "M4 6a2 2 0 1 1 4 0v4a2 2 0 0 1-4 0zM16 6a2 2 0 1 1 4 0v4a2 2 0 0 1-4 0zM6 12c0 4 6 2 6 6M18 12c0 4-6 2-6 6M12 18v3" },
      { id: "olho-e-ouvido", name: "Olho e ouvido", about: "Acompanhe no livro o que o audiobook narra", icon: "M2 9c3-4 9-4 12 0-3 4-9 4-12 0zM7 9h2M17 13c2-2 5 0 4 2.5-.6 1.5-2 1.5-2 3A1.8 1.8 0 0 1 15.5 19M4 16h7M4 19h7" },
      { id: "onde-parei", name: "Onde eu parei?", about: "Pegue no sono ouvindo um audiobook e volte o capítulo", icon: "M4 12a8 8 0 1 0 2.5-5.8L4 8.5M4 4v4.5h4.5M10 10h4l-4 4.5h4" },
      { id: "estudio-caseiro", name: "Estúdio caseiro", about: "Grave um capítulo na sua voz e mande para alguém ouvir", icon: "M9 11V5a3 3 0 0 1 6 0v6a3 3 0 0 1-6 0zM6 11a6 6 0 0 0 12 0M12 17v4M9 21h6M3 8v5M21 8v5" },
    ],
  },
  {
    id: "casal", title: "De casal", tone: "pink", tiers: [1, 3, 7],
    items: [
      { id: "buque", name: "Buquê de livros", about: "Dê um buquê de livros a quem você ama", icon: "M12 21 7 12h10zM8 15h8M5 4h5v8H6zM10 3h4v9h-4zM14 4h5l-1 8h-4" },
      { id: "poema-amor", name: "Poeta de plantão", about: "Escreva para o seu amor um poema inspirado em um livro", icon: "M5 3h10l4 4v14H5zM8 8h4M8 17h8M12 14.5c-2-1.3-3-2.2-3-3.3 0-1.5 2-1.7 3-.3 1-1.4 3-1.2 3 .3 0 1.1-1 2-3 3.3z" },
      { id: "dois-abajures", name: "Dois abajures", about: "Leiam na cama, lado a lado, cada um o seu livro", icon: "M4 9l1.5-5h3L10 9zM14 9l1.5-5h3L20 9zM7 9v5M17 9v5M3 20v-6h18v6M3 17h18" },
      { id: "jantar-a-dois", name: "Mesa para dois", about: "Jantem a dois falando só de livro", icon: "M3 13h18M12 13v8M8 21h8M5 13V9M19 13V9M12 4c1.5 1.8 1.5 3.5 0 3.5s-1.5-1.7 0-3.5zM12 7.5V13" },
      { id: "dedicatoria", name: "Na primeira página", about: "Dê ao seu amor um livro com dedicatória escrita à mão", icon: "M6 3h13v18H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM8 8h7M8 11h4M9 17c2-4 3-1 4-1s1.5-1 3-1" },
      { id: "bilhete-de-amor", name: "Bilhete na página 50", about: "Esconda um bilhete de amor no livro que a pessoa está lendo", icon: "M3 6c3-1 6-1 9 1 3-2 6-2 9-1v13c-3-1-6-1-9 1-3-2-6-2-9-1zM12 7v13M14.5 3h5v7l-2.5-1.5L14.5 10z" },
      { id: "cafune", name: "Cafuné literário", about: "Leia com a cabeça no colo de quem você ama", icon: "M3 20h18M5 20v-3a3 3 0 0 1 3-3h9a4 4 0 0 1 4 4v2M7 7a2.5 2.5 0 1 0 5 0 2.5 2.5 0 0 0-5 0M15 6c1-2 4-1 3 1l-3 3-3-3" },
      { id: "encontro-livraria", name: "Encontro às cegas com livro", about: "Vão a uma livraria e cada um escolhe um livro para o outro", icon: "M3 9l2-5h14l2 5M4 9v12h16V9M3 9h18M12 18c-2.5-1.7-3.5-2.7-3.5-4 0-1.7 2.4-2 3.5-.4 1.1-1.6 3.5-1.3 3.5.4 0 1.3-1 2.3-3.5 4z" },
      { id: "ler-ate-dormir", name: "Voz de travesseiro", about: "Leia em voz alta até o seu amor pegar no sono", icon: "M3 15c0-3 2-3 4-3h7c2 0 4 0 4 3v2c0 3-2 3-4 3H7c-2 0-4 0-4-3zM15 3h5l-5 6h5M9 5h3L9 9h3" },
      { id: "favorito-do-amor", name: "Agora te entendo", about: "Leia o livro favorito de quem você ama", icon: "M5 3h14v18l-7-4-7 4zM12 13c-2.5-1.7-3.5-2.7-3.5-4 0-1.7 2.4-2 3.5-.4 1.1-1.6 3.5-1.3 3.5.4 0 1.3-1 2.3-3.5 4z" },
      { id: "cena-romantica", name: "Cena de sacada", about: "Interpretem juntos uma cena romântica de um livro", icon: "M7 13V6a5 5 0 0 1 10 0v7M4 13h16M5 13v8M9 13v8M12 13v8M15 13v8M19 13v8M4 21h16" },
      { id: "prova-de-amor", name: "Prova de amor", about: "Só vejam o filme quando os dois terminarem o livro", icon: "M3 9h18v12H3zM3 9l2-5 15-1 1 4zM9 4l-1 5M15 3.5 14 9M12 18.5c-2-1.3-2.8-2.2-2.8-3.2 0-1.4 1.9-1.6 2.8-.3.9-1.3 2.8-1.1 2.8.3 0 1-.8 1.9-2.8 3.2z" },
      { id: "piquenique", name: "Toalha xadrez", about: "Façam um piquenique a dois, com um livro para cada", icon: "M3 11h18l-2 10H5zM6 11a6 6 0 0 1 12 0M4 16h16M10 11v10M14 11v10" },
    ],
  },
  {
    id: "familia", title: "Em família", tone: "sky", tiers: [1, 3, 7],
    items: [
      { id: "avos", name: "Colo de vó", about: "Leia com a sua avó ou o seu avô. Se não tiver, vale a de um amigo", icon: "M7 8a5 5 0 1 0 10 0A5 5 0 0 0 7 8M10 3.5a2 2 0 1 1 4 0M9.5 8h1M13.5 8h1M4 21c0-4 3-6 8-6s8 2 8 6M8 21v-2h8v2" },
      { id: "arquivo-vivo", name: "Arquivo vivo", about: "Peça uma história da família a alguém mais velho e escreva em um papel", icon: "M4 4h16v5H4zM5 9v11h14V9M9 13h6M9 16h4" },
      { id: "livro-dos-pais", name: "No tempo deles", about: "Leia um livro que marcou a sua mãe, o seu pai ou quem criou você", icon: "M6 3h12M6 21h12M7 3c0 5 5 6 5 9s-5 4-5 9M17 3c0 5-5 6-5 9s5 4 5 9" },
      { id: "era-uma-vez", name: "Era uma vez", about: "Leia para uma criança antes de dormir. Vale filho, sobrinho ou filho de amigo", icon: "M4 20V10l4-3 4 3 4-3 4 3v10zM10 20v-4a2 2 0 0 1 4 0v4M8 7V3l3 1-3 1M16 7V3l3 1-3 1" },
      { id: "clube-da-sala", name: "Clube da sala", about: "Leiam o mesmo livro em família e conversem depois", icon: "M5 12V8a3 3 0 0 1 3-3h8a3 3 0 0 1 3 3v4M3 12a2 2 0 0 1 4 0v3h10v-3a2 2 0 0 1 4 0v6H3zM5 18v2M19 18v2" },
      { id: "casa-em-silencio", name: "Quinze minutos de paz", about: "Faça a casa inteira ler ao mesmo tempo por quinze minutos", icon: "M3 11 12 3l9 8M5 9.5V21h14V9.5M12 11v4l2.5 1.5M8 15a4 4 0 1 0 8 0 4 4 0 0 0-8 0" },
      { id: "assunto-do-almoco", name: "Assunto do almoço", about: "Conte à mesa, em família, o que está lendo", icon: "M3 13h18c0 5-4 7-9 7s-9-2-9-7zM8 10c-1-1.5 1-2 0-4M12 10c-1-1.5 1-2 0-4M16 10c-1-1.5 1-2 0-4" },
      { id: "heranca", name: "Livro de herança", about: "Leia um livro que já foi de alguém mais velho da família", icon: "M4 9h16v11H4zM4 9c0-3 2-5 4-5h8c2 0 4 2 4 5M4 13h6M14 13h6M10 11.5h4V16h-4z" },
      { id: "agora-le-voce", name: "Agora lê você", about: "Peça a uma criança que leia para você e escute até o fim", icon: "M6 9a6 6 0 1 1 12 0c0 4-4 4.5-4 8a3.5 3.5 0 0 1-6.5 1.5M9 9a3 3 0 1 1 6 0c0 2-2 2-2 4" },
      { id: "leitura-por-video", name: "Parente em linha", about: "Leia por chamada de vídeo com alguém da família que mora longe", icon: "M3 6h12v12H3zM15 11l6-4v10l-6-4zM6 13c2 1.7 4 1.7 6 0M7 10h.01M11 10h.01" },
      { id: "caderno-da-vo", name: "Caderno de receitas", about: "Cozinhe uma receita de um livro ou caderno antigo da família", icon: "M7 11a4 4 0 1 1 1-7.5 5 5 0 0 1 8 0A4 4 0 1 1 17 11v9H7zM7 16h10" },
      { id: "tregua", name: "Trégua", about: "Leia ao lado do irmão, do primo ou de quem vive implicando com você", icon: "M6 21V3M6 4h12l-3 4 3 4H6M3 21h6M12 17c2-2 4 2 6 0s3 0 3 0" },
      { id: "primeira-visita", name: "Primeira visita", about: "Leve alguém da família a uma livraria ou biblioteca pela primeira vez", icon: "M6 21V3h12v18M3 21h18M14 12h.01M6 3l7 3v15" },
    ],
  },
  {
    id: "fe", title: "De fé", tone: "yellow", tiers: [1, 3, 7],
    items: [
      { id: "biblia-livro", name: "Do primeiro ao último versículo", about: "Leia um livro inteiro da Bíblia", auto: "bibleBooks", tiers: [1, 5, 20, 66], unit: "livro", byHand: true, icon: "M5 3h14v18H7a2 2 0 0 1-2-2zM5 19a2 2 0 0 1 2-2h12M12 6v8M9 8.5h6" },
      { id: "biblia-capitulos", name: "Pão de cada dia", about: "Leia capítulos da Bíblia", auto: "bibleChapters", tiers: [30, 150, 500, 1189], unit: "capítulo", icon: "M3 11c0-4 4-6 9-6s9 2 9 6c0 2-1 3-2 3v5H5v-5c-1 0-2-1-2-3zM9 9l1.5 3M13 8.5l1.5 3" },
      { id: "sobre-a-biblia", name: "Livro sobre o Livro", about: "Leia um livro que explica um livro da Bíblia", icon: "M4 4h9v14H4zM8.5 7v6M6.5 9h4M14 15a3.5 3.5 0 1 0 7 0 3.5 3.5 0 0 0-7 0M20 18l2 3" },
      { id: "salmo-manha", name: "Salmo com café", about: "Leia um salmo antes do café da manhã", icon: "M7 4c-3 4-3 9 0 13h10c3-4 3-9 0-13M5 8h14M9.5 8v9M12 8v9M14.5 8v9M12 17v4M9 21h6" },
      { id: "versiculo", name: "Guardado no coração", about: "Decore um versículo e recite para alguém", icon: "M12 20C6 16 3 13 3 9a4.5 4.5 0 0 1 9-1 4.5 4.5 0 0 1 9 1c0 4-3 7-9 11zM12 9v6M10 11h4" },
      { id: "sete-manhas", name: "Sete manhãs", about: "Faça o devocional sete dias seguidos", icon: "M3 18h18M6 18a6 6 0 0 1 12 0M12 9V4M5 12 3 10M19 12l2-2M7.5 8 6 5.5M16.5 8 18 5.5M7 21h10" },
      { id: "culto-no-sofa", name: "Culto no sofá", about: "Leia a Bíblia em casa com a família ou com amigos", icon: "M3 11 12 4l9 7M12 4V1M10.5 2.5h3M5 10v11h14V10M8 15c1.5-.7 3-.5 4 .5 1-1 2.5-1.2 4-.5v4c-1.5-.5-3-.3-4 .5-1-.8-2.5-1-4-.5z" },
      { id: "banco-da-igreja", name: "Banco da igreja", about: "Leia um livro que alguém da igreja indicou", icon: "M4 21V6h3v15M17 21V6h3v15M7 10h10M7 14h10M7 17h10" },
      { id: "missionario", name: "Até os confins da terra", about: "Leia a biografia de um missionário", icon: "M3 16h18l-3 5H6zM12 16V3M12 4c4 1 6 4 6 9h-6M12 6c-3 1-5 4-5 7h5" },
      { id: "carta-de-paulo", name: "De uma sentada só", about: "Leia uma carta de Paulo inteira, sem parar", icon: "M6 4h12a2 2 0 0 1 2 2v1h-4M6 4a2 2 0 0 0-2 2v1h4v11a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2v-1H10M16 6v11M10.5 9h3M10.5 12h3" },
      { id: "proverbio-do-dia", name: "Provérbio do dia", about: "Leia o capítulo de Provérbios com o número do dia", icon: "M4 6h16v15H4zM4 10h16M8 3v4M16 3v4M10 14l2-1v5" },
      { id: "oracao-escrita", name: "O meu salmo", about: "Escreva uma oração inspirada em um salmo", icon: "M12 3c-2 3-3 7-3 10l-4 4 3 4 4-3 4 3 3-4-4-4c0-3-1-7-3-10zM12 3v15" },
      { id: "cristao-antigo", name: "Conversa com os antigos", about: "Leia um autor cristão de mais de duzentos anos atrás", icon: "M4 21h16M5 18h14M6 18V9M10 18V9M14 18V9M18 18V9M4 9h16l-8-6z" },
      { id: "boa-noticia", name: "Boa notícia", about: "Dê uma Bíblia ou um livro cristão a alguém", icon: "M3 13c4-1 6-5 9-5 3-5 7-4 9-3-1 1-2 1-2 3 0 6-4 9-9 9l-4 4 1-5c-2 0-3-1-4-3zM17 7h.01" },
      { id: "evangelho", name: "Quatro testemunhas", about: "Leia um evangelho inteiro", icon: "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7zM7.5 6v3M16.5 6v3M7.5 15v3M16.5 15v3" },
    ],
  },
  {
    id: "doacao", title: "Para doar", tone: "leaf", tiers: [1, 3, 10],
    items: [
      { id: "doar", name: "Passa adiante", about: "Doe um livro que já cumpriu o papel dele", icon: "M4 11v9h16v-9M12 15V4M8 8l4-4 4 4" },
      { id: "doar-biblioteca", name: "Reforço na prateleira", about: "Doe um livro a uma biblioteca, escola ou igreja", icon: "M3 20h18M5 20V8h3v12M9.5 20V6h3v14M17 4v9M14 10l3 3 3-3M15 20v-3h4v3" },
      { id: "doar-infantil", name: "Leitor em crescimento", about: "Doe um livro infantil a uma criança", icon: "M12 21v-9M12 12c0-4-3-6-7-6 0 4 3 6 7 6zM12 14c0-4 3-6 7-6 0 4-3 6-7 6zM6 21h12M12 6V3" },
      { id: "doar-caixa", name: "Caixa cheia", about: "Doe cinco livros ou mais de uma vez", icon: "M3 10h18v11H3zM3 10l3-3M21 10l-3-3M7 10V4h3v6M10 10V3h4v7M14 10V5h3v5M10 14h4" },
      { id: "doar-querido", name: "Doeu, mas foi", about: "Doe um livro de que você gosta muito", icon: "M12 20C6 16 3 13 3 9a4.5 4.5 0 0 1 9-1 4.5 4.5 0 0 1 9 1c0 4-3 7-9 11zM12 8l-2 3.5 4 2L12 17" },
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
      { id: "sexta-13", name: "Gato preto", about: "Leia em uma sexta-feira 13", auto: "friday13", tiers: [1, 3, 6], byHand: true, icon: "M6 20V9l-1-5 4 3h6l4-3-1 5v11zM9.5 11.5v1M14.5 11.5v1M12 15v1M3 14l4 .5M21 14l-4 .5" },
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
      { id: "faxina", name: "Dia de faxina", about: "Tire tudo da estante, limpe e arrume de novo", icon: "M14.5 3L12 11M7 11h9l1.5 9H5zM9 15.5V20M13 15.5V20" },
    ],
  },
  {
    id: "livros", title: "Livros diferentes", tone: "pink", tiers: [1, 3, 6],
    items: [
      { id: "janeiro", name: "Largou na frente", about: "Termine um livro em janeiro", auto: "january", tiers: [1, 2, 4], unit: "livro", byHand: true, icon: "M5 5.5h14V20H5zM5 10h14M9 3.5v4M15 3.5v4M11 13.5l1.5-1v5" },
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
      { id: "de-outro", name: "Estante alheia", about: "Termine um livro que é de outra pessoa", auto: "borrowed", tiers: [1, 3, 8], unit: "livro", byHand: true, icon: "M4 11l8-7 8 7v9H4zM9 20v-6h6v6" },
      { id: "indicacao", name: "Aceito sugestões", about: "Leia um livro que alguém indicou", icon: "M9 17a6 6 0 1 1 6 0v1.5H9zM10 21h4" },
      { id: "junto", name: "Leitura a dois", about: "Leia o mesmo livro junto com alguém", icon: "M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6M3.5 19a5.5 5.5 0 0 1 11 0M16 5.5a3 3 0 0 1 0 5.5M17 14a5.5 5.5 0 0 1 3.5 5" },
      { id: "evento", name: "Crachá no peito", about: "Vá a uma feira, um lançamento ou um clube do livro", icon: "M4 7h16v3.5a1.5 1.5 0 0 0 0 3V17H4v-3.5a1.5 1.5 0 0 0 0-3zM14 7v2M14 11v2M14 15v2" },
      { id: "carta", name: "Oi, autor", about: "Mande uma mensagem para um autor ou ganhe um autógrafo", icon: "M4 6h16v12H4zM4 7l8 6 8-6" },
    ],
  },
  {
    id: "ritmo", title: "No ritmo", tone: "yellow", tiers: [1, 3, 10],
    items: [
      { id: "doze-meses", name: "Folhinha completa", about: "Leia em todos os meses de um mesmo ano", auto: "fullYears", tiers: [1, 3, 5], unit: "ano", icon: "M5 5.5h14V20H5zM5 10h14M9 3.5v4M15 3.5v4M9 13.5h.01M12 13.5h.01M15 13.5h.01M9 16.5h.01M12 16.5h.01M15 16.5h.01" },
      { id: "domingos", name: "Domingo de livro", about: "Leia aos domingos", auto: "sundays", tiers: [10, 25, 52], unit: "domingo", icon: "M4 17h16M7 17a5 5 0 0 1 10 0M12 8V5M5.5 10.5L7 12M18.5 10.5L17 12M7 20.5h10" },
    ],
  },
];
export const TODOS = TODO_GROUPS.flatMap((g) =>
  g.items.map((i) => {
    const yearly = i.yearly || i.on !== undefined;
    return { ...i, yearly, tone: g.tone, group: g.id, tiers: i.tiers ?? g.tiers, unit: i.unit ?? (yearly ? "ano" : "vez") };
  }),
);

/** Uma vez em que a pessoa marcou. key separa a segunda vez no ano da primeira. */
export type Mark = { key: string; year: number; day: string; note: string };
/** Em year_mark, a primeira vez no ano leva o id da badge, e as outras, o id e o número: "cafeteria", "cafeteria:2". */
const idOf = (key: string) => key.split(":")[0]!;
export const nextKey = (id: string, keys: string[]) => {
  const last = Math.max(0, ...keys.filter((k) => idOf(k) === id).map((k) => Number(k.split(":")[1] ?? 1)));
  return last ? `${id}:${last + 1}` : id;
};

/**
 * Em que ano entra uma marca feita hoje, ou null se agora não dá.
 * A de uma vez por ano vai para a última data que passou sem marca: quem perdeu o Natal ainda marca em janeiro.
 */
export function openYear(t: Pick<(typeof TODOS)[number], "id" | "on" | "yearly">, marks: Pick<Mark, "key" | "year">[], day: string) {
  const current = Number(day.slice(0, 4));
  if (!t.yearly) return current;
  for (let year = current; year >= FIRST_YEAR; year--) {
    const came = !t.on || feastDay(t.on, year) <= day;
    if (came && !marks.some((m) => m.year === year && idOf(m.key) === t.id)) return year;
  }
  return null;
}

/** A próxima vez em que a data dela chega, contando o dia dado. */
export function nextDay(on: string, day: string) {
  const year = Number(day.slice(0, 4));
  return feastDay(on, feastDay(on, year) < day ? year + 1 : year);
}

/** Cada badge com o nível, do mesmo jeito das que crescem com a leitura. */
export const todoBadges = (counts: TodoCounts, marks: Mark[], day: string) =>
  TODOS.map((t) => {
    const times = marks.filter((m) => idOf(m.key) === t.id).sort((a, b) => a.day.localeCompare(b.day));
    // Marcar com a mão completa o que o app não percebeu.
    const now = (t.auto ? counts[t.auto] : 0) + times.length;
    const open = canMark(t) && openYear(t, marks, day) !== null;
    const level = t.tiers.filter((goal) => now >= goal).length;
    return {
      ...t, times, now, level,
      next: t.tiers[level] ?? null,
      one: t.unit as string,
      many: UNITS[t.unit],
      /** Quando a data dela chega. Já marcada hoje, é a do ano que vem. */
      comes: t.on ? nextDay(t.on, open ? day : addDays(day, 1)) : null,
      /** Dá para marcar agora. */
      open,
    };
  });
export type TodoBadge = ReturnType<typeof todoBadges>[number];

/** A pessoa pode marcar esta com a mão. */
export const canMark = (t: Pick<Todo, "auto" | "byHand">) => !t.auto || t.byHand === true;
