// A Bíblia na ordem dos acontecimentos. Não usa banco: vale no servidor e no aparelho.
// Os capítulos ficam inteiros. Muitas datas são discutidas: onde há dúvida, vale a posição mais usada nos planos cronológicos.
// Salmos com um episódio no título ficam junto dele, e os outros, no período a que o texto ou a tradição os liga.

type Moment = { title: string; /** "gn 1-11, jo 1-42", na ordem de leitura. */ read: string };

export const MOMENTS: Moment[] = [
  { title: "O começo de tudo", read: "gn 1-11" },
  { title: "Jó", read: "jo 1-42" },
  { title: "Abraão, Isaque e Jacó", read: "gn 12-36" },
  { title: "José no Egito", read: "gn 37-50" },
  { title: "Moisés e a saída do Egito", read: "ex 1-18" },
  { title: "No monte Sinai", read: "ex 19-40, lv 1-27, nm 1-10" },
  { title: "Quarenta anos no deserto", read: "nm 11-14, sl 90, nm 15-36, dt 1-34, sl 91" },
  { title: "A entrada na terra prometida", read: "js 1-24" },
  { title: "O tempo dos juízes", read: "jz 1-21, rt 1-4" },
  { title: "Samuel e o rei Saul", read: "1sm 1-15" },
  { title: "Davi, Golias e a fuga de Saul", read: "1sm 16-19, sl 59, sl 11, 1sm 20-21, sl 34, sl 56, 1sm 22, sl 52, sl 142, 1sm 23, sl 54, sl 63, 1sm 24, sl 57, sl 7, 1sm 25-27, sl 13, sl 17, sl 31, sl 35, sl 64, 1sm 28-31, 1cr 10" },
  { title: "Davi se torna rei", read: "2sm 1-4, 1cr 1-9, 2sm 5, 1cr 11-12, sl 133, sl 101" },
  { title: "A arca chega a Jerusalém", read: "2sm 6, 1cr 13-16, sl 15, sl 24, sl 29, sl 47, sl 68, sl 93, sl 95-100, sl 104-106" },
  { title: "A promessa e as vitórias de Davi", read: "2sm 7, 1cr 17, sl 2, sl 16, sl 110, 2sm 8-9, 1cr 18, sl 60, sl 108, 2sm 10, 1cr 19, sl 9-10, sl 20-21, sl 33" },
  { title: "O pecado de Davi e a revolta de Absalão", read: "2sm 11-12, 1cr 20, sl 51, sl 32, sl 6, sl 38, 2sm 13-15, sl 3-4, sl 41, sl 55, 2sm 16-18, sl 5, sl 12, sl 26, sl 28, sl 58, sl 61-62, sl 69, sl 109, sl 140-141, sl 143, 2sm 19-21, sl 27, sl 39-40, sl 70, sl 122" },
  { title: "Os cânticos de Davi", read: "2sm 22, sl 18, 2sm 23, sl 8, sl 14, sl 19, sl 22-23, sl 25, sl 36-37, sl 53, sl 65, sl 86, sl 103, sl 124, sl 131, sl 138-139, sl 144-145" },
  { title: "Davi prepara o templo", read: "2sm 24, 1cr 21-22, sl 30, 1cr 23-25, sl 42-43, sl 49-50, sl 73, sl 75, sl 77-78, sl 81-82, sl 84, sl 87-88, 1cr 26-29, sl 71" },
  { title: "Salomão e a sabedoria", read: "1rs 1-4, 2cr 1, sl 72, sl 45, ct 1-8, sl 1, sl 127, pv 1-24, pv 30-31" },
  { title: "O templo de Salomão", read: "1rs 5-6, 2cr 2-3, 1rs 7, 2cr 4, 1rs 8, 2cr 5-6, sl 132, 2cr 7, sl 136, 1rs 9, 2cr 8" },
  { title: "O fim do reinado de Salomão", read: "1rs 10-11, ec 1-12, 2cr 9" },
  { title: "O reino se divide", read: "1rs 12-14, 2cr 10-13, 1rs 15, 2cr 14-16, 1rs 16" },
  { title: "Elias e Eliseu", read: "1rs 17-21, 2cr 17, 1rs 22, 2cr 18-20, sl 83, 2rs 1-8, 2cr 21, 2rs 9-10, 2cr 22, 2rs 11, 2cr 23, 2rs 12, 2cr 24, jl 1-3, 2rs 13" },
  { title: "Os primeiros profetas escritores", read: "2rs 14, 2cr 25, jn 1-4, am 1-9, 2rs 15, 2cr 26, is 1-6, 2cr 27, os 1-14, 2rs 16, 2cr 28, is 7-12, mq 1-7, 2rs 17, tb 1-14" },
  { title: "Ezequias, Isaías e os assírios", read: "2rs 18, 2cr 29-31, pv 25-29, is 13-35, 2rs 19, is 36-37, sl 46, sl 48, sl 76, 2rs 20, is 38-39, 2cr 32, is 40-66" },
  { title: "Manassés e Josias", read: "2rs 21, 2cr 33, jt 1-16, na 1-3, 2rs 22, 2cr 34, sf 1-3, jr 1-6, 2rs 23, 2cr 35" },
  { title: "Jeremias e os últimos reis de Judá", read: "jr 26, jr 7-20, jr 22, hc 1-3, jr 25, jr 46-48, jr 35-36, jr 45, dn 1-4, 2rs 24, jr 23-24, jr 27-29, jr 49-51, ez 1-24, jr 21, jr 34, jr 37, jr 30-33, jr 38, ez 25-32" },
  { title: "A queda de Jerusalém", read: "2rs 25, 2cr 36, jr 39, jr 52, lm 1-5, sl 74, sl 79, sl 89, ob 1, jr 40-44" },
  { title: "O exílio na Babilônia", read: "ez 33-48, br 1-6, sl 137, sl 44, sl 80, sl 94, sl 102, dn 7-8, dn 5-6, dn 9" },
  { title: "A volta para casa", read: "ed 1-3, sl 126, sl 85, sl 107, dn 10-12, ed 4-5, ag 1-2, zc 1-8, ed 6, sl 66-67, sl 92, sl 111-118, sl 135, zc 9-14" },
  { title: "Ester", read: "et 1-10" },
  { title: "Esdras e Neemias", read: "ed 7-10, sl 119, ne 1-7, sl 120-121, sl 123, sl 125, sl 128-130, ne 8-12, sl 134, sl 146-150, ne 13, ml 1-4" },
  { title: "Entre os dois Testamentos", read: "eclo 1-51, 1mc 1-16, 2mc 1-15, sb 1-19" },
  { title: "O nascimento de Jesus", read: "lc 1, mt 1, lc 2, mt 2" },
  { title: "Jesus começa a ensinar", read: "mt 3, lc 3, joao 1-4, mt 4, mc 1, lc 4-5, mc 2, joao 5, mc 3, lc 6, mt 5-8, lc 7, mt 11-12" },
  { title: "Parábolas e milagres na Galileia", read: "mt 13, mc 4, lc 8, mc 5, mt 9-10, mc 6, mt 14, joao 6, mt 15, mc 7, mt 16, mc 8, mt 17, mc 9, lc 9, mt 18" },
  { title: "A caminho de Jerusalém", read: "joao 7-10, lc 10-17, joao 11, lc 18, mt 19, mc 10, mt 20, lc 19" },
  { title: "A última semana de Jesus", read: "joao 12, mt 21, mc 11, mt 22, mc 12, lc 20, mt 23, lc 21, mc 13, mt 24-25" },
  { title: "A última ceia, a cruz e a ressurreição", read: "mt 26, mc 14, lc 22, joao 13-18, mt 27, mc 15, lc 23, joao 19, mt 28, mc 16, lc 24, joao 20-21" },
  { title: "O começo da igreja", read: "at 1-12, tg 1-5" },
  { title: "As viagens de Paulo", read: "at 13-14, gl 1-6, at 15-18, 1ts 1-5, 2ts 1-3, at 19, 1co 1-16, 2co 1-13, rm 1-16, at 20-23" },
  { title: "Paulo preso, a caminho de Roma", read: "at 24-28, cl 1-4, fm 1, ef 1-6, fp 1-4" },
  { title: "As últimas cartas", read: "1tm 1-6, tt 1-3, 1pe 1-5, hb 1-13, 2tm 1-4, 2pe 1-3, jd 1, 1jo 1-5, 2jo 1, 3jo 1" },
  { title: "Apocalipse", read: "ap 1-22" },
];

export type TimelineChapter = { book: string; chapter: number; /** Posição em MOMENTS. */ moment: number };

export const TIMELINE: TimelineChapter[] = MOMENTS.flatMap(({ read }, moment) =>
  read.split(", ").flatMap((part) => {
    const [book, range] = part.split(" ") as [string, string];
    const [from, to = from] = range.split("-").map(Number) as [number, number?];
    return Array.from({ length: to! - from + 1 }, (_, i) => ({ book, chapter: from + i, moment }));
  }),
);

const places = new Map(TIMELINE.map((c) => [`${c.book} ${c.chapter}`, c.moment]));
/** O acontecimento a que o capítulo pertence. */
export const momentOf = (c: { book: string; chapter: number }) => MOMENTS[places.get(`${c.book} ${c.chapter}`)!]!.title;
