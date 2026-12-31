// O que acontece em cada momento da linha do tempo, e o que se discute sobre a época dele.
// A leitura é conservadora, próxima da tradição batista reformada, e diz quando outros estudiosos pensam diferente.
// As datas são aproximadas e seguem a cronologia que põe o êxodo em 1446 a.C. Só o servidor usa este arquivo.

export type Story = { story: string; /** O que se discute sobre a data, o autor ou a ordem. */ doubt?: string };

export const STORIES: Record<string, Story> = {
  criacao: {
    story: "Deus cria tudo por sua palavra e faz o homem e a mulher à sua imagem. Eles desobedecem, o pecado entra no mundo, e Deus promete um descendente que vencerá a serpente (Gn 3.15).",
    doubt: "O texto não dá data. Quem soma as genealogias chega a uns 4000 a.C., e outros cristãos entendem que elas pulam gerações ou que os dias não têm 24 horas.",
  },
  diluvio: {
    story: "O pecado cresce, de Caim até a violência do tempo de Noé. Deus julga com o dilúvio, salva Noé e a família na arca e faz uma aliança com toda a criação.",
    doubt: "A data e a extensão do dilúvio são discutidas. A leitura mais tradicional entende que ele cobriu a terra toda.",
  },
  babel: { story: "Os descendentes de Noé se espalham. Em Babel, tentam fazer um nome para si, e Deus confunde as línguas. A lista de Sem leva até Abrão." },
  jo: {
    story: "Um homem justo perde tudo sem saber por quê. Os amigos o acusam, ele discute com Deus, e a resposta é quem Deus é, e não uma explicação.",
    doubt: "O livro não diz a época. Jó oferece sacrifícios pela família e conta a riqueza em animais, como os patriarcas, por isso entra aqui. A escrita pode ser bem mais tarde, e ninguém sabe quem foi o autor.",
  },
  abraao: {
    story: "Deus chama Abrão e promete terra, descendência e bênção para todas as famílias da terra. Ele crê, e isso lhe é contado como justiça (Gn 15.6). Isaque nasce quando já parecia impossível.",
    doubt: "Pela cronologia do êxodo em 1446 a.C., Abraão nasceu por volta de 2166 a.C. Quem prefere um êxodo mais tarde o põe um ou dois séculos depois.",
  },
  jaco: { story: "A promessa passa a Isaque e a Jacó, que engana o irmão, foge e luta com Deus. Ele recebe o nome de Israel, e dos doze filhos vêm as doze tribos." },
  jose: {
    story: "Vendido pelos irmãos, José chega a governador do Egito e salva a família da fome. O que eles planejaram para o mal, Deus usou para o bem (Gn 50.20).",
    doubt: "O texto não diz o nome do faraó. Uns ligam José à 12ª dinastia egípcia, e outros, ao tempo dos hicsos.",
  },
  moises: { story: "Séculos depois, Israel é escravo no Egito. Moisés é salvo das águas, foge para Midiã e, na sarça ardente, ouve o nome de Deus: Eu Sou." },
  pascoa: {
    story: "Dez pragas derrubam o orgulho do Egito. Na noite da Páscoa, o sangue do cordeiro livra os primogênitos, e o povo atravessa o mar a pé enxuto.",
    doubt: "É a data mais discutida do Antigo Testamento. 1 Reis 6.1 leva a cerca de 1446 a.C. Muitos arqueólogos preferem uns 1260 a.C., por causa da cidade de Ramessés (Êx 1.11).",
  },
  sinai: {
    story: "No deserto, Deus dá maná e água. No Sinai, faz aliança com Israel e entrega os Dez Mandamentos: primeiro ele salva, depois ensina como viver.",
    doubt: "Não há certeza de qual montanha é o Sinai. A tradição aponta Jebel Musa, no sul da península.",
  },
  tabernaculo: { story: "Enquanto Moisés recebe o projeto do tabernáculo, o povo adora um bezerro de ouro. Moisés intercede, Deus renova a aliança, e a sua glória enche a tenda." },
  levitico: { story: "Como um povo pecador vive perto de um Deus santo? Com sacrifícios, sacerdotes e o Dia da Expiação, que o livro de Hebreus explica à luz de Cristo." },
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
  },
  tribos: { story: "A terra é dividida entre as tribos. No fim da vida, Josué desafia o povo: escolham hoje a quem vão servir. Eu e a minha casa serviremos ao Senhor." },
  debora: {
    story: "Começa um ciclo que se repete: o povo se afasta, é oprimido, clama, e Deus levanta um libertador. Débora julga Israel, e Gideão vence com trezentos homens.",
    doubt: "Somados, os anos do livro passam do tempo que havia. O mais provável é que vários juízes tenham atuado ao mesmo tempo, em regiões diferentes.",
  },
  sansao: { story: "Os libertadores são cada vez mais falhos: Jefté faz um voto impensado, e Sansão desperdiça a força que recebeu. Mesmo assim, Deus age por meio deles." },
  semrei: {
    story: "Idolatria, violência e uma guerra entre irmãos. O livro termina explicando: não havia rei em Israel, e cada um fazia o que achava certo.",
    doubt: "Estas histórias estão no fim do livro, mas parecem ter acontecido no começo da época dos juízes: Fineias, neto de Arão, ainda era sacerdote (Jz 20.28).",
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
  golias: { story: "Deus olha o coração e escolhe o caçula de Jessé. Davi vence Golias em nome do Senhor, e o ciúme de Saul começa. O Salmo 59 fala da noite em que cercaram a casa dele." },
  fuga: {
    story: "Davi foge de cidade em cidade e se esconde em cavernas. Os salmos deste trecho nasceram ali: medo, traição e confiança em Deus.",
    doubt: "Os títulos dos salmos 34, 52, 54, 56, 59, 63 e 142 dizem o episódio. Eles são muito antigos, e aqui valem como guia. O 63 também pode ser da fuga de Absalão.",
  },
  poupa: {
    story: "Duas vezes Davi tem Saul nas mãos e não toca no ungido do Senhor. Abigail impede que ele se vingue de Nabal.",
    doubt: "Os salmos 13, 17, 31, 35 e 64 são de Davi, mas não dizem quando. Ficam aqui porque falam de perseguição.",
  },
  gilboa: { story: "Sem resposta de Deus, Saul procura uma médium. No dia seguinte, ele e os filhos morrem no monte Gilboa, lutando contra os filisteus." },
  hebrom: { story: "Davi chora por Saul e Jônatas e se torna rei de Judá. Por alguns anos há guerra entre a casa dele e a de Saul." },
  genealogias: {
    story: "Crônicas conta a história de novo, a partir de Adão, para quem voltou do exílio. Os nomes mostram que Deus não perdeu a sua família de vista.",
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
    story: "O pecado traz dor para dentro de casa. Absalão toma o trono, e Davi foge chorando. O Salmo 3 é dessa fuga.",
    doubt: "Só o Salmo 3 cita Absalão no título. Os outros são ligados a este momento por falarem de traição e de inimigos.",
  },
  retorno: { story: "Absalão morre, e a vitória vira luto. Davi volta a Jerusalém, enfrenta outra revolta e um tempo de fome." },
  canticos: {
    story: "O Salmo 18 é quase igual a 2 Samuel 22, o cântico de Davi por ter sido livrado de todos os inimigos. Junto dele vêm outros salmos de Davi, como o 23.",
    doubt: "Estes salmos são de Davi, mas não dizem a época. Podem ser de vários momentos da vida dele, e aqui ficam reunidos no fim.",
  },
  eira: { story: "Davi conta o povo por orgulho, e vem uma praga. Ela para na eira de Araúna, e ele compra o lugar onde o templo será construído." },
  cantores: {
    story: "Davi separa os levitas para o templo e escolhe os músicos: Asafe, Hemã e Jedutum. Os salmos aqui levam o nome de Asafe, de Hemã e dos filhos de Corá.",
    doubt: "Asafe viveu no tempo de Davi, mas o nome também valia para o grupo de cantores que veio depois. Alguns destes salmos podem ser de séculos mais tarde.",
  },
  ultimas: { story: "Davi entrega a Salomão a planta do templo, o povo oferta com alegria, e ele ora: tudo vem de ti, e do que é teu te damos." },
  pedido: { story: "Salomão assume o trono e, podendo pedir qualquer coisa, pede sabedoria. Deus dá também riqueza e honra, e o reino vive em paz." },
  cantares: {
    story: "Um poema sobre o amor entre um homem e uma mulher, como dom de Deus. O Salmo 45 canta o casamento do rei.",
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
  eliseu: { story: "Elias sobe ao céu, e Eliseu continua. Uma viúva é socorrida, Naamã é curado, um menino volta a viver: Deus cuida também de quem é de fora." },
  joas: { story: "Jeú acaba com a família de Acabe. Em Judá, Atalia tenta matar todos os herdeiros de Davi, mas um bebê, Joás, é escondido no templo. A promessa continua." },
  joel: {
    story: "Uma praga de gafanhotos vira aviso do dia do Senhor. Deus chama a rasgar o coração, e não a roupa, e promete derramar o seu Espírito, o que Pedro vê se cumprir em Pentecostes (At 2).",
    doubt: "Joel não cita nenhum rei. A posição tradicional é esta, na infância de Joás, por volta de 830 a.C. Muitos estudiosos o põem depois do exílio.",
  },
  jonas: {
    story: "Jonas foge de pregar a Nínive, capital dos assírios. Deus o traz de volta, a cidade se arrepende, e o profeta se irrita com tanta misericórdia.",
    doubt: "Jonas é citado em 2 Reis 14.25, no reinado de Jeroboão II. Alguns leem o livro como parábola, mas Jesus fala dele como fato (Mt 12.40).",
  },
  amos: { story: "Um criador de ovelhas do sul vai pregar no norte, rico e injusto. Deus não quer festa sem justiça: que ela corra como um rio." },
  uzias: {
    story: "No ano em que morre o rei Uzias, Isaías vê o Senhor no trono, santo, santo, santo. Purificado, ele responde: envia-me a mim.",
    doubt: "O chamado está no capítulo 6. Não se sabe se os capítulos de 1 a 5 são de antes ou se servem de abertura para o livro.",
  },
  oseias: { story: "Oseias ama uma mulher infiel, e o casamento vira retrato de Deus e Israel. O povo trai, e Deus promete curar e amar de graça." },
  acaz: { story: "Com medo da guerra, Acaz confia na Assíria e não em Deus. Isaías anuncia um menino, Emanuel, e um rei da família de Davi com o Espírito do Senhor (Is 7, 9 e 11)." },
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
    story: "Em 701 a.C., o exército de Senaqueribe cerca Jerusalém. Ezequias leva a carta de ameaça ao templo e ora, e Deus livra a cidade em uma noite.",
    doubt: "O próprio Senaqueribe escreveu que prendeu Ezequias como um pássaro na gaiola, mas não que tomou a cidade. A ligação dos salmos 46, 48 e 76 com o episódio é tradicional, e eles não dizem a data.",
  },
  visita: {
    story: "Ezequias adoece, ora e ganha mais quinze anos. Depois mostra os tesouros a visitantes da Babilônia, e Isaías avisa que um dia tudo irá para lá.",
    doubt: "Pelas contas, a doença e a visita foram antes do cerco dos assírios. A Bíblia conta depois, e aqui segue a ordem do texto.",
  },
  consolo: {
    story: "Consolem o meu povo. Deus promete trazer os exilados de volta, cita Ciro pelo nome e fala do Servo que leva o pecado de muitos (Is 53), que o Novo Testamento reconhece em Jesus.",
    doubt: "A leitura conservadora entende que Isaías escreveu o livro todo, por volta de 700 a.C., anunciando o futuro, e o Novo Testamento cita as duas partes como dele. Muitos estudiosos atribuem de 40 em diante a outro profeta, no exílio.",
  },
  "novos-ceus": { story: "Um convite a todos os povos, um chamado à justiça de verdade e a promessa de novos céus e nova terra. Jesus lê o capítulo 61 em Nazaré e diz: hoje se cumpriu (Lc 4)." },
  manasses: { story: "Manassés é o pior dos reis de Judá: enche o templo de ídolos. Preso pelos assírios, ele se humilha, e Deus o ouve. O estrago no povo, porém, fica." },
  judite: {
    story: "Uma viúva corajosa salva a sua cidade de um general inimigo.",
    doubt: "Está nas Bíblias católicas e não faz parte do cânon protestante. A história mistura épocas diferentes, e muitos estudiosos, inclusive católicos, a leem como narrativa de ensino, escrita por volta de 100 a.C.",
  },
  naum: {
    story: "Cem anos depois de Jonas, Nínive voltou à crueldade. Naum anuncia o fim dela, que chega em 612 a.C.",
    doubt: "O livro fala da queda de Tebas, em 663 a.C., como passado. Então ele é de entre 663 e 612 a.C.",
  },
  josias: { story: "Na reforma do templo, acham o livro da Lei. Josias rasga as roupas, renova a aliança e limpa a terra de ídolos. Sofonias e o jovem Jeremias pregam nesses anos." },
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
  },
  levados: { story: "Em 597 a.C., o rei Joaquim e dez mil pessoas são levados. Jeremias escreve aos exilados: façam casas, orem pela cidade, eu sei os planos que tenho para vocês." },
  ezequiel: { story: "Na Babilônia, o sacerdote Ezequiel vê a glória de Deus sobre rodas. Com gestos e parábolas, mostra que Jerusalém vai cair, e vê a glória sair do templo." },
  cerco: { story: "Com a cidade cercada, Jeremias é preso como traidor. Nesses dias, ele compra um campo e anuncia a nova aliança, com a lei escrita no coração (Jr 31.31)." },
  "ez-nacoes": {
    story: "As nações que se alegraram com a queda de Judá também serão julgadas, de Tiro ao Egito.",
    doubt: "Ezequiel põe data em quase tudo. Aqui os capítulos ficam juntos, mas algumas mensagens ao Egito são de anos mais tarde.",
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
  baruc: { story: "Uma oração de arrependimento e palavras de consolo, ligadas ao secretário de Jeremias.", doubt: "Está nas Bíblias católicas e não faz parte do cânon protestante. Costuma ser datado de séculos depois de Baruc." },
  rios: {
    story: "Como cantar ao Senhor em terra estranha? São salmos de saudade, de perguntas e de espera.",
    doubt: "Só o Salmo 137 fala claramente do exílio. Os outros combinam com ele pelo tema, e podem ser de outra derrota.",
  },
  imperios: {
    story: "Daniel vê quatro impérios passarem e um Filho do Homem receber um reino sem fim. A Babilônia cai em uma noite, em 539 a.C., e ele sai vivo da cova dos leões.",
    doubt: "Os capítulos 7 e 8 são de antes do 5, pelas datas que o próprio livro dá. Quem foi Dario, o medo, é discutido: pode ser outro nome de Ciro ou o governador que ele nomeou.",
  },
  volta: {
    story: "Em 538 a.C., Ciro deixa os judeus voltarem, como Isaías disse. Eles refazem o altar e lançam a base do templo, entre choro e gritos de alegria.",
    doubt: "Os salmos 85, 107 e 126 falam de uma volta, sem dizer qual. O retorno da Babilônia é a leitura mais comum.",
  },
  "visao-final": { story: "Já velho, Daniel vê as guerras dos reis que virão e ouve sobre a ressurreição: muitos dos que dormem no pó acordarão." },
  "segundo-templo": {
    story: "A obra para por quase vinte anos. Ageu e Zacarias animam o povo, e o templo fica pronto em 516 a.C. Os salmos de 113 a 118 eram cantados na Páscoa, e provavelmente foram o hino da última ceia (Mt 26.30).",
    doubt: "Os salmos deste trecho não têm data. Ficam aqui porque eram cantados nas festas do templo. O capítulo 4 de Esdras também cita oposições de reis posteriores.",
  },
  "rei-humilde": {
    story: "Um rei que vem montado em um jumentinho, trinta moedas de prata, o pastor ferido. Os Evangelhos citam muito estes capítulos.",
    doubt: "O estilo muda a partir do capítulo 9, e estes capítulos não têm data. Uns pensam em outro autor. A leitura conservadora entende que é Zacarias, já mais velho.",
  },
  ester: {
    story: "Uma jovem judia vira rainha da Pérsia e arrisca a vida para salvar o povo. O nome de Deus não aparece, mas a mão dele está em cada coincidência.",
    doubt: "Assuero costuma ser identificado como Xerxes I, o que põe a história por volta de 480 a.C., entre os capítulos 6 e 7 de Esdras.",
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
  siraque: { story: "Conselhos de um mestre de Jerusalém, parecidos com Provérbios.", doubt: "Está nas Bíblias católicas e não faz parte do cânon protestante. Foi escrito por volta de 180 a.C." },
  macabeus: {
    story: "Um rei grego profana o templo, e a família dos macabeus se levanta. O templo é purificado em 164 a.C., origem da festa da Dedicação (Jo 10.22).",
    doubt: "Estão nas Bíblias católicas e não fazem parte do cânon protestante. Mesmo assim, os protestantes os usam como fonte de história, principalmente o primeiro.",
  },
  sabedoria: { story: "Um elogio à sabedoria, escrito para judeus que viviam entre gregos.", doubt: "Está nas Bíblias católicas e não faz parte do cânon protestante. Leva o nome de Salomão, mas foi escrito em grego, provavelmente no século 1 a.C." },
  natal: {
    story: "Depois de séculos de espera, anjos falam a Zacarias, a Maria e a José. O filho de Davi nasce em Belém, e pastores e magos vão vê-lo.",
    doubt: "Jesus nasceu antes da morte de Herodes, que costuma ser datada de 4 a.C. Por isso, cerca de 6 a 4 a.C.: o calendário foi calculado errado séculos depois.",
  },
  batismo: { story: "João Batista chama ao arrependimento e batiza Jesus. O Pai fala, o Espírito desce, e no deserto Jesus vence onde Adão e Israel caíram." },
  sinais: {
    story: "Água vira vinho em Caná. Nicodemos ouve que é preciso nascer de novo, e uma samaritana encontra a água viva.",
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
  ramos: { story: "Montado em um jumentinho, Jesus entra como rei. Ele limpa o templo, responde às armadilhas e chora pela cidade." },
  oliveiras: {
    story: "Os discípulos admiram o templo, e Jesus diz que não ficará pedra sobre pedra. Ele manda vigiar: ninguém sabe o dia nem a hora.",
    doubt: "O templo caiu em 70 d.C. Os cristãos discordam sobre quanto do sermão fala disso e quanto fala da volta de Cristo.",
  },
  ceia: {
    story: "Jesus lava os pés dos discípulos, parte o pão como o seu corpo e promete o Espírito. Ora por eles e pelos que ainda vão crer. No jardim, aceita o cálice.",
    doubt: "Mateus, Marcos e Lucas mostram a ceia como a da Páscoa. João parece pôr a Páscoa no dia seguinte, e há várias explicações para isso.",
  },
  cruz: {
    story: "Inocente, Jesus é condenado, e morre no lugar de pecadores. O véu do templo se rasga, e ele diz: está consumado.",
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
    story: "Fé de verdade aparece: na prova, na língua, no cuidado com o pobre.",
    doubt: "O autor costuma ser identificado como o irmão de Jesus, morto por volta de 62 d.C. Muitos o consideram um dos primeiros livros do Novo Testamento, de 45 a 49 d.C., e outros o põem mais tarde.",
  },
  viagem1: {
    story: "Paulo e Barnabé levam o evangelho a Chipre e à Galácia. Quando alguém exige a circuncisão, Paulo escreve: a pessoa é justificada pela fé em Cristo.",
    doubt: "Gálatas pode ser de 48 ou 49 d.C., antes do concílio, como aqui, ou de alguns anos depois. Depende de quais cidades Paulo chama de Galácia.",
  },
  viagem2: {
    story: "O concílio de Jerusalém confirma: a salvação é pela graça. Paulo chega à Europa, e de Corinto escreve aos tessalonicenses sobre a volta de Cristo.",
    doubt: "Uma inscrição em Delfos data o governador Gálio (At 18.12) de cerca de 51 d.C. É ela que ajuda a acertar as datas de Paulo.",
  },
  efeso: { story: "Em Éfeso por quase três anos, Paulo escreve a uma igreja dividida: o amor é o maior. Depois, abre o coração: o poder de Deus se aperfeiçoa na fraqueza." },
  romanos: { story: "De Corinto, por volta de 57 d.C., Paulo explica o evangelho do começo ao fim: todos pecaram, e Deus justifica de graça quem crê. Foi lendo Romanos que Lutero entendeu a justiça de Deus." },
  preso: { story: "Paulo se despede dos presbíteros de Éfeso e sobe a Jerusalém sabendo que será preso. Diante da multidão, conta como Jesus o encontrou." },
  roma: { story: "Dois anos preso em Cesareia, um naufrágio em Malta, e enfim Roma. Atos termina com Paulo ensinando sem impedimento." },
  prisao: {
    story: "Preso, Paulo escreve sobre a grandeza de Cristo, a igreja como corpo dele e a alegria em qualquer situação. Filemom recebe de volta Onésimo, agora como irmão.",
    doubt: "A posição mais comum é Roma, de 60 a 62 d.C. Outros pensam em Cesareia ou em Éfeso. Alguns estudiosos duvidam que Efésios e Colossenses sejam de Paulo, embora as duas cartas digam que são.",
  },
  pastorais: {
    story: "Como cuidar da igreja: sã doutrina, bons líderes, vida coerente.",
    doubt: "As viagens citadas não cabem em Atos. A explicação tradicional é que Paulo foi solto e viajou de novo, entre 62 e 65 d.C. Muitos estudiosos atribuem as cartas a um discípulo dele.",
  },
  pedro1: { story: "A igrejas espalhadas e maltratadas, Pedro lembra a esperança viva: Cristo sofreu primeiro, e vocês são povo de Deus." },
  hebreus: {
    story: "Jesus é maior que os anjos, que Moisés e que os sacerdotes. O sacrifício dele foi uma vez para sempre. Por isso, corram olhando para ele.",
    doubt: "Ninguém sabe quem escreveu. Já se pensou em Paulo, Barnabé, Apolo e Lucas. Como fala dos sacrifícios sem citar o fim do templo, muitos o datam de antes de 70 d.C.",
  },
  despedidas: {
    story: "Combati o bom combate, escreve Paulo perto da morte. Pedro também se despede, e Judas pede que se lute pela fé.",
    doubt: "A tradição põe a morte de Paulo e de Pedro em Roma, entre 64 e 68 d.C. A autoria de 2 Pedro é a mais discutida do Novo Testamento. Ela e Judas se parecem muito, e não se sabe qual veio antes.",
  },
  "cartas-joao": {
    story: "Deus é luz, e Deus é amor. Quem é dele anda na verdade e ama o irmão.",
    doubt: "A data mais aceita é entre 85 e 95 d.C., em Éfeso. A segunda e a terceira cartas são de alguém que se chama só de presbítero, e a tradição entende que é João.",
  },
  apocalipse: {
    story: "Exilado em Patmos, João vê o Cordeiro que venceu. Os impérios caem, a morte morre, e Deus mora com o seu povo: faço novas todas as coisas.",
    doubt: "A data mais aceita é cerca de 95 d.C. Alguns defendem antes de 70. Também há leituras diferentes do milênio, e entre os reformados são comuns a amilenista, a pós-milenista e a pré-milenista histórica.",
  },
};
