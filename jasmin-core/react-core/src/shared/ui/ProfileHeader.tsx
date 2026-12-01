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
}

/**
 * The header of a page a member or customer sees about themselves: whose page
 * it is, its state, how to reach them, and the few figures they look up.
 */
export default function ProfileHeader({
  logo,
  title,
  status,
  details = [],
  facts = [],
}: ProfileHeaderProps) {
  const shownDetails = details.filter(Boolean);
  return (
    <Card className="profile-header">
      <div className="profile-header__body">
        {logo}
        <div className="profile-header__main">
          <div className="profile-header__title-row">
            <h1 className="profile-header__name">{title}</h1>
            {status}
          </div>
          {shownDetails.length > 0 && (
            <div className="profile-header__details">
              {shownDetails.map((detail, index) => (
                <span key={index}>{detail}</span>
              ))}
            </div>
          )}
        </div>
        {facts.length > 0 && (
          <dl className="profile-header__facts">
            {facts.map((fact) => (
              <div key={fact.label}>
                <dt>{fact.label}</dt>
                <dd>{fact.value}</dd>
              </div>
            ))}
          </dl>
        )}
      </div>
    </Card>
  );
}
