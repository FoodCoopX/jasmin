import type { OrderContentListItem } from "@shared/api/generated/models";

/** A delivery note or invoice an order's lines point to. */
export interface OrderDocumentRef {
  id: string;
  /** Prefix and number, as the document prints them. */
  number: string;
  /** Finalized documents are the ones the customer can open. */
  finalized: boolean;
}

export interface OrderDocuments {
  deliveryNote: OrderDocumentRef | null;
  invoice: OrderDocumentRef | null;
}

/**
 * The delivery note and invoice of the order the lines belong to. Every line
 * of one order points to the same documents, so the first line naming one
 * stands for all.
 */
export function findOrderDocuments(
  orderContents: OrderContentListItem[],
): OrderDocuments {
  const deliveryNoteLine = orderContents.find((item) => item.delivery_note_id);
  const invoiceLine = orderContents.find((item) => item.invoice_id);
  return {
    deliveryNote: deliveryNoteLine?.delivery_note_id
      ? {
          id: deliveryNoteLine.delivery_note_id,
          number: `${deliveryNoteLine.delivery_note_prefix ?? ""}${deliveryNoteLine.delivery_note_number ?? ""}`,
          finalized: orderContents.some(
            (item) => item.delivery_note_is_finalized,
          ),
        }
      : null,
    invoice: invoiceLine?.invoice_id
      ? {
          id: invoiceLine.invoice_id,
          number: `${invoiceLine.invoice_prefix ?? ""}${invoiceLine.invoice_number ?? ""}`,
          finalized: orderContents.some((item) => item.has_finalized_invoice),
        }
      : null,
  };
}
