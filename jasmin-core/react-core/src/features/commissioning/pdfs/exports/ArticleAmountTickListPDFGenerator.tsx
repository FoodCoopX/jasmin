import type { ArticleAmountTickListPDFProps } from "./ArticleAmountTickListPDF";
import ListPDFGenerator from "./ListPDFGenerator";

// ``ArticleAmountTickListPDF`` is NOT statically imported — it's dynamically
// loaded inside ListPDFGenerator's click handler. Keeps the PDF library out of
// this page's eager bundle. See ListPDFGenerator's docstring for the
// architecture. The washing / cleaning worksheets are the same document; the
// thin ``Washing``/``Cleaning`` wrappers pin its ``titleKey``.

export type ArticleAmountTickListPDFGeneratorProps = Omit<
  ArticleAmountTickListPDFProps,
  "data"
> & {
  data: ArticleAmountTickListPDFProps["data"] | null;
  filename: string;
  buttonText: string;
};

export default function ArticleAmountTickListPDFGenerator({
  data,
  filename,
  buttonText,
  ...documentProps
}: ArticleAmountTickListPDFGeneratorProps) {
  return (
    <ListPDFGenerator
      data={data}
      filename={filename}
      buttonText={buttonText}
      documentLoader={() => import("./ArticleAmountTickListPDF")}
      // ``data ?? []`` coerces the wrapper-input nullable shape into the
      // document's required ``T[]``. ListPDFGenerator disables the button when
      // ``data`` is null/undefined, so the loader never fires with empty data
      // at runtime — the coercion just satisfies the type system.
      documentProps={{ ...documentProps, data: data ?? [] }}
    />
  );
}
