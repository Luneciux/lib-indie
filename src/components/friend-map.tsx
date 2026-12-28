"use client";

import Link from "next/link";
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent } from "react";
import type { MapBook, MapPerson, Planet } from "@/lib/friend-map";
import { frameAll, frameOne, layoutMap, zoomAt, type Camera } from "@/lib/map-layout";
import { formatScore } from "@/lib/review-score";
import { Avatar } from "./avatar";
import { Cover } from "./cover";
import { tone } from "./family-graph";
import { Sheet } from "./sheet";

const KINDS = [
  { key: "read", label: "Leu", icon: "M5 12.5l4.5 4.5L19 7.5" },
  { key: "wants", label: "Quer ler", icon: "M7 4h10v16l-5-4-5 4z" },
  { key: "has", label: "Tem", icon: "M4 11l8-7 8 7M6 9.5V20h12V9.5" },
] as const;
const Icon = ({ d }: { d: string }) => (
  <svg viewBox="0 0 24 24" aria-hidden>
    <path d={d} />
  </svg>
);

const nameOf = (p: Planet) => (p.kind === "amigo" || p.id === "eu" ? p.name : `Família ${p.name}`);

/** Um livro de cada tipo, sem repetir. */
function highlights(person: MapPerson) {
  const used = new Set<string>();
  return KINDS.flatMap((kind) => {
    const book = person[kind.key].find((b) => !used.has(b.key));
    if (!book) return [];
    used.add(book.key);
    return [{ ...kind, book }];
  });
}

function Book({ book, mine }: { book: MapBook; mine: boolean }) {
  const inside = (
    <>
      <Cover title={book.title} author={book.author} url={book.coverUrl} />
      {book.score !== null && <span className="score">{formatScore(book.score)}</span>}
      {book.reading ? <span className="tag">lendo agora</span> : !mine && book.owned && <span className="copies">vocês têm</span>}
      <span className="caption">{book.title}</span>
    </>
  );
  return book.href ? (
    <Link href={book.href} className="tile">
      {inside}
    </Link>
  ) : (
    <span className="tile">{inside}</span>
  );
}

function PersonBooks({ person, mine }: { person: MapPerson; mine: boolean }) {
  return (
    <div className="person-sheet">
      {KINDS.map(({ key, label }) => (
        <section key={key} className="reel">
          <h2>{label}</h2>
          {person[key].length === 0 ? (
            <p className="hint">Nada por aqui ainda.</p>
          ) : (
            <ul>
              {person[key].map((b) => (
                <li key={b.key}>
                  <Book book={b} mine={mine} />
                </li>
              ))}
            </ul>
          )}
        </section>
      ))}
    </div>
  );
}

const inDialog = (target: EventTarget | null) => target instanceof Element && target.closest("dialog") !== null;

/** A minha família no meio e as amigas em volta. Afasta para ver todas e aproxima para ver as pessoas e os livros de uma. */
export function FriendMap({ planets }: { planets: Planet[] }) {
  const area = useRef<HTMLDivElement>(null);
  const [view, setView] = useState({ width: 0, height: 0 });
  /** Família em foco, "todas", ou null quando a pessoa moveu o mapa com a mão. */
  const [target, setTarget] = useState<number | "todas" | null>(0);
  const [free, setFree] = useState<Camera>({ x: 0, y: 0, k: 1 });
  const fingers = useRef(new Map<number, { x: number; y: number }>());
  const moved = useRef(false);

  useLayoutEffect(() => {
    const el = area.current!;
    const measure = () => setView({ width: el.clientWidth, height: el.clientHeight });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const ready = view.width > 0;
  const map = useMemo(() => {
    if (!ready) return null;
    const spots = layoutMap(planets.map((p) => ({ people: p.people.length, alone: p.kind === "amigo" })), view);
    const all = frameAll(spots, view);
    const ones = spots.map((s) => frameOne(s, view));
    const near = Math.min(...ones.map((c) => c.k));
    return { spots, all, ones, limits: [all.k * 0.8, 2] as [number, number], far: Math.sqrt(all.k * Math.max(near, all.k)) };
  }, [planets, ready, view]);

  const camera = !map || target === null ? free : target === "todas" ? map.all : map.ones[target]!;
  // Com uma família só no mapa não existe "de longe".
  const far = map !== null && planets.length > 1 && target !== 0 && (target === "todas" || (target === null && camera.k < map.far));
  /** A família mais perto do meio da tela. */
  const closest = !map
    ? 0
    : map.spots.reduce(
        (best, s, i) => {
          const away = Math.hypot(s.x * camera.k + camera.x - view.width / 2, s.y * camera.k + camera.y - view.height / 2);
          return away < best.away ? { i, away } : best;
        },
        { i: 0, away: Infinity },
      ).i;
  const focused = far ? null : closest;

  // A roda do mouse precisa de um ouvinte que possa segurar a rolagem da página.
  const latest = useRef({ camera, map });
  useEffect(() => {
    latest.current = { camera, map };
  });
  useEffect(() => {
    const el = area.current!;
    const wheel = (e: WheelEvent) => {
      const { camera: c, map: m } = latest.current;
      if (!m || inDialog(e.target)) return;
      const box = el.getBoundingClientRect();
      const step = e.deltaMode === 1 ? e.deltaY * 30 : e.deltaY;
      const next = zoomAt(c, { x: e.clientX - box.left, y: e.clientY - box.top }, Math.exp(-step * (e.ctrlKey ? 0.01 : 0.0018)), m.limits);
      // No limite do zoom, a página volta a rolar.
      if (Math.abs(next.k - c.k) < 0.0001) return;
      e.preventDefault();
      latest.current = { camera: next, map: m };
      setFree(next);
      setTarget(null);
    };
    el.addEventListener("wheel", wheel, { passive: false });
    return () => el.removeEventListener("wheel", wheel);
  }, []);

  const down = (e: PointerEvent<HTMLDivElement>) => {
    if (inDialog(e.target) || (e.pointerType === "mouse" && e.button !== 0)) return;
    if (fingers.current.size === 0) moved.current = false;
    fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
  };
  const move = (e: PointerEvent<HTMLDivElement>) => {
    const before = fingers.current.get(e.pointerId);
    if (!before || !map) return;
    const now = { x: e.clientX, y: e.clientY };
    if (!moved.current) {
      if (Math.hypot(now.x - before.x, now.y - before.y) < 6) return;
      moved.current = true;
    }
    e.currentTarget.setPointerCapture(e.pointerId);
    const other = [...fingers.current].find(([id]) => id !== e.pointerId)?.[1];
    fingers.current.set(e.pointerId, now);
    let next = latest.current.camera;
    if (other) {
      const box = e.currentTarget.getBoundingClientRect();
      const span = (p: typeof now) => Math.max(20, Math.hypot(p.x - other.x, p.y - other.y));
      const middle = { x: (now.x + other.x) / 2 - box.left, y: (now.y + other.y) / 2 - box.top };
      next = zoomAt(next, middle, span(now) / span(before), map.limits);
      next = { ...next, x: next.x + (now.x - before.x) / 2, y: next.y + (now.y - before.y) / 2 };
    } else next = { ...next, x: next.x + now.x - before.x, y: next.y + now.y - before.y };
    latest.current = { camera: next, map };
    setFree(next);
    setTarget(null);
  };
  const up = (e: PointerEvent<HTMLDivElement>) => {
    fingers.current.delete(e.pointerId);
  };

  return (
    <section aria-label="Mapa das famílias amigas">
      <div
        ref={area}
        className="map"
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        // Soltar depois de arrastar não conta como toque.
        onClickCapture={(e) => {
          if (moved.current && e.detail > 0 && !inDialog(e.target)) e.stopPropagation();
          moved.current = false;
        }}
      >
        {map && (
          <div
            className={`map-world${target === null ? "" : " gliding"}${far ? " far" : ""}`}
            style={{ transform: `translate(${camera.x}px, ${camera.y}px) scale(${camera.k})`, "--k": camera.k } as CSSProperties}
          >
            <svg aria-hidden>
              {map.spots.slice(1).map((s, i) => (
                <path key={i} d={`M0 0Q${s.x / 2 - s.y * 0.16} ${s.y / 2 + s.x * 0.16} ${s.x} ${s.y}`} style={{ stroke: tone(i + 1) }} />
              ))}
            </svg>
            {planets.map((p, i) => {
              const spot = map.spots[i]!;
              return (
                <div key={`${p.kind}:${p.id}`} className="planet" style={{ left: spot.x, top: spot.y, "--tone": tone(i) } as CSSProperties}>
                  <button
                    type="button"
                    className="planet-halo"
                    style={{ width: spot.halo * 2, height: spot.halo * 2 }}
                    aria-label={`Ver de perto: ${nameOf(p)}`}
                    onClick={(e) => {
                      setTarget(i);
                      // Sem isto, apertar qualquer tecla depois desenha o contorno do foco em volta da família.
                      if (e.detail > 0) e.currentTarget.blur();
                    }}
                  />
                  {p.kind !== "amigo" && (
                    <span className="planet-core" aria-hidden>
                      <b>{p.name}</b>
                      {p.city && <small>{p.city}</small>}
                    </span>
                  )}
                  {p.people.map((person, n) => (
                    <div key={person.id} style={{ left: spot.people[n]!.x, top: spot.people[n]!.y }} inert={focused !== i}>
                      <Sheet
                        title={person.name}
                        triggerClass="person"
                        triggerLabel={`${person.name}: leu ${person.read.length}, quer ler ${person.wants.length}, tem ${person.has.length}`}
                        trigger={
                          <>
                            <Avatar name={person.name} image={person.image} />
                            <b>{person.name}</b>
                            <span className="person-books">
                              {highlights(person).map(({ key, icon, book }) => (
                                <span key={key}>
                                  <Cover title={book.title} author={book.author} url={book.coverUrl} />
                                  <i>
                                    <Icon d={icon} />
                                  </i>
                                </span>
                              ))}
                            </span>
                          </>
                        }
                      >
                        <PersonBooks person={person} mine={p.kind === "minha"} />
                      </Sheet>
                    </div>
                  ))}
                  <span className="planet-name" style={{ top: spot.halo }} aria-hidden>
                    {p.name}
                  </span>
                </div>
              );
            })}
          </div>
        )}
        <div className="map-bar">
          {planets.length > 1 && (
            <button type="button" className="button main small" onClick={() => setTarget(far ? 0 : "todas")}>
              {far ? "Minha família" : "Ver todas"}
            </button>
          )}
          {focused !== null && planets[focused]!.kind !== "minha" && (
            <Link href={`/amigos/${planets[focused]!.id}`} className="button quiet small">
              Estante completa
            </Link>
          )}
        </div>
      </div>
      <p className="map-legend">
        {KINDS.map((k) => (
          <span key={k.key}>
            <Icon d={k.icon} /> {k.label}
          </span>
        ))}
      </p>
    </section>
  );
}
