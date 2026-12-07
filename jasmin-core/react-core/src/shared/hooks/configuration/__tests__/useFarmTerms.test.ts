import { afterEach, describe, expect, it, vi } from "vitest";
import { renderHook } from "@testing-library/react";

import i18n, { applyFarmTerms } from "@shared/i18n";
import { DEFAULT_TERMS } from "@shared/i18n/terms";
import { makeUseTenantMock, type UseTenantMockShape } from "../../../../test/tenantMock";
import { useFarmTerms } from "../useFarmTerms";

let tenantMock: UseTenantMockShape = makeUseTenantMock();

vi.mock("../useTenant", () => ({ useTenant: () => tenantMock }));

const word = () => i18n.t("terms.station", { lng: "de" });

describe("useFarmTerms", () => {
  afterEach(() => {
    applyFarmTerms(DEFAULT_TERMS);
  });

  it("takes the farm's words from its settings once signed in", () => {
    tenantMock = makeUseTenantMock({
      tenant: { station_term: "pickup_location" },
      getSetting: (key) => (key === "station_term" ? "depot" : null),
    });

    renderHook(() => useFarmTerms());

    expect(word()).toBe("Depot");
  });

  it("takes them from the anonymous tenant payload before sign-in", () => {
    tenantMock = makeUseTenantMock({
      tenant: { station_term: "pickup_location", share_term: "product_share" },
      getSetting: () => undefined,
    });

    renderHook(() => useFarmTerms());

    expect(word()).toBe("Abholort");
    expect(i18n.t("terms.share_type", { lng: "de" })).toBe("Produktanteil");
  });

  it("keeps the shipped words while neither names one", () => {
    tenantMock = makeUseTenantMock({ tenant: {}, getSetting: () => null });

    renderHook(() => useFarmTerms());

    expect(word()).toBe("Verteilstation");
  });
});
