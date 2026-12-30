import { getDb } from "@/db";
import { getPersonPhoto } from "@/lib/person-photo";
import { currentUser } from "@/lib/session";

/** A foto de alguém sem conta. Só abre para quem vê a pessoa no app. */
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await currentUser();
  const photo = user && (await getPersonPhoto(getDb(), user.id, (await params).id));
  if (!photo) return new Response(null, { status: 404 });
  return new Response(new Uint8Array(photo), {
    headers: { "content-type": "image/jpeg", "x-content-type-options": "nosniff", "cache-control": "private, max-age=31536000, immutable" },
  });
}
