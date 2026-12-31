import type { CSSProperties, ReactNode } from "react";
import { layoutFamilies, PERSON, widthOf } from "@/lib/family-graph";
import { PersonNode, type Node } from "./person-node";
import { Zoomable } from "./zoomable";

const TONES = ["lilac", "coral", "leaf", "pink", "yellow", "sky"].map((t) => `var(--${t})`);
export const tone = (index: number) => TONES[index % TONES.length]!;

/** Altura das linhas da família até a casa, e da casa até a pessoa. */
const WIRES = 112;
const STEMS = 52;

const curve = (from: number, to: number, height: number) => `M${from} 0C${from} ${height * 0.6} ${to} ${height * 0.4} ${to} ${height}`;
/** Uma cor só, ou a borda dividida entre as cores das famílias da pessoa. */
const ring = (tones: string[]) =>
  `conic-gradient(${tones.map((t, i) => `${t} ${(i * 100) / tones.length}% ${((i + 1) * 100) / tones.length}%`).join(", ")})`;

export type Branch = { node: ReactNode; people: Node[]; /** Cores da borda de cada pessoa. Sem elas, vale a da casa. */ tones?: string[][] };
type Family = { id: string; houses: { id: string }[]; node: ReactNode };

type Props = {
  families: Family[];
  /** Famílias com gente sem casa. */
  loose: string[];
  branch: (id: string, loose: boolean) => Branch;
  /** Com uma família só, cada casa tem a sua cor. No celular, o desenho vira uma lista vertical ligada pelas mesmas cores. */
  byHouse?: boolean;
  /** Fica depois da última casa. */
  extra?: ReactNode;
};

/** A família em cima, as casas embaixo e as pessoas embaixo de cada casa, ligadas por linhas coloridas. */
export function FamilyGraph({ families, loose, branch, byHouse, extra }: Props) {
  const all = extra && families[0] ? [{ ...families[0], houses: [...families[0].houses, { id: "extra" }] }, ...families.slice(1)] : families;
  const find = (id: string, isLoose: boolean): Branch => (id === "extra" ? { node: extra, people: [] } : branch(id, isLoose));
  const layout = layoutFamilies(all, { loose, people: (c) => find(c.id, c.loose).people.length });
  const color = (house: number, family: number) => (layout.houses[house]!.id === "extra" ? "var(--field)" : byHouse ? tone(house) : tone(family));

  return (
    <Zoomable width={layout.width}>
      <div className={!byHouse ? "graph" : families[0]?.node ? "graph tree" : "graph tree rootless"}>
        <div className="graph-families">
          {layout.families.map(({ id, x }, i) => (
            <div key={id} style={{ left: x, "--tone": tone(i) } as CSSProperties}>
              {families[i]!.node}
            </div>
          ))}
        </div>
        <svg className="wires" style={{ width: layout.width, height: WIRES }} viewBox={`0 0 ${layout.width} ${WIRES}`} aria-hidden>
          {layout.houses.flatMap((h, index) =>
            h.families.map((i, n) => (
              <path
                key={`${h.id}:${h.loose}:${i}`}
                pathLength={1}
                // As linhas de uma casa em comum chegam lado a lado.
                d={curve(layout.families[i]!.x, h.x + (n - (h.families.length - 1) / 2) * 14, WIRES)}
                style={{ stroke: color(index, i) }}
              />
            )),
          )}
        </svg>
        <ul className="graph-houses">
          {layout.houses.map((h, index) => {
            const { node, people, tones } = find(h.id, h.loose);
            const width = widthOf(people.length);
            const start = (width - people.length * PERSON) / 2 + PERSON / 2;
            const next = layout.houses[index + 1] ? color(index + 1, 0) : undefined;
            const colors = people.map((_, n) => tones?.[n] ?? [color(index, h.families[0]!)]);
            return (
              <li key={`${h.loose}:${h.id}`} className={h.id === "extra" ? "extra" : byHouse ? "toned" : undefined} style={{ width, "--tone": color(index, h.families[0]!), "--next": next } as CSSProperties}>
                {node}
                {people.length > 0 && (
                  <>
                    <svg className="wires" style={{ width, height: STEMS }} viewBox={`0 0 ${width} ${STEMS}`} aria-hidden>
                      {people.map((p, n) => (
                        <path key={p.key} pathLength={1} d={curve(width / 2, start + n * PERSON, STEMS)} style={{ stroke: colors[n]![0] }} />
                      ))}
                    </svg>
                    <ul className="graph-people">
                      {people.map((p, n) => (
                        <li key={p.key} style={{ width: PERSON, "--ring": ring(colors[n]!) } as CSSProperties}>
                          <PersonNode node={p} />
                        </li>
                      ))}
                    </ul>
                  </>
                )}
              </li>
            );
          })}
        </ul>
      </div>
    </Zoomable>
  );
}

export const HouseIcon = () => (
  <i className="avatar" aria-hidden>
    <svg viewBox="0 0 24 24">
      <path d="M4 11l8-7 8 7M6 9.5V20h12V9.5" />
    </svg>
  </i>
);
