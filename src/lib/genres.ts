/** Do mais específico ao mais geral: o primeiro que combinar fica com o livro. */
const GENRE_RULES = [
  ["Quadrinhos", /comic|graphic novel|manga|cartoon|quadrinhos/],
  ["Infantojuvenil", /juvenile|children|fairy tale|young adult|picture book|infantil|infantojuvenil/],
  ["Religião", /\bbible|bíblia|christian|religi(on|ous life)|theology|prayer|espiritismo|devotional/],
  ["Culinária", /cook(ing|ery|book)|recipes|culinária/],
  ["Negócios", /business|finance|investment|entrepreneur|management|marketing|economics/],
  ["Autoajuda", /self-help|self-actualization|self-realization|success\b|motivation|personal growth|autoajuda/],
  ["Biografia e memórias", /biograph|memoir|autobiograph|diaries, (?!fiction)|biografia/],
  ["Fantasia", /fantasy|wizard|dragons|magic realism|fantasia/],
  ["Ficção científica", /science fiction|dystopia|futurolog|ficção científica/],
  ["Terror", /horror|ghost stor|vampire|terror\b/],
  ["Suspense e policial", /thriller|mystery|detective|crime fiction|murder|suspense/],
  ["Poesia", /poetry|poems|poesia/],
  ["Teatro", /\bdrama\b|plays\b|teatro/],
  ["Contos e crônicas", /short stories|\bcontos\b|crônicas|essays/],
  ["Romance", /fiction|novel|romance|literature/],
  ["História", /\bhistory\b|civilization|historia/],
  ["Ciência", /\bscience|biology|physics|mathematics|medicine|evolution|technology/],
  ["Filosofia", /philosoph|ethics|filosofia/],
  ["Psicologia", /psycholog/],
  ["Arte", /\bart\b|music|photograph|architecture|design/],
  ["Sociedade", /social|politic|sociology|race relations|law\b/],
] as const;

const THEME_RULES = [
  ["Amor", /love|man-woman|romance, |marriage|adultery|triangles/],
  ["Família", /famil|sisters|brothers|mothers|fathers|domestic fiction/],
  ["Amizade", /friend/],
  ["Infância e escola", /childhood|children|school|orphans/],
  ["Magia", /magic|wizard|witch|fairy/],
  ["Aventura", /adventure|voyages|travel|quest/],
  ["Crime", /crime|murder|detective|prison|thief/],
  ["Guerra", /\bwar\b|\bwars\b|military|holocaust/],
  ["Política e poder", /politic|totalitarian|censorship|government|dictator|revolution/],
  ["Questões raciais", /\bblacks?\b|race relations|racism|slavery|african american/],
  ["Desigualdade", /poor\b|poverty|slums|social conditions|marginality/],
  ["Vida no campo", /rural|farm|drought|\bseca\b|shepherd/],
  ["Mulheres", /women\b|feminis/],
  ["Dinheiro e carreira", /finance|invest|business|wealth|rich people/],
  ["Mente e emoções", /psycholog|self-|conduct of life|grief|\bloss\b|depress/],
  ["Fé", /relig|spiritual|god\b|christian|catholic|bible/],
  ["Ciência e natureza", /\bscience(?! fiction)|nature|evolution|animals|biology/],
  ["Brasil", /brazil|brasil/],
] as const;

/** Os gêneros que a pessoa disse gostar, para as sugestões. Cristianismo fica guardado à parte e pesa como Religião. */
export const likedGenres = (taste: { genres: string[]; christian: boolean | null } | null) => [...new Set([...(taste?.genres ?? []), ...(taste?.christian ? ["Religião"] : [])])];

export const GENRES: readonly string[] = [...GENRE_RULES.map(([name]) => name), "Outros"];
export const THEMES: readonly string[] = THEME_RULES.map(([name]) => name);

/** Traduz os assuntos do catálogo, quase sempre em inglês, para um gênero e até quatro temas. */
export function classify(subjects: string[]): { genre: string; themes: string[] } {
  const text = subjects.join(" ; ").toLowerCase();
  return {
    genre: GENRE_RULES.find(([, rule]) => rule.test(text))?.[0] ?? "",
    themes: THEME_RULES.filter(([, rule]) => rule.test(text)).map(([name]) => name).slice(0, 4),
  };
}

export const cleanGenre = (value: string | undefined) => (value && GENRES.includes(value) ? value : "");
export const cleanThemes = (values: string[] | undefined) => THEMES.filter((t) => values?.includes(t));
