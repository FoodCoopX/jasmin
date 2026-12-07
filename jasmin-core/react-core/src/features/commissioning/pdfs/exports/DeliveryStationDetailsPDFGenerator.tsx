import type { TFunction } from "i18next";
import type { PackingModeEnum } from "@shared/api/generated/models";
import type { StationDeliveryNoteDetails } from "@features/commissioning/utils/stationDeliveryNote";
import type { StationPageData, TenantInfo } from "./DeliveryStationDetailsPDF";
import ListPDFGenerator from "./ListPDFGenerator";

interface DeliveryStationDetailsPDFGeneratorProps {
  pages: StationPageData[] | null;
  packingMode: PackingModeEnum;
  tenant: TenantInfo;
  deliveryNote?: StationDeliveryNoteDetails;
  filename: string;
  buttonText: string;
  t: TFunction;
}

export default function DeliveryStationDetailsPDFGenerator({
  pages,
  packingMode,
  tenant,
  deliveryNote,
  filename,
  buttonText,
  t,
}: DeliveryStationDetailsPDFGeneratorProps) {
  return (
    <ListPDFGenerator
      data={pages}
      isReady={pages !== null && pages.length > 0}
      filename={filename}
      buttonText={buttonText}
      documentLoader={() => import("./DeliveryStationDetailsPDF")}
      documentProps={{
        pages: pages ?? [],
        packingMode,
        tenant,
        deliveryNote,
        t,
      }}
    />
  );
}
