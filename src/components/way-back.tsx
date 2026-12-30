"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useLayoutEffect, useState, type Dispatch, type SetStateAction } from "react";
import { previous, walk, type Stop } from "@/lib/trail";

// O caminho da pessoa pelo app e como ela deixou cada tela: a rolagem e os filtros.
// Fica só nesta aba do navegador e some quando ela fecha.

type Spot = { y: number; rows: Record<number, number> };
type History = { currentEntry: { key: string } | null; entries(): { key: string }[]; traverseTo(key: string): unknown };

const ROWS = ".reel > ul, .genres, .chips";
const MANY = 60;
const read = <T,>(key: string, empty: T): T => {
  try {
    return (JSON.parse(sessionStorage.getItem(key) ?? "null") as T | null) ?? empty;
  } catch {
    return empty;
  }
};
const write = (key: string, value: unknown) => {
  try {
    sessionStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Sem espaço ou em aba privada: a seta ainda funciona, só não lembra depois de recarregar.
  }
};
const browser = typeof window !== "undefined";
const steps = browser ? (window as unknown as { navigation?: History }).navigation : undefined;
const here = () => location.pathname + location.search;

let trail: Stop[] = browser ? read("caminho", []) : [];
const spots = new Map<string, Spot>(browser ? Object.entries(read<Record<string, Spot>>("lugares", {})) : []);
/** A tela para a qual a pessoa acabou de voltar. Quem chega por um link começa do zero. */
let returned: string | null =
  browser && (performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined)?.type === "back_forward" ? location.pathname : null;
let restore = returned !== null;
let restoring = false;

/** As posições do histórico em que a pessoa já esteve. Chegar de novo a uma delas é voltar. */
const seen = new Set<string>(browser ? read<string[]>("posicoes", []) : []);
let current = steps?.currentEntry?.key;

/** Descobre se a pessoa voltou para esta tela. O popstate não serve: quando ele chega, a tela já foi redesenhada. */
function arrive() {
  const key = steps?.currentEntry?.key;
  if (!key || key === current) return;
  restore = seen.has(key);
  returned = restore ? location.pathname : null;
  current = key;
}

function remember(change: (spot: Spot) => void) {
  if (restoring) return;
  const spot = spots.get(here()) ?? { y: 0, rows: {} };
  change(spot);
  // O mais recente vai para o fim, e o mais antigo sai.
  spots.delete(here());
  spots.set(here(), spot);
  if (spots.size > MANY) spots.delete(spots.keys().next().value!);
}

/** Espera a tela chegar e ter altura para rolar até onde a pessoa estava. Se ela mexer antes, desiste. */
function goToSpot() {
  const [url, spot] = [here(), spots.get(here())];
  if (!spot) return;
  restoring = true;
  let ready = 0;
  const started = performance.now();
  const stop = () => {
    restoring = false;
    for (const name of ["wheel", "touchstart", "keydown", "pointerdown"]) removeEventListener(name, stop);
  };
  for (const name of ["wheel", "touchstart", "keydown", "pointerdown"]) addEventListener(name, stop, { passive: true });
  const tick = () => {
    if (!restoring) return;
    const now = performance.now();
    if (here() !== url || now - started > 8000) return stop();
    if (!document.querySelector("main.loading")) {
      ready ||= now;
      const room = document.documentElement.scrollHeight - innerHeight;
      if (room >= spot.y - 2 || now - ready > 1000) {
        scrollTo({ top: spot.y, behavior: "instant" });
        const rows = document.querySelectorAll(ROWS);
        for (const [i, x] of Object.entries(spot.rows)) rows[Number(i)]?.scrollTo({ left: x, behavior: "instant" });
        // Mais um pouco, porque o navegador e as imagens ainda podem mudar a altura.
        if (now - ready > 250) return stop();
      }
    }
    requestAnimationFrame(tick);
  };
  tick();
}

/** Acompanha a pessoa pelo app. Fica uma vez só, no layout. */
export function Trail() {
  const path = usePathname();
  const search = useSearchParams().toString();

  useEffect(() => {
    const scrolled = (e: Event) => {
      if (e.target === document) return remember((s) => (s.y = Math.round(scrollY)));
      const row = e.target as Element;
      if (row.matches?.(ROWS)) remember((s) => (s.rows[[...document.querySelectorAll(ROWS)].indexOf(row)] = Math.round(row.scrollLeft)));
    };
    const leaving = () => {
      write("lugares", Object.fromEntries(spots));
      write("posicoes", [...seen].slice(-MANY));
    };
    addEventListener("scroll", scrolled, { capture: true, passive: true });
    addEventListener("pagehide", leaving);
    return () => {
      removeEventListener("scroll", scrolled, { capture: true });
      removeEventListener("pagehide", leaving);
    };
  }, []);

  useLayoutEffect(() => {
    arrive();
    if (current) seen.add(current);
    trail = walk(trail, { path, url: path + (search && `?${search}`), key: steps?.currentEntry?.key });
    write("caminho", trail);
    if (returned !== path) returned = null;
    else if (restore) goToSpot();
    restore = false;
  }, [path, search]);

  return null;
}

/** Volta para a tela de onde a pessoa veio, como ela estava. false: ela não veio de nenhuma. */
function goBack(router: ReturnType<typeof useRouter>, to = previous(trail)) {
  if (!to) return false;
  if (to.key && steps?.entries().some((s) => s.key === to.key)) steps.traverseTo(to.key);
  else {
    // Navegador sem essa parte do histórico: abre a tela de novo, e ela se arruma como se fosse a volta.
    returned = to.path;
    restore = true;
    router.push(to.url, { scroll: false });
  }
  return true;
}

/** Para um botão que termina a tela e volta para href. */
export function useGoBack(href: string) {
  const router = useRouter();
  return () => {
    const to = previous(trail);
    if (to?.path !== href || !goBack(router, to)) router.replace(href);
  };
}

/** A seta do topo: volta para a tela de onde a pessoa veio, como ela estava. Sem uma, vai para href. */
export function BackArrow({ href }: { href: string }) {
  const router = useRouter();
  return (
    <Link
      href={href}
      className="round"
      aria-label="Voltar"
      onClick={(e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        if (goBack(router)) e.preventDefault();
      }}
    >
      <svg viewBox="0 0 24 24" aria-hidden>
        <path d="M15 5l-7 7 7 7" />
      </svg>
    </Link>
  );
}

/** Um useState que a pessoa encontra como deixou quando volta para a tela. */
export function useKept<T>(name: string, initial: T): [T, Dispatch<SetStateAction<T>>] {
  const [value, setValue] = useState(initial);
  const [ready, setReady] = useState(false);
  const key = `${name} ${usePathname()}`;
  useLayoutEffect(() => {
    arrive();
    if (returned === location.pathname) setValue((now) => read(key, now));
    setReady(true);
  }, [key]);
  useEffect(() => {
    if (ready) write(key, value);
  }, [key, ready, value]);
  return [value, setValue];
}
