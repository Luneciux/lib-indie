import type { Db } from "@/db";
import { BIBLE } from "./bible";
import { today } from "./dates";
import { UserError } from "./library";
import { addDays, EVERY_DAY } from "./plan-days";
import { CLASSIC, type ClassicId } from "./ready-plans";
import { copyPlan, createRoadmap, getRoadmaps, isOver } from "./roadmaps";
import { getSetup, setSolo } from "./setup";
import { getTaste, setChristian } from "./taste";

// O plano que chega por um link, para quem talvez nunca tenha aberto o app.

const MAIN = BIBLE.filter((b) => b.part !== "deutero");
const CHAPTERS = MAIN.reduce((sum, b) => sum + b.chapters, 0);

/** Em quanto tempo ler a Bíblia toda. */
export const TERMS = [
  { days: 183, label: "6 meses" },
  { days: 365, label: "1 ano" },
  { days: 730, label: "2 anos" },
].map((t) => ({ ...t, perDay: Math.ceil(CHAPTERS / t.days) }));

/** Os planos que têm um link fixo, com a Bíblia toda, que qualquer pessoa pode mandar: /plano/cronologica. */
export const openPlan = (code: string) => CLASSIC.find((p) => p.id === code);

/** O plano da Bíblia toda que a pessoa já tem em andamento, para o link não criar outro igual. */
export async function getOpenPlan(db: Db, userId: string, id: ClassicId) {
  const found = (await getRoadmaps(db, userId)).find((p) => !isOver(p) && !p.bibleReady && !p.bibleMixed && p.bibleTimeline === (id === "cronologica") && MAIN.every((b) => p.bibleBooks.includes(b.id)));
  return found?.id ?? null;
}

/** Quem chega pelo link não precisa passar pela casa nem pelo perfil de leitor: o Início já abre com a leitura de hoje. */
async function skipSteps(db: Db, userId: string, bible: boolean) {
  const [setup, taste] = await Promise.all([getSetup(db, userId), getTaste(db, userId)]);
  if (!setup.ready && setup.alone) await setSolo(db, userId, true);
  if (bible && !taste) await setChristian(db, userId, true);
}

export async function startOpenPlan(db: Db, userId: string, code: string, days: number) {
  const plan = openPlan(code);
  if (!plan) throw new UserError("Este link não funciona mais.");
  if (!TERMS.some((t) => t.days === days)) throw new UserError("Escolha em quanto tempo ler.");
  // Dois toques seguidos, ou o link aberto de novo, não criam outro.
  const existing = await getOpenPlan(db, userId, plan.id);
  const startsOn = today();
  const id =
    existing ??
    (await createRoadmap(
      db,
      userId,
      { name: plan.name, startsOn, weekdays: EVERY_DAY, pace: null, bible: MAIN.map((b) => b.id), bibleEndsOn: addDays(startsOn, days - 1), bibleMixed: false, bibleTimeline: plan.id === "cronologica", bibleAgain: true },
      [],
    ));
  await skipSteps(db, userId, true);
  return id;
}

export async function copyFromLink(db: Db, userId: string, code: string, startsOn: string) {
  const { id, bible } = await copyPlan(db, userId, code, startsOn);
  await skipSteps(db, userId, bible);
  return id;
}
