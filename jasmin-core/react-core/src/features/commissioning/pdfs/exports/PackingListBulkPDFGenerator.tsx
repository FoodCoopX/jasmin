import type { PackingListBulkPDFProps } from "./PackingListBulkPDF";
import ListPDFGenerator from "./ListPDFGenerator";

type PackingListBulkPDFGeneratorProps = Omit<PackingListBulkPDFProps, "pages"> & {
  /** One station per entry; null (or empty) keeps the button disabled. */
  pages: PackingListBulkPDFProps["pages"] | null;
  filename: string;
  buttonText: string;
};

export default function PackingListBulkPDFGenerator({
  pages,
  filename,
  buttonText,
  ...documentProps
}: PackingListBulkPDFGeneratorProps) {
  return (
    <ListPDFGenerator
      data={pages}
      filename={filename}
      buttonText={buttonText}
      documentLoader={() => import("./PackingListBulkPDF")}
      documentProps={{ ...documentProps, pages: pages ?? [] }}
    />
  );
}
