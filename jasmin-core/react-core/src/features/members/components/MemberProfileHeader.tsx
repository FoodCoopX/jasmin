import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import type { Member } from "@shared/api/generated/models";
import { ProfileHeader, StatusTag } from "@shared/ui";
import type { ProfileHeaderFact } from "@shared/ui";
import { useDateFormat } from "@hooks/index";

interface MemberProfileHeaderProps {
  member: Member;
  logo: ReactNode;
}

/** Whose page it is, the state of their membership, and how to reach them. */
export default function MemberProfileHeader({
  member,
  logo,
}: MemberProfileHeaderProps) {
  const { t } = useTranslation();
  const { formatDate } = useDateFormat();

  // A rejected or unconfirmed member sees the application gate instead of
  // this page, so those two states only ever show to the office.
  let status: ReactNode;
  if (member.admin_rejected_at) {
    status = (
      <StatusTag state="failed">
        {t("members.membership_status.rejected")}
      </StatusTag>
    );
  } else if (!member.admin_confirmed) {
    status = (
      <StatusTag state="pending">
        {t("members.membership_status.awaiting_confirmation")}
      </StatusTag>
    );
  } else if (member.cancelled_effective_at) {
    status = (
      <StatusTag state="warning">
        {t("members.membership_status.member_until", {
          date: formatDate(member.cancelled_effective_at),
        })}
      </StatusTag>
    );
  } else {
    status = (
      <StatusTag state="success">
        {t("members.membership_status.active")}
      </StatusTag>
    );
  }

  const address = [
    member.address,
    [member.zip_code, member.city].filter(Boolean).join(" "),
  ]
    .filter(Boolean)
    .join(", ");

  const facts: ProfileHeaderFact[] = [];
  if (member.member_number != null) {
    facts.push({ label: t("gdpr.member_number"), value: member.member_number });
  }
  if (member.admin_confirmed && member.entry_date) {
    facts.push({
      label: t("members.member_since"),
      value: formatDate(member.entry_date),
    });
  }

  return (
    <ProfileHeader
      logo={logo}
      title={`${member.first_name ?? ""} ${member.last_name ?? ""}`.trim()}
      status={status}
      details={[member.email, address]}
      facts={facts}
    />
  );
}
