import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import type {
  EditableColumnConfig,
  TableRecord,
} from "@shared/tables/BasicEditableTable/types";
import { useUnitOptions } from "@hooks/index";
import { isFieldDisabled } from "@shared/utils";
import { useIsActiveColumn } from "./useIsActiveColumn";

/** An extra article is saved as one, in pieces, whatever the form sent. */
export const saveAsExtraArticle = (transformedData: Record<string, unknown>) => ({
  ...transformedData,
  is_extra: true,
  default_movement_unit: "PCS",
});

/**
 * The columns of the extra-article list, also used by an extra article's edit
 * dialog elsewhere. The prices column goes after the name; null leaves it out.
 */
export function useExtraArticleListColumns(
  priceModalColumn: EditableColumnConfig<TableRecord> | null,
): EditableColumnConfig<TableRecord>[] {
  const { t } = useTranslation();
  const { unitOptions } = useUnitOptions();
  const isActiveColumn = useIsActiveColumn();

  return useMemo(
    () =>
      [
        isActiveColumn,
        {
          title: <>{t("commissioning.article_number")}</>,
          dataIndex: "article_number",
          key: "article_number",
          inputType: "text",
          required: false,
          width: "6em",
          align: "left",
          fixed: true,
          sortable: true,
        },
        {
          title: <>{t("commissioning.name")}</>,
          dataIndex: "name",
          key: "name",
          inputType: "text",
          required: true,
          width: "20em",
          align: "left",
          sortable: true,
          disabled: isFieldDisabled,
        },
        ...(priceModalColumn ? [priceModalColumn] : []),
        {
          title: <>{t("commissioning.default_movement_unit")}</>,
          dataIndex: "default_movement_unit",
          key: "default_movement_unit",
          inputType: "select",
          required: false,
          disabled: true,
          readOnly: true,
          options: unitOptions,
          // Extras are constrained server-side to PCS only — keep the column
          // visible (so the value is shown), but never editable. The import
          // sets it on every row, so the template leaves it out.
          render: (value: unknown) => {
            const unitOption = unitOptions.find(
              (option: { value: string; label: string }) =>
                option.value === value,
            );
            return unitOption ? unitOption.label : String(value ?? "");
          },
        },
        {
          title: <>{t("commissioning.description")}</>,
          dataIndex: "description",
          key: "description",
          inputType: "text",
          required: false,
        },
      ] as EditableColumnConfig<TableRecord>[],
    [isActiveColumn, t, priceModalColumn, unitOptions],
  );
}
