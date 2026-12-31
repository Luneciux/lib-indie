import { expect, test } from "vitest";
import { loanTime } from "@/lib/dates";

test("o tempo do empréstimo, do dia em que saiu ao atraso", () => {
  const lent = new Date("2026-12-20T15:00:00Z");
  const at = (now: string, due = "2026-12-30") => loanTime(lent, due, now);
  expect(at("2026-12-20")).toEqual({ note: "volta em 10 dias", late: false, spent: 0 });
  expect(at("2026-12-25").spent).toBe(0.5);
  expect(at("2026-12-29").note).toBe("volta amanhã");
  expect(at("2026-12-30")).toEqual({ note: "volta hoje", late: false, spent: 1 });
  expect(at("2026-12-31")).toEqual({ note: "atrasado 1 dia", late: true, spent: 1 });
  expect(at("2026-12-20", "2027-03-10").note).toBe("até 10 de mar.");
  expect(at("2026-12-20", "2026-12-20").spent).toBe(1);
});
