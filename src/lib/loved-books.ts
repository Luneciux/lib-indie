import { openLibraryCover } from "./covers";

export type LovedBook = { id: string; title: string; author: string; genre: string; themes: string[]; coverUrl: string };

const book = (id: string, title: string, author: string, genre: string, themes: string[], cover: number): LovedBook => ({ id, title, author, genre, themes, coverUrl: openLibraryCover(cover) });

/**
 * Livros conhecidos no Brasil, para a pessoa tocar nos que ama. A ordem mistura os gêneros, porque as primeiras capas são as mais vistas.
 * O id fica guardado no perfil de leitor: pode acrescentar livro, mas não troque id.
 */
export const LOVED: LovedBook[] = [
  book("torto-arado", "Torto Arado", "Itamar Vieira Junior", "Romance", ["Vida no campo", "Família", "Questões raciais", "Brasil"], 12369648),
  book("o-hobbit", "O Hobbit", "J. R. R. Tolkien", "Fantasia", ["Aventura", "Magia"], 14849956),
  book("duna", "Duna", "Frank Herbert", "Ficção científica", ["Política e poder", "Aventura"], 15774906),
  book("o-pequeno-principe", "O Pequeno Príncipe", "Antoine de Saint-Exupéry", "Infantojuvenil", ["Amizade", "Infância e escola"], 15096605),
  book("o-diario-de-anne-frank", "O Diário de Anne Frank", "Anne Frank", "Biografia e memórias", ["Guerra", "Família"], 13615199),
  book("e-nao-sobrou-nenhum", "E Não Sobrou Nenhum", "Agatha Christie", "Suspense e policial", ["Crime"], 13665306),
  book("it", "It", "Stephen King", "Terror", ["Amizade", "Infância e escola"], 14563910),
  book("maus", "Maus", "Art Spiegelman", "Quadrinhos", ["Guerra", "Família"], 9248756),
  book("sapiens", "Sapiens", "Yuval Noah Harari", "História", ["Ciência e natureza", "Política e poder"], 14540965),
  book("uma-breve-historia-do-tempo", "Uma Breve História do Tempo", "Stephen Hawking", "Ciência", ["Ciência e natureza"], 15131920),
  book("o-mundo-de-sofia", "O Mundo de Sofia", "Jostein Gaarder", "Filosofia", ["Infância e escola"], 15088258),
  book("rapido-e-devagar", "Rápido e Devagar", "Daniel Kahneman", "Psicologia", ["Mente e emoções"], 15120821),
  book("o-poder-do-habito", "O Poder do Hábito", "Charles Duhigg", "Autoajuda", ["Mente e emoções", "Dinheiro e carreira"], 14621911),
  book("pai-rico-pai-pobre", "Pai Rico, Pai Pobre", "Robert Kiyosaki", "Negócios", ["Dinheiro e carreira"], 15258724),
  book("cristianismo-puro-e-simples", "Cristianismo Puro e Simples", "C. S. Lewis", "Religião", ["Fé"], 10581887),
  book("sentimento-do-mundo", "Sentimento do Mundo", "Carlos Drummond de Andrade", "Poesia", ["Brasil", "Guerra"], 13913949),
  book("ideias-para-adiar-o-fim-do-mundo", "Ideias para Adiar o Fim do Mundo", "Ailton Krenak", "Sociedade", ["Ciência e natureza", "Brasil"], 15283162),
  book("dom-casmurro", "Dom Casmurro", "Machado de Assis", "Romance", ["Amor", "Família", "Brasil"], 10558903),
  book("harry-potter-e-a-pedra-filosofal", "Harry Potter e a Pedra Filosofal", "J. K. Rowling", "Fantasia", ["Magia", "Amizade", "Infância e escola"], 15155851),
  book("fahrenheit-451", "Fahrenheit 451", "Ray Bradbury", "Ficção científica", ["Política e poder"], 15235399),
  book("extraordinario", "Extraordinário", "R. J. Palacio", "Infantojuvenil", ["Amizade", "Infância e escola", "Família"], 12372729),
  book("quarto-de-despejo", "Quarto de Despejo", "Carolina Maria de Jesus", "Biografia e memórias", ["Desigualdade", "Questões raciais", "Mulheres", "Brasil"], 14510512),
  book("o-assassinato-de-roger-ackroyd", "O Assassinato de Roger Ackroyd", "Agatha Christie", "Suspense e policial", ["Crime"], 14575903),
  book("o-iluminado", "O Iluminado", "Stephen King", "Terror", ["Família", "Mente e emoções"], 14834369),
  book("persepolis", "Persépolis", "Marjane Satrapi", "Quadrinhos", ["Mulheres", "Política e poder", "Guerra"], 15228871),
  book("cosmos", "Cosmos", "Carl Sagan", "Ciência", ["Ciência e natureza"], 8206818),
  book("meditacoes", "Meditações", "Marco Aurélio", "Filosofia", ["Mente e emoções"], 13264786),
  book("habitos-atomicos", "Hábitos Atômicos", "James Clear", "Autoajuda", ["Mente e emoções"], 15087154),
  book("o-peregrino", "O Peregrino", "John Bunyan", "Religião", ["Fé", "Aventura"], 15127146),
  book("a-hora-da-estrela", "A Hora da Estrela", "Clarice Lispector", "Romance", ["Mulheres", "Desigualdade", "Brasil"], 14565305),
  book("o-ladrao-de-raios", "O Ladrão de Raios", "Rick Riordan", "Fantasia", ["Aventura", "Amizade", "Magia"], 7357498),
  book("o-guia-do-mochileiro-das-galaxias", "O Guia do Mochileiro das Galáxias", "Douglas Adams", "Ficção científica", ["Aventura"], 15155869),
  book("o-codigo-da-vinci", "O Código Da Vinci", "Dan Brown", "Suspense e policial", ["Crime", "Fé"], 10578429),
  book("dracula", "Drácula", "Bram Stoker", "Terror", ["Aventura"], 15123803),
  book("a-cabana", "A Cabana", "William P. Young", "Religião", ["Fé", "Família"], 15111029),
  book("capitaes-da-areia", "Capitães da Areia", "Jorge Amado", "Romance", ["Infância e escola", "Desigualdade", "Brasil"], 14832770),
  book("corte-de-espinhos-e-rosas", "Corte de Espinhos e Rosas", "Sarah J. Maas", "Fantasia", ["Magia", "Amor"], 14348786),
  book("jogos-vorazes", "Jogos Vorazes", "Suzanne Collins", "Ficção científica", ["Política e poder", "Aventura"], 15167336),
  book("a-garota-no-trem", "A Garota no Trem", "Paula Hawkins", "Suspense e policial", ["Crime", "Mulheres"], 15155867),
  book("o-alquimista", "O Alquimista", "Paulo Coelho", "Romance", ["Aventura", "Fé"], 12372777),
  book("a-guerra-dos-tronos", "A Guerra dos Tronos", "George R. R. Martin", "Fantasia", ["Guerra", "Política e poder", "Família"], 7079752),
  book("e-assim-que-acaba", "É Assim que Acaba", "Colleen Hoover", "Romance", ["Amor", "Mulheres"], 15267548),
  book("orgulho-e-preconceito", "Orgulho e Preconceito", "Jane Austen", "Romance", ["Amor", "Família", "Mulheres"], 15253181),
  book("os-sete-maridos-de-evelyn-hugo", "Os Sete Maridos de Evelyn Hugo", "Taylor Jenkins Reid", "Romance", ["Amor", "Mulheres"], 13151362),
  book("a-revolucao-dos-bichos", "A Revolução dos Bichos", "George Orwell", "Romance", ["Política e poder"], 12226837),
  book("cem-anos-de-solidao", "Cem Anos de Solidão", "Gabriel García Márquez", "Romance", ["Família", "Magia"], 12369684),
];
