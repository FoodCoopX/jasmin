import ArticleAmountTickListPDF, {
  type ArticleAmountTickListPDFProps,
} from "./ArticleAmountTickListPDF";

// The washing worksheet is the shared ``ArticleAmountTickListPDF`` under the
// washing list's title.

export type WashingListPDFProps = Omit<ArticleAmountTickListPDFProps, "titleKey">;

const WashingListPDF = (props: WashingListPDFProps) => (
  <ArticleAmountTickListPDF {...props} titleKey="commissioning.washing_list" />
);

export default WashingListPDF;
