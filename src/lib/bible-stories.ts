// O que acontece em cada momento da linha do tempo, e o que se discute sobre a época dele.
// A leitura é conservadora, próxima da tradição batista reformada, e diz quando outros estudiosos pensam diferente.
// Os textos e a ordem passaram por críticos (cronologia, teologia, ceticismo acadêmico, leitor iniciante) e por um juiz que conferiu as passagens.
// As datas são aproximadas e seguem a cronologia que põe o êxodo em 1446 a.C. Só o servidor usa este arquivo.

export type Story = {
  story: string;
  /** O que se discute sobre a data, o autor ou a ordem. */
  doubt?: string;
  /** O que um cético acadêmico comentaria. Entra como comentário, e não muda a posição do app. */
  skeptic?: string;
};

export const STORIES: Record<string, Story> = {
  criacao: {
    story: "Deus cria tudo por sua palavra e faz o homem e a mulher à sua imagem. Eles desobedecem, o pecado entra no mundo, e Deus promete um descendente que vencerá a serpente (Gn 3.15).",
    doubt: "O texto não dá data. Quem soma as genealogias chega a uns 4000 a.C., e outros cristãos entendem que elas pulam gerações ou que os dias não têm 24 horas.",
    skeptic: "No capítulo 1, os animais vêm antes do ser humano; no 2, o homem aparece primeiro (Gn 2.7, 19). Muitos estudiosos veem dois relatos antigos postos lado a lado. Outros leem o segundo como um olhar de perto sobre o sexto dia.",
  },
  diluvio: {
    story: "O pecado cresce, de Caim até a violência do tempo de Noé. Deus julga com o dilúvio, salva Noé e a família na arca e faz uma aliança com toda a criação.",
    doubt: "A data e a extensão do dilúvio são discutidas. A leitura mais tradicional entende que ele cobriu a terra toda.",
    skeptic: "Gênesis 6.19 fala em um casal de cada animal, e 7.2, em sete pares dos limpos. Muitos estudiosos veem dois relatos entrelaçados. Outros leem 7.2 como detalhe da primeira ordem. Povos da Mesopotâmia também contavam um grande dilúvio.",
  },
  babel: {
    story: "Os descendentes de Noé se espalham. Em Babel, tentam fazer um nome para si, e Deus confunde as línguas. A lista de Sem leva até Abrão.",
    skeptic: "Gênesis 10 já fala de povos com línguas próprias (10.5, 20, 31), e só o 11 conta como elas surgiram. Por isso, muitos leitores entendem que Babel veio antes. Muitos estudiosos leem o relato também como crítica ao orgulho da Babilônia.",
  },
  jo: {
    story: "Uma pausa na história, quase toda em poesia. Jó, homem justo, perde tudo sem saber por quê. Ele e três amigos discutem, e Deus dirá que os amigos erraram (42.7). No 38, Deus fala: mostra quem ele é, e não o motivo.",
    doubt: "O livro não diz a época. Jó oferece sacrifícios pela família e conta a riqueza em animais, como os patriarcas, por isso entra aqui. A escrita pode ser bem mais tarde, e ninguém sabe quem foi o autor.",
  },
  abraao: {
    story: "Deus chama Abrão e faz aliança com ele: terra, descendência e bênção a todas as famílias da terra. Ele crê, e isso lhe é contado como justiça (Gn 15.6). Nasce Isaque, e Paulo diz que o descendente prometido é Cristo (Gl 3.16).",
    doubt: "Pela cronologia do êxodo em 1446 a.C., Abraão nasceu por volta de 2166 a.C. Quem prefere um êxodo mais tarde o põe um ou dois séculos depois.",
    skeptic: "Gênesis 14.14 cita a cidade de Dã, que só ganhou esse nome no tempo dos juízes (Jz 18.29). Para muitos estudiosos, sinais assim mostram que as histórias dos patriarcas foram escritas, ou ao menos atualizadas, séculos depois.",
  },
  jaco: { story: "A promessa passa a Isaque e a Jacó, que engana o irmão, foge e luta com Deus. Ele recebe o nome de Israel, e dos doze filhos vêm as doze tribos." },
  jose: {
    story: "Vendido pelos irmãos, José chega a governador do Egito e salva a família da fome. O que eles planejaram para o mal, Deus usou para o bem (Gn 50.20).",
    doubt: "O texto não diz o nome do faraó. Uns ligam José à 12ª dinastia egípcia, e outros, ao tempo dos hicsos.",
  },
  moises: { story: "Séculos depois, Israel é escravo no Egito. Moisés é salvo das águas, foge para Midiã e, na sarça ardente, ouve o nome de Deus: Eu Sou." },
  pascoa: {
    story: "Dez pragas mostram que só o Senhor é Deus. Na noite da Páscoa, o sangue do cordeiro livra os primogênitos, e o povo atravessa o mar a pé enxuto. Paulo chama Cristo de nossa Páscoa, sacrificado por nós (1Co 5.7).",
    doubt: "É a data mais discutida do Antigo Testamento. 1 Reis 6.1 leva a cerca de 1446 a.C. Muitos arqueólogos preferem uns 1260 a.C., por causa da cidade de Ramessés (Êx 1.11).",
    skeptic: "Êxodo 12.37 fala em 600 mil homens, o que daria uns dois milhões de pessoas. Muitos historiadores pensam num grupo bem menor, e a palavra hebraica para “mil” também pode ser clã ou grupo de soldados. Outros notam que os censos repetem o número (Nm 1.46).",
  },
  sinai: {
    story: "No deserto, Deus dá maná e água. No Sinai, faz aliança com Israel e entrega os Dez Mandamentos: primeiro ele salva, depois ensina como viver.",
    doubt: "Não há certeza de qual montanha é o Sinai. A tradição aponta Jebel Musa, no sul da península.",
  },
  tabernaculo: { story: "Enquanto Moisés recebe o projeto do tabernáculo, o povo adora um bezerro de ouro. Moisés intercede, Deus renova a aliança, e a sua glória enche a tenda." },
  levitico: {
    story: "Como um povo pecador vive perto de um Deus santo? Ofertas (1 a 7), sacerdotes (8 a 10), puro e impuro (11 a 15), o dia anual do perdão (16) e a vida santa (17 a 27). Hebreus mostra em Cristo o sacerdote e o sacrifício perfeitos.",
    skeptic: "Levítico 17 manda levar à tenda todo animal de rebanho abatido, e Deuteronômio 12 deixa abater em casa. Muitos estudiosos veem leis de épocas diferentes, reunidas por sacerdotes. Outros notam que mudou a situação: do acampamento para a terra (Dt 12.20-21).",
  },
  partida: { story: "As tribos são contadas e organizadas em volta do tabernáculo. Quase um ano depois de chegar ao Sinai, a nuvem se levanta e o povo parte." },
  espias: {
    story: "Doze homens espiam Canaã, e dez espalham o medo. O povo se recusa a entrar, e aquela geração vai morrer no deserto. O Salmo 90, de Moisés, fala da vida que passa depressa.",
    doubt: "O título do Salmo 90 diz que ele é de Moisés. O momento exato não é dito: aqui ele acompanha a sentença dos quarenta anos.",
  },
  andancas: { story: "Corá se rebela, Moisés fere a rocha, e uma serpente de bronze cura quem olha para ela (Jo 3.14). Balaão é contratado para amaldiçoar, mas só consegue abençoar." },
  moabe: { story: "Uma nova contagem mostra que a geração antiga se foi. Josué é escolhido para suceder Moisés, e o povo acampa diante do Jordão." },
  despedida: {
    story: "Moisés relembra a caminhada, repete a Lei para quem vai entrar na terra e chama o povo a amar a Deus de todo o coração. Ele vê a terra de longe e morre.",
    doubt: "A tradição, e o próprio Novo Testamento, ligam a Lei a Moisés. O relato da sua morte (Dt 34) deve ter sido acrescentado por outro, talvez Josué. O Salmo 91 não tem autor no título e fica aqui por causa do 90.",
  },
  conquista: {
    story: "O Jordão se abre, os muros de Jericó caem, e Raabe é salva pela fé. Israel vence os reis de Canaã porque o Senhor luta por ele.",
    doubt: "A data segue a do êxodo: cerca de 1406 a.C. ou de 1220 a.C. As escavações de Jericó são lidas dos dois jeitos.",
    skeptic: "Josué 11.23 fala da terra toda tomada, mas 13.1 e Juízes 1 mostram que faltava muito. Muitos historiadores pensam numa ocupação lenta, com pouca guerra. Outros veem uma conquista rápida dos centros principais e uma ocupação aos poucos.",
  },
  tribos: { story: "A terra é dividida entre as tribos. No fim da vida, Josué desafia o povo: escolham hoje a quem vão servir. Eu e a minha casa serviremos ao Senhor." },
  debora: {
    story: "Começa um ciclo que se repete: o povo se afasta, é oprimido, clama, e Deus levanta um libertador. Débora julga Israel, e Gideão vence com trezentos homens.",
    doubt: "Somados, os anos do livro passam do tempo que havia. O mais provável é que vários juízes tenham atuado ao mesmo tempo, em regiões diferentes.",
  },
  sansao: { story: "Os libertadores são cada vez mais falhos: Jefté faz um voto impensado, e Sansão desperdiça a força que recebeu. Mesmo assim, Deus age por meio deles." },
  semrei: {
    story: "Depois da morte de Josué, as tribos não terminam a conquista. Vêm idolatria, violência e uma guerra entre irmãos. Não havia rei em Israel, e cada um fazia o que achava certo.",
    doubt: "Os capítulos 17 a 21 estão no fim do livro, mas parecem ser do começo da época: Fineias, neto de Arão, ainda era sacerdote (Jz 20.28). Por isso entram aqui.",
  },
  rute: {
    story: "Em plena época dos juízes, uma moabita viúva se apega à sogra e ao Deus de Israel. Boaz a resgata, e ela se torna bisavó de Davi.",
    doubt: "O livro só diz que foi no tempo dos juízes. Pela genealogia, deve ser perto do fim, por volta de 1100 a.C.",
  },
  samuel: { story: "Ana pede um filho e o entrega a Deus. Samuel ouve o Senhor ainda menino e guia o povo. Ainda assim, Israel quer um rei, como as outras nações." },
  saul: {
    story: "Saul é ungido e começa bem, mas desobedece. Samuel avisa: obedecer é melhor do que sacrificar. O reino será de outro.",
    doubt: "O número de anos do reinado se perdeu em 1 Samuel 13.1. Atos 13.21 fala em quarenta.",
  },
  golias: {
    story: "Deus olha o coração e escolhe o caçula de Jessé. Davi vence Golias em nome do Senhor, e o ciúme de Saul começa. O Salmo 59 fala da noite em que cercaram a casa dele.",
    skeptic: "Em 1 Samuel 16, Davi já toca harpa e serve a Saul. No fim do 17, Saul pergunta de quem ele é filho (17.55). Muitos estudiosos veem duas tradições antigas reunidas. Outros acham que Saul só queria saber da família dele.",
  },
  fuga: {
    story: "Davi foge de cidade em cidade e se esconde em cavernas. Os salmos deste trecho nasceram ali: medo, traição e confiança em Deus.",
    doubt: "Os títulos dos salmos 34, 52, 54, 56, 59, 63 e 142 dizem o episódio. Eles são muito antigos, e aqui valem como guia. O 63 também pode ser da fuga de Absalão.",
  },
  poupa: {
    story: "Duas vezes Davi tem Saul nas mãos e não toca no ungido do Senhor. Abigail impede que ele se vingue de Nabal.",
    doubt: "Os salmos 13, 17, 31, 35 e 64 são de Davi, mas não dizem quando. Ficam aqui porque falam de perseguição.",
  },
  gilboa: { story: "Sem resposta de Deus, Saul procura uma médium. No dia seguinte, três filhos dele morrem no monte Gilboa, e ele, ferido, se lança sobre a espada. Crônicas reconta a cena e diz o motivo: ele foi infiel ao Senhor (1Cr 10.13)." },
  hebrom: { story: "Davi chora por Saul e Jônatas e se torna rei de Judá. Por alguns anos há guerra entre a casa dele e a de Saul." },
  genealogias: {
    story: "São nove capítulos quase só de nomes, de Adão em diante. Crônicas foi escrito séculos depois, para judeus que voltavam da Babilônia: Deus não perdeu a sua família de vista. Procure Davi (1Cr 2 e 3) e a oração de Jabez (4.10).",
    doubt: "As listas vão de Adão até depois do exílio e cabem em muitos lugares. Aqui elas entram na hora em que Davi vira rei, que é aonde Crônicas quer chegar.",
  },
  jerusalem: { story: "Todas as tribos aceitam Davi. Ele conquista Jerusalém, faz dela a capital, e o poder dele cresce porque o Senhor está com ele." },
  arca: {
    story: "A arca, sinal da presença de Deus, chega a Jerusalém com dança e canto. Davi organiza o louvor, e 1 Crônicas 16 traz um cântico que junta partes dos salmos 96, 105 e 106.",
    doubt: "Só parte destes salmos tem autor no título. Eles ficam aqui porque são citados na festa ou celebram Deus como rei. Alguns podem ser de depois.",
  },
  alianca: { story: "Davi quer construir uma casa para Deus, e Deus promete uma casa a Davi: um filho dele reinará para sempre. O Novo Testamento vê em Jesus esse rei, nos salmos 2, 16 e 110." },
  vitorias: { story: "Davi vence os povos em volta e cumpre a promessa feita a Jônatas, cuidando de Mefibosete. O Salmo 60 vem dessas guerras." },
  bateseba: { story: "Davi toma Bate-Seba e manda matar Urias. O profeta Natã o confronta, e ele se arrepende. O Salmo 51 é a oração dele, e o 32, a alegria de ser perdoado." },
  absalao: {
    story: "O pecado traz dor para dentro de casa. Absalão toma o trono, e Davi foge chorando. O Salmo 3 é dessa fuga, e os outros são orações em meio à traição e ao perigo. No fim, Absalão morre.",
    doubt: "Só o Salmo 3 cita Absalão no título. Os outros são ligados a este momento por falarem de traição e de inimigos.",
  },
  retorno: { story: "Absalão morre, e a vitória vira luto. Davi volta a Jerusalém, enfrenta outra revolta e um tempo de fome." },
  canticos: {
    story: "O Salmo 18 é quase igual a 2 Samuel 22, o cântico de Davi livrado dos inimigos. Com ele vêm outros salmos dele, como o 23. No 22, a dor de Davi aponta para Cristo, que ora essas palavras na cruz (Mt 27.46).",
    doubt: "Estes salmos são de Davi, mas não dizem a época. Podem ser de vários momentos da vida dele, e aqui ficam reunidos no fim.",
    skeptic: "Em hebraico, “de Davi” também pode querer dizer “para Davi” ou “ao estilo de Davi”. Muitos estudiosos notam que os salmos 65 e 138 falam do templo, construído depois dele. Outros lembram que o santuário de Siló já era chamado assim (1Sm 1.9).",
  },
  eira: {
    story: "Davi manda contar o povo, contra o conselho de Joabe, e reconhece que pecou. Vem uma praga, que para na eira de Araúna. Ele compra o lugar e oferece sacrifício: ali o templo será construído (2Cr 3.1).",
    doubt: "Samuel diz que Deus, irado com Israel, incitou Davi (2Sm 24.1), e Crônicas, que foi Satanás (1Cr 21.1). A leitura reformada: Deus governa até o que Satanás faz, sem ser autor do pecado. O texto não diz o motivo de Davi, e muitos pensam em orgulho.",
  },
  cantores: {
    story: "Davi separa os levitas para o templo e escolhe os músicos: Asafe, Hemã e Jedutum. Os salmos aqui levam o nome de Asafe, de Hemã e dos filhos de Corá.",
    doubt: "Asafe viveu no tempo de Davi, mas o nome também valia para o grupo de cantores que veio depois. Alguns destes salmos podem ser de séculos mais tarde.",
  },
  ultimas: {
    story: "Adonias tenta tomar o trono, e Davi manda ungir Salomão. Depois entrega a ele a planta do templo, o povo oferta com alegria, e Davi ora: tudo vem de ti, e do que é teu te damos.",
    doubt: "Salomão é ungido às pressas em 1 Reis 1.39, e 1 Crônicas 29.22 conta a segunda vez, diante do povo. A morte de Davi aparece em 1 Crônicas 29 e de novo em 1 Reis 2, com os últimos conselhos ao filho.",
  },
  pedido: { story: "Salomão assume o trono e, podendo pedir qualquer coisa, pede sabedoria. Deus dá também riqueza e honra, e o reino vive em paz." },
  cantares: {
    story: "Um poema sobre o amor entre um homem e uma mulher, como dom de Deus. O Salmo 45 canta o casamento do rei, e Hebreus 1.8-9 mostra que ele fala de um Rei maior: o Filho, com um trono eterno.",
    doubt: "O primeiro verso liga o livro a Salomão, e pode querer dizer por ele, para ele ou sobre ele. Muitos cristãos, como os puritanos, leram também um retrato de Cristo e da igreja.",
  },
  proverbios: {
    story: "O temor do Senhor é o princípio da sabedoria. Os provérbios ensinam a viver bem no trabalho, na família, no falar e no dinheiro.",
    doubt: "A maior parte é de Salomão. Os capítulos 30 e 31 são de Agur e do rei Lemuel, de quem não se sabe a época. Os de 25 a 29 vêm mais adiante, com Ezequias, que mandou copiá-los (Pv 25.1).",
  },
  templo: {
    story: "Em sete anos o templo fica pronto. A glória de Deus enche a casa, e Salomão ora para que Deus ouça dali até o estrangeiro.",
    doubt: "É uma das datas mais firmes: a obra começa por volta de 966 a.C., e dela se calcula a do êxodo (1Rs 6.1).",
  },
  riqueza: { story: "A rainha de Sabá se admira de Salomão. Mas ele junta cavalos, ouro e mulheres estrangeiras, e o coração se divide. Deus avisa que o reino vai se partir." },
  eclesiastes: {
    story: "O Pregador experimenta tudo debaixo do sol e conclui que, sem Deus, é correr atrás do vento. O fim é temer a Deus e guardar os mandamentos.",
    doubt: "O autor se diz filho de Davi e rei em Jerusalém, e a tradição vê Salomão já velho. Outros estudiosos, alguns deles evangélicos, acham pela linguagem que é de depois do exílio.",
  },
  roboao: {
    story: "Roboão responde com dureza, e dez tribos seguem Jeroboão. Ficam dois reinos: Israel, no norte, com bezerros de ouro, e Judá, no sul, com o templo.",
    doubt: "A divisão é de 931 ou 930 a.C. As contas dos reis de Judá e de Israel variam um ou dois anos, porque cada reino contava o tempo de um jeito.",
  },
  asa: { story: "Em Judá, Asa derruba ídolos e confia em Deus, embora não até o fim. Em Israel, uma família de reis derruba a outra, até Onri fundar Samaria." },
  elias: { story: "Acabe e Jezabel espalham o culto a Baal. Elias anuncia a seca, e no Carmelo Deus responde com fogo. Depois, cansado, ele ouve Deus numa voz suave." },
  josafa: { story: "Acabe toma a vinha de Nabote e morre como o profeta disse. Em Judá, Josafá ensina a Lei e vence uma guerra cantando." },
  eliseu: {
    story: "Elias sobe ao céu, e Eliseu continua. Uma viúva é socorrida, Naamã é curado, um menino volta a viver: Deus cuida também de quem é de fora.",
    doubt: "Há dois reis de nome parecido: Jorão, filho de Acabe, em Israel, e Jeorão, filho de Josafá, em Judá. Este recebe uma carta de Elias (2Cr 21.12), que na leitura já subiu ao céu. Ela pode ter sido escrita antes: 2 Reis 1.17 já cita Jeorão como rei.",
  },
  joas: { story: "Jeú acaba com a família de Acabe. Em Judá, Atalia tenta matar todos os herdeiros de Davi, mas um bebê, Joás, é escondido no templo. A promessa continua." },
  joel: {
    story: "Uma praga de gafanhotos vira aviso do dia do Senhor. Deus chama a rasgar o coração, e não a roupa, e promete derramar o seu Espírito, o que Pedro vê se cumprir em Pentecostes (At 2).",
    doubt: "Joel não cita nenhum rei. Uma posição tradicional o põe na infância de Joás, por volta de 830 a.C., um pouco antes do fim da leitura anterior. Muitos estudiosos o põem depois do exílio.",
  },
  jonas: {
    story: "Jonas foge de pregar a Nínive, a grande cidade dos assírios. Deus o traz de volta, a cidade se arrepende, e o profeta se irrita com tanta misericórdia.",
    doubt: "Jonas é citado em 2 Reis 14.25, no reinado de Jeroboão II. Alguns cristãos leem o livro como parábola, que Jesus citou como história conhecida. A leitura tradicional o toma como fato: Jesus diz que os ninivitas se levantarão no juízo (Mt 12.41).",
  },
  amos: { story: "Um criador de ovelhas do sul vai pregar no norte, rico e injusto. Deus não quer festa sem justiça: que ela corra como um rio." },
  uzias: {
    story: "Uzias é o Azarias de 2 Reis 15. No norte, um rei derruba o outro. Em Judá, no ano em que Uzias morre, Isaías vê o Senhor no trono, santo, santo, santo. Purificado, ele responde: envia-me a mim.",
    doubt: "O chamado está no capítulo 6. Não se sabe se os capítulos de 1 a 5 são de antes ou se servem de abertura para o livro.",
  },
  oseias: {
    story: "Oseias ama uma mulher infiel, e o casamento vira retrato de Deus e Israel. O povo trai, e Deus promete curar e amar de graça.",
    doubt: "Oseias pregou por muitos anos, de Jeroboão II até Ezequias (Os 1.1). O começo é de antes da queda da família de Jeú (Os 1.4), mas boa parte do livro combina com os anos seguintes, quando um rei derrubava o outro (Os 7.7).",
  },
  acaz: {
    story: "Com medo da guerra, Acaz confia na Assíria e não em Deus. Isaías anuncia um menino, Emanuel, e um rei da família de Davi com o Espírito do Senhor (Is 7, 9 e 11).",
    doubt: "Mateus diz que o Emanuel de Isaías 7.14 se cumpre em Jesus, nascido da virgem (Mt 1.23). Uns entendem que a profecia fala só dele. Outros veem também um menino do tempo de Acaz, como sinal próximo (Is 7.16), e em Jesus o cumprimento pleno.",
  },
  miqueias: { story: "Miqueias denuncia quem explora os pobres e resume o que Deus pede: praticar a justiça, amar a misericórdia e andar humildemente. O rei virá da pequena Belém (Mq 5.2)." },
  "queda-israel": { story: "Em 722 a.C., a Assíria toma Samaria e leva o povo do norte. O texto explica o motivo: eles não ouviram os profetas e seguiram outros deuses." },
  tobias: {
    story: "Uma família do norte, exilada em Nínive, continua fiel, e Deus envia o anjo Rafael para ajudar.",
    doubt: "Está nas Bíblias católicas e não faz parte do cânon protestante, que segue a lista hebraica. Costuma ser datado de cerca de 200 a.C.",
  },
  ezequias: { story: "Ezequias reabre o templo, celebra a Páscoa e confia em Deus como poucos reis. Os homens dele copiam provérbios de Salomão (Pv 25.1)." },
  nacoes: {
    story: "Deus não é só de Israel: Babilônia, Moabe, Egito e Tiro também respondem a ele. E ele promete enxugar toda lágrima e vencer a morte (Is 25.8).",
    doubt: "Estas mensagens são de anos diferentes. O livro as reúne por assunto, e não por data.",
  },
  ais: { story: "Isaías avisa quem procura ajuda no Egito em vez de confiar em Deus. No meio dos avisos, a pedra preciosa em Sião e o deserto que floresce." },
  senaqueribe: {
    story: "Em 701 a.C., Senaqueribe cerca Jerusalém. Ezequias leva a carta de ameaça ao templo e ora, e Deus livra a cidade em uma noite. No fim, 2 Reis 20 e 2 Crônicas 32 relembram a doença e encerram a vida do rei.",
    doubt: "O próprio Senaqueribe escreveu que prendeu Ezequias como um pássaro na gaiola, mas não que tomou a cidade. A ligação dos salmos 46, 48 e 76 com o episódio é tradicional, e eles não dizem a data.",
  },
  visita: {
    story: "Ezequias adoece, ora e ganha mais quinze anos. Depois mostra os tesouros a visitantes da Babilônia, e Isaías avisa que um dia tudo irá para lá.",
    doubt: "A Bíblia conta a doença depois do cerco, mas ela parece ter vindo antes: Deus ainda promete livrar a cidade (Is 38.6), e Ezequias ainda tem os tesouros que depois entregou aos assírios (2Rs 18.15). Por isso ela entra aqui.",
  },
  consolo: {
    story: "Consolem o meu povo. Deus promete trazer os exilados de volta, cita Ciro pelo nome e fala do Servo que leva o pecado de muitos (Is 53), que o Novo Testamento reconhece em Jesus.",
    doubt: "A leitura conservadora entende que Isaías escreveu o livro todo, por volta de 700 a.C., anunciando o futuro, e o Novo Testamento cita as duas partes como dele. Muitos estudiosos atribuem de 40 em diante a outro profeta, no exílio.",
  },
  "novos-ceus": {
    story: "Um convite a todos os povos, um chamado à justiça de verdade e a promessa de novos céus e nova terra. Jesus lê o capítulo 61 em Nazaré e diz: hoje se cumpriu (Lc 4).",
    skeptic: "Isaías 64.10-11 fala do templo já queimado, o que aconteceu em 586 a.C. Por isso, muitos estudiosos pensam que estes capítulos vêm de discípulos ou continuadores de Isaías, depois do exílio. Outros leem ali uma visão do futuro.",
  },
  manasses: {
    story: "Manassés é o pior dos reis de Judá: enche o templo de ídolos. Preso pelos assírios, ele se humilha, e Deus o ouve. O estrago no povo, porém, fica.",
    skeptic: "Só Crônicas conta a prisão e o arrependimento (2Cr 33.11-13), e Reis ainda culpa Manassés pela queda (2Rs 23.26). Alguns historiadores acham que Crônicas quis explicar um reinado tão longo. Outros notam que Reis manda buscar o resto em outra fonte (2Rs 21.17).",
  },
  judite: {
    story: "Uma viúva corajosa salva a sua cidade de um general inimigo.",
    doubt: "Está nas Bíblias católicas e não faz parte do cânon protestante. A história mistura épocas diferentes, e muitos estudiosos, inclusive católicos, a leem como narrativa de ensino, escrita por volta de 100 a.C.",
  },
  naum: {
    story: "Cem anos depois de Jonas, Nínive voltou à crueldade. Naum anuncia o fim dela, que chega em 612 a.C.",
    doubt: "O livro fala da queda de Tebas, em 663 a.C., como passado. Então ele é de entre 663 e 612 a.C.",
  },
  josias: {
    story: "Sofonias e o jovem Jeremias pregam no reinado de Josias. Na reforma do templo, acham o livro da Lei. O rei rasga as roupas, renova a aliança e limpa a terra de ídolos.",
    skeptic: "Muitos historiadores acham que o livro achado era uma forma de Deuteronômio, que pede um só lugar de culto (Dt 12), e que boa parte dele foi escrita perto dessa época. Outros o veem como a antiga Lei de Moisés: Ezequias já tinha feito reforma parecida (2Rs 18.22).",
  },
  jeremias: {
    story: "Morto Josias, tudo volta atrás. No portão do templo, Jeremias avisa que o prédio não salva ninguém, e quase é morto. Ele chora pelo povo e pela própria missão.",
    doubt: "O livro de Jeremias não está em ordem de data. Aqui os capítulos foram reorganizados pelos reis que ele cita, e os que não citam nenhum, como de 7 a 20, são aproximados.",
  },
  habacuque: {
    story: "Por que Deus deixa a injustiça, e como pode usar a Babilônia? A resposta: o justo viverá pela fé (Hc 2.4), que Paulo cita em Romanos e Gálatas.",
    doubt: "O livro não cita um rei. Como a Babilônia está chegando, a data mais provável é entre 609 e 605 a.C.",
  },
  rolo: { story: "Jeremias anuncia setenta anos de domínio da Babilônia. O rei Jeoaquim corta e queima o rolo das profecias, e Deus manda escrever tudo de novo." },
  daniel: {
    story: "Em 605 a.C., Daniel e os amigos são levados para a Babilônia. Eles não se curvam, nem diante da fornalha, e o rei mais poderoso do mundo aprende quem governa.",
    doubt: "A leitura conservadora põe o livro no século 6 a.C., com Daniel como autor. Muitos estudiosos o datam de cerca de 165 a.C., porque descreve em detalhe os reinos que vieram depois.",
    skeptic: "Daniel 1.1 fala do terceiro ano de Jeoaquim, e Jeremias 25.1 diz que o primeiro ano de Nabucodonosor foi o quarto de Jeoaquim. Há quem veja um erro de data. Outros respondem que Babilônia e Judá contavam os anos de reinado de modos diferentes.",
  },
  levados: { story: "Joaquim, também chamado Jeconias, é filho do rei Jeoaquim. Em 597 a.C., ele e dez mil pessoas são levados, e Zedequias fica no trono. Jeremias escreve aos exilados: façam casas e orem pela cidade." },
  ezequiel: { story: "Na Babilônia, o sacerdote Ezequiel vê a glória de Deus sobre rodas. Com gestos e parábolas, mostra que Jerusalém vai cair, e vê a glória sair do templo." },
  cerco: { story: "Com a cidade cercada, Jeremias é preso e compra um campo, sinal de que Deus trará o povo de volta. Ele anuncia a nova aliança: lei no coração e pecados perdoados (Jr 31.31-34). Jesus a sela com o seu sangue (Lc 22.20)." },
  "ez-nacoes": {
    story: "As nações que se alegraram com a queda de Judá também serão julgadas, de Tiro ao Egito.",
    doubt: "Ezequiel põe data em quase tudo. Os capítulos 29 a 31 têm mensagens de pouco antes da queda, e Ez 29.17 é de uns 16 anos depois dela. Como os capítulos ficam inteiros, eles entram juntos aqui.",
  },
  "queda-juda": {
    story: "O muro cede, o templo é queimado, e o povo vai para o exílio. Parece o fim da promessa, mas 2 Reis termina com um filho de Davi vivo, comendo à mesa do rei.",
    doubt: "A queda é datada de 586 ou de 587 a.C., conforme a contagem do ano.",
  },
  lamentos: {
    story: "Cinco poemas choram a cidade destruída. No meio deles: as misericórdias do Senhor se renovam a cada manhã (Lm 3).",
    doubt: "O livro de Lamentações não diz quem o escreveu. A tradição aponta Jeremias. O Salmo 89 é de Etã, do tempo de Salomão, mas lamenta a queda do rei, e por isso entra aqui.",
  },
  obadias: {
    story: "O menor livro do Antigo Testamento. Edom, povo irmão, ajudou a saquear Jerusalém, e vai responder por isso.",
    doubt: "Há duas posições: depois da queda de 586 a.C., como aqui, ou uns 250 anos antes, no reinado de Jeorão, como em alguns planos cronológicos.",
  },
  egito: { story: "O governador é assassinado, e o resto do povo foge para o Egito, contra a palavra de Deus. Jeremias é levado junto e continua pregando." },
  pastor: {
    story: "Depois da queda, a mensagem muda: Deus mesmo será o pastor, dará um coração novo e fará viver um vale de ossos secos. No fim, um templo de onde sai um rio.",
    doubt: "O templo de 40 a 48 nunca foi construído assim. Uns esperam um templo futuro, e outros, como muitos reformados, leem uma figura da presença de Deus com o seu povo, que termina em Apocalipse 21 e 22.",
  },
  baruc: {
    story: "Uma oração de arrependimento e palavras de consolo, ligadas ao secretário de Jeremias.",
    doubt: "Está nas Bíblias católicas e não faz parte do cânon protestante. Costuma ser datado de séculos depois de Baruc.",
  },
  rios: {
    story: "Como cantar ao Senhor em terra estranha? São salmos de saudade, de perguntas e de espera.",
    doubt: "Só o Salmo 137 fala claramente do exílio. Os outros combinam com ele pelo tema, e podem ser de outra derrota.",
  },
  imperios: {
    story: "Daniel vê quatro impérios passarem e um Filho do Homem receber um reino sem fim: Jesus diz que é ele (Mc 14.62). A Babilônia cai em uma noite, em 539 a.C., e Daniel sai vivo da cova dos leões.",
    doubt: "Os capítulos 7 e 8 são de antes do 5, pelas datas do livro. Dario, o medo, pode ser Ciro ou um governador dele. As setenta semanas (Dn 9): muitos reformados as veem cumpridas na primeira vinda de Cristo, e outros cristãos deixam a última para o futuro.",
  },
  volta: {
    story: "Em 538 a.C., Ciro deixa os judeus voltarem, como Isaías disse. Eles refazem o altar e lançam a base do templo, entre choro e gritos de alegria.",
    doubt: "Os salmos 85, 107 e 126 falam de uma volta, sem dizer qual. O retorno da Babilônia é a leitura mais comum.",
  },
  "visao-final": {
    story: "Já velho, Daniel vê as guerras dos reis que virão e ouve sobre a ressurreição: muitos dos que dormem no pó acordarão.",
    skeptic: "Daniel 11 segue de perto as guerras gregas até a profanação do templo (11.31), em 167 a.C. Muitos historiadores concluem que o livro foi escrito nesses anos. Outros veem profecia, e leem o fim do capítulo (11.36-45) como um rei ainda futuro.",
  },
  "segundo-templo": {
    story: "A obra para por uns dezesseis anos. Ageu e Zacarias animam o povo, e o templo fica pronto por volta de 515 a.C. Os salmos de 113 a 118 eram cantados na Páscoa, e provavelmente foram o hino da última ceia (Mt 26.30).",
    doubt: "Os salmos deste trecho não têm data. Ficam aqui porque eram cantados nas festas do templo. O capítulo 4 de Esdras também cita oposições de reis posteriores.",
  },
  "rei-humilde": {
    story: "Um rei que vem montado em um jumentinho, trinta moedas de prata, o pastor ferido. Os Evangelhos citam muito estes capítulos.",
    doubt: "O estilo muda a partir do capítulo 9, e estes capítulos não têm data. Uns pensam em outro autor. A leitura conservadora entende que é Zacarias, já mais velho.",
  },
  ester: {
    story: "Uma jovem judia vira rainha da Pérsia e arrisca a vida para salvar o povo. O nome de Deus não aparece, mas a mão dele está em cada coincidência.",
    doubt: "Assuero costuma ser identificado como Xerxes I, o que põe a história por volta de 480 a.C., entre os capítulos 6 e 7 de Esdras.",
    skeptic: "Ester 2.5-6 pode pôr Mordecai entre os exilados de 597 a.C., mais de cem anos antes de Xerxes. Por pontos assim, muitos historiadores leem o livro como conto com fundo persa real. Outros entendem que o exilado era Quis, bisavô dele.",
  },
  esdras: {
    story: "Cerca de 458 a.C., Esdras chega com a Lei e chama o povo de volta à aliança. O Salmo 119, o maior da Bíblia, é um canto de amor à Palavra.",
    doubt: "O Salmo 119 não diz o autor nem a época. Há quem pense em Davi, em Daniel ou em Esdras. Alguns estudiosos também põem Esdras depois de Neemias.",
  },
  neemias: {
    story: "O copeiro do rei pede licença para reconstruir Jerusalém. Com oração, plano e vigia, os muros ficam prontos em 52 dias.",
    doubt: "Os salmos de 120 a 134 eram cantados por quem subia a Jerusalém nas festas. Foram reunidos provavelmente depois do exílio, mas alguns são de Davi e de Salomão.",
  },
  renovacao: { story: "Esdras lê a Lei, o povo chora, e ele diz: a alegria do Senhor é a força de vocês. Os muros são dedicados com música." },
  malaquias: {
    story: "O culto esfriou, e Deus pergunta pelo coração. O Antigo Testamento termina esperando: virá um mensageiro para preparar o caminho.",
    doubt: "Não há data no livro. Os problemas são os mesmos do tempo de Neemias, por isso cerca de 430 a.C.",
  },
  siraque: {
    story: "Conselhos de um mestre de Jerusalém, parecidos com Provérbios.",
    doubt: "Está nas Bíblias católicas e não faz parte do cânon protestante. Foi escrito por volta de 180 a.C.",
  },
  macabeus: {
    story: "Um rei grego profana o templo, e a família dos macabeus se levanta. O templo é purificado em 164 a.C., origem da festa da Dedicação (Jo 10.22).",
    doubt: "Estão nas Bíblias católicas e não fazem parte do cânon protestante. Mesmo assim, os protestantes os usam como fonte de história, principalmente o primeiro.",
  },
  sabedoria: {
    story: "Um elogio à sabedoria, escrito para judeus que viviam entre gregos.",
    doubt: "Está nas Bíblias católicas e não faz parte do cânon protestante. Leva o nome de Salomão, mas foi escrito em grego, provavelmente no século 1 a.C.",
  },
  natal: {
    story: "Uns 400 anos depois de Malaquias, Roma manda, e Herodes é rei na Judeia. Maria, virgem, engravida pelo Espírito Santo. Em Belém nasce Jesus, filho de Davi e Deus conosco, que salvará o seu povo dos pecados (Mt 1.21-23).",
    doubt: "Jesus nasceu antes da morte de Herodes, que costuma ser datada de 4 a.C. Por isso, cerca de 6 a 4 a.C.: o calendário foi calculado errado séculos depois.",
    skeptic: "Em Lucas, a família já mora em Nazaré e volta para lá depois de ir ao templo. Em Mateus, foge de Belém para o Egito e só então vai a Nazaré. Muitos estudiosos veem duas tradições separadas. Outros as encaixam numa só sequência.",
  },
  batismo: {
    story: "João Batista chama ao arrependimento e batiza Jesus. O Pai fala, o Espírito desce, e no deserto Jesus vence onde Adão e Israel caíram.",
    skeptic: "Nenhum dos quatro Evangelhos diz no texto o nome do autor: os nomes vêm da tradição da igreja antiga. Lucas conta que usou relatos anteriores (Lc 1.1-3). Para a maioria dos estudiosos, Marcos veio primeiro, e Mateus e Lucas o usaram.",
  },
  sinais: {
    story: "Voltamos um pouco: João Batista ainda não tinha sido preso (Jo 3.24), embora Mateus e Lucas já tenham contado. Água vira vinho em Caná, Nicodemos ouve que é preciso nascer de novo, e uma samaritana encontra a água viva.",
    doubt: "João conta uma limpeza do templo aqui, no começo, e os outros três, na última semana. Podem ter sido duas, ou João pôs a cena antes por causa do tema.",
  },
  galileia: {
    story: "O Reino de Deus chegou. Jesus chama pescadores e um cobrador de impostos, cura, perdoa pecados e se diz Senhor do sábado.",
    doubt: "Os quatro Evangelhos não seguem a mesma ordem: às vezes juntam por assunto. Como os capítulos ficam inteiros, a sequência daqui até a cruz é aproximada.",
  },
  sermao: {
    story: "Bem-aventurados os pobres em espírito. Jesus mostra a Lei até o coração, ensina a orar o Pai Nosso e termina com a casa sobre a rocha.",
    doubt: "Lucas 6 traz um sermão parecido. Pode ser o mesmo, resumido, ou outro com o mesmo ensino.",
  },
  autoridade: { story: "Um centurião crê, uma viúva recebe o filho de volta, e uma mulher é perdoada. João Batista manda perguntar da prisão: és tu? E a oposição cresce." },
  parabolas: { story: "O semeador, o joio, o grão de mostarda, o tesouro. Depois, a tempestade obedece, e uma menina se levanta da morte." },
  doze: {
    story: "Os doze são enviados. Com cinco pães, Jesus alimenta uma multidão, anda sobre o mar e diz: eu sou o pão da vida.",
    doubt: "A multiplicação dos pães, além da ressurreição, é o milagre que está nos quatro Evangelhos. João diz que era perto da Páscoa, o que ajuda a contar os anos do ministério.",
  },
  quem: { story: "Pedro responde: tu és o Cristo. A partir daí, Jesus fala da cruz. No monte, a glória dele aparece diante de três discípulos." },
  festas: { story: "Luz do mundo, bom pastor: nas festas de Jerusalém, Jesus diz quem é, e alguns pegam pedras. Um cego de nascença passa a ver." },
  caminho: {
    story: "O bom samaritano, o filho pródigo, o rico e Lázaro: boa parte do que só Lucas conta está nesta viagem.",
    doubt: "Lucas dá poucas pistas de lugar e de tempo aqui. A viagem pode reunir ensinos de momentos diferentes.",
  },
  lazaro: { story: "Eu sou a ressurreição e a vida. Lázaro sai do túmulo, e os líderes decidem matar Jesus. Em Jericó, a salvação entra na casa de Zaqueu." },
  ramos: { story: "A entrada que Lucas 19 já contou, agora pelos outros três: montado em um jumentinho, Jesus chega como rei. Ele limpa o templo, responde às armadilhas dos líderes e lamenta por Jerusalém (Mt 23.37)." },
  oliveiras: {
    story: "Os discípulos admiram o templo, e Jesus diz que não ficará pedra sobre pedra. Ele manda vigiar: ninguém sabe o dia nem a hora.",
    doubt: "O templo caiu em 70 d.C. Os cristãos discordam sobre quanto do sermão fala disso e quanto fala da volta de Cristo.",
  },
  ceia: {
    story: "Mateus, Marcos e Lucas contam a noite toda: a ceia, o jardim, a prisão e Pedro negando Jesus. Depois, João 13 volta à mesa: Jesus lava os pés dos discípulos, promete o Espírito e ora por eles e por nós.",
    doubt: "Mateus, Marcos e Lucas mostram a ceia como a da Páscoa. João parece pôr a Páscoa no dia seguinte, e há várias explicações para isso.",
  },
  cruz: {
    story: "Inocente, Jesus é condenado e morre no lugar de pecadores. Ele diz: está consumado, e entrega o espírito. O véu do templo se rasga de alto a baixo: por ele, o caminho até Deus está aberto (Hb 10.19-20).",
    doubt: "As duas datas mais defendidas são abril de 30 e abril de 33 d.C.",
  },
  ressurreicao: {
    story: "No primeiro dia da semana, o túmulo está vazio. Jesus aparece a Maria, aos discípulos e a Tomé, come com eles e os envia a todas as nações.",
    doubt: "Os manuscritos mais antigos de Marcos terminam em 16.8. Muitas Bíblias trazem o trecho de 9 a 20 entre colchetes ou com uma nota.",
  },
  pentecostes: { story: "Jesus sobe ao céu, e o Espírito vem. Pedro prega, três mil creem, e a igreja reparte o que tem. Estêvão é o primeiro a morrer por Cristo." },
  samaritanos: {
    story: "A perseguição espalha a boa notícia. Saulo encontra Jesus na estrada de Damasco, e Pedro aprende na casa de Cornélio que Deus recebe gente de todas as nações.",
    doubt: "A conversão de Paulo é posta entre 31 e 37 d.C., conforme a data da cruz e as contas de Gálatas 1 e 2.",
  },
  tiago: {
    story: "Não é o Tiago morto em Atos 12, que era irmão de João. Este costuma ser visto como o irmão de Jesus, líder em Jerusalém. Ele escreve a crentes espalhados: a fé de verdade aparece na prova, na língua e no cuidado com o pobre.",
    doubt: "Tiago 2.24 parece contradizer Gálatas 2.16. A leitura protestante mais comum: Paulo fala de como Deus nos aceita, só pela fé; Tiago, de como a fé verdadeira aparece, nas obras. Muitos datam a carta de 45 a 49 d.C., e outros a põem mais tarde.",
  },
  viagem1: {
    story: "Paulo e Barnabé levam o evangelho a Chipre e à Galácia. Quando alguém exige a circuncisão, Paulo escreve: a pessoa é justificada pela fé em Cristo.",
    doubt: "Gálatas pode ser de 48 ou 49 d.C., antes do concílio, como aqui, ou de alguns anos depois. Depende de quais cidades Paulo chama de Galácia.",
  },
  viagem2: {
    story: "O concílio de Jerusalém confirma: a salvação é pela graça. Paulo chega à Europa, e de Corinto escreve aos tessalonicenses sobre a volta de Cristo.",
    doubt: "Uma inscrição em Delfos data o governador Gálio (At 18.12) de cerca de 51 d.C. É ela que ajuda a acertar as datas de Paulo.",
    skeptic: "Muitos estudiosos acham que Gálatas 2.1-10 conta esta mesma reunião de Atos 15, vista por Paulo. Outros a ligam à visita de Atos 11.30, anterior. As duas narrativas têm diferenças: Gálatas não cita a carta com as regras de Atos 15.",
  },
  efeso: {
    story: "Em Éfeso por quase três anos, Paulo escreve a uma igreja dividida: o amor é o maior. Depois, abre o coração: o poder de Deus se aperfeiçoa na fraqueza.",
    skeptic: "Paulo cita uma carta anterior a 1 Coríntios (1Co 5.9) e outra escrita com lágrimas (2Co 2.4). O tom muda tanto em 2 Coríntios 10 que muitos estudiosos veem ali outra carta, juntada depois. Outros pensam que ele recebeu notícias novas.",
  },
  romanos: { story: "De Corinto, por volta de 57 d.C., Paulo explica o evangelho do começo ao fim: todos pecaram, e Deus justifica de graça quem crê. Foi lendo Romanos que Lutero entendeu a justiça de Deus." },
  preso: { story: "Paulo se despede dos presbíteros de Éfeso e sobe a Jerusalém sabendo que será preso. Diante da multidão, conta como Jesus o encontrou." },
  roma: { story: "Dois anos preso em Cesareia, um naufrágio em Malta, e enfim Roma. Atos termina com Paulo ensinando sem impedimento." },
  prisao: {
    story: "Preso, Paulo escreve sobre a grandeza de Cristo, a igreja como corpo dele e a alegria em qualquer situação. A Filemom, pede que receba Onésimo, o escravo que tinha saído de casa, não mais como escravo, mas como irmão.",
    doubt: "A posição mais comum é Roma, de 60 a 62 d.C. Outros pensam em Cesareia ou em Éfeso. Alguns estudiosos duvidam que Efésios e Colossenses sejam de Paulo, embora as duas cartas digam que são.",
  },
  pastorais: {
    story: "Como cuidar da igreja: sã doutrina, bons líderes, vida coerente.",
    doubt: "As viagens citadas não cabem em Atos. A explicação tradicional é que Paulo foi solto e viajou de novo, entre 62 e 65 d.C. Muitos estudiosos atribuem as cartas a um discípulo dele.",
  },
  pedro1: {
    story: "A igrejas espalhadas e maltratadas, Pedro lembra a esperança viva: Cristo sofreu primeiro, e vocês são povo de Deus.",
    skeptic: "A carta tem grego apurado, e Atos 4.13 diz que Pedro era homem sem instrução. Alguns estudiosos pensam que um discípulo a escreveu em nome dele. Outros notam que ele contou com a ajuda de Silvano (1Pe 5.12). Babilônia deve ser Roma.",
  },
  hebreus: {
    story: "Jesus é maior que os anjos, que Moisés e que os sacerdotes. O sacrifício dele foi uma vez para sempre. Por isso, corram olhando para ele.",
    doubt: "Ninguém sabe quem escreveu. Já se pensou em Paulo, Barnabé, Apolo e Lucas. Como fala dos sacrifícios sem citar o fim do templo, muitos o datam de antes de 70 d.C.",
  },
  despedidas: {
    story: "Combati o bom combate, escreve Paulo perto da morte. Pedro também se despede, e Judas pede que se lute pela fé.",
    doubt: "A tradição põe a morte de Paulo e de Pedro em Roma, entre 64 e 68 d.C. Muitos estudiosos duvidam que 2 Pedro seja dele, mas a carta leva o seu nome e diz que ele viu a glória de Jesus no monte (2Pe 1.1, 16-18). Ela e Judas se parecem, e não se sabe qual veio antes.",
  },
  "cartas-joao": {
    story: "Deus é luz, e Deus é amor: ele nos amou primeiro e enviou o Filho para pagar pelos nossos pecados (1Jo 4.10). Quem crê confessa o pecado, anda na verdade, ama o irmão e pode ter certeza da vida eterna (1Jo 5.13).",
    doubt: "A data mais aceita é entre 85 e 95 d.C., em Éfeso. A segunda e a terceira cartas são de alguém que se chama só de presbítero, e a tradição entende que é João.",
  },
  apocalipse: {
    story: "Exilado em Patmos, João vê o Cordeiro que venceu. Os impérios caem, a morte morre, e Deus mora com o seu povo: faço novas todas as coisas.",
    doubt: "A data mais aceita é cerca de 95 d.C. Alguns defendem antes de 70. Também há leituras diferentes do milênio, e entre os reformados são comuns a amilenista, a pós-milenista e a pré-milenista histórica.",
    skeptic: "O autor se chama só João, servo e irmão (Ap 1.1, 9), e não apóstolo. Como o grego é bem diferente do quarto Evangelho, muitos estudiosos pensam em outro João, profeta conhecido das igrejas da Ásia. A tradição antiga aponta o apóstolo.",
  },
};
