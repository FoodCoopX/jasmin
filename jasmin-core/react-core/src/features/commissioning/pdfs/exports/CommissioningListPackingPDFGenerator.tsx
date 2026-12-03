import type { CommissioningListPackingPDFProps } from "./CommissioningListPackingPDF";
import ListPDFGenerator from "./ListPDFGenerator";

// ``CommissioningListPackingPDF`` is NOT statically imported — see
// ListPDFGenerator's docstring. The lazy factory keeps
// @react-pdf/renderer + the PDF template out of the page's eager bundle.

type CommissioningListPackingPDFGeneratorProps = Omit<
  CommissioningListPackingPDFProps,
  "groups"
> & {
  groups: CommissioningListPackingPDFProps["groups"] | null;
  /** False while some of the groups' rows are still loading. */
  isReady?: boolean;
  filename: string;
  buttonText: string;
};

export default function CommissioningListPackingPDFGenerator({
  groups,
  isReady,
  filename,
  buttonText,
  ...documentProps
}: CommissioningListPackingPDFGeneratorProps) {
  return (
    <ListPDFGenerator
      // ``groups`` is already filtered to non-empty share options in the
      // page, so an empty array here means "nothing to export" — disabled.
      data={groups}
      isReady={isReady}
      filename={filename}
      buttonText={buttonText}
      documentLoader={() => import("./CommissioningListPackingPDF")}
      documentProps={{ ...documentProps, groups: groups ?? [] }}
    />
  );
}
