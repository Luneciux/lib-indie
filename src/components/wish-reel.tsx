import { BuyPanel } from "./buy-panel";
import { Cover } from "./cover";
import { Sheet } from "./sheet";

/** A minha lista do que quero ler. */
export function WishReel({ books }: { books: { key: string; title: string; author: string; coverUrl: string | null }[] }) {
  if (!books.length) return null;
  return (
    <section className="reel">
      <h2>Quero ler</h2>
      <ul>
        {books.map((b) => (
          <li key={b.key}>
            <Sheet
              title={b.title}
              triggerClass="tile"
              triggerLabel={b.title}
              trigger={
                <>
                  <Cover title={b.title} author={b.author} url={b.coverUrl} />
                  <span className="caption">{b.title}</span>
                </>
              }
            >
              <BuyPanel book={b} wanted />
            </Sheet>
          </li>
        ))}
      </ul>
    </section>
  );
}
