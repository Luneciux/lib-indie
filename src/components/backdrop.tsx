import { coverSrc } from "@/lib/covers";

/** A capa ampliada e desfocada atrás do topo da tela, como nos apps de filmes. */
export function Backdrop({ url }: { url: string | null }) {
  return (
    <div className="backdrop" aria-hidden>
      {url && <img src={coverSrc(url)} alt="" />}
    </div>
  );
}
