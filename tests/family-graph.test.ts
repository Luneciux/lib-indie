import { describe, expect, it } from "vitest";
import { layoutFamilies } from "@/lib/family-graph";

const family = (id: string, ...houses: string[]) => ({ id, houses: houses.map((h) => ({ id: h })) });

describe("grafo de todas as famílias", () => {
  it("põe a casa em comum uma vez só, entre as duas famílias", () => {
    const { houses } = layoutFamilies([family("a", "minha", "a1", "a2"), family("b", "minha", "b1")]);
    expect(houses.map((h) => h.id)).toEqual(["a1", "a2", "minha", "b1"]);
    expect(houses[2].families).toEqual([0, 1]);
  });

  it("não sobrepõe famílias que têm só a mesma casa", () => {
    const { width, families } = layoutFamilies([family("a", "minha"), family("b", "minha"), family("c", "minha")]);
    const xs = families.map((f) => f.x);
    expect(xs[1] - xs[0]).toBeGreaterThanOrEqual(160);
    expect(xs[2] - xs[1]).toBeGreaterThanOrEqual(160);
    expect(xs[0]).toBeGreaterThan(0);
    expect(xs[2]).toBeLessThan(width);
  });

  it("dá uma coluna a quem está sem casa, na família dele", () => {
    const { houses } = layoutFamilies([family("a", "a1"), family("b", "b1")], { loose: ["b"] });
    expect(houses.map((h) => [h.id, h.loose])).toEqual([["a1", false], ["b1", false], ["b", true]]);
  });
});
