import { isConfigured } from "@/db";
import { getAuth } from "@/lib/auth";

const handler = (request: Request) =>
  isConfigured()
    ? getAuth().handler(request)
    : Response.json({ message: "App ainda não configurado." }, { status: 503 });

export { handler as GET, handler as POST };
