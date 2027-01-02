import { openLibraryCover } from "./covers";
import type { Traits } from "./reader-traits";

export type LovedBook = {
  id: string;
  title: string;
  author: string;
  genre: string;
  /** Mais fino que o gênero: Fantasia épica, Romantasia, Teologia. */
  style: string;
  themes: string[];
  coverUrl: string;
  /** Mundo, clima, ritmo, gancho, busca e época, de -2 a 2 (reader-traits.ts). */
  traits: Traits;
};

const book = (id: string, title: string, author: string, genre: string, style: string, themes: string[], cover: number, traits: Traits): LovedBook => ({ id, title, author, genre, style, themes, coverUrl: openLibraryCover(cover), traits });

/**
 * Livros conhecidos no Brasil, para a pessoa tocar nos que ama, jogar os duelos e receber sugestões.
 * O id fica guardado no perfil de leitor: pode acrescentar livro, mas não troque id.
 */
export const LOVED: LovedBook[] = [
  book("torto-arado", "Torto Arado", "Itamar Vieira Junior", "Romance", "Brasil contemporâneo", ["Vida no campo", "Família", "Questões raciais", "Brasil"], 12369648, [-1.5, 1, -1, -1.5, -1, 2]),
  book("o-hobbit", "O Hobbit", "J. R. R. Tolkien", "Fantasia", "Fantasia épica", ["Aventura", "Magia"], 14849956, [2, -1, 0.5, 0, -1, -1]),
  book("duna", "Duna", "Frank Herbert", "Ficção científica", "Ficção espacial", ["Política e poder", "Aventura"], 15774906, [2, 1, -0.5, 1, 0, -1]),
  book("o-pequeno-principe", "O Pequeno Príncipe", "Antoine de Saint-Exupéry", "Infantojuvenil", "Fábula", ["Amizade", "Infância e escola"], 15096605, [1, -1, -1, -1, -2, -1]),
  book("o-diario-de-anne-frank", "O Diário de Anne Frank", "Anne Frank", "Biografia e memórias", "Vidas em tempo de guerra", ["Guerra", "Família"], 13615199, [-2, 1, -1, -2, -0.5, -1]),
  book("e-nao-sobrou-nenhum", "E Não Sobrou Nenhum", "Agatha Christie", "Suspense e policial", "Detetive clássico", ["Crime"], 13665306, [-1, 1, 1.5, 2, -1, -1.5]),
  book("it", "It", "Stephen King", "Terror", "Terror sobrenatural", ["Amizade", "Infância e escola"], 14563910, [1, 2, 1, 0, -1.5, 0]),
  book("maus", "Maus", "Art Spiegelman", "Quadrinhos", "Graphic novel", ["Guerra", "Família"], 9248756, [-1.5, 2, 0, -1.5, 0, 0]),
  book("sapiens", "Sapiens", "Yuval Noah Harari", "História", "Grandes panoramas", ["Ciência e natureza", "Política e poder"], 14540965, [-2, 0, 0, 0.5, 2, 1.5]),
  book("uma-breve-historia-do-tempo", "Uma Breve História do Tempo", "Stephen Hawking", "Ciência", "Universo e física", ["Ciência e natureza"], 15131920, [-1, 0, -1, 0, 2, 0]),
  book("o-mundo-de-sofia", "O Mundo de Sofia", "Jostein Gaarder", "Filosofia", "Filosofia para começar", ["Infância e escola"], 15088258, [0, -0.5, -0.5, 0.5, 1.5, 0]),
  book("rapido-e-devagar", "Rápido e Devagar", "Daniel Kahneman", "Psicologia", "Mente e comportamento", ["Mente e emoções"], 15120821, [-2, 0, -1, 0, 2, 1]),
  book("o-poder-do-habito", "O Poder do Hábito", "Charles Duhigg", "Autoajuda", "Hábitos e foco", ["Mente e emoções", "Dinheiro e carreira"], 14621911, [-2, -0.5, 0.5, 0, 1.5, 1]),
  book("pai-rico-pai-pobre", "Pai Rico, Pai Pobre", "Robert Kiyosaki", "Negócios", "Finanças pessoais", ["Dinheiro e carreira"], 15258724, [-2, -0.5, 0.5, 0, 2, 0.5]),
  book("cristianismo-puro-e-simples", "Cristianismo Puro e Simples", "C. S. Lewis", "Religião", "Teologia", ["Fé"], 10581887, [-1, -0.5, -1, 0, 2, -1]),
  book("sentimento-do-mundo", "Sentimento do Mundo", "Carlos Drummond de Andrade", "Poesia", "Poesia brasileira", ["Brasil", "Guerra"], 13913949, [-1, 1, -1.5, -0.5, -2, -1.5]),
  book("ideias-para-adiar-o-fim-do-mundo", "Ideias para Adiar o Fim do Mundo", "Ailton Krenak", "Sociedade", "Questões do nosso tempo", ["Ciência e natureza", "Brasil"], 15283162, [-1.5, 0, -1, 0, 1.5, 2]),
  book("dom-casmurro", "Dom Casmurro", "Machado de Assis", "Romance", "Clássico brasileiro", ["Amor", "Família", "Brasil"], 10558903, [-2, 0.5, -1, -1.5, -1.5, -2]),
  book("harry-potter-e-a-pedra-filosofal", "Harry Potter e a Pedra Filosofal", "J. K. Rowling", "Fantasia", "Fantasia jovem", ["Magia", "Amizade", "Infância e escola"], 15155851, [2, -1, 1, 0, -1, 0.5]),
  book("fahrenheit-451", "Fahrenheit 451", "Ray Bradbury", "Ficção científica", "Distopia", ["Política e poder"], 15235399, [1, 1.5, 0.5, 1, 0, -1]),
  book("extraordinario", "Extraordinário", "R. J. Palacio", "Infantojuvenil", "Histórias de crescer", ["Amizade", "Infância e escola", "Família"], 12372729, [-1.5, -1, 0, -2, -1.5, 1.5]),
  book("quarto-de-despejo", "Quarto de Despejo", "Carolina Maria de Jesus", "Biografia e memórias", "Memórias brasileiras", ["Desigualdade", "Questões raciais", "Mulheres", "Brasil"], 14510512, [-2, 1.5, -0.5, -2, 0.5, -1]),
  book("o-assassinato-de-roger-ackroyd", "O Assassinato de Roger Ackroyd", "Agatha Christie", "Suspense e policial", "Detetive clássico", ["Crime"], 14575903, [-1.5, 0.5, 1, 2, -1, -1.5]),
  book("o-iluminado", "O Iluminado", "Stephen King", "Terror", "Terror psicológico", ["Família", "Mente e emoções"], 14834369, [0.5, 2, 1, 0, -1.5, -0.5]),
  book("persepolis", "Persépolis", "Marjane Satrapi", "Quadrinhos", "Graphic novel", ["Mulheres", "Política e poder", "Guerra"], 15228871, [-1.5, 0.5, 0, -1.5, 0, 0.5]),
  book("cosmos", "Cosmos", "Carl Sagan", "Ciência", "Universo e física", ["Ciência e natureza"], 8206818, [-1, -0.5, -0.5, 0, 2, 0]),
  book("meditacoes", "Meditações", "Marco Aurélio", "Filosofia", "Estoicismo", ["Mente e emoções"], 13264786, [-1.5, 0, -2, 0, 1.5, -2]),
  book("habitos-atomicos", "Hábitos Atômicos", "James Clear", "Autoajuda", "Hábitos e foco", ["Mente e emoções"], 15087154, [-2, -0.5, 0.5, 0, 1.5, 1.5]),
  book("o-peregrino", "O Peregrino", "John Bunyan", "Religião", "Ficção cristã", ["Fé", "Aventura"], 15127146, [1, 0, -0.5, -0.5, 0, -2]),
  book("a-hora-da-estrela", "A Hora da Estrela", "Clarice Lispector", "Romance", "Clássico brasileiro", ["Mulheres", "Desigualdade", "Brasil"], 14565305, [-1.5, 1, -1, -2, -2, -0.5]),
  book("o-ladrao-de-raios", "O Ladrão de Raios", "Rick Riordan", "Fantasia", "Fantasia jovem", ["Aventura", "Amizade", "Magia"], 7357498, [1.5, -1.5, 1.5, 0.5, -1, 1]),
  book("o-guia-do-mochileiro-das-galaxias", "O Guia do Mochileiro das Galáxias", "Douglas Adams", "Ficção científica", "Ficção com humor", ["Aventura"], 15155869, [2, -2, 1, 0.5, -1, -0.5]),
  book("o-codigo-da-vinci", "O Código Da Vinci", "Dan Brown", "Suspense e policial", "Suspense de ação", ["Crime", "Fé"], 10578429, [-0.5, 0.5, 2, 2, -0.5, 0.5]),
  book("dracula", "Drácula", "Bram Stoker", "Terror", "Terror clássico", ["Aventura"], 15123803, [1, 1.5, 0, 1, -1, -2]),
  book("a-cabana", "A Cabana", "William P. Young", "Religião", "Ficção cristã", ["Fé", "Família"], 15111029, [0, 0.5, -0.5, -1.5, -1, 1]),
  book("capitaes-da-areia", "Capitães da Areia", "Jorge Amado", "Romance", "Clássico brasileiro", ["Infância e escola", "Desigualdade", "Brasil"], 14832770, [-2, 1, 0, -1.5, -1, -1]),
  book("corte-de-espinhos-e-rosas", "Corte de Espinhos e Rosas", "Sarah J. Maas", "Fantasia", "Romantasia", ["Magia", "Amor"], 14348786, [2, 0.5, 1, -0.5, -2, 1.5]),
  book("jogos-vorazes", "Jogos Vorazes", "Suzanne Collins", "Ficção científica", "Distopia", ["Política e poder", "Aventura"], 15167336, [1, 1, 2, 0.5, -1, 1]),
  book("a-garota-no-trem", "A Garota no Trem", "Paula Hawkins", "Suspense e policial", "Suspense psicológico", ["Crime", "Mulheres"], 15155867, [-1.5, 1.5, 1.5, 1.5, -1, 1.5]),
  book("o-alquimista", "O Alquimista", "Paulo Coelho", "Romance", "Fábula", ["Aventura", "Fé"], 12372777, [0.5, -1, 0, 0, 0, 0]),
  book("a-guerra-dos-tronos", "A Guerra dos Tronos", "George R. R. Martin", "Fantasia", "Fantasia épica", ["Guerra", "Política e poder", "Família"], 7079752, [2, 1.5, 0.5, -0.5, -1, 0.5]),
  book("e-assim-que-acaba", "É Assim que Acaba", "Colleen Hoover", "Romance", "Romance de amor", ["Amor", "Mulheres"], 15267548, [-2, 0.5, 1, -1.5, -2, 2]),
  book("orgulho-e-preconceito", "Orgulho e Preconceito", "Jane Austen", "Romance", "Romance de época", ["Amor", "Família", "Mulheres"], 15253181, [-1.5, -1, -0.5, -1.5, -1.5, -2]),
  book("os-sete-maridos-de-evelyn-hugo", "Os Sete Maridos de Evelyn Hugo", "Taylor Jenkins Reid", "Romance", "Romance de amor", ["Amor", "Mulheres"], 13151362, [-1.5, 0, 1, -2, -1.5, 2]),
  book("a-revolucao-dos-bichos", "A Revolução dos Bichos", "George Orwell", "Romance", "Distopia", ["Política e poder"], 12226837, [0.5, 1, 1, 1, 0.5, -1]),
  book("cem-anos-de-solidao", "Cem Anos de Solidão", "Gabriel García Márquez", "Romance", "Realismo mágico", ["Família", "Magia"], 12369684, [1, 0, -1.5, -1, -1.5, -0.5]),
  book("o-senhor-dos-aneis", "O Senhor dos Anéis", "J. R. R. Tolkien", "Fantasia", "Fantasia épica", ["Aventura", "Amizade", "Guerra"], 15120680, [2, 0.5, -1, 0, -1, -1]),
  book("mistborn", "Mistborn", "Brandon Sanderson", "Fantasia", "Fantasia épica", ["Magia", "Aventura", "Política e poder"], 15089737, [2, 0.5, 1, 1.5, -1, 1]),
  book("o-nome-do-vento", "O Nome do Vento", "Patrick Rothfuss", "Fantasia", "Fantasia épica", ["Magia", "Aventura"], 13234856, [2, 0, -0.5, -1.5, -1, 1]),
  book("as-cronicas-de-narnia", "As Crônicas de Nárnia", "C. S. Lewis", "Fantasia", "Fantasia jovem", ["Aventura", "Magia", "Fé"], 12749826, [2, -1.5, 0.5, 0, -1, -1]),
  book("quarta-asa", "Quarta Asa", "Rebecca Yarros", "Fantasia", "Romantasia", ["Amor", "Guerra", "Magia"], 14407898, [2, 0.5, 2, -0.5, -2, 2]),
  book("deuses-americanos", "Deuses Americanos", "Neil Gaiman", "Fantasia", "Fantasia urbana", ["Aventura", "Magia"], 12370553, [1.5, 1, 0, 0.5, -0.5, 0.5]),
  book("1984", "1984", "George Orwell", "Ficção científica", "Distopia", ["Política e poder"], 15088440, [1, 2, 0, 1, 0.5, -1]),
  book("admiravel-mundo-novo", "Admirável Mundo Novo", "Aldous Huxley", "Ficção científica", "Distopia", ["Política e poder"], 13623695, [1.5, 1, -0.5, 1, 0.5, -1.5]),
  book("eu-robo", "Eu, Robô", "Isaac Asimov", "Ficção científica", "Robôs e futuro", ["Ciência e natureza"], 8458608, [1.5, 0, 0.5, 1.5, 0.5, -1]),
  book("neuromancer", "Neuromancer", "William Gibson", "Ficção científica", "Robôs e futuro", ["Crime", "Ciência e natureza"], 15251791, [2, 1, 1, 1, -0.5, 0]),
  book("perdido-em-marte", "Perdido em Marte", "Andy Weir", "Ficção científica", "Ficção espacial", ["Ciência e natureza", "Aventura"], 8137203, [0.5, -1, 1.5, 1, 0.5, 1.5]),
  book("o-conto-da-aia", "O Conto da Aia", "Margaret Atwood", "Ficção científica", "Distopia", ["Mulheres", "Política e poder"], 12375307, [1, 2, -0.5, -0.5, 0, 0.5]),
  book("kindred", "Kindred", "Octavia E. Butler", "Ficção científica", "Viagem no tempo", ["Questões raciais", "Família"], 12769849, [0.5, 1.5, 1, -0.5, 0, 0]),
  book("frankenstein", "Frankenstein", "Mary Shelley", "Terror", "Terror clássico", ["Ciência e natureza"], 15228975, [1, 1.5, -0.5, -0.5, -0.5, -2]),
  book("a-paciente-silenciosa", "A Paciente Silenciosa", "Alex Michaelides", "Suspense e policial", "Suspense psicológico", ["Crime", "Mente e emoções"], 15244823, [-1.5, 1.5, 1.5, 1.5, -1, 2]),
  book("verity", "Verity", "Colleen Hoover", "Suspense e policial", "Suspense psicológico", ["Crime", "Amor"], 15261335, [-1.5, 2, 2, 1, -1.5, 2]),
  book("garota-exemplar", "Garota Exemplar", "Gillian Flynn", "Suspense e policial", "Suspense psicológico", ["Crime", "Amor"], 12749847, [-1.5, 1.5, 1.5, 1, -1, 1.5]),
  book("os-homens-que-nao-amavam-as-mulheres", "Os Homens que Não Amavam as Mulheres", "Stieg Larsson", "Suspense e policial", "Investigação", ["Crime", "Mulheres"], 12373775, [-1.5, 1.5, 0.5, 1.5, -0.5, 1]),
  book("um-estudo-em-vermelho", "Um Estudo em Vermelho", "Arthur Conan Doyle", "Suspense e policial", "Detetive clássico", ["Crime"], 12372621, [-1, 0, 1, 2, -0.5, -2]),
  book("o-nome-da-rosa", "O Nome da Rosa", "Umberto Eco", "Suspense e policial", "Investigação", ["Crime", "Fé"], 12385395, [-1, 1, -1.5, 1.5, 1, 0]),
  book("o-silencio-dos-inocentes", "O Silêncio dos Inocentes", "Thomas Harris", "Suspense e policial", "Investigação", ["Crime", "Mente e emoções"], 8580475, [-1, 2, 1.5, 1, -1, 0]),
  book("mulherzinhas", "Mulherzinhas", "Louisa May Alcott", "Romance", "Romance de época", ["Família", "Mulheres"], 12370506, [-2, -1.5, -1, -2, -1.5, -2]),
  book("o-morro-dos-ventos-uivantes", "O Morro dos Ventos Uivantes", "Emily Brontë", "Romance", "Romance de época", ["Amor", "Família"], 15235403, [-1, 2, -0.5, -1, -2, -2]),
  book("crime-e-castigo", "Crime e Castigo", "Fiódor Dostoiévski", "Romance", "Clássico russo", ["Crime", "Mente e emoções"], 14630368, [-1.5, 2, -1.5, -1.5, 0, -2]),
  book("os-miseraveis", "Os Miseráveis", "Victor Hugo", "Romance", "Clássico mundial", ["Desigualdade", "Política e poder"], 14838157, [-1.5, 1, -1.5, -1, -1, -2]),
  book("anna-karienina", "Anna Kariênina", "Liev Tolstói", "Romance", "Clássico russo", ["Amor", "Família"], 7428003, [-2, 1, -1.5, -2, -1.5, -2]),
  book("a-metamorfose", "A Metamorfose", "Franz Kafka", "Romance", "Clássico mundial", ["Família", "Mente e emoções"], 15249627, [1, 1.5, -0.5, -0.5, -0.5, -1.5]),
  book("vidas-secas", "Vidas Secas", "Graciliano Ramos", "Romance", "Clássico brasileiro", ["Vida no campo", "Desigualdade", "Brasil"], 14618961, [-2, 1.5, -1, -1.5, -1, -1.5]),
  book("a-menina-que-roubava-livros", "A Menina que Roubava Livros", "Markus Zusak", "Romance", "Drama histórico", ["Guerra", "Infância e escola"], 15268513, [-1, 1, -0.5, -2, -1.5, 1]),
  book("o-cacador-de-pipas", "O Caçador de Pipas", "Khaled Hosseini", "Romance", "Drama histórico", ["Amizade", "Guerra", "Família"], 12641942, [-2, 1, 0, -1.5, -1.5, 1]),
  book("tudo-e-rio", "Tudo é Rio", "Carla Madeira", "Romance", "Brasil contemporâneo", ["Amor", "Mulheres", "Brasil"], 14631316, [-1.5, 1, 0, -1.5, -2, 2]),
  book("a-biblioteca-da-meia-noite", "A Biblioteca da Meia-Noite", "Matt Haig", "Romance", "Ficção que abraça", ["Mente e emoções"], 13510704, [0.5, -0.5, 0.5, -1, -1, 2]),
  book("a-culpa-e-das-estrelas", "A Culpa É das Estrelas", "John Green", "Romance", "Romance jovem", ["Amor"], 15227482, [-2, 0.5, 0.5, -1.5, -2, 1]),
  book("como-eu-era-antes-de-voce", "Como Eu Era Antes de Você", "Jojo Moyes", "Romance", "Romance de amor", ["Amor"], 12388031, [-2, 0, 0.5, -1.5, -2, 1]),
  book("diario-de-um-banana", "Diário de um Banana", "Jeff Kinney", "Infantojuvenil", "Humor", ["Infância e escola", "Família"], 12390997, [-1.5, -2, 1.5, -1, -1, 1]),
  book("watchmen", "Watchmen", "Alan Moore", "Quadrinhos", "Super-heróis", ["Política e poder", "Crime"], 14311997, [1, 1.5, 0, 1, 0, 0]),
  book("sandman", "Sandman", "Neil Gaiman", "Quadrinhos", "Graphic novel", ["Magia"], 11222507, [2, 1.5, -0.5, 0, -0.5, 0]),
  book("death-note", "Death Note", "Tsugumi Ohba", "Quadrinhos", "Mangá", ["Crime"], 15249132, [1, 1.5, 2, 2, -1, 1]),
  book("one-piece", "One Piece", "Eiichiro Oda", "Quadrinhos", "Mangá", ["Aventura", "Amizade"], 15108306, [2, -1.5, 2, 0, -1, 0.5]),
  book("armas-germes-e-aco", "Armas, Germes e Aço", "Jared Diamond", "História", "Grandes panoramas", ["Ciência e natureza", "Política e poder"], 10452170, [-2, 0, -1.5, 1, 2, 0.5]),
  book("1808", "1808", "Laurentino Gomes", "História", "História do Brasil", ["Política e poder", "Brasil"], 9632319, [-2, -0.5, 0, 0, 2, 1]),
  book("escravidao", "Escravidão", "Laurentino Gomes", "História", "História do Brasil", ["Questões raciais", "Brasil"], 12527756, [-2, 1.5, -0.5, 0, 2, 2]),
  book("steve-jobs", "Steve Jobs", "Walter Isaacson", "Biografia e memórias", "Vidas que inspiram", ["Dinheiro e carreira"], 12374726, [-2, 0, 0, -1.5, 1.5, 1]),
  book("minha-historia", "Minha História", "Michelle Obama", "Biografia e memórias", "Vidas que inspiram", ["Mulheres", "Família", "Questões raciais"], 12919039, [-2, -1, -0.5, -2, 0.5, 2]),
  book("o-gene-egoista", "O Gene Egoísta", "Richard Dawkins", "Ciência", "Vida e evolução", ["Ciência e natureza"], 133936, [-1.5, 0, -1, 0, 2, 0]),
  book("o-principe", "O Príncipe", "Nicolau Maquiavel", "Filosofia", "Filosofia clássica", ["Política e poder"], 15118625, [-1.5, 0.5, -1, 0, 2, -2]),
  book("a-republica", "A República", "Platão", "Filosofia", "Filosofia clássica", ["Política e poder"], 13176949, [-0.5, 0, -2, 0, 2, -2]),
  book("a-coragem-de-ser-imperfeito", "A Coragem de Ser Imperfeito", "Brené Brown", "Autoajuda", "Emoções e coragem", ["Mente e emoções"], 13527131, [-2, -0.5, 0, -1, 1, 1.5]),
  book("como-fazer-amigos-e-influenciar-pessoas", "Como Fazer Amigos e Influenciar Pessoas", "Dale Carnegie", "Autoajuda", "Relações e conversa", ["Amizade", "Dinheiro e carreira"], 15242889, [-2, -1, 0, -0.5, 1.5, -1]),
  book("essencialismo", "Essencialismo", "Greg McKeown", "Autoajuda", "Hábitos e foco", ["Dinheiro e carreira"], 10401971, [-2, -0.5, 0, 0, 1.5, 1]),
  book("a-psicologia-financeira", "A Psicologia Financeira", "Morgan Housel", "Negócios", "Finanças pessoais", ["Dinheiro e carreira", "Mente e emoções"], 15258725, [-2, -0.5, 0.5, 0, 2, 2]),
  book("o-homem-mais-rico-da-babilonia", "O Homem Mais Rico da Babilônia", "George S. Clason", "Negócios", "Finanças pessoais", ["Dinheiro e carreira"], 14582601, [-0.5, -0.5, 0.5, 0, 1.5, -1]),
  book("a-startup-enxuta", "A Startup Enxuta", "Eric Ries", "Negócios", "Empreender", ["Dinheiro e carreira"], 7258484, [-2, -0.5, 0, 0, 2, 1.5]),
  book("codigo-limpo", "Código Limpo", "Robert C. Martin", "Ciência", "Tecnologia e programação", ["Dinheiro e carreira"], 12004890, [-2, 0, -1, 0, 2, 1]),
  book("cartas-de-um-diabo-a-seu-aprendiz", "Cartas de um Diabo a Seu Aprendiz", "C. S. Lewis", "Religião", "Ficção cristã", ["Fé"], 14066433, [1, 0, 0, 0, 0.5, -1]),
  book("a-cruz-de-cristo", "A Cruz de Cristo", "John Stott", "Religião", "Teologia", ["Fé"], 671736, [-1, 0.5, -1.5, 0, 2, 0]),
  book("confissoes", "Confissões", "Santo Agostinho", "Religião", "Clássicos da fé", ["Fé", "Mente e emoções"], 14595615, [-1, 0, -1.5, -1.5, 0.5, -2]),
  book("toda-poesia", "Toda Poesia", "Paulo Leminski", "Poesia", "Poesia brasileira", ["Brasil"], 15105309, [-0.5, -1, 0.5, -0.5, -2, 0.5]),
  book("outros-jeitos-de-usar-a-boca", "Outros Jeitos de Usar a Boca", "Rupi Kaur", "Poesia", "Poesia contemporânea", ["Mulheres", "Amor"], 15287894, [-1.5, 0.5, 0.5, -1.5, -2, 2]),
  book("hamlet", "Hamlet", "William Shakespeare", "Teatro", "Tragédia", ["Família", "Política e poder"], 10179882, [-0.5, 1.5, -0.5, -1, -1, -2]),
  book("lacos-de-familia", "Laços de Família", "Clarice Lispector", "Contos e crônicas", "Contos brasileiros", ["Família", "Mulheres", "Brasil"], 13679980, [-1.5, 0.5, -1, -2, -1.5, -1]),
  book("sejamos-todos-feministas", "Sejamos Todos Feministas", "Chimamanda Ngozi Adichie", "Sociedade", "Questões do nosso tempo", ["Mulheres"], 13222075, [-2, -0.5, 0.5, -0.5, 1.5, 1.5]),
  book("roube-como-um-artista", "Roube como um Artista", "Austin Kleon", "Arte", "Criatividade", ["Dinheiro e carreira"], 11204263, [-2, -1.5, 1, 0, 1.5, 1.5]),
];

/** As doze primeiras capas: bem conhecidas e bem diferentes entre si, para o primeiro toque já dizer muito. */
/** Quem gosta de um costuma gostar do outro: mesmo autor, estilo, gênero e assuntos. Romance é gênero de muita coisa, e diz menos. */
export const likeness = (a: Alike, b: Alike, sameAuthor = a.author === b.author) =>
  (sameAuthor ? 2 : 0) + (a.style && a.style === b.style ? 2 : 0) + (a.genre && a.genre !== "Outros" && a.genre === b.genre ? (a.genre === "Romance" ? 0.5 : 1) : 0) + a.themes.filter((t) => b.themes.includes(t)).length * 0.7;
type Alike = { author: string; genre: string; themes: string[]; style?: string };

export const FIRST_COVERS = ["harry-potter-e-a-pedra-filosofal", "dom-casmurro", "e-assim-que-acaba", "e-nao-sobrou-nenhum", "habitos-atomicos", "o-pequeno-principe", "1984", "torto-arado", "sapiens", "it", "one-piece", "o-diario-de-anne-frank"];
