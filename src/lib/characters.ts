/**
 * Personagens que servem de foto, desenhados para o app. Cada um é um arquivo em public/personagens.
 * Os arquivos sem traço no nome, como coruja.svg, são os primeiros desenhos: saíram da escolha, mas os arquivos ficam para quem já usa um deles.
 */
/** O nome do grupo não aparece na tela: só separa e serve ao leitor de tela. */
export const CHARACTER_GROUPS = [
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
/** O mesmo desenho em preto, branco e cinza, com um detalhe laranja, fica no arquivo com este começo. */
export const PLAIN = "pb-";
/** No lugar de um personagem, volta para a foto da conta Google. */
export const ACCOUNT_PHOTO = "google";
export const characterUrl = (id: string) => `${FOLDER}${id}.svg`;
export const isPlain = (image: string | null) => Boolean(image?.startsWith(FOLDER + PLAIN));
export const isCharacter = (image: string | null | undefined) => Boolean(image?.startsWith(FOLDER));
