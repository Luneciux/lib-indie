import { getDb } from "@/db";
import { getProfilePhoto } from "@/lib/profile";

/** A foto do perfil. Abre sem conta porque aparece em convites e recomendações por link, e o id é sorteado. */
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const photo = await getProfilePhoto(getDb(), (await params).id);
  if (!photo) return new Response(null, { status: 404 });
  return new Response(new Uint8Array(photo), {
    headers: { "content-type": "image/jpeg", "x-content-type-options": "nosniff", "cache-control": "private, max-age=31536000, immutable" },
  });
}
