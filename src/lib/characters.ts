/** Personagens que servem de foto, desenhados para o app. Cada um é um arquivo em public/personagens. */
export const CHARACTERS = [
  { id: "coruja", name: "Coruja" },
  { id: "capivara", name: "Capivara" },
  { id: "gato", name: "Gato" },
  { id: "raposa", name: "Raposa" },
  { id: "panda", name: "Panda" },
  { id: "coelho", name: "Coelho" },
  { id: "sapo", name: "Sapo" },
  { id: "pinguim", name: "Pinguim" },
  { id: "tucano", name: "Tucano" },
  { id: "onca", name: "Onça" },
  { id: "polvo", name: "Polvo" },
  { id: "dragao", name: "Dragão" },
  { id: "dino", name: "Dinossauro" },
  { id: "robo", name: "Robô" },
  { id: "fantasma", name: "Fantasma" },
  { id: "alien", name: "Alienígena" },
  { id: "astronauta", name: "Astronauta" },
  { id: "maga", name: "Maga" },
  { id: "minhoca", name: "Minhoca de livro" },
  { id: "unicornio", name: "Unicórnio" },
];

const FOLDER = "/personagens/";
export const characterUrl = (id: string) => `${FOLDER}${id}.svg`;
export const isCharacter = (image: string | null | undefined) => Boolean(image?.startsWith(FOLDER));
