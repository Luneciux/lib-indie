import Link from "next/link";
import type { CSSProperties } from "react";
import { FEATURES } from "@/lib/features";

type Props = { /** Começa com tudo aberto. */ open?: boolean; /** Leva a cada função. Só para quem já entrou. */ links?: boolean };

/** Tudo o que o app faz, por assunto. */
export const FeatureGroups = ({ open, links }: Props) => (
  <div className="feature-groups">
    {FEATURES.map((g) => (
      <details key={g.id} id={g.id} className="card" open={open} style={{ "--tone": `var(--${g.tone})` } as CSSProperties}>
        <summary>
          <span className="group-icon">
            <svg viewBox="0 0 24 24" aria-hidden>
              <path d={g.icon} />
            </svg>
          </span>
          <span>
            <h3>{g.title}</h3>
            <small>{g.about}</small>
          </span>
          <svg viewBox="0 0 24 24" aria-hidden>
            <path d="M6 9l6 6 6-6" />
          </svg>
        </summary>
        <ul>
          {g.items.map((f) => (
            <li key={f.title}>
              {links && f.href ? <Link href={f.href}>{f.title}</Link> : <b>{f.title}</b>}
              <span>{f.text}</span>
            </li>
          ))}
        </ul>
      </details>
    ))}
  </div>
);
