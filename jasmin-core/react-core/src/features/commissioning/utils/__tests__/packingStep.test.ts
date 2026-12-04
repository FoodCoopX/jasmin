import { describe, expect, it } from "vitest";

import { fitsPackingStep, packingStep } from "../packingStep";

describe("packingStep", () => {
  it.each([
    ["KG", 0.05],
    ["PCS", 1],
    ["BUNCH", 1],
    ["G", 0.1],
    [null, 0.1],
  ])("takes the default for %s without the article's own", (unit, step) => {
    expect(packingStep(undefined, unit)).toBe(step);
    expect(packingStep({ packing_step_kg: null }, unit)).toBe(step);
  });

  it("takes the article's own step for the unit", () => {
    const article = { packing_step_kg: "0.001", packing_step_pieces: "0.500" };
    expect(packingStep(article, "KG")).toBe(0.001);
    expect(packingStep(article, "PCS")).toBe(0.5);
    expect(packingStep(article, "BUNCH")).toBe(1);
  });
});

describe("fitsPackingStep", () => {
  it.each([
    [2, 1, true],
    [1.5, 0.5, true],
    [0.3, 0.1, true],
    [0.01, 0.001, true],
    [1.6, 1, false],
    [0.25, 0.1, false],
  ])("says whether %s comes in steps of %s", (amount, step, fits) => {
    expect(fitsPackingStep(amount, step)).toBe(fits);
  });
});
