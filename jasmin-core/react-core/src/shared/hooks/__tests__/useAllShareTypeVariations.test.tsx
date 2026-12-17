import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";

import { makeShareTypeVariation } from "@/test/modelFixtures";

vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string, fallback?: unknown) =>
      typeof fallback === "string" ? fallback : key,
    i18n: { language: "de", changeLanguage: () => Promise.resolve() },
  }),
  Trans: ({ children }: { children?: ReactNode }) => <>{children}</>,
  initReactI18next: { type: "3rdParty", init: () => {} },
}));

const variations = [
  makeShareTypeVariation({
    id: "v-m",
    share_type: "st-veg",
    share_type_name: "Gemüse",
    size: "M",
    size_name: "Familienkiste",
    valid_from: "2026-01-05",
  }),
  makeShareTypeVariation({
    id: "v-full",
    share_type: "st-veg",
    share_type_name: "Gemüse",
    size: "FULL",
    valid_from: "2026-01-05",
  }),
];

vi.mock("@shared/api/generated/commissioning/commissioning", () => ({
  commissioningShareTypeVariationsList: vi.fn(),
  getCommissioningShareTypeVariationsListQueryKey: (params: unknown) => ["variations", params],
  getCommissioningShareTypeVariationsListQueryOptions: (params: unknown) => ({
    queryKey: ["variations", params],
    queryFn: async () => variations,
  }),
}));

import { useAllShareTypeVariations } from "../useAllShareTypeVariations";

function wrapper({ children }: { children: ReactNode }) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}

describe("useAllShareTypeVariations", () => {
  it("labels a variation with its share type and its size's name, or the size without one", async () => {
    const shareTypes = [{ id: "st-veg" }];
    const { result } = renderHook(() => useAllShareTypeVariations(shareTypes), { wrapper });

    await waitFor(() => expect(result.current.shareTypeVariations).toHaveLength(2));
    expect(result.current.shareTypeVariations.map((option) => option.label)).toEqual([
      "Gemüse Familienkiste",
      "Gemüse commissioning.FULL",
    ]);
  });
});
