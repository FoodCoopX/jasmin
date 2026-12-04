import { Button } from "antd";
import { useTranslation } from "react-i18next";
import { useLocale } from "@shared/contexts/LocaleContext";
import { SidebarCollapseIcon, SidebarExpandIcon } from "@shared/icons";
import { ToolTipIcon } from "../ui";

export default function SidebarToggle() {
  const { sidebarCollapsed, toggleSidebar } = useLocale();
  const { t } = useTranslation();
  const label = sidebarCollapsed
    ? t("nav.expand_sidebar")
    : t("nav.collapse_sidebar");

  return (
    <>
      <Button
        type="text"
        icon={sidebarCollapsed ? <SidebarExpandIcon /> : <SidebarCollapseIcon />}
        onClick={toggleSidebar}
        className="sidebar-toggle-button"
        aria-label={label}
        title={label}
      />
      <ToolTipIcon title={t("tooltip.sidebar_collapse")} />
    </>
  );
}
