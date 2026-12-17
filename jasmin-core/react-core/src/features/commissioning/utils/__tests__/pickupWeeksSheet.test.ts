import type { TFunction } from "i18next";
import { describe, expect, it } from "vitest";

import type {
  PackingBoxesMatrixAddOn,
  PackingBoxesMatrixColumn,
  StationPickupMember,
  StationPickupMemberWeek,
} from "@shared/api/generated/models";

import { PICKUP_WEEKS_PER_SHEET, memberBoxLabels } from "../pickupWeeksSheet";

// Names a size by the last part of its key: "commissioning.M" reads "M", so
// the labels below read as the sheet prints them.
const t = ((key: string) => key.split(".").at(-1)) as unknown as TFunction;

const BREAD: PackingBoxesMatrixAddOn = {
  variation_id: "var-bread",
  size: "M",
  size_name: "",
  sort_order: 1,
  share_type_id: "st-bread",
  share_type_short_name: "Brot",
  share_type_sort_index: 1,
  is_packed_bulk: false,
};

const column = (
  size: string,
  {
    shareType = "Gemüse",
    addOns = [] as PackingBoxesMatrixAddOn[],
    sizeName = "",
  } = {},
): PackingBoxesMatrixColumn => ({
  key: `combo_${shareType}-${size}|${addOns.map((addOn) => addOn.variation_id).join("-")}`,
  base_variation_id: `${shareType}-${size}`,
  base_size: size,
  base_size_name: sizeName,
  base_sort_order: 1,
  base_share_type_id: `st-${shareType}`,
  base_share_type_name: shareType,
  base_share_type_short_name: shareType,
  base_share_type_sort_index: 0,
  base_is_packed_bulk: false,
  add_ons: addOns,
  count: 1,
});

const SMALL = column("S");
const MEDIUM = column("M");
const MEDIUM_BREAD = column("M", { addOns: [BREAD] });

const collects = (boxes: Record<string, number>): StationPickupMemberWeek => ({
  status: "collects",
  boxes,
});
const NONE: StationPickupMemberWeek = { status: "none", boxes: {} };

const member = (weeks: StationPickupMemberWeek[]): StationPickupMember => ({
  id: "member-1",
  name: "Anna",
  weeks,
});

describe("memberBoxLabels", () => {
  it("names the member's box from the first week they have one, and only the weeks it differs", () => {
    const labels = memberBoxLabels(
      member([
        NONE,
        collects({ [SMALL.key]: 1 }),
        { status: "joker", boxes: { [SMALL.key]: 1 } },
        collects({ [MEDIUM_BREAD.key]: 1 }),
      ]),
      [SMALL, MEDIUM_BREAD],
      t,
    );

    expect(labels).toEqual({
      usual: "S",
      byWeek: [null, null, null, "M + Brot M"],
    });
  });

  it("counts several boxes of a kind and lists several kinds", () => {
    const labels = memberBoxLabels(
      member([collects({ [MEDIUM.key]: 2, [SMALL.key]: 1 })]),
      [SMALL, MEDIUM],
      t,
    );

    expect(labels.usual).toBe("2× M, S");
  });

  it("names the share type where the farm has several", () => {
    const fruit = column("M", { shareType: "Obst" });

    const labels = memberBoxLabels(
      member([collects({ [MEDIUM.key]: 1, [fruit.key]: 1 })]),
      [MEDIUM, fruit],
      t,
    );

    expect(labels.usual).toBe("Gemüse M, Obst M");
  });

  it("names a size by its name where it has one, a named add-on in one size too", () => {
    const family = column("M", {
      sizeName: "Familienkiste",
      addOns: [{ ...BREAD, size: "ONE_SIZE", size_name: "Laib" }],
    });
    const honey = { ...BREAD, variation_id: "var-honey", share_type_short_name: "Honig", size: "ONE_SIZE" };
    const smallHoney = column("S", { addOns: [honey] });

    const labels = memberBoxLabels(
      member([collects({ [family.key]: 1, [smallHoney.key]: 1 })]),
      [family, smallHoney],
      t,
    );

    expect(labels.usual).toBe("Familienkiste + Brot Laib, S + Honig");
  });
});

describe("PICKUP_WEEKS_PER_SHEET", () => {
  it("fits eleven weeks beside the names on a landscape sheet", () => {
    expect(PICKUP_WEEKS_PER_SHEET).toBe(11);
  });
});
