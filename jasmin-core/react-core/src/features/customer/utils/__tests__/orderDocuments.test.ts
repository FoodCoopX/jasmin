import { describe, expect, it } from "vitest";
import type { OrderContentListItem } from "@shared/api/generated/models";
import { findOrderDocuments } from "../orderDocuments";

/** Fixture helper: only the document fields are read. */
const line = (item: Partial<OrderContentListItem>) =>
  item as OrderContentListItem;

describe("findOrderDocuments", () => {
  it("finds neither document on lines without them", () => {
    expect(findOrderDocuments([line({ id: "l-1" })])).toEqual({
      deliveryNote: null,
      invoice: null,
    });
  });

  it("takes each document from the first line naming it", () => {
    const documents = findOrderDocuments([
      line({
        delivery_note_id: "dn-A",
        delivery_note_prefix: "LS",
        delivery_note_number: "1",
        delivery_note_is_finalized: true,
      }),
      line({
        invoice_id: "inv-B",
        invoice_prefix: "RE",
        invoice_number: "2",
        has_finalized_invoice: false,
      }),
    ]);

    expect(documents).toEqual({
      deliveryNote: { id: "dn-A", number: "LS1", finalized: true },
      invoice: { id: "inv-B", number: "RE2", finalized: false },
    });
  });

  it("writes the number without a prefix where there is none", () => {
    const { deliveryNote } = findOrderDocuments([
      line({ delivery_note_id: "dn-A", delivery_note_number: "17" }),
    ]);
    expect(deliveryNote?.number).toBe("17");
  });
});
