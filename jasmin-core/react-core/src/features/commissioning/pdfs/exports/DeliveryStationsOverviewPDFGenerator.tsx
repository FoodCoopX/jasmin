import type { DeliveryStationsOverviewPDFProps } from "./DeliveryStationsOverviewPDF";
import ListPDFGenerator from "./ListPDFGenerator";

type DeliveryStationsOverviewPDFGeneratorProps = Omit<
  DeliveryStationsOverviewPDFProps,
  "tours"
> & {
  tours: DeliveryStationsOverviewPDFProps["tours"] | null;
  filename: string;
  buttonText: string;
};

export default function DeliveryStationsOverviewPDFGenerator({
  tours,
  filename,
  buttonText,
  ...documentProps
}: DeliveryStationsOverviewPDFGeneratorProps) {
  return (
    <ListPDFGenerator
      data={tours}
      isReady={tours !== null && tours.length > 0}
      filename={filename}
      buttonText={buttonText}
      documentLoader={() => import("./DeliveryStationsOverviewPDF")}
      documentProps={{ ...documentProps, tours: tours ?? [] }}
    />
  );
}
