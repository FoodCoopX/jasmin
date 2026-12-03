import type { FormInstance } from "antd";
import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import type { EditableColumnConfig, TableRecord } from "@shared/tables/BasicEditableTable/types";
import ToolTipIcon from "@shared/ui/ToolTipIcon";
import { useWashingCleaningVisibility } from "@hooks/index";

export const useWashingCleaningColumns = () => {
  const { t } = useTranslation();
  const { showsWashing, showsCleaning } = useWashingCleaningVisibility();

  // Washing and cleaning take the goods out of the long-term storage into the
  // short-term one, so a washed or cleaned line comes from the long-term
  // storage, as the server books it either way. The long-term tick comes with
  // them; unticking one (they exclude each other, so it leaves neither) gives
  // the row back the mark it was loaded with, unless that mark came with
  // washing or cleaning too.
  const handleWashingCleaningChange = useMemo(() => {
    return (value: unknown, record: TableRecord, _form: FormInstance, fieldName: string): Record<string, unknown> | undefined => {
      if (value !== true) {
        const ownMark =
          !record.washing && !record.cleaning && !!record.comes_from_long_term_storage;
        return { comes_from_long_term_storage: ownMark };
      }
      if (fieldName === "washing") {
        return { cleaning: false, comes_from_long_term_storage: true };
      }
      if (fieldName === "cleaning") {
        return { washing: false, comes_from_long_term_storage: true };
      }
      return undefined;
    };
  }, []);

  // The checkbox of hidden washing or cleaning stays out.
  const washingCleaningColumns = useMemo<EditableColumnConfig<TableRecord>[]>(
    () =>
      (
        [
          {
            title: (
              <>
                {t("commissioning.wash")}
                <ToolTipIcon title={t("tooltip.washing_checkbox")} />
              </>
            ),
            dataIndex: "washing",
            key: "washing",
            inputType: "checkbox",
            required: false,
            onFieldChange: handleWashingCleaningChange,
          },
          {
            title: (
              <>
                {t("commissioning.clean")}
                <ToolTipIcon title={t("tooltip.cleaning_checkbox")} />
              </>
            ),
            dataIndex: "cleaning",
            key: "cleaning",
            inputType: "checkbox",
            required: false,
            onFieldChange: handleWashingCleaningChange,
          },
          {
            title: (
              <>
                {t("commissioning.comes_from_long_term_storage")}
                <ToolTipIcon title={t("tooltip.comes_from_long_term_storage")} />
              </>
            ),
            dataIndex: "comes_from_long_term_storage",
            key: "comes_from_long_term_storage",
            inputType: "checkbox",
            required: false,
            disabled: (record: TableRecord) => !!record.washing || !!record.cleaning,
          },
        ] satisfies EditableColumnConfig<TableRecord>[]
      ).filter(
        (column) =>
          (showsWashing || column.dataIndex !== "washing") &&
          (showsCleaning || column.dataIndex !== "cleaning"),
      ),
    [t, handleWashingCleaningChange, showsWashing, showsCleaning],
  );

  return { washingCleaningColumns };
};
