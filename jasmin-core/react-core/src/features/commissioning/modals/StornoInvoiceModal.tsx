import { Input, Modal, Space, Typography } from "antd";
import { useState } from "react";
import { useTranslation } from "react-i18next";

import { CancelIcon } from "@shared/icons";

const { Text } = Typography;

interface StornoInvoiceModalProps {
  open: boolean;
  /** Human-readable invoice number shown in the body. */
  invoiceLabel: string;
  /** Whether the storno is being created. */
  loading: boolean;
  onCancel: () => void;
  /** Called with the (non-empty) correction reason when confirmed. */
  onConfirm: (reason: string) => void;
}

/**
 * Confirm dialog for cancelling (Storno) a finalized reseller invoice. Owns the
 * correction-reason input; the parent handles the actual mutation + PDF upload.
 */
export default function StornoInvoiceModal({
  open,
  invoiceLabel,
  loading,
  onCancel,
  onConfirm,
}: StornoInvoiceModalProps) {
  const { t } = useTranslation();
  const [reason, setReason] = useState("");

  // Reset the reason every time the dialog opens.
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) setReason("");
  }

  return (
    <Modal
      open={open}
      title={
        <Space>
          <CancelIcon className="text-error" />
          {t("commissioning.create_storno")}
        </Space>
      }
      // Closing the dialog wouldn't stop a cancellation already on its way.
      onCancel={loading ? undefined : onCancel}
      cancelButtonProps={{ disabled: loading }}
      onOk={() => onConfirm(reason)}
      confirmLoading={loading}
      okText={t("commissioning.create_storno")}
      okButtonProps={{ danger: true, disabled: !reason.trim() }}
    >
      <div className="mb-16">
        <Text>
          {t("commissioning.storno_for_invoice")}:{" "}
          <Text strong>{invoiceLabel}</Text>
        </Text>
      </div>
      <p className="modal-intro">{t("commissioning.storno_intro")}</p>
      <div>
        <Text>{t("commissioning.correction_reason")} *</Text>
        <Input.TextArea
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          rows={3}
          placeholder={t("commissioning.storno_reason_placeholder")}
          className="mt-8"
        />
      </div>
    </Modal>
  );
}
