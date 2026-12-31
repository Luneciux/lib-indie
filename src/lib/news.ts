export type News = { /** Dia em que foi ao ar. */ day: string; title: string; text: string; href?: string; /** Só para quem usa a leitura bíblica. */ bible?: boolean };

/** As novidades do app, mostradas em /novidades. A tela inicial conta as que a pessoa ainda não viu. Para contar uma nova, acrescente no começo da lista. A função também entra em features.ts. */
export const NEWS: News[] = [
  { day: "2026-12-31", title: "Medalha no nível, foguinho no ritmo", text: "O nível agora mora no perfil, em uma medalha que vai do bronze ao diamante. Toque nela para ver de onde vem o XP. No ritmo de leitura, a chama cresce com os dias seguidos.", href: "/perfil" },
  { day: "2026-12-31", title: "Qual você abriria primeiro?", text: "Oito duelos de capas, um toque em cada. O seu perfil de leitor ganhou nomes novos, a sua mistura de gostos e medidores que mudam a cada livro que você lê.", href: "/leitor?so=duelos" },
  { day: "2026-12-31", title: "Escolher por mim conhece você", text: "No plano de livros, a escolha automática olha o que você já leu, as suas notas e o seu perfil de leitor. Cada livro diz por que combina.", href: "/planos/novo?modo=livros" },
  { day: "2026-12-31", title: "Dezesseis tipos novos de badge", text: "Fênix para quem volta a ler, Malabarista para quem lê vários no mesmo dia, Fim da saga, Paladar exigente e mais. O que você já fez conta.", href: "/perfil#badges" },
  { day: "2026-12-31", title: "Passe o livro para o dono", text: "Um livro de outra pessoa está na sua estante? No menu dele, toque em Passar para outro dono. Ele vai para a estante dela e, se ainda está com você, fica como emprestado.", href: "/buscar" },
  { day: "2026-12-31", title: "Livro novo já chega ligado à Bíblia", text: "Colocou um livro na estante? Em cerca de um dia, a página dele diz com que parte da Bíblia ele se relaciona, se tiver relação. A pesquisa é feita na internet, só com o título e o autor.", href: "/", bible: true },
  { day: "2026-12-31", title: "Do livro para a Bíblia", text: "A página de cada livro da estante agora diz com que parte da Bíblia ele se relaciona. Um toque abre o capítulo no leitor.", href: "/", bible: true },
  { day: "2026-12-31", title: "Quero ler separa o que você já tem", text: "A lista agora mostra em partes o que você tem em casa, o que está com a família e o que você ainda não tem.", href: "/listas/quero-ler" },
  { day: "2026-12-31", title: "Descobrir livros que você não tem", text: "O livro que você lê citou outro? Procure pelo título, autor ou ISBN e guarde em Quero ler com um toque. Se nenhum catálogo tiver, escreva à mão.", href: "/descobrir" },
  { day: "2026-12-31", title: "NVI no leitor da Bíblia", text: "No leitor, toque no nome da tradução e escolha NVI. Ela vem com títulos, poesia em versos e notas, e precisa de internet. Sem sinal, abre a Bíblia Livre.", href: "/biblia/ler", bible: true },
  { day: "2026-12-31", title: "Em quanto tempo você lê um livro?", text: "Cronometre uma página, ou várias, com um toque em cada. O app calcula quantas horas o livro inteiro leva e em quantos dias você termina.", href: "/leitura/ritmo" },
  { day: "2026-12-31", title: "Árvore da família no celular", text: "Agora ela desce em uma coluna: a família, cada casa com a sua cor e quem mora nela, com o nome inteiro ao lado da foto.", href: "/familia" },
  { day: "2026-12-31", title: "Mais livros da estante na leitura bíblica", text: "O app agora reconhece livros que não dizem no título de que parte da Bíblia tratam, e mostra os que combinam com o capítulo que você está lendo.", href: "/biblia/ler", bible: true },
  { day: "2026-12-31", title: "O app agora é sem IA", text: "O áudio da avaliação continua, e a família ouve. Quiz, perguntas, resenha e capas ganharam um pedido pronto para você levar à IA que já usa e colar a resposta. O que já foi criado fica.", href: "/listas/ja-li?ver=avaliar" },
  { day: "2026-12-31", title: "Livro emprestado com cara nova", text: "A capa mostra a foto de quem levou, quantos dias faltam para voltar e uma linha com o tempo que já passou. Atrasou, fica vermelho.", href: "/emprestados" },
  { day: "2026-12-31", title: "Bíblia arrumada no computador", text: "Na tela grande, o seu progresso e a leitura de hoje ficam ao lado, e os livros viram cartões separados por grupo: A Lei, Profetas, Cartas de Paulo.", href: "/biblia", bible: true },
  { day: "2026-12-31", title: "O app sem internet", text: "Com o app instalado, a estante, os planos e os PDFs abrem sem sinal e sem pedir login. Quem lê a Bíblia aqui tem os 66 livros, e o que marcar como lido vai para a conta quando a internet voltar.", href: "/sem-internet" },
  { day: "2026-12-31", title: "A palavra no original", text: "No leitor da Bíblia, as palavras pontilhadas abrem o hebraico, o aramaico ou o grego e contam o que isso muda no versículo.", href: "/biblia/ler", bible: true },
  { day: "2026-12-31", title: "Livros da estante na leitura bíblica", text: "Está lendo Jonas e tem um livro sobre ele em casa ou na família? Ele aparece no fim do capítulo.", href: "/biblia/ler", bible: true },
  { day: "2026-12-31", title: "Ler a Bíblia no app", text: "Sem a sua Bíblia por perto? Toque em Ler no app e leia em tela cheia, rolando ou em páginas. A leitura de hoje do plano já vem aberta, e você marca no fim. O texto é o da Bíblia Livre.", href: "/biblia/ler", bible: true },
  { day: "2026-12-31", title: "Início cheio de vida", text: "No carrossel: a leitura de hoje, um sorteio do que ler, lembranças, o favorito da família e a sua sequência. O topo pega a cor da capa.", href: "/" },
  { day: "2026-12-31", title: "Ordem cronológica revisada", text: "A IA atacou a sequência por cinco ângulos e conferiu as passagens. Mudou o que estava fora de lugar, e em alguns momentos o cético agora comenta.", href: "/planos", bible: true },
  { day: "2026-12-31", title: "Seus planos no Início", text: "Todo plano em andamento aparece na primeira tela, mesmo antes de começar ou no dia de descanso.", href: "/" },
  { day: "2026-12-31", title: "Seis planos prontos da Bíblia", text: "Bíblia 365, M'Cheyne, história da redenção, um gênero por dia, 5x5x5 e Horner. Toque em um para ver o roteiro mês a mês, antes de criar.", href: "/planos/novo?modo=biblia", bible: true },
  { day: "2026-12-31", title: "O mapa da história bíblica", text: "No plano cronológico, cada época abre em momentos, com a história, o que se discute da data e os capítulos para marcar ali mesmo.", href: "/planos", bible: true },
  { day: "2026-12-31", title: "Bíblia valendo ponto na disputa", text: "Ao criar ou editar uma disputa, escolha se o capítulo da Bíblia conta e quanto vale. O que você marca no plano entra sozinho.", href: "/leitura#disputas", bible: true },
  { day: "2026-12-30", title: "Bíblia na ordem dos acontecimentos", text: "Leia do que aconteceu primeiro até o final, passando de um livro para outro. Escolha a ordem ao criar o plano.", href: "/planos/novo", bible: true },
  { day: "2026-12-30", title: "Peça um livro emprestado", text: "O livro está na estante de alguém? Toque em Pedir emprestado. O dono recebe o aviso e, quando entregar, marca o empréstimo em um toque.", href: "/buscar" },
  { day: "2026-12-30", title: "Foto em quem não tem conta", text: "Na árvore da família, toque na pessoa e em Editar para pôr uma foto ou um personagem. Dá também ao adicionar alguém.", href: "/familia" },
  { day: "2026-12-30", title: "De onde veio cada ponto", text: "A disputa agora tem um histórico com os check-ins e os livros que contaram, dia por dia e por pessoa.", href: "/leitura#disputas" },
  { day: "2026-12-30", title: "Listas com capas e Editar", text: "Já li, Quero ler e Estou lendo agora são como as suas listas: toque na capa para abrir o livro. No menu, edite ou adicione vários de uma vez.", href: "/listas" },
  { day: "2026-12-30", title: "Plano com páginas e casas", text: "Ao escolher os livros do plano, cada casa tem a sua lista e cada livro mostra quantas páginas tem.", href: "/planos/novo?modo=livros" },
  { day: "2026-12-30", title: "Crie o quiz do seu jeito", text: "Se o livro ainda não tem quiz, escolha: uma IA de fora cria com um prompt pronto, ou você escreve as perguntas.", href: "/leitura/quiz" },
  { day: "2026-12-30", title: "Ferramentas no Início", text: "Um quadradinho para cada função: trilhas, disputas, quiz, timer, planos, retrospectiva e mais.", href: "/" },
  { day: "2026-12-30", title: "Meta dentro do livro", text: "Crie a meta na página do livro e veja ali a sua trilha. Todas as trilhas também têm uma tela só delas.", href: "/leitura/meta" },
  { day: "2026-12-30", title: "Seu tipo de leitor no perfil", text: "Os livros que você ama e o seu gosto agora ficam no seu perfil. Só você vê.", href: "/perfil" },
  { day: "2026-12-29", title: "Criar plano, passo a passo", text: "Uma pergunta por tela, com a conta de capítulos e livros sempre à vista. O voltar do celular vai para o passo anterior.", href: "/planos/novo" },
  { day: "2026-12-29", title: "Placar só nas disputas", text: "O ranking do mês saiu. Fora das disputas, o que conta é o seu ritmo: sequência, nível, metas e badges.", href: "/leitura" },
  { day: "2026-12-29", title: "Estante da casa no perfil", text: "Em casa com livros de todos, cada morador aparece com a mesma estante e o mesmo número de livros.", href: "/perfil" },
  { day: "2026-12-29", title: "Sua leitura na frente de tudo", text: "O livro que você está lendo abre a tela inicial, com Li hoje e Ler com timer. Os avisos agora cabem em uma linha.", href: "/" },
  { day: "2026-12-29", title: "Terminou? Tem festa", text: "Ao terminar um livro, você vê os dias lidos, os pontos, as badges e uma ideia do próximo. O dia também conta na sequência." },
  { day: "2026-12-29", title: "Avalie em um toque", text: "Dê a nota, escreva o que achou e salve, tudo na mesma tela. A nota é opcional, e áudio, perguntas e IA também.", href: "/listas/ja-li?ver=avaliar" },
  { day: "2026-12-29", title: "Retrospectiva em vídeo", text: "As imagens com as animações em um vídeo só, pronto para os stories. Ele é criado no seu aparelho.", href: "/retrospectiva" },
  { day: "2026-12-29", title: "Limpe só o que quiser", text: "Marque item por item o que sai do seu histórico e veja antes o que você perde. Os livros continuam na estante.", href: "/perfil/limpar" },
  { day: "2026-12-29", title: "Livros que você ama", text: "No perfil de leitor, toque nas capas de que você gosta. As sugestões passam a combinar com elas.", href: "/leitor?so=livros" },
  { day: "2026-12-29", title: "Resenha vale badge e pontos", text: "Escreva sobre o que leu para subir de nível. Na disputa, avaliações e resenhas também podem contar.", href: "/listas/ja-li" },
  { day: "2026-12-29", title: "Platine o livro", text: "Na trilha de capítulos, leia tudo e passe nos quizzes para ganhar a platina.", href: "/leitura" },
  { day: "2026-12-29", title: "Quiz por capítulo", text: "Até cinco perguntas a cada capítulo da trilha, ou tudo no final. Quem já leu cria as perguntas.", href: "/leitura" },
  { day: "2026-12-29", title: "Seu histórico com cada livro", text: "Dias lidos, cronômetro, badges e notas, na aba Histórico do livro. Dá para limpar o de um livro ou, no Perfil, o da conta.", href: "/buscar" },
  { day: "2026-12-29", title: "Novidades e funções", text: "Uma página com o que mudou em cada dia e tudo o que o app faz.", href: "/novidades" },
  { day: "2026-12-29", title: "O que você leu em 2026", text: "Toque nas capas dos livros que leu este ano, e a retrospectiva sai certa.", href: "/retrospectiva/livros" },
  { day: "2026-12-29", title: "Disputas com as suas regras", text: "Crie um grupo, chame as pessoas e escolha o que vale ponto: páginas, livros, metas, capítulos ou quiz.", href: "/leitura#disputas" },
  { day: "2026-12-29", title: "Quiz do livro", text: "Terminou um livro? Responda cinco perguntas sobre ele. Na disputa, cada acerto pode valer pontos.", href: "/listas/ja-li" },
  { day: "2026-12-29", title: "Pomodoro", text: "Só o cronômetro, sem escolher livro nem anotar nada.", href: "/pomodoro" },
  { day: "2026-12-29", title: "Personagens", text: "Um polvo DJ, um pinguim agente secreto, uma torrada: são 161, coloridos ou em preto e branco, para usar no lugar da foto, em Editar perfil. A foto do Google volta em um toque.", href: "/perfil" },
  { day: "2026-12-29", title: "Sua leitura no perfil", text: "Nível, sequência, badges, resenhas e os quadradinhos do ano, com a leitura bíblica à parte.", href: "/perfil" },
  { day: "2026-12-29", title: "Seu perfil de leitor", text: "Conte os gêneros, os autores e o jeito que você lê. As sugestões do início passam a seguir o seu gosto.", href: "/leitor" },
  { day: "2026-12-29", title: "Só o seu catálogo", text: "Dá para usar o app sem casa nem família: as listas entram no lugar da aba Família. Quem já tem casa liga no fim da tela Família." },
  { day: "2026-12-29", title: "Plano da Bíblia", text: "Cada capítulo é um quadradinho que acende quando você lê. Marque o que já leu e crie um plano só com o que falta.", href: "/biblia", bible: true },
  { day: "2026-12-29", title: "Planos de leitura", text: "Escolha um ritmo, como um livro por semana. O app olha as páginas, monta o seu roadmap e diz quanto ler por dia.", href: "/planos" },
  { day: "2026-12-29", title: "Perfil", text: "A sua página, com nome, foto e uma frase que você edita, e a de cada pessoa da família e amigo.", href: "/perfil" },
  { day: "2026-12-29", title: "Resenhas", text: "Cada livro tem uma aba para a família contar o que achou. Escreva a sua e leia as dos outros.", href: "/listas/ja-li" },
  { day: "2026-12-29", title: "Perguntas sobre o que você contou", text: "Na avaliação, além das perguntas fixas, dá para responder a outras sobre o que você contou.", href: "/listas/ja-li?ver=avaliar" },
  { day: "2026-12-29", title: "Leitura em grupo", text: "Faça check-in quando ler, mantenha a sequência e crie disputas com a família e os amigos.", href: "/leitura" },
  { day: "2026-12-29", title: "Metas por livro", text: "Um capítulo por dia, vinte minutos ou dez páginas: o livro vira uma trilha para você seguir.", href: "/leitura" },
  { day: "2026-12-29", title: "Seu ano em quadradinhos", text: "Um por dia, mais forte quanto mais você lê. Toque em um para ver o que leu.", href: "/leitura" },
  { day: "2026-12-29", title: "Modo concentração", text: "Um pomodoro para ler. A capa ganha cor enquanto você lê.", href: "/leitura/foco" },
  { day: "2026-12-29", title: "Badges", text: "São vários tipos, com níveis. Algumas você já pode ter ganhado.", href: "/leitura#badges" },
  { day: "2026-12-29", title: "Retrospectiva", text: "Os livros que você leu no mês ou no ano, em imagens prontas para os stories.", href: "/retrospectiva" },
  { day: "2026-12-29", title: "Sobre o livro", text: "Páginas, sinopse, a história do livro e quem escreveu, na página de cada um.", href: "/buscar" },
  { day: "2026-12-29", title: "Sugestões pelo gosto da família", text: "Para ler agora e Para comprar usam as notas e os livros de todos." },
  { day: "2026-12-28", title: "Box, coleção e continuações", text: "Junte livros que andam juntos no menu da página do livro." },
  { day: "2026-12-28", title: "Busca por casa, autor e série", text: "Os livros de cada casa ficam separados, com os da sua primeiro.", href: "/buscar" },
  { day: "2026-12-28", title: "Convidar uma casa", text: "Procure uma casa que já está no app e chame para a família.", href: "/familia" },
  { day: "2026-12-28", title: "Capa pelos quatro cantos", text: "Marque os cantos do livro na foto, e o app recorta e endireita.", href: "/capas" },
  { day: "2026-12-28", title: "Livros da casa", text: "Quem mora junto pode ter os livros em comum e mexer nos livros uns dos outros.", href: "/familia" },
  { day: "2026-12-28", title: "Estou lendo e Já li", text: "Duas listas prontas. Em Já li, dá para marcar vários livros de uma vez.", href: "/listas" },
  { day: "2026-12-28", title: "Várias capas de uma vez", text: "Escolha as fotos juntas e coloque cada uma no seu livro.", href: "/capas" },
  { day: "2026-12-28", title: "Lista de títulos", text: "Cole vários títulos de uma vez. O que você já tem não entra de novo.", href: "/adicionar/lista" },
  { day: "2026-12-28", title: "Link para morar na casa", text: "Quem mora com você entra por um link, sem criar outra casa." },
  { day: "2026-12-28", title: "Amigos", text: "Veja o que eles leram, querem ler e têm, e peça um livro emprestado.", href: "/amigos" },
  { day: "2026-12-28", title: "Fila, pedido de volta e link do livro", text: "Entre na fila para ler, peça um livro de volta e recomende por link." },
  { day: "2026-12-28", title: "Código de barras", text: "No Chrome do Android, a câmera acha a edição certa.", href: "/adicionar" },
  { day: "2026-12-28", title: "Responsável pela casa", text: "Uma pessoa cuida da casa, aceita quem entra e pode esconder livros da família.", href: "/familia" },
];

export const idOf = (n: News) => `${n.day} ${n.title}`;

/** As últimas para a apresentação. Da leitura bíblica entra só uma, para mostrar um pouco de tudo. */
export function latestNews(news = NEWS, most = 3) {
  const bible = news.find((n) => n.bible);
  return news.filter((n) => n.href !== "/novidades" && (!n.bible || n === bible)).slice(0, most);
}

/** As novidades de cada dia, do mais novo para o mais antigo. */
export function newsByDay(news = NEWS) {
  const days = new Map<string, News[]>();
  for (const n of news) days.set(n.day, [...(days.get(n.day) ?? []), n]);
  return [...days].sort(([a], [b]) => b.localeCompare(a)).map(([day, items]) => ({ day, items }));
}
