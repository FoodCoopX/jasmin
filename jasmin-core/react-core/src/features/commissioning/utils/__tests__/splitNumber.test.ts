import { describe, expect, it } from "vitest";
import { splitAtDecimalMark } from "../splitNumber";

describe("splitAtDecimalMark", () => {
  it("cuts before the last decimal mark and keeps a number without one whole", () => {
    expect(splitAtDecimalMark("1.250,50", ",")).toEqual({
      whole: "1.250",
      fraction: ",50",
    });
    expect(splitAtDecimalMark("1.250", ",")).toEqual({
      whole: "1.250",
      fraction: "",
    });
  });
});
