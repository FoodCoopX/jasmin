import { describe, expect, it } from "vitest";

import type {
  PackingBoxesMatrixAddOn,
  PackingBoxesMatrixColumn,
} from "@shared/api/generated/models";
import {
  addressLines,
  crateVariationOf,
  deliveredBoxes,
  stationCrates,
} from "../stationDeliveryNote";

const addOn = (
  variationId: string,
  isPackedBulk = false,
): PackingBoxesMatrixAddOn => ({
  variation_id: variationId,
  size: "ONE_SIZE",
  size_name: "",
  sort_order: 1,
  share_type_id: `st-${variationId}`,
  share_type_short_name: variationId,
  share_type_sort_index: 1,
  is_packed_bulk: isPackedBulk,
});

const column = (
  baseVariationId: string | null,
  count: number,
  {
    baseLoose = false,
    addOns = [] as PackingBoxesMatrixAddOn[],
    sizeName = "",
  } = {},
): PackingBoxesMatrixColumn => ({
  key: `combo_${baseVariationId}|${addOns.map((each) => each.variation_id).join("-")}`,
  base_variation_id: baseVariationId,
  base_size: baseVariationId ? "M" : "",
  base_size_name: sizeName,
  base_sort_order: 1,
  base_share_type_id: baseVariationId ? "st-veg" : null,
  base_share_type_name: baseVariationId ? "Vegetables" : "",
  base_share_type_short_name: baseVariationId ? "Veg" : "",
  base_share_type_sort_index: 0,
  base_is_packed_bulk: baseLoose,
  add_ons: addOns,
  count,
});

describe("crateVariationOf", () => {
  it("packs a combination in its base's crate where the base is boxed", () => {
    expect(crateVariationOf(column("veg-M", 1, { addOns: [addOn("honey")] }))).toBe("veg-M");
  });

  it("packs it in its first boxed add-on's crate where the base lies loose or there is none", () => {
    expect(
      crateVariationOf(
        column("veg-M", 1, {
          baseLoose: true,
          addOns: [addOn("bread", true), addOn("honey")],
        }),
      ),
    ).toBe("honey");
    expect(crateVariationOf(column(null, 1, { addOns: [addOn("bread")] }))).toBe("bread");
  });

  it("packs a combination that lies loose entirely in no crate", () => {
    expect(
      crateVariationOf(column("veg-M", 1, { baseLoose: true, addOns: [addOn("bread", true)] })),
    ).toBeNull();
  });
});

describe("deliveredBoxes", () => {
  it("lists only the boxed sizes, adding up combinations that box the same", () => {
    const boxes = deliveredBoxes([
      column("veg-M", 3),
      column("veg-M", 2, { addOns: [addOn("bread", true)] }),
      column("veg-M", 1, { baseLoose: true, addOns: [addOn("honey")] }),
      column("veg-L", 4, { baseLoose: true, addOns: [addOn("bread", true)] }),
      column("veg-S", 0),
    ]);

    expect(
      boxes.map((box) => [
        box.base_variation_id,
        box.add_ons.map((each) => each.variation_id),
        box.count,
      ]),
    ).toEqual([
      ["veg-M", [], 5],
      [null, ["honey"], 1],
    ]);
    expect(boxes[1]).toMatchObject({ base_share_type_name: "", base_size: "" });
  });

  it("keeps a boxed base's size name and drops a loose base's", () => {
    const [boxed, loose] = deliveredBoxes([
      column("veg-M", 1, { sizeName: "Family box" }),
      column("veg-L", 1, { sizeName: "Big box", baseLoose: true, addOns: [addOn("honey")] }),
    ]);

    expect(boxed).toMatchObject({ base_size: "M", base_size_name: "Family box" });
    expect(loose).toMatchObject({ base_size: "", base_size_name: "" });
  });
});

describe("stationCrates", () => {
  it("adds up the boxes per crate in the order the combinations first use them, leaving out sizes without one", () => {
    const columns = [
      column("veg-L", 2),
      column("veg-M", 3),
      column("veg-M", 1, { addOns: [addOn("honey")] }),
      column("veg-S", 5),
      column("veg-XL", 0),
    ];

    expect(
      stationCrates(columns, {
        "veg-L": "Large crate",
        "veg-M": "E2",
        "veg-XL": "E2",
      }),
    ).toEqual([
      { name: "Large crate", count: 2 },
      { name: "E2", count: 4 },
    ]);
  });
});

describe("addressLines", () => {
  it("prints the name, the street and the ZIP code with the city, leaving out what is empty", () => {
    expect(addressLines("Farm shop", "Main St 1", "04109", "Leipzig")).toEqual([
      "Farm shop",
      "Main St 1",
      "04109 Leipzig",
    ]);
    expect(addressLines("Farm shop", null, "", "Leipzig")).toEqual([
      "Farm shop",
      "Leipzig",
    ]);
  });
});
