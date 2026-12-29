import { Mark } from "@/components/mark";
import { ReaderQuiz } from "@/components/reader-quiz";
import { getDb } from "@/db";
import { getHousehold, getMyHouse } from "@/lib/library";
import { requireUser } from "@/lib/session";
import { tally } from "@/lib/shelf-filter";
import { getShelfItems } from "@/lib/shelf-items";
import { getTaste, showsBible } from "@/lib/taste";

export const metadata = { title: "Perfil de leitor" };

/** As perguntas para conhecer o leitor. Toda conta passa por elas uma vez, e volta pelo menu quando quiser. */
export default async function Leitor({ searchParams }: { searchParams: Promise<{ so?: string | string[] }> }) {
  const { so } = await searchParams;
  const user = await requireUser(so === "livros" ? "/leitor?so=livros" : "/leitor");
  const db = getDb();
  const [taste, house, { families }, { items }, bible] = await Promise.all([
    getTaste(db, user.id),
    getMyHouse(db, user.id),
    getHousehold(db, user.id),
    getShelfItems(db, user.id),
    showsBible(db, user.id),
  ]);
  const shelf = tally(items.filter((b) => b.isMine && b.genre && b.genre !== "Outros").map((b) => b.genre)).slice(0, 3).map((g) => g.name);
  const places = [house?.name, ...families.map((f) => `Família ${f.name}`)].filter((p) => p !== undefined);

  const onlyBooks = so === "livros" && taste !== null;

  return (
    <main className="welcome start">
      <span className="mark">
        <Mark />
      </span>
      <h1>{taste ? "Seu perfil de leitor" : `${user.name.split(" ")[0]}, que tipo de leitor você é?`}</h1>
      {!taste && places.length > 0 && (
        <section className="card">
          <p>
            <b>{places.join(", ")}</b>
          </p>
          <p className="hint">Isso continua como está, com os seus livros. Só queremos conhecer o seu gosto.</p>
        </section>
      )}
      <ReaderQuiz first={!taste} onlyBooks={onlyBooks} initial={{ ...(taste ?? { genres: shelf, themes: [], authors: [], pace: "", size: "", habit: "", loved: null }), christian: bible }} guessed={!taste && shelf.length > 0} />
    </main>
  );
}
