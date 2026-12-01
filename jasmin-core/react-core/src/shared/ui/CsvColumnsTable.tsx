import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import ReadOnlyReportTable from "@shared/tables/ReadOnlyReportTable";
import {
  isTemplateColumn,
  type CsvTemplateColumn,
} from "@shared/utils/csvTemplateColumns";

interface CsvColumnHelp {
  /** The CSV header exactly as the importer expects it. */
  field: string;
  required: boolean;
  meaning: ReactNode;
}

/**
 * The help table an import dialog shows for the columns its CSV takes: each
 * header, whether it is required and what it means. Built from the same
 * columns that generate the template, so it lists exactly the headers the
 * file has.
 */
export default function CsvColumnsTable({
  columns,
}: {
  columns: CsvTemplateColumn[];
}) {
  const { t } = useTranslation();
  const rows: CsvColumnHelp[] = columns.filter(isTemplateColumn).map((col) => ({
    field: String(col.dataIndex),
    required: col.required === true,
    meaning: col.help ?? "",
  }));
  return (
    <ReadOnlyReportTable<CsvColumnHelp>
      pagination={false}
      rowKey="field"
      dataSource={rows}
      columns={[
        {
          title: t("csv_upload.col_field"),
          dataIndex: "field",
          render: (field: string) => <code>{field}</code>,
        },
        {
          title: t("csv_upload.col_required"),
          dataIndex: "required",
          render: (required: boolean) =>
            required ? t("common.yes") : t("common.no"),
        },
        {
          title: t("csv_upload.col_meaning"),
          dataIndex: "meaning",
        },
      ]}
    />
  );
}
