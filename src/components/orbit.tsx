import { openLibraryCover } from "@/lib/covers";
import { Cover } from "./cover";
import { Lent } from "./lent";

const ring = (title: string, author: string, cover: number, withWhom?: string) => ({
  title,
  author,
  url: openLibraryCover(cover),
  withWhom,
});

export const RING = [
  ring("Torto Arado", "Itamar Vieira Junior", 12369648),
  ring("Vidas Secas", "Graciliano Ramos", 14618961),
  ring("Capitães da Areia", "Jorge Amado", 14832770),
  ring("A Hora da Estrela", "Clarice Lispector", 14565305, "Bia"),
  ring("Quarto de Despejo", "Carolina Maria de Jesus", 14510512),
  ring("O Pequeno Príncipe", "Antoine de Saint-Exupéry", 15096605),
  ring("Dom Casmurro", "Machado de Assis", 10558903),
  ring("Grande Sertão: Veredas", "João Guimarães Rosa", 13909068),
];

/** Um livro no centro e os outros girando em volta, um deles emprestado. */
export function Orbit() {
  return (
    <div className="orbit" aria-hidden>
      <div className="halo">
        <Cover title={RING[0]!.title} author={RING[0]!.author} url={RING[0]!.url} />
      </div>
      <div className="ring">
        {RING.slice(1).map((b) => (
          <span key={b.title} className={b.withWhom ? "away" : undefined}>
            {/* Desgira no mesmo ritmo, para o livro ficar sempre em pé. */}
            <span className="upright">
              <Cover title={b.title} author={b.author} url={b.url} />
              {b.withWhom && <Lent name={b.withWhom} spent={0.4} />}
            </span>
          </span>
        ))}
      </div>
    </div>
  );
}
