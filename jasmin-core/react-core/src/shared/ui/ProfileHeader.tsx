import { Card } from "antd";
import type { ReactNode } from "react";

import "./ProfileHeader.css";

export interface ProfileHeaderFact {
  label: string;
  value: ReactNode;
}

interface ProfileHeaderProps {
  /** The tenant's logo, usually a `TenantHeaderLogo`. */
  logo?: ReactNode;
  title: ReactNode;
  /** A tag beside the title, such as the membership's state. */
  status?: ReactNode;
  /** Contact details in one line under the title; empty ones are left out. */
  details?: ReactNode[];
  /** Labelled figures at the end of the header, such as a customer number. */
  facts?: ProfileHeaderFact[];
  /**
   * Lines stacked on the right like an address block, such as the customer's
   * name and address; empty ones are left out. The facts follow them, and the
   * logo and title stand on the left, as a letterhead's sender does.
   */
  addressLines?: ReactNode[];
}

/**
 * The header of a page a member or customer sees about themselves: its title,
 * its state, how to reach them, and the few figures they look up.
 */
export default function ProfileHeader({
  logo,
  title,
  status,
  details = [],
  facts = [],
  addressLines,
}: ProfileHeaderProps) {
  const shownDetails = details.filter(Boolean);
  const titleRow = (
    <div className="profile-header__title-row">
      <h1 className="profile-header__name">{title}</h1>
      {status}
    </div>
  );
  const factList = facts.length > 0 && (
    <dl className="profile-header__facts">
      {facts.map((fact) => (
        <div key={fact.label}>
          <dt>{fact.label}</dt>
          <dd>{fact.value}</dd>
        </div>
      ))}
    </dl>
  );

  if (addressLines) {
    return (
      <Card className="profile-header">
        <div className="profile-header__letter">
          <div className="profile-header__sender">
            {logo}
            {titleRow}
          </div>
          <div className="profile-header__address">
            {addressLines.filter(Boolean).map((line, index) => (
              <div key={index} className="profile-header__address-line">
                {line}
              </div>
            ))}
            {factList}
          </div>
        </div>
      </Card>
    );
  }

  return (
    <Card className="profile-header">
      <div className="profile-header__body">
        {logo}
        <div className="profile-header__main">
          {titleRow}
          {shownDetails.length > 0 && (
            <div className="profile-header__details">
              {shownDetails.map((detail, index) => (
                <span key={index}>{detail}</span>
              ))}
            </div>
          )}
        </div>
        {factList}
      </div>
    </Card>
  );
}
