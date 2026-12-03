import type { PackingBoxesMatrixColumn } from "@shared/api/generated/models";

import ListPDFGenerator from "./ListPDFGenerator";
import type { PackingBoxesMatrixPDFProps } from "./PackingBoxesMatrixPDF";

type PackingBoxesMatrixPDFGeneratorProps = Omit<
  PackingBoxesMatrixPDFProps,
  "columns" | "data"
> & {
  columns: PackingBoxesMatrixColumn[] | null;
  data: PackingBoxesMatrixPDFProps["data"] | null;
  filename: string;
  buttonText: string;
};

export default function PackingBoxesMatrixPDFGenerator({
  columns,
  data,
  filename,
  buttonText,
  ...documentProps
}: PackingBoxesMatrixPDFGeneratorProps) {
  return (
    <ListPDFGenerator
      data={data}
      isReady={!!columns && columns.length > 0}
      filename={filename}
      buttonText={buttonText}
      documentLoader={() => import("./PackingBoxesMatrixPDF")}
      documentProps={{
        ...documentProps,
        columns: columns ?? [],
        data: data ?? [],
      }}
    />
  );
}
