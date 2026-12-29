/**
 * Personagens que servem de foto, desenhados para o app. Cada um é um arquivo em public/personagens.
 * Os desenhos sem "doido-" são os primeiros: saíram da escolha, mas os arquivos ficam para quem já usa um deles.
 */
export const CHARACTERS = [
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
];

const FOLDER = "/personagens/";
export const characterUrl = (id: string) => `${FOLDER}${id}.svg`;
export const isCharacter = (image: string | null | undefined) => Boolean(image?.startsWith(FOLDER));
