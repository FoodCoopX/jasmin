import type { ShareArticle } from "@shared/api/generated/models";

type PackingSteps = Pick<
  ShareArticle,
  "packing_step_kg" | "packing_step_pieces" | "packing_step_bunches"
>;

// Mirror of ``ShareArticle.DEFAULT_PACKING_STEPS`` on the server: whole pieces
// and bunches, 50 g, and a tenth of any other unit.
const DEFAULT_STEPS: Record<string, number> = { KG: 0.05, PCS: 1, BUNCH: 1 };
const DEFAULT_STEP = 0.1;

const OWN_STEP: Record<string, keyof PackingSteps> = {
  KG: "packing_step_kg",
  PCS: "packing_step_pieces",
  BUNCH: "packing_step_bunches",
};

/** The step a share's amount of ``article`` comes in, in ``unit``: the
 *  article's own, else the default for the unit
 *  (``ShareArticle.packing_step`` on the server). */
export function packingStep(
  article: PackingSteps | undefined,
  unit: string | null | undefined,
): number {
  const field = unit ? OWN_STEP[unit] : undefined;
  const own = field && article ? Number(article[field]) : NaN;
  if (own > 0) return own;
  return (unit && DEFAULT_STEPS[unit]) || DEFAULT_STEP;
}

/** How many decimals a step (or an amount in it) shows: 0.05 two, 1 none. */
export function decimalsOf(value: number): number {
  return String(value).split(".")[1]?.length ?? 0;
}

/** Whether ``amount`` is a whole number of ``step``s, float noise aside. */
export function fitsPackingStep(amount: number, step: number): boolean {
  const steps = amount / step;
  return Math.abs(steps - Math.round(steps)) < 1e-6;
}
