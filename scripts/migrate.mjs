// Aplica as migrações antes do build. Sem banco configurado, só avisa:
// o app sobe mesmo assim e mostra a tela de configuração.
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import pg from "pg";

const url = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;

if (!url) {
  console.warn("DATABASE_URL não configurada: pulando as migrações.");
} else {
  const client = new pg.Client({ connectionString: url });
  await client.connect();
  // Dois deploys ao mesmo tempo não podem migrar juntos.
  await client.query("select pg_advisory_lock(727001)");
  await migrate(drizzle(client), { migrationsFolder: "./drizzle" });
  await client.end();
  console.log("Migrações aplicadas.");
}
