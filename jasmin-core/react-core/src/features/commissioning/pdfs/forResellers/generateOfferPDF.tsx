import { loadTenantLanguageT } from "@hooks/configuration/useTenantLanguageT";
import {
  commissioningOffersList,
  commissioningUploadOfferPdfCreate,
} from "@shared/api/generated/commissioning/commissioning";
import type { OfferSendingStatus } from "@shared/api/generated/models";
import { resolveOfferTiers } from "@features/commissioning/hooks/useOfferTiers";
import { buildResellerPdfContext } from "./resellerPdfContext";
import { offerResellerInfo } from "./resellerPdfData";

interface OfferPdfUpload {
  year: number;
  deliveryWeek: number;
  offerGroupId: string;
  /** Each gets a PDF of their own. */
  resellers: OfferSendingStatus[];
  /** Whether the PDF carries the reseller's address. */
  personalized: boolean;
  pricesPerPU: boolean;
  tenant: Record<string, unknown> | null;
  getSetting: (key: string) => unknown;
  logoUrl: string | null | undefined;
  bioLogoUrl?: string | null;
}

/**
 * Builds the offer PDF of each reseller and uploads it: the backend attaches it
 * to their offer email and keeps it. Rejects when one can't be built or
 * uploaded.
 *
 * ``@react-pdf/renderer`` and the document are imported inside the function, so
 * a page importing this helper doesn't load the PDF chunk with it.
 */
export async function generateAndUploadOfferPDFs({
  year,
  deliveryWeek,
  offerGroupId,
  resellers,
  personalized,
  pricesPerPU,
  tenant,
  getSetting,
  logoUrl,
  bioLogoUrl,
}: OfferPdfUpload): Promise<void> {
  const [t, offers, context, { pdf }, { default: OfferPDF }] = await Promise.all([
    loadTenantLanguageT(tenant),
    commissioningOffersList({
      year,
      delivery_week: deliveryWeek,
      offer_group: offerGroupId,
    }),
    buildResellerPdfContext({
      tenant,
      getSetting,
      logoUrl,
      bioLogoUrl,
      docType: "offer",
    }),
    import("@react-pdf/renderer"),
    import("./OfferPDF"),
  ]);
  const tierLabels = resolveOfferTiers(
    getSetting("used_tiers_for_offers") as number[] | undefined,
  ).map((tier) => t("commissioning.tier", { tier }));
  const dateFormat = (getSetting("date_format") as string) || "DD.MM.YYYY";

  for (const reseller of resellers) {
    // As the backend lists them in the email: no draft, and nothing that was
    // made for another reseller.
    const resellerOffers = offers.filter(
      (offer) =>
        offer.is_finalized &&
        (!offer.reseller || offer.reseller === reseller.id),
    );
    const blob = await pdf(
      <OfferPDF
        data={
          {
            offers: resellerOffers,
            year,
            delivery_week: deliveryWeek,
            offer_group: offerGroupId,
          } as never
        }
        t={t}
        resellerInfo={personalized ? offerResellerInfo(reseller) : null}
        tierLabels={tierLabels}
        dateFormat={dateFormat}
        pricesPerPU={pricesPerPU}
        {...context}
      />,
    ).toBlob();
    await commissioningUploadOfferPdfCreate({
      offer_group: offerGroupId,
      reseller: reseller.id,
      year,
      delivery_week: deliveryWeek,
      // The backend takes a file named .pdf only, and names it itself.
      file: new File([blob], "offer.pdf", { type: "application/pdf" }),
    });
  }
}
