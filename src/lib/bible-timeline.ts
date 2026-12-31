// A Bíblia na ordem dos acontecimentos. Não usa banco: vale no servidor e no aparelho.
// Os capítulos ficam inteiros. Muitas datas são discutidas: onde há dúvida, vale a posição mais usada nos planos cronológicos.
// Salmos com um episódio no título ficam junto dele, e os outros, no período a que o texto ou a tradição os liga.
// A explicação de cada momento está em bible-stories.ts, à parte, para o aparelho não carregar os textos sem precisar.

export type Moment = { id: string; title: string; /** "gn 1-11, jo 1-42", na ordem de leitura. */ read: string };
export type Era = { id: string; title: string; when: string; tone: "sky" | "leaf" | "coral" | "lilac" | "pink" | "yellow"; moments: Moment[] };

const era = (id: string, title: string, when: string, tone: Era["tone"], moments: [string, string, string][]): Era => ({
  id, title, when, tone, moments: moments.map(([id, title, read]) => ({ id, title, read })),
});

export const ERAS: Era[] = [
  era("comeco", "O começo de tudo", "Antes de 2100 a.C.", "sky", [
    ["criacao", "A criação e a queda", "gn 1-3"],
    ["diluvio", "Caim, Noé e o dilúvio", "gn 4-9"],
    ["babel", "As nações e a torre de Babel", "gn 10-11"],
  ]),
  era("patriarcas", "Os patriarcas", "Cerca de 2100 a 1800 a.C.", "yellow", [
    ["jo", "Jó", "jo 1-42"],
    ["abraao", "Abraão e a promessa", "gn 12-23"],
    ["jaco", "Isaque e Jacó", "gn 24-36"],
    ["jose", "José no Egito", "gn 37-50"],
  ]),
  era("exodo", "A saída do Egito", "Cerca de 1446 a.C.", "coral", [
    ["moises", "O chamado de Moisés", "ex 1-6"],
    ["pascoa", "As pragas, a Páscoa e o mar", "ex 7-15"],
    ["sinai", "A aliança no Sinai", "ex 16-24"],
    ["tabernaculo", "O tabernáculo e o bezerro de ouro", "ex 25-40"],
    ["levitico", "Sacrifícios e santidade", "lv 1-27"],
    ["partida", "O povo se organiza para partir", "nm 1-10"],
  ]),
  era("deserto", "Quarenta anos no deserto", "Cerca de 1445 a 1406 a.C.", "leaf", [
    ["espias", "Os espias e a incredulidade", "nm 11-14, sl 90"],
    ["andancas", "Os anos de caminhada", "nm 15-25"],
    ["moabe", "A nova geração em Moabe", "nm 26-36"],
    ["despedida", "A despedida de Moisés", "dt 1-34, sl 91"],
  ]),
  era("terra", "A terra prometida e os juízes", "Cerca de 1406 a 1050 a.C.", "lilac", [
    ["conquista", "Josué e a conquista", "js 1-12"],
    ["tribos", "A terra repartida", "js 13-24"],
    ["semrei", "Sem rei em Israel", "jz 1, jz 17-21"],
    ["debora", "Débora e Gideão", "jz 2-8"],
    ["sansao", "Jefté e Sansão", "jz 9-16"],
    ["rute", "Rute", "rt 1-4"],
  ]),
  era("saul", "Samuel, Saul e o jovem Davi", "Cerca de 1100 a 1010 a.C.", "sky", [
    ["samuel", "Samuel, o último juiz", "1sm 1-8"],
    ["saul", "Saul, o primeiro rei", "1sm 9-15"],
    ["golias", "Davi é ungido e vence Golias", "1sm 16-19, sl 59, sl 11"],
    ["fuga", "Davi foge de Saul", "1sm 20-21, sl 34, sl 56, 1sm 22, sl 52, sl 142, 1sm 23, sl 54, sl 63"],
    ["poupa", "Davi poupa a vida de Saul", "1sm 24, sl 57, sl 7, 1sm 25-27, sl 13, sl 17, sl 31, sl 35, sl 64"],
    ["gilboa", "A morte de Saul", "1sm 28-31, 1cr 10"],
  ]),
  era("davi", "O reinado de Davi", "Cerca de 1010 a 970 a.C.", "coral", [
    ["hebrom", "Davi reina em Hebrom", "2sm 1-4"],
    ["genealogias", "As genealogias de Israel", "1cr 1-9"],
    ["jerusalem", "Jerusalém, a cidade de Davi", "2sm 5, 1cr 11-12, sl 133, sl 101"],
    ["arca", "A arca chega a Jerusalém", "2sm 6, 1cr 13-16, sl 15, sl 24, sl 29, sl 47, sl 68, sl 93, sl 95-100, sl 104-106"],
    ["alianca", "A aliança com Davi", "2sm 7, 1cr 17, sl 2, sl 16, sl 110"],
    ["vitorias", "As vitórias de Davi", "2sm 8-9, 1cr 18, sl 60, sl 108, 2sm 10, 1cr 19, sl 9-10, sl 20-21, sl 33"],
    ["bateseba", "O pecado e o arrependimento", "2sm 11-12, 1cr 20, sl 51, sl 32, sl 6, sl 38"],
    ["absalao", "A revolta de Absalão", "2sm 13-15, sl 3-4, sl 41, sl 55, 2sm 16, sl 5, sl 12, sl 26, sl 28, sl 58, 2sm 17, sl 61-62, sl 69, sl 109, sl 140-141, sl 143, 2sm 18"],
    ["retorno", "O rei volta para casa", "2sm 19-21, sl 27, sl 39-40, sl 70, sl 122"],
    ["canticos", "Os cânticos de Davi", "2sm 22, sl 18, 2sm 23, sl 8, sl 14, sl 19, sl 22-23, sl 25, sl 36-37, sl 53, sl 65, sl 86, sl 103, sl 124, sl 131, sl 138-139, sl 144-145"],
    ["eira", "O censo e o lugar do templo", "2sm 24, 1cr 21-22, sl 30"],
    ["cantores", "Os cantores do templo", "1cr 23-25, sl 42-43, sl 49-50, sl 73, sl 75, sl 77-78, sl 81-82, sl 84, sl 87-88"],
    ["ultimas", "Davi passa o trono a Salomão", "1cr 26-27, 1rs 1, sl 71, 1cr 28-29"],
  ]),
  era("salomao", "O reinado de Salomão", "Cerca de 970 a 931 a.C.", "yellow", [
    ["pedido", "Salomão pede sabedoria", "1rs 2-3, 2cr 1, 1rs 4, sl 72"],
    ["cantares", "O amor em Cânticos", "sl 45, ct 1-8"],
    ["proverbios", "Os provérbios", "sl 1, sl 127, pv 1-24, pv 30-31"],
    ["templo", "O templo de Salomão", "1rs 5-6, 2cr 2-3, 1rs 7, 2cr 4, 1rs 8, 2cr 5-6, sl 132, 2cr 7, sl 136"],
    ["riqueza", "A riqueza e a queda", "1rs 9, 2cr 8, 1rs 10, 2cr 9, 1rs 11"],
    ["eclesiastes", "Eclesiastes", "ec 1-12"],
  ]),
  era("dividido", "O reino dividido", "931 a cerca de 790 a.C.", "lilac", [
    ["roboao", "Dez tribos se separam", "1rs 12-14, 2cr 10-12"],
    ["asa", "Asa em Judá, Onri em Israel", "2cr 13, 1rs 15, 2cr 14-16, 1rs 16"],
    ["elias", "Elias contra Baal", "1rs 17-19"],
    ["josafa", "Acabe e Josafá", "1rs 20-21, 2cr 17, 1rs 22, 2cr 18-20, sl 83"],
    ["eliseu", "Eliseu", "2rs 1-8, 2cr 21"],
    ["joas", "Jeú, Atalia e o menino Joás", "2rs 9-10, 2cr 22, 2rs 11, 2cr 23, 2rs 12, 2cr 24, 2rs 13"],
    ["joel", "Joel e o dia do Senhor", "jl 1-3"],
  ]),
  era("samaria", "Os profetas e o fim de Israel", "Cerca de 790 a 722 a.C.", "leaf", [
    ["jonas", "Jonas em Nínive", "2rs 14, 2cr 25, jn 1-4"],
    ["amos", "Amós e a justiça", "am 1-9"],
    ["uzias", "Uzias e o chamado de Isaías", "2rs 15, 2cr 26, is 1-6"],
    ["oseias", "Oseias e o amor fiel", "os 1-14"],
    ["acaz", "Acaz e a promessa do Emanuel", "2cr 27, 2rs 16, 2cr 28, is 7-12"],
    ["miqueias", "Miqueias", "mq 1-7"],
    ["queda-israel", "A queda de Samaria", "2rs 17"],
    ["tobias", "Tobias", "tb 1-14"],
  ]),
  era("juda", "Judá sozinho", "Cerca de 722 a 609 a.C.", "sky", [
    ["ezequias", "A reforma de Ezequias", "2cr 29-31, pv 25-29"],
    ["nacoes", "Isaías fala às nações", "is 13-27"],
    ["ais", "Isaías adverte Jerusalém", "is 28-35"],
    ["visita", "A doença de Ezequias", "is 38-39"],
    ["senaqueribe", "O cerco dos assírios", "2rs 18, is 36, 2rs 19, is 37, sl 46, sl 48, sl 76, 2rs 20, 2cr 32"],
    ["consolo", "Consolo e o Servo do Senhor", "is 40-55"],
    ["novos-ceus", "Novos céus e nova terra", "is 56-66"],
    ["manasses", "Manassés", "2rs 21, 2cr 33"],
    ["judite", "Judite", "jt 1-16"],
    ["naum", "Naum e o fim de Nínive", "na 1-3"],
    ["josias", "Josias e o livro encontrado", "sf 1-3, jr 1-6, 2rs 22, 2cr 34, 2rs 23, 2cr 35"],
  ]),
  era("queda", "A queda de Jerusalém", "609 a 586 a.C.", "coral", [
    ["jeremias", "Jeremias diante do templo", "jr 26, jr 7-20, jr 22"],
    ["habacuque", "Habacuque pergunta a Deus", "hc 1-3"],
    ["rolo", "O rolo queimado", "jr 25, jr 46-48, jr 35-36, jr 45"],
    ["daniel", "Daniel e os amigos na Babilônia", "dn 1-4"],
    ["levados", "Mais gente é levada", "2rs 24, jr 23-24, jr 27-29, jr 49-51"],
    ["ezequiel", "Ezequiel entre os exilados", "ez 1-24"],
    ["cerco", "O cerco e a nova aliança", "jr 21, jr 34, jr 37, jr 30-33, jr 38"],
    ["queda-juda", "A cidade cai", "2rs 25, 2cr 36, jr 39, jr 52"],
    ["lamentos", "O lamento por Jerusalém", "lm 1-5, sl 74, sl 79, sl 89"],
    ["obadias", "Obadias contra Edom", "ob 1"],
    ["egito", "Os que ficaram fogem para o Egito", "jr 40-44"],
    ["ez-nacoes", "Ezequiel fala às nações", "ez 25-32"],
  ]),
  era("exilio", "O exílio e a volta", "586 a cerca de 430 a.C.", "pink", [
    ["pastor", "Ezequiel anuncia vida nova", "ez 33-48"],
    ["baruc", "Baruc", "br 1-6"],
    ["rios", "Junto aos rios da Babilônia", "sl 137, sl 44, sl 80, sl 94, sl 102"],
    ["imperios", "Daniel e os impérios", "dn 7-8, dn 5-6, dn 9"],
    ["volta", "A volta para casa", "ed 1-3, sl 126, sl 85, sl 107"],
    ["visao-final", "A última visão de Daniel", "dn 10-12"],
    ["segundo-templo", "O segundo templo", "ed 4-5, ag 1-2, zc 1-8, ed 6, sl 66-67, sl 92, sl 111-118, sl 135"],
    ["rei-humilde", "O rei humilde de Zacarias", "zc 9-14"],
    ["ester", "Ester", "et 1-10"],
    ["esdras", "Esdras ensina a Lei", "ed 7-10, sl 119"],
    ["neemias", "Neemias e os muros", "ne 1-7, sl 120-121, sl 123, sl 125, sl 128-130"],
    ["renovacao", "O povo renova a aliança", "ne 8-12, sl 134, sl 146-150, ne 13"],
    ["malaquias", "Malaquias", "ml 1-4"],
  ]),
  era("entre", "Entre os dois Testamentos", "Cerca de 430 a 5 a.C.", "yellow", [
    ["siraque", "Eclesiástico", "eclo 1-51"],
    ["macabeus", "Os macabeus", "1mc 1-16, 2mc 1-15"],
    ["sabedoria", "Sabedoria", "sb 1-19"],
  ]),
  era("jesus", "A vida de Jesus", "Cerca de 5 a.C. a 30 d.C.", "leaf", [
    ["natal", "O nascimento de Jesus", "lc 1, mt 1, lc 2, mt 2"],
    ["batismo", "O batismo e a tentação", "mt 3, lc 3, joao 1, mt 4"],
    ["sinais", "Os primeiros sinais", "joao 2-4"],
    ["galileia", "Jesus na Galileia", "mc 1, lc 4-5, mc 2, joao 5, mc 3, lc 6"],
    ["sermao", "O Sermão do Monte", "mt 5-7"],
    ["autoridade", "Curas e oposição", "mt 8, lc 7, mt 11-12"],
    ["parabolas", "As parábolas do Reino", "mt 13, mc 4, lc 8, mc 5"],
    ["doze", "Os doze e o pão da vida", "mt 9-10, mc 6, mt 14, joao 6"],
    ["quem", "Quem vocês dizem que eu sou?", "mt 15, mc 7, mt 16, mc 8, mt 17, mc 9, lc 9, mt 18"],
    ["festas", "Jesus nas festas em Jerusalém", "joao 7-10"],
    ["caminho", "Ensinos no caminho", "lc 10-17"],
    ["lazaro", "Lázaro e a subida a Jerusalém", "joao 11, lc 18, mt 19, mc 10, mt 20, lc 19"],
  ]),
  era("cruz", "A cruz e a ressurreição", "Cerca de 30 d.C.", "coral", [
    ["ramos", "A entrada em Jerusalém", "joao 12, mt 21, mc 11, mt 22, mc 12, lc 20, mt 23"],
    ["oliveiras", "O sermão no monte das Oliveiras", "lc 21, mc 13, mt 24-25"],
    ["ceia", "A última ceia", "mt 26, mc 14, lc 22, joao 13-17"],
    ["cruz", "A cruz", "joao 18, mt 27, mc 15, lc 23, joao 19"],
    ["ressurreicao", "A ressurreição", "mt 28, mc 16, lc 24, joao 20-21"],
  ]),
  era("igreja", "A igreja se espalha", "Cerca de 30 a 62 d.C.", "lilac", [
    ["pentecostes", "Pentecostes e a igreja em Jerusalém", "at 1-7"],
    ["samaritanos", "O evangelho sai de Jerusalém", "at 8-12"],
    ["tiago", "Tiago", "tg 1-5"],
    ["viagem1", "A primeira viagem de Paulo", "at 13-14, gl 1-6"],
    ["viagem2", "O concílio e a segunda viagem", "at 15-18, 1ts 1-5, 2ts 1-3"],
    ["efeso", "Éfeso e as cartas a Corinto", "at 19, 1co 1-16, 2co 1-13"],
    ["romanos", "Romanos", "rm 1-16"],
    ["preso", "Paulo é preso", "at 20-23"],
    ["roma", "De Cesareia a Roma", "at 24-28"],
    ["prisao", "As cartas da prisão", "cl 1-4, fm 1, ef 1-6, fp 1-4"],
  ]),
  era("esperanca", "As últimas cartas e a esperança", "Cerca de 62 a 95 d.C.", "sky", [
    ["pastorais", "Conselhos a Timóteo e Tito", "1tm 1-6, tt 1-3"],
    ["pedro1", "Pedro anima quem sofre", "1pe 1-5"],
    ["hebreus", "Hebreus", "hb 1-13"],
    ["despedidas", "As despedidas de Paulo e Pedro", "2tm 1-4, 2pe 1-3, jd 1"],
    ["cartas-joao", "As cartas de João", "1jo 1-5, 2jo 1, 3jo 1"],
    ["apocalipse", "Apocalipse", "ap 1-22"],
  ]),
];

export const MOMENTS: Moment[] = ERAS.flatMap((e) => e.moments);

type Chapter = { book: string; chapter: number };
export const chaptersIn = (moment: Moment): Chapter[] =>
  moment.read.split(", ").flatMap((part) => {
    const [book, range] = part.split(" ") as [string, string];
    const [from, to = from] = range.split("-").map(Number) as [number, number?];
    return Array.from({ length: to! - from + 1 }, (_, i) => ({ book, chapter: from + i }));
  });

export const TIMELINE: Chapter[] = MOMENTS.flatMap(chaptersIn);

const places = new Map(MOMENTS.flatMap((m) => chaptersIn(m).map((c) => [`${c.book} ${c.chapter}`, m] as const)));
/** O acontecimento a que o capítulo pertence. */
export const momentOf = (c: Chapter) => places.get(`${c.book} ${c.chapter}`)!.title;
