import { getDb } from "@/db";
import { reserveScan, UserError } from "@/lib/library";
import { currentUser } from "@/lib/session";
import { scanShelf } from "@/lib/shelf-scan";

export const maxDuration = 120;

const MAX_BYTES = 4 * 1024 * 1024;

export async function POST(request: Request) {
  const user = await currentUser();
  if (!user) return Response.json({ error: "Entre na sua conta." }, { status: 401 });

  const photo = Buffer.from(await request.arrayBuffer());
  const isJpeg = photo[0] === 0xff && photo[1] === 0xd8;
  if (!isJpeg || photo.length > MAX_BYTES)
    return Response.json({ error: "Não consegui abrir essa foto. Tente outra." }, { status: 400 });

  try {
    await reserveScan(getDb(), user.id);
    return Response.json({ books: await scanShelf(photo.toString("base64")) });
  } catch (error) {
    if (error instanceof UserError) return Response.json({ error: error.message }, { status: 429 });
    console.error("Leitura da estante:", error);
    return Response.json(
      { error: "Não consegui ler a foto agora. Tente de novo daqui a pouco." },
      { status: 502 },
    );
  }
}
