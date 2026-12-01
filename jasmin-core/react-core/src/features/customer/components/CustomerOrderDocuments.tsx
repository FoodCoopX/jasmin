import { FilePdfOutlined } from "@ant-design/icons";
import { Button, Typography } from "antd";
import { useTranslation } from "react-i18next";
import {
  useCommissioningDeliveryNotesRetrieve,
  useCommissioningInvoicesRetrieve,
} from "@shared/api/generated/commissioning/commissioning";
import { openStoredPdf } from "@shared/utils";
import type { OrderDocuments } from "@features/customer/utils/orderDocuments";

const { Text } = Typography;

interface DocumentLinkProps {
  label: string;
  number: string | null | undefined;
  file: string | null | undefined;
}

/** Opens a document's stored PDF; disabled until there is one. */
function DocumentLink({ label, number, file }: DocumentLinkProps) {
  return (
    <Button
      type="link"
      icon={<FilePdfOutlined />}
      disabled={!file}
      onClick={() => file && openStoredPdf(file)}
      className="customer-order-document"
    >
      {label}
      {number && <span className="document-number-suffix">#{number}</span>}
    </Button>
  );
}

/**
 * The order's delivery note and invoice. A document is fetched only once it is
 * finalized, the state in which the customer may read it.
 */
export default function CustomerOrderDocuments({
  documents,
}: {
  documents: OrderDocuments;
}) {
  const { t } = useTranslation();
  const { deliveryNote: deliveryNoteRef, invoice: invoiceRef } = documents;

  const { data: deliveryNote } = useCommissioningDeliveryNotesRetrieve(
    deliveryNoteRef?.id ?? "",
    { query: { enabled: Boolean(deliveryNoteRef?.finalized) } },
  );
  const { data: invoice } = useCommissioningInvoicesRetrieve(
    invoiceRef?.id ?? "",
    { query: { enabled: Boolean(invoiceRef?.finalized) } },
  );

  // If the invoice was cancelled, ``cancelled_by_invoice`` points at the
  // storno. Don't serve a cancelled invoice as a valid document — disclose
  // the cancellation and offer the storno instead.
  const stornoId = invoice?.cancelled_by_invoice ?? null;
  const { data: storno } = useCommissioningInvoicesRetrieve(stornoId ?? "", {
    query: { enabled: !!stornoId },
  });

  return (
    <div className="customer-order-documents">
      <div className="customer-order-documents__label">
        {t("customer.documents")}
      </div>
      <DocumentLink
        label={t("customer.delivery_note")}
        number={deliveryNoteRef?.finalized ? deliveryNoteRef.number : null}
        file={deliveryNote?.file}
      />
      <DocumentLink
        label={t("customer.invoice")}
        number={invoiceRef?.finalized ? invoiceRef.number : null}
        file={stornoId ? null : invoice?.file}
      />
      {stornoId && (
        <>
          <Text type="danger" className="text-12">
            {t("customer.invoice_cancelled")}
          </Text>
          <DocumentLink
            label={t("customer.storno")}
            number={
              storno?.invoice_number
                ? `${storno.prefix ?? ""}${storno.invoice_number}`
                : null
            }
            file={storno?.file}
          />
        </>
      )}
    </div>
  );
}
