import { Spin } from "antd";
import { useTranslation } from "react-i18next";

/** A page, dialog or panel with nothing to show until its data arrives: a
 *  centred spinner, and the word for screen readers, since Ant Design's
 *  spinner announces nothing on its own. A spinner that marks one control
 *  (a button, a field) stays inline instead. */
const LoadingState = () => {
  const { t } = useTranslation();
  return (
    <div className="loading-placeholder">
      <Spin size="large" />
      <span className="sr-only" role="status">
        {t("common.loading")}
      </span>
    </div>
  );
};

export default LoadingState;
