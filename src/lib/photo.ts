import { flatSize, flatten, type Quad } from "./warp";

async function toJpeg(canvas: HTMLCanvasElement): Promise<Blob> {
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.85));
  if (!blob) throw new Error("A foto não abriu.");
  return blob;
}

/** Diminui a foto no aparelho. O tamanho padrão dá para ler as lombadas sem passar do limite de envio. */
export async function shrinkPhoto(file: Blob, side = 2200): Promise<Blob> {
  return toJpeg(await openPhoto(file, side));
}

/** Junta as capas em uma folha numerada: a IA lê todas gastando um pedido só. */
export async function coverSheet(photos: Blob[]): Promise<Blob> {
  const [width, height] = [560, 800];
  const columns = Math.min(3, photos.length);
  const canvas = document.createElement("canvas");
  canvas.width = columns * width;
  canvas.height = Math.ceil(photos.length / columns) * height;
  const paint = canvas.getContext("2d")!;
  paint.fillStyle = "#fff";
  paint.fillRect(0, 0, canvas.width, canvas.height);
  paint.fillStyle = "#000";
  paint.font = "bold 48px sans-serif";
  for (const [i, photo] of photos.entries()) {
    const image = await createImageBitmap(photo);
    const [x, y] = [(i % columns) * width, Math.floor(i / columns) * height];
    // O número fica em uma faixa própria, para não tapar o título.
    const scale = Math.min((width - 20) / image.width, (height - 80) / image.height);
    paint.drawImage(image, x + 10, y + 70, image.width * scale, image.height * scale);
    image.close();
    paint.fillText(String(i + 1), x + 14, y + 52);
  }
  return toJpeg(canvas);
}

/** Abre a foto já do lado certo, em um tamanho que o celular aguenta mexer. */
export async function openPhoto(file: Blob, side = 1800): Promise<HTMLCanvasElement> {
  const image = await createImageBitmap(file, { imageOrientation: "from-image" });
  const scale = Math.min(1, side / Math.max(image.width, image.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(image.width * scale);
  canvas.height = Math.round(image.height * scale);
  const paint = canvas.getContext("2d")!;
  // Imagem com fundo transparente ficaria preta em JPEG.
  paint.fillStyle = "#fff";
  paint.fillRect(0, 0, canvas.width, canvas.height);
  paint.drawImage(image, 0, 0, canvas.width, canvas.height);
  image.close();
  return canvas;
}

/** Um quarto de volta para a direita. */
export function turn(from: HTMLCanvasElement): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = from.height;
  canvas.height = from.width;
  const paint = canvas.getContext("2d")!;
  paint.translate(canvas.width, 0);
  paint.rotate(Math.PI / 2);
  paint.drawImage(from, 0, 0);
  return canvas;
}

/** Recorta o livro pelos cantos e desfaz a perspectiva. */
export function straighten(from: HTMLCanvasElement, quad: Quad, most = 900): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  Object.assign(canvas, flatSize(quad, from.width, from.height, most));
  const paint = canvas.getContext("2d")!;
  const flat = paint.createImageData(canvas.width, canvas.height);
  flatten(from.getContext("2d")!.getImageData(0, 0, from.width, from.height), quad, flat);
  paint.putImageData(flat, 0, 0);
  return canvas;
}
