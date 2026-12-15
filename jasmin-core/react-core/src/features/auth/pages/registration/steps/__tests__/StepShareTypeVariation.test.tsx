/**
 * Registration step 2 (the share): once a share is chosen, its summary names
 * the share type and the size, the size by its name where it has one and by
 * its translated size otherwise.
 */
import { render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";

import type { StepProps } from "../../types";

const catalogue = vi.hoisted(() => ({
  variations: [] as Record<string, unknown>[],
}));

vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string, fallback?: unknown) =>
      typeof fallback === "string" ? fallback : key,
    i18n: { language: "de", changeLanguage: () => Promise.resolve() },
  }),
  Trans: ({ children }: { children?: ReactNode }) => <>{children}</>,
  initReactI18next: { type: "3rdParty", init: () => {} },
}));

vi.mock("@hooks/index", async () => {
  const { useShareTypeVariationSizeOptions } = await vi.importActual<
    typeof import("@hooks/useShareTypeVariationSizeOptions")
  >("@hooks/useShareTypeVariationSizeOptions");
  return {
    useAllShareTypeVariations: () => ({ shareTypeVariations: catalogue.variations }),
    useCurrency: () => ({ formatCurrency: (value: number) => `${value} €` }),
    useShareTypes: () => ({ shareTypes: [] }),
    useShareTypeVariationSizeOptions,
  };
});

vi.mock("@features/abos/modals/NewSubscriptionModal", () => ({
  default: () => null,
}));

import StepShareTypeVariation from "../StepShareTypeVariation";

const props = (variationId: string): StepProps => ({
  data: { share_type_variation_id: variationId, quantity: 2 } as StepProps["data"],
  update: vi.fn(),
  next: vi.fn(),
  back: vi.fn(),
});

describe("StepShareTypeVariation", () => {
  it.each([
    ["Family box", "2 × Vegetables Family box"],
    ["", "2 × Vegetables commissioning.M"],
  ])("sums up the chosen share whose size is named %j as %j", (sizeName, shown) => {
    catalogue.variations = [
      { value: "stv-1", share_type_name: "Vegetables", size: "M", size_name: sizeName },
    ];

    render(<StepShareTypeVariation {...props("stv-1")} />);

    expect(screen.getByText(shown)).toBeInTheDocument();
  });
});
