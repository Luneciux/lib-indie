import Link from "next/link";
import type { CSSProperties } from "react";
import { NewsButton } from "./news-button";

type Tool = { label: string; href: string; tone: string; icon: string };

const BIBLE: Tool = { label: "Bíblia", href: "/biblia", tone: "lilac", icon: "M12 6.5C10 5 7 4.5 4 5v13.5c3-.5 6 0 8 1.5 2-1.5 5-2 8-1.5V5c-3-.5-6 0-8 1.5zM12 9v7M9.5 11.5h5" };
const PHOTO: Tool = { label: "Foto da estante", href: "/foto", tone: "lilac", icon: "M4 8.5h3.5L9 6h6l1.5 2.5H20V19H4zM12 16.5a3 3 0 1 0 0-6 3 3 0 0 0 0 6" };
export const TOOLS: Tool[] = [
  { label: "Metas e trilhas", href: "/leitura/meta", tone: "leaf", icon: "M6 20.5a2 2 0 1 0 0-4 2 2 0 0 0 0 4M18 7.5a2 2 0 1 0 0-4 2 2 0 0 0 0 4M8 18.5h7.5a3 3 0 0 0 0-6.5h-7a3 3 0 0 1 0-6.5H16" },
  { label: "Disputas", href: "/leitura#disputas", tone: "coral", icon: "M7.5 4h9v6a4.5 4.5 0 0 1-9 0zM7.5 6H4c0 3 1.5 4.5 3.8 4.8M16.5 6H20c0 3-1.5 4.5-3.8 4.8M12 14.5V18M8.5 20h7" },
  { label: "Quiz", href: "/leitura/quiz", tone: "sky", icon: "M9 9.3a3 3 0 1 1 4.3 2.7c-.9.5-1.3 1-1.3 2M12 17h.01M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18" },
  { label: "Timer", href: "/leitura/foco", tone: "yellow", icon: "M12 21a7.5 7.5 0 1 0 0-15 7.5 7.5 0 0 0 0 15M12 9.5v4l2.5 2M9.5 2.8h5" },
  { label: "Planos", href: "/planos", tone: "pink", icon: "M5 5.5h14V20H5zM5 10h14M9 3.5v4M15 3.5v4M9 15l2 2 4-4" },
  { label: "Badges", href: "/leitura#badges", tone: "yellow", icon: "M12 15a5.5 5.5 0 1 0 0-11 5.5 5.5 0 0 0 0 11M8.5 14l-1.5 7 5-2.5L17 21l-1.5-7" },
  { label: "Avaliar", href: "/listas/ja-li?ver=avaliar", tone: "sky", icon: "M12 4l2.5 5.2 5.7.8-4.1 4 1 5.7-5.1-2.7-5.1 2.7 1-5.7-4.1-4 5.7-.8z" },
  { label: "Retrospectiva", href: "/retrospectiva", tone: "coral", icon: "M7 3.5h10v17H7zM3.5 6.5v11M20.5 6.5v11M10.5 9l4 3-4 3z" },
  { label: "Perfil de leitor", href: "/perfil#leitor", tone: "pink", icon: "M12 20s-7.5-4.6-7.5-10A4.2 4.2 0 0 1 12 7.3 4.2 4.2 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10z" },
  { label: "Listas", href: "/listas", tone: "leaf", icon: "M4 6h.01M4 12h.01M4 18h.01M9 6h11M9 12h11M9 18h11" },
  { label: "Amigos", href: "/amigos", tone: "lilac", icon: "M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7M2.5 20a6.5 6.5 0 0 1 13 0M16 4.3a3.5 3.5 0 0 1 0 6.4M18 14.5a6.5 6.5 0 0 1 3.5 5.5" },
];

/** Um quadradinho para cada função, na tela inicial. A Bíblia só aparece para quem usa. */
export const Tools = ({ bible }: { bible: boolean }) => (
  <section className="tools-box">
    <h2>Ferramentas</h2>
    <ul>
      {[...TOOLS.slice(0, 5), bible ? BIBLE : PHOTO, ...TOOLS.slice(5)].map((t) => (
        <li key={t.href} style={{ "--tone": `var(--${t.tone})` } as CSSProperties}>
          <Link href={t.href}>
            <i>
              <svg viewBox="0 0 24 24" aria-hidden>
                <path d={t.icon} />
              </svg>
            </i>
            {t.label}
          </Link>
        </li>
      ))}
    </ul>
    <NewsButton bible={bible} />
  </section>
);
