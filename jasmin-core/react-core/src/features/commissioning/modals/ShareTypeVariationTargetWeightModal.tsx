import { useActiveStatusColumn, useNumberFormat, useTimeBoundColumns } from "@hooks/index";
import {
  commissioningShareTypeVariationTargetWeightsCreate,
  commissioningShareTypeVariationTargetWeightsDestroy,
  commissioningShareTypeVariationTargetWeightsPartialUpdate,
  getCommissioningShareTypeVariationTargetWeightsListQueryKey,
  useCommissioningShareTypeVariationTargetWeightsList,
} from "@shared/api/generated/commissioning/commissioning";
import type { ShareTypeVariationTargetWeight } from "@shared/api/generated/models/shareTypeVariationTargetWeight";
import type { EditableColumnConfig, TableRecord } from "@shared/tables/BasicEditableTable/types";
import dayjs from "dayjs";
import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import TimeBoundEditorModal, { type TimeBoundModalApi } from "./TimeBoundEditorModal";

// Module-level so the editor's table keeps the same API functions across
// renders.
const TARGET_WEIGHT_API: TimeBoundModalApi<ShareTypeVariationTargetWeight> = {
  create: (targetWeight) =>
    commissioningShareTypeVariationTargetWeightsCreate(targetWeight),
  partialUpdate: (id, targetWeight) =>
    commissioningShareTypeVariationTargetWeightsPartialUpdate(id, targetWeight),
  destroy: (id) => commissioningShareTypeVariationTargetWeightsDestroy(id),
};

interface ShareTypeVariationTargetWeightModalProps {
  visible: boolean;
  onClose: () => void;
  share_type_variation: string | null;
  share_type_variation_name: string;
  /** The size's validity, which the pickers keep its target weights in. */
  sizeValidFrom?: string | null;
  sizeValidUntil?: string | null;
  onSave?: () => void;
}

/** What a share of the size should weigh, each value for whole weeks. */
export default function ShareTypeVariationTargetWeightModal({
  visible,
  onClose,
  share_type_variation,
  share_type_variation_name,
  sizeValidFrom,
  sizeValidUntil,
  onSave,
}: ShareTypeVariationTargetWeightModalProps) {
  const { t } = useTranslation();
  const { format } = useNumberFormat();
  const activeStatusColumn = useActiveStatusColumn({
    defaultSortOrder: "descend",
  });
  const withinPeriod = useMemo(
    () =>
      sizeValidFrom
        ? {
            from: dayjs(sizeValidFrom),
            until: sizeValidUntil ? dayjs(sizeValidUntil) : null,
          }
        : null,
    [sizeValidFrom, sizeValidUntil],
  );
  const { validFromColumn, validUntilColumn } = useTimeBoundColumns({
    overlapGroup: ["share_type_variation"],
    withinPeriod,
  });

  const columns = useMemo<EditableColumnConfig<TableRecord>[]>(
    () => [
      activeStatusColumn,
      validFromColumn,
      validUntilColumn,
      {
        title: t("commissioning.target_weight"),
        dataIndex: "target_weight",
        key: "target_weight",
        inputType: "positive_decimal3",
        required: true,
        width: "8em",
        suffix: "kg",
        align: "center",
        render: (weight: unknown) =>
          weight != null && weight !== ""
            ? `${format(Number(weight), 3)} kg`
            : null,
      },
    ],
    [t, format, activeStatusColumn, validFromColumn, validUntilColumn],
  );

  return (
    <TimeBoundEditorModal<ShareTypeVariationTargetWeight>
      visible={visible}
      onClose={onClose}
      title={
        <div>
          {t("commissioning.target_weights_for_size")} {share_type_variation_name}
        </div>
      }
      width={600}
      fkField="share_type_variation"
      fkValue={share_type_variation}
      intro={<div className="mb-1em">{t("commissioning.target_weights_intro")}</div>}
      pagination={false}
      columns={columns}
      listHook={useCommissioningShareTypeVariationTargetWeightsList}
      getListQueryKey={getCommissioningShareTypeVariationTargetWeightsListQueryKey}
      api={TARGET_WEIGHT_API}
      onSave={onSave}
    />
  );
}
