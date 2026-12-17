import { renderHook } from "@testing-library/react";
import type { TFunction } from "i18next";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";

vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string, fallback?: unknown) =>
      typeof fallback === "string" ? fallback : key,
    i18n: { language: "de", changeLanguage: () => Promise.resolve() },
  }),
  Trans: ({ children }: { children?: ReactNode }) => children,
  initReactI18next: { type: "3rdParty", init: () => {} },
}));

import {
  getShareTypeVariationSizeLabelPure,
  useShareTypeVariationSizeOptions,
} from "../useShareTypeVariationSizeOptions";

const t = ((key: string) => key) as unknown as TFunction;

type SizeLabel = (size: string, name?: string | null) => string;

const hookLabel = (): SizeLabel =>
  renderHook(() => useShareTypeVariationSizeOptions()).result.current
    .getShareTypeVariationSizeLabel;
const pureLabel = (): SizeLabel => (size, name) =>
  getShareTypeVariationSizeLabelPure(size, t, name);

describe("the size label", () => {
  it.each([
    ["the hook", hookLabel],
    ["the pure getter", pureLabel],
  ])("is the row's name where it has one, in %s", (_, labelGetter) => {
    const label = labelGetter();
    expect(label("M", "Familienkiste")).toBe("Familienkiste");
    expect(label("ONE_SIZE", "Brotbeutel")).toBe("Brotbeutel");
    // A name is shown as written, never split like a list of codes.
    expect(label("M", "Groß, frisch")).toBe("Groß, frisch");
  });

  it.each([
    ["the hook", hookLabel],
    ["the pure getter", pureLabel],
  ])("is the translated size without a name, in %s", (_, labelGetter) => {
    const label = labelGetter();
    expect(label("FULL")).toBe("commissioning.FULL");
    expect(label("FULL", "")).toBe("commissioning.FULL");
    expect(label("FULL", null)).toBe("commissioning.FULL");
    expect(label("S,M", "")).toBe("commissioning.S, commissioning.M");
  });
});
