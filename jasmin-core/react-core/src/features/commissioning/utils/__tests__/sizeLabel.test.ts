import { describe, expect, it } from "vitest";

import { getShareSizeLabelOrEmpty } from "../sizeLabel";

const labelOf = (size: string) => `label.${size}`;

describe("getShareSizeLabelOrEmpty", () => {
  it("shows the row's name where it has one, for one size too", () => {
    expect(getShareSizeLabelOrEmpty("M", labelOf, "Familienkiste")).toBe("Familienkiste");
    expect(getShareSizeLabelOrEmpty("ONE_SIZE", labelOf, "Brotbeutel")).toBe("Brotbeutel");
  });

  it("shows the size without a name, and nothing for a share type of one size", () => {
    expect(getShareSizeLabelOrEmpty("M", labelOf)).toBe("label.M");
    expect(getShareSizeLabelOrEmpty("M", labelOf, "")).toBe("label.M");
    expect(getShareSizeLabelOrEmpty("ONE_SIZE", labelOf, "")).toBe("");
    expect(getShareSizeLabelOrEmpty(null, labelOf, null)).toBe("");
  });
});
