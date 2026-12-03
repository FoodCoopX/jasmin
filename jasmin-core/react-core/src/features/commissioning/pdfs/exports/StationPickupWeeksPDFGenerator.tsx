import type { TFunction } from "i18next";
import type { TenantInfo } from "./ListPDFSharedComponents";
import ListPDFGenerator from "./ListPDFGenerator";
import type { PickupWeeksPageData } from "./StationPickupWeeksPDF";

interface StationPickupWeeksPDFGeneratorProps {
  pages: PickupWeeksPageData[] | null;
  tenant: TenantInfo;
  filename: string;
  buttonText: string;
  t: TFunction;
}

export default function StationPickupWeeksPDFGenerator({
  pages,
  tenant,
  filename,
  buttonText,
  t,
}: StationPickupWeeksPDFGeneratorProps) {
  return (
    <ListPDFGenerator
      data={pages}
      isReady={pages !== null && pages.length > 0}
      filename={filename}
      buttonText={buttonText}
      documentLoader={() => import("./StationPickupWeeksPDF")}
      documentProps={{ pages: pages ?? [], tenant, t }}
    />
  );
}
