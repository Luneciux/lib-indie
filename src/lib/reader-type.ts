export type Answer = { value: string; label: string };

export const PACES: Answer[] = [
  { value: "sempre", label: "Leio todo dia" },
  { value: "semana", label: "Algumas vezes por semana" },
  { value: "fases", label: "Por fases" },
  { value: "comecando", label: "Quero criar o hábito" },
];
export const SIZES: Answer[] = [
  { value: "curtos", label: "Curtinhos" },
  { value: "longos", label: "Quanto maior, melhor" },
  { value: "tanto", label: "Tanto faz" },
];
export const HABITS: Answer[] = [
  { value: "um", label: "Um livro por vez" },
  { value: "varios", label: "Vários ao mesmo tempo" },
  { value: "releio", label: "Adoro reler" },
];

const KINDS = [
  { name: "Viajante de mundos", text: "Você lê para sair daqui e voltar com histórias.", tone: "lilac", genres: ["Fantasia", "Ficção científica", "Quadrinhos", "Infantojuvenil"] },
  { name: "Detetive de poltrona", text: "Você desconfia de todo mundo até a última página.", tone: "sky", genres: ["Suspense e policial", "Terror"] },
  { name: "Coração literário", text: "Gente, sentimentos e frases que dá vontade de sublinhar.", tone: "pink", genres: ["Romance", "Poesia", "Contos e crônicas", "Teatro"] },
  { name: "Mente curiosa", text: "Você fecha o livro sabendo mais do que quando abriu.", tone: "yellow", genres: ["História", "Ciência", "Filosofia", "Psicologia", "Sociedade", "Arte", "Biografia e memórias"] },
  { name: "Mão na massa", text: "Você lê hoje para usar amanhã.", tone: "coral", genres: ["Negócios", "Autoajuda", "Culinária"] },
  { name: "Leitura com fé", text: "Os livros são parte da sua caminhada.", tone: "leaf", genres: ["Religião"] },
];
const PACE_TEXT: Record<string, string> = {
  sempre: "E faz isso todo dia.",
  semana: "E sempre acha um tempo na semana.",
  fases: "Quando a fase chega, ninguém segura.",
  comecando: "O hábito começa com poucas páginas por dia.",
};

/** O tipo de leitor, pelos gêneros escolhidos. Empate fica com o grupo que tem menos gêneros, que diz mais sobre a pessoa. */
export function readerType(genres: string[], pace: string) {
  const counted = KINDS.map((k) => ({ ...k, hits: k.genres.filter((g) => genres.includes(g)).length })).filter((k) => k.hits);
  counted.sort((a, b) => b.hits - a.hits || a.genres.length - b.genres.length);
  const kind =
    counted.length >= 4
      ? { name: "Gosto sem fronteira", text: "Tem de tudo na sua estante, e é assim que você gosta.", tone: "sky" }
      : (counted[0] ?? { name: "Página em branco", text: "Seu gosto vai aparecer conforme você ler e avaliar.", tone: "yellow" });
  return { name: kind.name, text: [kind.text, PACE_TEXT[pace]].filter(Boolean).join(" "), tone: kind.tone };
}
