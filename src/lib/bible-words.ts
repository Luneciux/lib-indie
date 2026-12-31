// Palavras em que o original muda ou aprofunda o que se lê em português. Só entram onde ajudam: não é um curso nem um dicionário.
// Textos escritos com IA para este app, sem revisão de especialista. Cada forma foi conferida no versículo com scripts/palavras.py,
// contra o texto massorético e o Textus Receptus, de domínio público, do eBible.org.
import type { Verse } from "./bible-text";
import { numberOf } from "./bible-text";

export type Original = {
  /** As palavras da Bíblia Livre que recebem o toque. */
  phrase: string;
  /** A palavra como vem no dicionário. */
  word: string;
  sound: string;
  language: "hebraico" | "aramaico" | "grego";
  means: string;
  note: string;
  /** Como ela aparece no versículo. */
  form: string;
};

const LANGUAGES = { h: "hebraico", a: "aramaico", g: "grego" } as const;
type Row = [place: string, phrase: string, language: keyof typeof LANGUAGES, word: string, sound: string, form: string, means: string, note: string];

const ROWS: Row[] = [
  ["gn 1.1", "criou", "h", "ברא", "bará", "ברא", "criar", "Nesta forma simples do verbo, quem cria no Antigo Testamento é sempre Deus. O texto escolhe uma palavra que não usa para o que as pessoas fazem."],
  ["gn 1.2", "Espírito", "h", "רוח", "rúach", "ורוח", "espírito, vento, sopro", "A mesma palavra serve para os três. Por isso algumas traduções falam em vento de Deus, e a maioria das cristãs, em Espírito."],
  ["gn 2.7", "alma vivente", "h", "נפש", "néfesh", "לנפש", "ser vivo, vida, pessoa", "Aqui não é uma parte dentro do homem: o homem inteiro se torna um ser vivo. A mesma expressão descreve os animais em Gênesis 1."],
  ["gn 3.15", "tua descendência", "h", "זרע", "zéra", "זרעך", "semente, descendência", "É um singular que pode falar de um só ou de muitos. Por isso dá para ler o povo e também um descendente, que os cristãos entendem ser Cristo."],
  ["gn 6.8", "favor", "h", "חן", "chen", "חן", "graça, favor", "É a primeira vez que a palavra aparece na Bíblia. Noé acha favor aos olhos de Deus antes de o texto dizer que ele era justo, no versículo seguinte."],
  ["gn 15.6", "creu", "h", "אמן", "amán", "והאמן", "confiar, ter por firme", "Vem da mesma raiz de amém. Crer, aqui, é se apoiar em quem prometeu, mais do que concordar com uma ideia."],
  ["gn 22.8", "se proverá", "h", "ראה", "raá", "יראה", "ver", "Ao pé da letra, Deus verá para si o cordeiro. Daí sai o nome que Abraão dá ao lugar, no versículo 14."],
  ["ex 3.14", "EU SOU O QUE SOU", "h", "היה", "ehyéh asher ehyéh", "אהיה", "ser, estar, vir a ser", "Também pode ser lido como Serei o que serei. O nome fala de quem Deus é e de que ele estará com o povo, e soa parecido com o nome que as Bíblias trazem como SENHOR."],
  ["ex 12.13", "passarei de vós", "h", "פסח", "passách", "ופסחתי", "passar por cima, poupar", "Desse verbo vem Pêssach, a Páscoa."],
  ["ex 25.8", "habitarei", "h", "שכן", "shachán", "ושכנתי", "morar, acampar", "Mishkán, o tabernáculo, vem da mesma raiz: é o lugar onde Deus mora, em uma tenda no meio das tendas do povo."],
  ["ex 34.6", "benignidade", "h", "חסד", "chéssed", "חסד", "amor leal, bondade fiel", "Junta carinho e compromisso: é o amor de quem não abandona. As traduções variam entre misericórdia, bondade e amor, porque nenhuma palavra nossa cobre tudo."],
  ["lv 16.30", "se vos reconciliará", "h", "כפר", "kipér", "יכפר", "fazer expiação, purificar", "É a palavra de Yom Kippur, o Dia da Expiação. O pecado é tratado como algo que precisa ser limpo para o povo ficar perto de Deus."],
  ["lv 19.2", "Santos", "h", "קדוש", "cadósh", "קדשים", "santo, separado", "A ideia é a de ser separado para Deus. O resto do capítulo mostra como isso aparece no dia a dia: na colheita, no comércio e com o vizinho."],
  ["nm 6.26", "paz", "h", "שלום", "shalóm", "שלום", "inteireza, bem-estar, paz", "É mais do que não ter guerra: é a vida inteira em ordem. A bênção termina com essa palavra."],
  ["nm 21.9", "serpente de bronze", "h", "נחש נחשת", "nachásh nechóshet", "נחש נחשת", "serpente de bronze", "As duas palavras quase rimam em hebraico. O jogo de sons prende o episódio na memória, e Jesus volta a ele em João 3.14."],
  ["dt 6.4", "Ouve", "h", "שמע", "shemá", "שמע", "ouvir, dar atenção, obedecer", "Em hebraico, ouvir de verdade já inclui responder. A palavra dá nome à oração que os judeus recitam até hoje, o Shemá."],
  ["dt 6.5", "poder", "h", "מאד", "meód", "מאדך", "muito, força", "Quase sempre essa palavra quer dizer muito. Aqui ela vira substantivo, como se fosse com todo o teu muito: tudo o que a pessoa tem e pode."],
  ["js 1.8", "meditarás", "h", "הגה", "hagá", "והגית", "murmurar, repetir em voz baixa", "Meditar, aqui, tem som: é repetir o texto a meia voz. Isso combina com o começo do versículo, que fala da boca."],
  ["jz 2.16", "juízes", "h", "שפט", "shofét", "שפטים", "juiz, governante", "Não eram só gente de tribunal. No livro, eles lideram e libertam o povo, como o próprio versículo explica."],
  ["rt 2.12", "asas", "h", "כנף", "kanáf", "כנפיו", "asa, ponta da roupa", "Em Rute 3.9, a mesma palavra é a ponta da capa de Boaz. Ele fala da proteção de Deus, e depois ela pede que essa proteção venha por meio dele."],
  ["rt 4.14", "parente", "h", "גאל", "goél", "גאל", "parente que resgata", "Era quem tinha o dever de socorrer a família: comprar de volta a terra, libertar um parente. A mesma palavra é usada para Deus como Redentor."],
  ["1sm 2.35", "meu ungido", "h", "משיח", "mashíach", "משיחי", "ungido", "É a palavra que virou Messias. Aqui aponta para o rei, que era ungido com óleo, e com o tempo passou a nomear o rei esperado."],
  ["1sm 16.7", "coração", "h", "לבב", "leváv", "ללבב", "coração, mente, vontade", "Para o hebreu, o coração é onde se pensa e se decide, mais do que onde se sente. Deus olha para o centro de quem a pessoa é."],
  ["2sm 7.11", "dinastia", "h", "בית", "báyit", "בית", "casa, família", "O hebraico diz casa. Davi queria fazer uma casa para Deus, o templo, e Deus responde que é ele quem fará uma casa para Davi."],
  ["1rs 3.9", "um coração com entendimento", "h", "לב שמע", "lev shoméa", "לב שמע", "coração que ouve", "Ao pé da letra, Salomão pede um coração que escuta. A sabedoria dele começa por saber ouvir."],
  ["1rs 19.12", "agradável e suave", "h", "דממה דקה", "demamá daká", "דממה דקה", "silêncio, sussurro fino", "Dá para traduzir como o som de um silêncio leve. O contraste é com o vento, o terremoto e o fogo que vieram antes."],
  ["2rs 5.14", "mergulhou", "h", "טבל", "tavál", "ויטבל", "mergulhar, molhar", "A antiga tradução grega usou aqui o verbo baptizo, o mesmo que o Novo Testamento usa para batizar."],
  ["1cr 16.34", "eterna", "h", "עולם", "olám", "לעולם", "tempo sem fim à vista", "A palavra fala de um tempo que se perde no horizonte, para trás ou para a frente. A frase vira refrão em muitos salmos."],
  ["2cr 7.14", "se converter", "h", "שוב", "shuv", "וישבו", "voltar, dar meia-volta", "É um verbo de caminho: parar, virar e voltar. Os profetas o usam o tempo todo para chamar o povo de volta."],
  ["ed 7.10", "lei", "h", "תורה", "torá", "תורת", "instrução, ensino, lei", "Torá é mais ampla do que uma lista de regras: é a instrução de Deus. Por isso Esdras a estuda, vive e ensina."],
  ["ne 8.10", "força", "h", "מעוז", "maóz", "מעזכם", "fortaleza, refúgio", "É a palavra para um lugar fortificado. A alegria do SENHOR aparece como abrigo, e não só como ânimo."],
  ["et 4.14", "de outra parte", "h", "מקום אחר", "macóm achér", "ממקום אחר", "de outro lugar", "O livro de Ester não cita o nome de Deus. Muitos leem aqui uma referência discreta a ele, embora o texto não diga isso abertamente."],
  ["jo 1.1", "íntegro", "h", "תם", "tam", "תם", "inteiro, íntegro", "Quer dizer uma pessoa inteira, sem duplicidade, e não alguém sem pecado. O próprio Jó fala dos seus pecados em 13.26."],
  ["jo 19.25", "Redentor", "h", "גאל", "goél", "גאלי", "parente que resgata", "É a mesma palavra de Rute 4.14. Sem ninguém da família do seu lado, Jó diz que ainda tem quem o defenda."],
  ["sl 1.1", "Bem-aventurado", "h", "אשרי", "ashréi", "אשרי", "feliz", "É a exclamação de quem olha uma vida e diz: que feliz! Há outra palavra em hebraico para abençoado."],
  ["sl 22.1", "desamparaste", "h", "עזב", "azáv", "עזבתני", "abandonar, deixar", "Na cruz, Jesus cita esta linha em Marcos 15.34. O salmo começa no abandono e termina em louvor."],
  ["sl 23.6", "seguirão", "h", "רדף", "radáf", "ירדפוני", "perseguir, ir atrás", "Em geral o verbo é usado para inimigos que perseguem. Aqui, quem corre atrás de Davi é a bondade de Deus."],
  ["sl 51.10", "Cria", "h", "ברא", "bará", "ברא", "criar", "É o verbo de Gênesis 1.1. Davi não pede um conserto: pede algo que só Deus faz."],
  ["sl 110.1", "SENHOR disse ao meu Senhor", "h", "יהוה · אדני", "YHWH, adoní", "לאדני", "o nome de Deus, e meu senhor", "São duas palavras diferentes. SENHOR em maiúsculas é o nome de Deus, e meu Senhor é outra pessoa. Jesus pergunta quem é ela em Marcos 12.36."],
  ["sl 119.105", "lâmpada", "h", "נר", "ner", "נר", "lamparina", "É a lamparina de barro com óleo, que ilumina poucos passos. A imagem é de luz para o próximo passo."],
  ["pv 1.7", "temor", "h", "יראה", "yirá", "יראת", "medo, reverência", "A palavra vai do medo ao respeito profundo. Em Provérbios, é levar Deus a sério, e é daí que o saber começa."],
  ["ec 1.2", "Futilidade", "h", "הבל", "hével", "הבל", "vapor, sopro", "Ao pé da letra é um sopro no ar. A ideia é a de algo que não se consegue segurar, mais do que a de algo sem valor. É também o nome de Abel."],
  ["ct 8.6", "labaredas intensas", "h", "שלהבתיה", "shalhévetya", "שלהבתיה", "chama muito forte", "O final da palavra pode ser Yah, forma curta do nome de Deus. Por isso algumas Bíblias trazem chama do SENHOR."],
  ["is 6.3", "Santo! Santo! Santo", "h", "קדוש", "cadósh", "קדוש", "santo, separado", "O hebraico repete para dar força. Três vezes seguidas é raro e coloca a santidade de Deus acima de qualquer comparação."],
  ["is 7.14", "virgem", "h", "עלמה", "almá", "העלמה", "moça em idade de casar", "A palavra fala da idade, e sozinha não afirma a virgindade. A tradução grega antiga usou virgem, e é essa que Mateus 1.23 cita."],
  ["is 9.6", "Maravilhoso", "h", "פלא", "péle", "פלא", "maravilha, prodígio", "No Antigo Testamento, a palavra quase sempre descreve o que Deus faz, como na saída do Egito."],
  ["is 53.5", "ferido", "h", "חלל", "chalál", "מחלל", "furar, traspassar", "O verbo é mais forte do que machucar: algumas Bíblias trazem traspassado."],
  ["jr 17.9", "enganoso", "h", "עקב", "acóv", "עקב", "tortuoso, traiçoeiro", "É da mesma raiz do nome de Jacó, o que agarrou o calcanhar do irmão. O coração dá voltas e engana o próprio dono."],
  ["jr 31.31", "pacto", "h", "ברית", "berít", "ברית", "aliança", "Em hebraico, uma aliança é cortada, por causa dos animais partidos na cerimônia (Gênesis 15). Hebreus 8 cita este trecho inteiro."],
  ["lm 3.22", "misericórdias", "h", "רחמים", "rachamím", "רחמיו", "compaixão", "É parente da palavra para ventre. Lembra o carinho de uma mãe pelo filho, no meio do livro mais triste da Bíblia."],
  ["ez 36.26", "coração de carne", "h", "בשר", "bassár", "בשר", "carne", "Aqui carne é coisa boa: um coração vivo, que sente e responde, no lugar de um de pedra."],
  ["ez 37.9", "espírito", "h", "רוח", "rúach", "הרוח", "espírito, vento, sopro", "O capítulo brinca com os três sentidos: o vento dos quatro cantos, o fôlego que entra nos corpos e o Espírito de Deus, no versículo 14."],
  ["dn 2.44", "reino", "a", "מלכו", "malcú", "מלכו", "reino, reinado", "De Daniel 2.4 até o fim do capítulo 7, o livro está em aramaico, a língua internacional da época. O recado é para os impérios também."],
  ["dn 7.13", "filho do homem", "a", "בר אנש", "bar enásh", "כבר אנש", "ser humano", "Em aramaico é um jeito de dizer alguém humano, em contraste com os animais da visão. Jesus usa o título para si e cita esta cena em Marcos 14.62."],
  ["os 2.16", "meu Baal", "h", "בעל", "báal", "בעלי", "senhor, dono, marido", "Baal era uma palavra comum para marido e também o nome do deus dos cananeus. Deus troca de palavra para não haver confusão."],
  ["os 6.6", "misericórdia", "h", "חסד", "chéssed", "חסד", "amor leal", "É o amor fiel de quem está em aliança. Jesus cita a frase duas vezes, em Mateus 9.13 e 12.7."],
  ["jl 2.28", "derramarei", "h", "שפך", "shafách", "אשפוך", "derramar", "É o verbo de despejar líquido, sem conta-gotas. Pedro cita o trecho no Pentecostes, em Atos 2."],
  ["am 5.24", "juízo", "h", "משפט", "mishpát", "משפט", "justiça, direito, decisão justa", "Não é castigo: é a justiça aplicada, principalmente a quem não tem quem o defenda. Amós pede que ela nunca seque."],
  ["ob 1.21", "reino", "h", "מלוכה", "meluchá", "המלוכה", "realeza, domínio", "O livro mais curto do Antigo Testamento termina dizendo de quem é o governo. Nem de Edom, nem de Judá."],
  ["jn 1.17", "havia preparado", "h", "מנה", "maná", "וימן", "designar, encarregar", "O verbo volta no capítulo 4 para a planta, o verme e o vento. Todos cumprem a sua tarefa, menos o profeta."],
  ["jn 4.2", "grande misericórdia", "h", "חסד", "chéssed", "חסד", "amor leal", "Jonas repete as palavras de Êxodo 34.6. Ele conhece bem o caráter de Deus, e é disso que reclama."],
  ["mq 5.2", "desde o princípio", "h", "קדם", "kédem", "מקדם", "tempos antigos", "Pode falar de um passado distante, como a origem da família de Davi, ou da eternidade. Muitos cristãos leem as duas coisas em Cristo."],
  ["mq 6.8", "humildemente", "h", "צנע", "hatznéa", "והצנע", "com modéstia, com cuidado", "É uma palavra rara no Antigo Testamento. Fala de andar com atenção ao lado de Deus, sem se exibir."],
  ["na 1.7", "confiam", "h", "חסה", "chassá", "חסי", "refugiar-se", "É correr para um abrigo. Combina com a fortaleza da mesma frase."],
  ["hc 2.4", "fé", "h", "אמונה", "emuná", "באמונתו", "firmeza, fidelidade, confiança", "A palavra junta confiar e ser fiel. Paulo cita a frase em Romanos 1.17 e em Gálatas 3.11 para falar da fé."],
  ["sf 3.17", "júbilo", "h", "רנה", "riná", "ברנה", "grito de alegria, canto", "É som alto, de festa. Algumas Bíblias trazem que Deus se alegra com cânticos."],
  ["ag 1.5", "Considerai", "h", "שימו לבבכם", "símu levavchém", "שימו לבבכם", "ponham o coração", "Ao pé da letra: ponham o coração nos caminhos de vocês. É parar e pensar para onde a vida está indo."],
  ["zc 9.9", "humilde", "h", "עני", "aní", "עני", "pobre, aflito, humilde", "A palavra costuma descrever quem sofre. O rei chega sem o aparato de um conquistador, e Mateus 21.5 cita a cena."],
  ["ml 3.1", "meu mensageiro", "h", "מלאכי", "malachí", "מלאכי", "meu mensageiro", "É igual ao nome do livro. Malaquias pode ser o nome do profeta ou um título tirado daqui."],

  ["mt 1.21", "JESUS", "g", "Ἰησοῦς", "Iesoús", "Ἰησοῦν", "forma grega de Yeshúa, Josué", "O nome hebraico quer dizer o SENHOR salva. Sabendo disso, a explicação do anjo faz todo o sentido: porque ele salvará."],
  ["mt 3.2", "Arrependei-vos", "g", "μετανοέω", "metanoéo", "Μετανοεῖτε", "mudar de mente, de rumo", "É mais do que sentir remorso. A palavra fala de repensar a vida e mudar de direção, e João pede frutos disso no versículo 8."],
  ["mt 5.3", "humildes", "g", "πτωχός", "ptochós", "πτωχοὶ", "pobre, mendigo", "É a palavra para quem não tem nada e depende de ajuda. São os que sabem que chegam a Deus de mãos vazias."],
  ["mt 16.18", "igreja", "g", "ἐκκλησία", "ekklesía", "ἐκκλησίαν", "assembleia, povo reunido", "No grego comum, era a reunião dos cidadãos. A palavra fala de gente reunida, e não de um prédio."],
  ["mt 28.19", "fazei discípulos", "g", "μαθητεύω", "matheteúo", "μαθητεύσατε", "fazer discípulos, ensinar", "É o verbo principal da ordem. Ir, batizar e ensinar são formas ligadas a ele no grego."],
  ["mc 1.1", "Evangelho", "g", "εὐαγγέλιον", "euanguélion", "εὐαγγελίου", "boa notícia", "Era usada para notícias importantes, como a de uma vitória. Marcos anuncia um acontecimento, antes de ser o nome de um tipo de livro."],
  ["mc 10.45", "resgate", "g", "λύτρον", "lýtron", "λύτρον", "preço de libertação", "Era o valor pago para libertar um escravo ou um prisioneiro."],
  ["mc 14.36", "Aba", "g", "Ἀββᾶ", "abá", "Ἀββᾶ", "pai, em aramaico", "Marcos guarda a palavra na língua que Jesus falava. É íntima e respeitosa, usada também por filhos adultos, e por isso papai não é bem a ideia."],
  ["lc 1.28", "agraciada", "g", "κεχαριτωμένη", "kecharitoméne", "κεχαριτωμένη", "que recebeu graça", "A forma é passiva: Maria é quem recebeu o favor de Deus. A tradução latina, cheia de graça, deu origem à oração católica."],
  ["lc 2.7", "hospedaria", "g", "κατάλυμα", "katályma", "καταλύματι", "alojamento, quarto de hóspedes", "Em Lucas 22.11, a mesma palavra é a sala da última ceia. Pode ter faltado lugar no quarto de hóspedes de uma casa, e não em uma pousada."],
  ["lc 15.20", "encheu-se de compaixão", "g", "σπλαγχνίζομαι", "splanchnízomai", "ἐσπλαγχνίσθη", "comover-se por dentro", "Vem da palavra para entranhas: é uma compaixão que mexe com o corpo. Nos evangelhos, quem sente isso é Jesus ou alguém das suas parábolas."],
  ["joao 1.1", "Palavra", "g", "λόγος", "lógos", "Λόγος", "palavra, mensagem, razão", "É o que muitas Bíblias trazem como Verbo. Lembra Gênesis 1, em que Deus cria falando, e soava familiar também aos gregos."],
  ["joao 1.14", "habitou", "g", "σκηνόω", "skenóo", "ἐσκήνωσεν", "armar tenda", "Ao pé da letra, armou a sua tenda entre nós. Lembra o tabernáculo, onde a glória de Deus morava no meio do povo."],
  ["joao 3.3", "de novo", "g", "ἄνωθεν", "ánothen", "ἄνωθεν", "de novo, ou do alto", "A palavra tem os dois sentidos. Nicodemos entende nascer outra vez, e Jesus fala de um nascimento que vem de Deus."],
  ["joao 3.16", "unigênito", "g", "μονογενής", "monoguenés", "μονογενῆ", "único, sem igual", "O destaque é para o Filho único, como não há outro. Se a palavra também traz a ideia de gerado é um ponto que os estudiosos discutem."],
  ["joao 14.16", "Consolador", "g", "παράκλητος", "parákletos", "Παράκλητον", "quem é chamado para ajudar", "Pode ser consolador, advogado ou ajudador. Jesus diz outro porque ele mesmo já fazia esse papel."],
  ["joao 19.30", "Está consumado", "g", "τετέλεσται", "tetélestai", "Τετέλεσται", "está completo", "É uma palavra só no grego, e o tempo do verbo indica algo terminado cujo efeito continua. É anúncio de obra cumprida, e não de derrota."],
  ["joao 21.15", "tu me amas", "g", "ἀγαπάω", "agapáo", "ἀγαπᾷς", "amar", "Jesus usa agapáo, e Pedro responde com philéo. Alguns veem aí dois graus de amor, mas João troca os dois verbos em outros lugares, e a diferença pode ser só de estilo."],
  ["at 1.8", "testemunhas", "g", "μάρτυς", "mártys", "μάρτυρες", "testemunha", "É de onde vem mártir. No começo era quem contava o que viu, e depois passou a nomear quem morria por isso."],
  ["at 2.42", "comunhão", "g", "κοινωνία", "koinonía", "κοινωνίᾳ", "ter em comum, participar", "Vai além de estar junto. Os versículos seguintes mostram o que era: dividir os bens com quem precisava."],
  ["at 11.26", "cristãos", "g", "Χριστιανός", "christianós", "Χριστιανούς", "os de Cristo", "O final da palavra indica quem pertence a alguém. O nome provavelmente veio de gente de fora, e só aparece três vezes no Novo Testamento."],
  ["rm 3.24", "justificados", "g", "δικαιόω", "dikaióo", "δικαιούμενοι", "declarar justo", "É linguagem de tribunal: o juiz declara a pessoa justa. Paulo completa que isso é de graça, por causa de Cristo."],
  ["rm 3.25", "sacrifício de reconciliação", "g", "ἱλαστήριον", "hilastérion", "ἱλαστήριον", "propiciação, propiciatório", "Em Hebreus 9.5 é a tampa da arca, onde o sangue era aspergido no Dia da Expiação. Paulo aponta Jesus como esse lugar de encontro."],
  ["rm 8.15", "adoção como filhos", "g", "υἱοθεσία", "huiothesía", "υἱοθεσίας", "adoção", "No mundo romano, o adotado ganhava nome, família e herança. Paulo chega à herança dois versículos depois."],
  ["1co 12.4", "dons", "g", "χάρισμα", "chárisma", "χαρισμάτων", "presente da graça", "Vem de cháris, graça. O dom é um presente, e não um mérito de quem o tem."],
  ["1co 13.4", "paciente", "g", "μακροθυμέω", "makrothyméo", "μακροθυμεῖ", "demorar a se irar", "No grego, as qualidades do amor aqui são verbos: o amor espera, faz o bem, não inveja. Paulo descreve o que o amor faz."],
  ["1co 15.20", "primícias", "g", "ἀπαρχή", "aparché", "ἀπαρχὴ", "primeira parte da colheita", "Os primeiros frutos garantiam que o resto viria. A ressurreição de Cristo é o começo da colheita, e não um caso isolado."],
  ["2co 5.17", "criatura", "g", "κτίσις", "ktísis", "κτίσις", "criação, criatura", "Também pode ser nova criação. Não é só a pessoa que muda: ela já faz parte do mundo novo de Deus."],
  ["2co 12.9", "habite", "g", "ἐπισκηνόω", "episkenóo", "ἐπισκηνώσῃ", "armar tenda sobre", "É parente do verbo de João 1.14. O poder de Cristo arma a sua tenda justamente sobre a fraqueza."],
  ["gl 3.24", "tutor", "g", "παιδαγωγός", "paidagogós", "παιδαγωγὸς", "quem cuidava da criança", "Era o escravo que levava o menino à escola e vigiava a conduta dele até crescer. O papel tinha data para acabar, e é esse o argumento de Paulo."],
  ["gl 5.22", "fruto", "g", "καρπός", "karpós", "καρπὸς", "fruto", "Está no singular. É um fruto só, com todas essas marcas, em contraste com as obras da carne, no plural."],
  ["ef 2.10", "feitos por ele", "g", "ποίημα", "poíema", "ποίημα", "obra, coisa feita", "Ao pé da letra, somos obra dele. É a palavra que deu em poema, embora aqui signifique só algo feito por alguém."],
  ["fp 2.7", "esvaziou", "g", "κενόω", "kenóo", "ἐκένωσε", "esvaziar", "O texto explica como: tomando a forma de servo. A maioria dos cristãos entende que ele não deixou de ser Deus, e sim abriu mão dos seus direitos."],
  ["fp 3.8", "dejetos", "g", "σκύβαλον", "skýbalon", "σκύβαλα", "lixo, esterco", "É uma palavra forte, e só aparece aqui no Novo Testamento. Paulo quer que o contraste choque."],
  ["cl 1.15", "primogênito", "g", "πρωτότοκος", "protótokos", "πρωτότοκος", "primeiro filho, o que tem a primazia", "Pode falar de ordem ou de posição, como Davi no Salmo 89.27. O versículo seguinte diz que tudo foi criado por ele."],
  ["cl 2.14", "certidão de nossa dívida", "g", "χειρόγραφον", "cheirógrafon", "χειρόγραφον", "documento escrito à mão", "Era o papel em que o devedor assinava o que devia. É esse documento que Paulo vê cancelado na cruz."],
  ["1ts 4.17", "encontrar", "g", "ἀπάντησις", "apántesis", "ἀπάντησιν", "encontro, recepção", "Em Atos 28.15, é o encontro dos irmãos que saem para receber Paulo e o acompanham até Roma. Alguns leem aqui a mesma cena, e outros não veem esse detalhe."],
  ["2ts 2.3", "apostasia", "g", "ἀποστασία", "apostasía", "ἀποστασία", "abandono, rebelião", "É deixar de propósito aquilo a que se era fiel. Não é uma dúvida nem um tropeço."],
  ["1tm 2.5", "Mediador", "g", "μεσίτης", "messítes", "μεσίτης", "quem fica no meio", "Era quem se punha entre duas partes para fazer um acordo. Paulo diz que há um só."],
  ["2tm 3.16", "divinamente inspirada", "g", "θεόπνευστος", "theópneustos", "θεόπνευστος", "soprada por Deus", "Junta Deus e soprar. A imagem é a da Escritura saindo do sopro de Deus, mais do que a de um autor que se sentiu inspirado."],
  ["tt 3.5", "novo nascimento", "g", "παλιγγενεσία", "palinguenesía", "παλιγγενεσίας", "novo começo, renascimento", "Só aparece duas vezes no Novo Testamento. Em Mateus 19.28, é o mundo inteiro que se renova."],
  ["fm 1.16", "servo", "g", "δοῦλος", "doúlos", "δοῦλον", "escravo", "O grego é mais duro do que servo. Paulo pede que Filemom receba como irmão um homem que, pela lei, era propriedade dele."],
  ["hb 1.3", "expressa imagem", "g", "χαρακτήρ", "charaktér", "χαρακτὴρ", "marca, cunho", "Era a marca deixada pelo carimbo na moeda. O Filho mostra com exatidão quem Deus é."],
  ["hb 4.9", "repouso como o do sábado", "g", "σαββατισμός", "sabbatismós", "σαββατισμὸς", "descanso de sábado", "Só aparece aqui no Novo Testamento, e é diferente da palavra para descanso do resto do capítulo. O autor liga a promessa ao descanso de Deus na criação."],
  ["hb 11.1", "certeza", "g", "ὑπόστασις", "hypóstasis", "ὑπόστασις", "base, realidade, garantia", "Pode ser a confiança de quem crê ou a base firme do que se espera. Em documentos antigos, a palavra também aparece ligada à posse de um bem."],
  ["tg 1.2", "provações", "g", "πειρασμός", "peirasmós", "πειρασμοῖς", "prova, tentação", "A mesma palavra serve para as duas ideias. Tiago começa com a prova que fortalece e, no versículo 13, passa para a tentação, que não vem de Deus."],
  ["1pe 1.3", "regenerou", "g", "ἀναγεννάω", "anaguennáo", "ἀναγεννήσας", "gerar de novo", "É gerar outra vez, como um pai. Só Pedro usa esse verbo no Novo Testamento, aqui e no versículo 23."],
  ["1pe 2.9", "povo adquirido", "g", "περιποίησις", "peripoíesis", "περιποίησιν", "propriedade, posse", "É um povo que pertence a Deus. A frase retoma Êxodo 19.5 e 6 e aplica à igreja o que foi dito a Israel."],
  ["2pe 1.21", "conduzidos", "g", "φέρω", "féro", "φερόμενοι", "levar, carregar", "Em Atos 27.15, é o verbo do navio levado pelo vento. Os profetas falaram, e quem os levava era o Espírito."],
  ["1jo 1.9", "confessarmos", "g", "ὁμολογέω", "homologéo", "ὁμολογῶμεν", "concordar, admitir", "É formada por dizer e o mesmo. Confessar é chamar o pecado do que ele é, sem desculpas."],
  ["1jo 4.10", "sacrifício para perdão", "g", "ἱλασμός", "hilasmós", "ἱλασμὸν", "propiciação, expiação", "É da mesma família da palavra de Romanos 3.25. O amor de Deus aparece em um ato, e não só em um sentimento."],
  ["2jo 1.6", "andemos", "g", "περιπατέω", "peripatéo", "περιπατῶμεν", "caminhar, viver", "Andar é o jeito judaico de falar da conduta de todo dia. O amor, para João, é um caminho que se percorre."],
  ["3jo 1.8", "cooperadores", "g", "συνεργός", "synergós", "συνεργοὶ", "quem trabalha junto", "Quem hospeda o missionário trabalha na mesma obra. É a palavra que Paulo usa para os seus companheiros."],
  ["jd 1.3", "batalhar", "g", "ἐπαγωνίζομαι", "epagonízomai", "ἐπαγωνίζεσθαι", "lutar por, esforçar-se", "Vem das competições dos atletas e só aparece aqui no Novo Testamento. É esforço de treino, e a carta termina pedindo compaixão."],
  ["ap 1.8", "Alfa", "g", "Ἄλφα", "álfa", "Α", "a primeira letra do grego", "Alfa e ômega são a primeira e a última letra do alfabeto. É como dizer de A a Z: tudo começa e termina nele."],
  ["ap 5.6", "Cordeiro", "g", "ἀρνίον", "arníon", "ἀρνίον", "cordeiro, cordeirinho", "João ouve falar de um leão, no versículo 5, olha e vê um cordeiro morto. É esse o nome mais comum de Jesus no livro."],
  ["ap 21.5", "novas", "g", "καινός", "kainós", "Καινὰ", "novo, de outra qualidade", "Muitas vezes a palavra fala do que é renovado, e não só do que é recente. A frase é fazer novas todas as coisas, e não fazer outras coisas."],
];

const byChapter = new Map<string, Map<number, Original>>();
for (const [place, phrase, language, word, sound, form, means, note] of ROWS) {
  const [chapter, verse] = place.split(".") as [string, string];
  byChapter.set(chapter, (byChapter.get(chapter) ?? new Map()).set(Number(verse), { phrase, word, sound, form, means, note, language: LANGUAGES[language] }));
}

export const PLACES = ROWS.map(([place]) => place);
/** A palavra deste versículo no original, se houver uma que valha a pena. */
export const originalOf = (book: string, chapter: number, verse: Verse) => byChapter.get(`${book} ${chapter}`)?.get(numberOf(verse));
