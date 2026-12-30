/**
 * Personagens que servem de foto, desenhados para o app. Cada um é um arquivo em public/personagens.
 * Os arquivos sem traço no nome, como coruja.svg, são os primeiros desenhos: saíram da escolha, mas os arquivos ficam para quem já usa um deles.
 * Em alguns, o .svg só embrulha uma imagem pronta, para o endereço continuar igual para quem já usa o personagem.
 */
/** O nome do grupo não aparece na tela: só separa e serve ao leitor de tela. */
export const CHARACTER_GROUPS = [
  {
    name: "Chapados",
    items: [
      { id: "chapado-pedra", name: "Pedra" },
      { id: "chapado-sol", name: "Sol entediado" },
      { id: "chapado-capacete", name: "Menino de capacete" },
      { id: "chapado-dino", name: "Menina dinossauro" },
      { id: "chapado-gato", name: "Gato desconfiado" },
      { id: "chapado-coruja", name: "Coruja com sono" },
      { id: "chapado-pinguim", name: "Pinguim confuso" },
      { id: "chapado-ovo", name: "Ovo" },
      { id: "chapado-capivara", name: "Capivara" },
    ],
  },
  {
    name: "Polvos",
    items: [
      { id: "polvo-dj", name: "Polvo DJ" },
      { id: "polvo-barista", name: "Polvo barista" },
      { id: "polvo-cartomante", name: "Polvo cartomante" },
      { id: "polvo-sumo", name: "Polvo lutador de sumô" },
      { id: "polvo-detetive", name: "Polvo detetive" },
      { id: "polvo-bailarina", name: "Polvo bailarina" },
      { id: "polvo-no", name: "Polvo que deu nó" },
      { id: "polvo-vovo", name: "Polvo vovô" },
      { id: "polvo-leitor", name: "Polvo leitor" },
    ],
  },
  {
    name: "Siris",
    items: [
      { id: "siri-pirata", name: "Siri pirata" },
      { id: "siri-roqueiro", name: "Siri roqueiro" },
      { id: "siri-boxeador", name: "Siri boxeador" },
      { id: "siri-bandido", name: "Siri do velho oeste" },
      { id: "siri-cabeleireiro", name: "Siri cabeleireiro" },
      { id: "siri-fugitivo", name: "Siri fugitivo" },
      { id: "siri-ricaco", name: "Siri ricaço" },
      { id: "siri-castelo", name: "Siri do castelo" },
      { id: "siri-furioso", name: "Siri furioso" },
    ],
  },
  {
    name: "Pinguins agentes secretos",
    items: [
      { id: "agente-jornal", name: "Agente do jornal" },
      { id: "agente-smoking", name: "Agente de smoking" },
      { id: "agente-bigode", name: "Agente de bigode falso" },
      { id: "agente-sobretudo", name: "Agente de sobretudo" },
      { id: "agente-cabo", name: "Agente pendurado" },
      { id: "agente-chefe", name: "Chefe da agência" },
      { id: "agente-cientista", name: "Cientista da agência" },
      { id: "agente-cacto", name: "Agente disfarçado de cacto" },
      { id: "agente-vilao", name: "Vilão de capa" },
    ],
  },
  {
    name: "Baldes fuzileiros navais",
    items: [
      { id: "balde-veterano", name: "Balde veterano" },
      { id: "balde-sargento", name: "Balde sargento" },
      { id: "balde-recruta", name: "Balde recruta" },
      { id: "balde-camuflado", name: "Balde camuflado" },
      { id: "balde-mergulhador", name: "Balde mergulhador" },
      { id: "balde-praia", name: "Balde de praia" },
      { id: "balde-medico", name: "Balde médico" },
      { id: "balde-furado", name: "Balde furado" },
      { id: "balde-noturno", name: "Balde da tropa noturna" },
    ],
  },
  {
    name: "Formas",
    items: [
      { id: "forma-gota", name: "Gota" },
      { id: "forma-escada", name: "Escada" },
      { id: "forma-onda", name: "Onda" },
      { id: "forma-triangulo", name: "Triângulo bravo" },
      { id: "forma-trevo", name: "Trevo" },
      { id: "forma-arco", name: "Arco" },
      { id: "forma-raio", name: "Raio" },
      { id: "forma-meias", name: "Duas metades" },
    ],
  },
  {
    name: "Cabeças",
    items: [
      { id: "cabeca-astronauta", name: "Astronauta" },
      { id: "cabeca-aviador", name: "Aviador" },
      { id: "cabeca-escafandro", name: "Escafandro" },
      { id: "cabeca-ciclista", name: "Ciclista" },
      { id: "cabeca-black", name: "Cabelo black" },
      { id: "cabeca-coque", name: "Coque" },
      { id: "cabeca-franja", name: "Ruiva de franja" },
      { id: "cabeca-aquario", name: "Cabeça de computador" },
    ],
  },
  {
    name: "Estilosos",
    items: [
      { id: "estilo-lenhador", name: "Lenhador" },
      { id: "estilo-surfista", name: "Surfista" },
      { id: "estilo-roqueiro", name: "Roqueiro" },
      { id: "estilo-capitao", name: "Capitão" },
      { id: "estilo-cartola", name: "Bigode e cartola" },
      { id: "estilo-viking", name: "Viking" },
      { id: "estilo-vovo", name: "Vovó" },
      { id: "estilo-dj", name: "DJ" },
    ],
  },
  {
    name: "Bichos em degradê",
    items: [
      { id: "neon-raposa", name: "Raposa" },
      { id: "neon-polvo", name: "Polvo" },
      { id: "neon-morcego", name: "Morcego" },
      { id: "neon-corvo", name: "Corvo" },
      { id: "neon-axolote", name: "Axolote" },
      { id: "neon-sapo", name: "Sapo" },
      { id: "neon-tubarao", name: "Tubarão" },
      { id: "neon-capivara", name: "Capivara" },
    ],
  },
  {
    name: "Pixel",
    items: [
      { id: "pixel-gato", name: "Gato de pixel" },
      { id: "pixel-caveira", name: "Caveira de pixel" },
      { id: "pixel-gosma", name: "Gosma de pixel" },
      { id: "pixel-robo", name: "Robô de pixel" },
      { id: "pixel-alien", name: "Alien de pixel" },
      { id: "pixel-mago", name: "Mago de pixel" },
      { id: "pixel-dragao", name: "Dragão de pixel" },
      { id: "pixel-livro", name: "Livro de pixel" },
    ],
  },
  {
    name: "Bobos",
    items: [
      { id: "bobo-linguarudo", name: "Linguarudo" },
      { id: "bobo-macaco", name: "Macaco de óculos" },
      { id: "bobo-pombo", name: "Pombo confuso" },
      { id: "bobo-pinguim", name: "Pinguim" },
      { id: "bobo-sapo", name: "Sapo de boca aberta" },
      { id: "bobo-foca", name: "Foca" },
      { id: "bobo-girafa", name: "Girafa" },
      { id: "bobo-gato-teto", name: "Gato de cabeça para baixo" },
    ],
  },
  {
    name: "Engraçados",
    items: [
      { id: "engracado-galinha", name: "Galinha assustada" },
      { id: "engracado-banana", name: "Banana de óculos" },
      { id: "engracado-lhama", name: "Lhama" },
      { id: "engracado-rolo", name: "Rolo de papel" },
      { id: "engracado-picles", name: "Picles de bigode" },
      { id: "engracado-careca", name: "Careca de bigode" },
      { id: "engracado-traca", name: "Traça de livro" },
      { id: "engracado-batatas", name: "Batata frita" },
    ],
  },
  {
    name: "Redondos",
    items: [
      { id: "redondo-baiacu", name: "Baiacu" },
      { id: "redondo-porco", name: "Porco" },
      { id: "redondo-planeta", name: "Planeta" },
      { id: "redondo-melancia", name: "Melancia" },
      { id: "redondo-joaninha", name: "Joaninha" },
      { id: "redondo-ovelha", name: "Ovelha" },
      { id: "redondo-donut", name: "Rosquinha" },
      { id: "redondo-corujinha", name: "Corujinha" },
    ],
  },
  {
    name: "Quadrados",
    items: [
      { id: "quadrado-robo", name: "Robô" },
      { id: "quadrado-queijo", name: "Queijo" },
      { id: "quadrado-gelatina", name: "Gelatina" },
      { id: "quadrado-dado", name: "Dado" },
      { id: "quadrado-geladeira", name: "Geladeira" },
      { id: "quadrado-tijolo", name: "Tijolo bravo" },
      { id: "quadrado-urso", name: "Urso" },
      { id: "quadrado-leite", name: "Caixa de leite" },
    ],
  },
  {
    name: "Doidos",
    items: [
      { id: "doido-gato", name: "Gato" },
      { id: "doido-caveira", name: "Caveira" },
      { id: "doido-tv", name: "Televisão" },
      { id: "doido-olho", name: "Olho" },
      { id: "doido-tres-olhos", name: "Bicho de três olhos" },
      { id: "doido-cogumelo", name: "Cogumelo" },
      { id: "doido-torrada", name: "Torrada" },
      { id: "doido-livro", name: "Livro com dentes" },
      { id: "doido-cafe", name: "Café" },
      { id: "doido-cerebro", name: "Cérebro no vidro" },
      { id: "doido-pato", name: "Pato" },
      { id: "doido-coruja", name: "Coruja" },
      { id: "doido-cacto", name: "Cacto" },
      { id: "doido-vela", name: "Vela" },
      { id: "doido-lula", name: "Lula" },
      { id: "doido-peixe", name: "Peixe no aquário" },
      { id: "doido-fantasma", name: "Fantasma" },
      { id: "doido-ovo", name: "Ovo" },
      { id: "doido-mao", name: "Mão com olho" },
      { id: "doido-lua", name: "Lua" },
    ],
  },
  {
    name: "Doidos fofos",
    items: [
      { id: "fofo-abacate", name: "Abacate" },
      { id: "fofo-nuvem", name: "Nuvem de botas" },
      { id: "fofo-sorvete", name: "Sorvete" },
      { id: "fofo-onigiri", name: "Bolinho de arroz" },
      { id: "fofo-felpudo", name: "Felpudo" },
      { id: "fofo-abelha", name: "Abelha" },
    ],
  },
  {
    name: "Doidos grotescos",
    items: [
      { id: "feio-nariz", name: "Nariz" },
      { id: "feio-dente", name: "Dente podre" },
      { id: "feio-batata", name: "Batata de quatro olhos" },
      { id: "feio-mosca", name: "Mosca" },
      { id: "feio-bocao", name: "Bocão" },
      { id: "feio-gosma", name: "Gosma" },
    ],
  },
  {
    name: "Fantasia fofa",
    items: [
      { id: "magico-unicornio", name: "Unicórnio" },
      { id: "magico-dragao", name: "Dragãozinho" },
      { id: "magico-mago", name: "Mago" },
      { id: "magico-gato-bruxo", name: "Gato bruxo" },
      { id: "magico-estrela", name: "Estrela rainha" },
      { id: "magico-golem", name: "Golem com flor" },
    ],
  },
  {
    name: "Fantasia grotesca",
    items: [
      { id: "assombrado-ciclope", name: "Ciclope" },
      { id: "assombrado-bruxa", name: "Bruxa" },
      { id: "assombrado-goblin", name: "Goblin" },
      { id: "assombrado-vampiro", name: "Vampiro" },
      { id: "assombrado-mumia", name: "Múmia" },
      { id: "assombrado-duas-cabecas", name: "Monstro de duas cabeças" },
    ],
  },
];
export const CHARACTERS = CHARACTER_GROUPS.flatMap((g) => g.items);

const FOLDER = "/personagens/";
/** O mesmo desenho em preto, branco e cinza, às vezes com um detalhe laranja, fica no arquivo com este começo. */
export const PLAIN = "pb-";
/** No lugar de um personagem, volta para a foto da conta Google. */
export const ACCOUNT_PHOTO = "google";
export const characterUrl = (id: string) => `${FOLDER}${id}.svg`;
export const isPlain = (image: string | null) => Boolean(image?.startsWith(FOLDER + PLAIN));
export const isCharacter = (image: string | null | undefined) => Boolean(image?.startsWith(FOLDER));
