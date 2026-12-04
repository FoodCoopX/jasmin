/**
 * useWashingCleaningColumns: the wash, clean and long-term-storage checkboxes
 * of an order, offer or planning line, the first two only where the farm shows
 * washing and cleaning.
 */
import { renderHook } from "@testing-library/react";
import type { FormInstance } from "antd";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { TableRecord } from "@shared/tables/BasicEditableTable/types";

vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string, fallback?: unknown) =>
      typeof fallback === "string" ? fallback : key,
    i18n: { language: "de", changeLanguage: () => Promise.resolve() },
  }),
  Trans: ({ children }: { children?: React.ReactNode }) => <>{children}</>,
  initReactI18next: { type: "3rdParty", init: () => {} },
}));

// Whether the farm shows washing and cleaning, per test.
const shownWorkDays = vi.hoisted(() => ({ showsWashing: true, showsCleaning: true }));
vi.mock("@hooks/index", () => ({
  useWashingCleaningVisibility: () => shownWorkDays,
}));

import { useWashingCleaningColumns } from "../useWashingCleaningColumns";

const columns = () =>
  renderHook(() => useWashingCleaningColumns()).result.current.washingCleaningColumns;
const columnKeys = () => columns().map((column) => column.key);
const column = (key: string) => columns().find((each) => each.key === key)!;

const row = (values: Record<string, unknown>) =>
  ({ key: "r1", ...values }) as TableRecord;
const form = {} as FormInstance;

beforeEach(() => {
  shownWorkDays.showsWashing = true;
  shownWorkDays.showsCleaning = true;
});

describe("useWashingCleaningColumns", () => {
  it("offers washing, cleaning and the long-term storage", () => {
    expect(columnKeys()).toEqual(["washing", "cleaning", "comes_from_long_term_storage"]);
  });

  it("leaves out washing on a farm that hides it", () => {
    shownWorkDays.showsWashing = false;

    expect(columnKeys()).toEqual(["cleaning", "comes_from_long_term_storage"]);
  });

  it("keeps only the long-term storage on a farm that hides washing and cleaning", () => {
    shownWorkDays.showsWashing = false;
    shownWorkDays.showsCleaning = false;

    expect(columnKeys()).toEqual(["comes_from_long_term_storage"]);
  });

  it.each([
    ["washing", { cleaning: false, comes_from_long_term_storage: true }],
    ["cleaning", { washing: false, comes_from_long_term_storage: true }],
  ])("takes a line ticked for %s from the long-term storage", (key, changes) => {
    const onFieldChange = column(key).onFieldChange!;

    expect(onFieldChange(true, row({}), form, key)).toEqual(changes);
  });

  it.each([
    ["a row without the mark", row({}), false],
    ["a row the office marked itself", row({ comes_from_long_term_storage: true }), true],
    [
      "a row whose mark came with washing",
      row({ washing: true, comes_from_long_term_storage: true }),
      false,
    ],
  ])("gives %s back its long-term mark when washing is unticked", (_label, loaded, mark) => {
    const onFieldChange = column("washing").onFieldChange!;

    expect(onFieldChange(false, loaded, form, "washing")).toEqual({
      comes_from_long_term_storage: mark,
    });
  });

  it("locks the long-term storage while the line is washed or cleaned", () => {
    const disabled = column("comes_from_long_term_storage").disabled as (
      record: TableRecord,
    ) => boolean;

    expect(disabled(row({ washing: true }))).toBe(true);
    expect(disabled(row({ cleaning: true }))).toBe(true);
    expect(disabled(row({}))).toBe(false);
  });
});
