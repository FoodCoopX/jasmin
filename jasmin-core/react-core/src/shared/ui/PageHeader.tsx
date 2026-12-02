import type { ReactNode } from "react";

interface PageHeaderProps {
  title: ReactNode;
  /** The line under the title that says what the page is for. */
  subtitle?: ReactNode;
  /** The page's own buttons: right of the title, below it on a narrow screen. */
  actions?: ReactNode;
}

/** A page's title row: its one `<h1>`, the line under it and the page's own
 *  actions. */
const PageHeader = ({ title, subtitle, actions }: PageHeaderProps) => (
  <div
    className={actions ? "page-header page-header--with-actions" : "page-header"}
  >
    <div>
      <h1>{title}</h1>
      {subtitle && <p className="page-subtitle">{subtitle}</p>}
    </div>
    {actions && <div className="page-header__actions">{actions}</div>}
  </div>
);

export default PageHeader;
