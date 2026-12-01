import { useTranslation } from "react-i18next";
import type { Reseller } from "@shared/api/generated/models";
import { useAuth } from "@shared/contexts/AuthContext";
import { useLogoShape } from "@hooks/index";
import { ProfileHeader, TenantHeaderLogo } from "@shared/ui";
import type { ProfileHeaderFact } from "@shared/ui";

interface Props {
  reseller: Reseller | undefined;
  logoUrl: string | null | undefined;
}

/**
 * The customer page's header: whose page it is, how to reach them, and their
 * customer number and payment terms.
 *
 * Falls back to the authenticated ``JasminUser`` fields when the linked
 * ``ContactEntity`` hasn't been filled in yet (true for seed-fixture
 * customers and self-service onboardings that go through
 * ``MyCustomerDataView`` lazy provisioning). Editing happens
 * exclusively in the top-right ``UserMenu`` → "Meine Daten" — no
 * page-local edit button.
 */
export default function CustomerOrderHeader({ reseller, logoUrl }: Props) {
  const { t } = useTranslation();
  const { logoShape, logoAspectRatio } = useLogoShape(logoUrl);
  const { user } = useAuth();
  const currentUser = user as {
    first_name?: string;
    last_name?: string;
    email?: string;
  } | null;

  const personName = [reseller?.first_name, reseller?.last_name]
    .filter(Boolean)
    .join(" ");
  const displayName =
    reseller?.company_name ||
    personName ||
    [currentUser?.first_name, currentUser?.last_name]
      .filter(Boolean)
      .join(" ") ||
    currentUser?.email ||
    "";

  // The CUSTOMER's email — the reseller's own contact email, else its linked
  // user's. Never the logged-in user's (an office viewer must not see their own
  // email on a customer's page); no email at all when the customer has none.
  const linkedUserEmail = (
    reseller?.linked_user_info as { email?: string | null } | null | undefined
  )?.email;
  const displayEmail = reseller?.email || linkedUserEmail || undefined;

  const facts: ProfileHeaderFact[] = [];
  if (reseller?.customer_number != null) {
    facts.push({
      label: t("customer.customer_number"),
      value: reseller.customer_number,
    });
  }
  if (reseller?.payment_terms_in_days != null) {
    facts.push({
      label: t("customer.payment_terms"),
      value: t("customer.payment_terms_days", {
        count: reseller.payment_terms_in_days,
      }),
    });
  }

  return (
    <ProfileHeader
      logo={
        <TenantHeaderLogo
          logoUrl={logoUrl}
          logoShape={logoShape}
          logoAspectRatio={logoAspectRatio}
        />
      }
      title={displayName}
      // The contact person, when the company's name is the title.
      details={[
        reseller?.company_name ? personName : null,
        displayEmail,
        reseller?.phone,
      ]}
      facts={facts}
    />
  );
}
