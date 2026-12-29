import { getDb } from "@/db";
import { searchHouses, UserError } from "@/lib/library";
import { currentUser } from "@/lib/session";

/** Busca de casas para chamar para a família, por nome da casa ou do responsável. */
export async function GET(request: Request) {
  const user = await currentUser();
  if (!user) return Response.json({ error: "Entre na sua conta." }, { status: 401 });
  const params = new URL(request.url).searchParams;
  try {
    return Response.json({ found: await searchHouses(getDb(), user.id, params.get("familia") ?? "", params.get("q") ?? "") });
  } catch (error) {
    if (error instanceof UserError) return Response.json({ error: error.message }, { status: 403 });
    throw error;
  }
}
