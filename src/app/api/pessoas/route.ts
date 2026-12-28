import { getDb } from "@/db";
import { searchUsers } from "@/lib/library";
import { currentUser } from "@/lib/session";

/** Busca de pessoas com conta, por nome ou pelo e-mail completo. */
export async function GET(request: Request) {
  const user = await currentUser();
  if (!user) return Response.json({ error: "Entre na sua conta." }, { status: 401 });
  const query = new URL(request.url).searchParams.get("q") ?? "";
  return Response.json({ people: await searchUsers(getDb(), user.id, query) });
}
