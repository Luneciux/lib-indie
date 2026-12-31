import type { Viewport } from "next";
import { Source_Serif_4 } from "next/font/google";
import { redirect } from "next/navigation";
import { BibleReader } from "@/components/bible-reader";
import { getDb } from "@/db";
import { chapterKey } from "@/lib/bible";
import { planReadings } from "@/lib/bible-reader";
import { researchedLinks } from "@/lib/bible-research";
import { relatedBooks } from "@/lib/bible-shelf";
import { getBibleReads, getBibleStops } from "@/lib/bible-reads";
import { today } from "@/lib/dates";
import { getShelf } from "@/lib/library";
import { hasNvi } from "@/lib/nvi";
import { getRoadmaps } from "@/lib/roadmaps";
import { requireUser } from "@/lib/session";
import { showsBible } from "@/lib/taste";
import "./leitor.css";

const serif = Source_Serif_4({ subsets: ["latin"], variable: "--serif", style: ["normal", "italic"] });

export const viewport: Viewport = { viewportFit: "cover" };

/** O texto da Bíblia, para quem quer ler aqui. Com um plano, abre na leitura de hoje dele; com um livro e um capítulo, abre ali. */
export default async function LerBiblia({ searchParams }: { searchParams: Promise<{ plano?: string; livro?: string; capitulo?: string }> }) {
  const { plano, livro, capitulo } = await searchParams;
  const user = await requireUser(plano ? `/biblia/ler?plano=${encodeURIComponent(plano)}` : livro ? `/biblia/ler?livro=${encodeURIComponent(livro)}&capitulo=${encodeURIComponent(capitulo ?? "1")}` : "/biblia/ler");
  const db = getDb();
  if (!(await showsBible(db, user.id))) redirect("/biblia");
  const [reads, stops, roadmaps, shelf, researched] = await Promise.all([getBibleReads(db, user.id), getBibleStops(db, user.id), getRoadmaps(db, user.id), getShelf(db, user.id), researchedLinks(db)]);
  const plans = planReadings(roadmaps, reads, stops);
  const day = today();
  return <BibleReader nvi={hasNvi()} related={relatedBooks(shelf, researched)} className={serif.variable} plans={plans} at={livro ? { book: livro, chapter: Number(capitulo ?? 1) } : null} first={plans.find((p) => p.id === plano)?.id ?? null} readToday={reads.filter((r) => r.day === day).map(chapterKey)} />;
}
