import ArticleAmountTickListPDF, {
  type ArticleAmountTickListPDFProps,
} from "./ArticleAmountTickListPDF";

// The cleaning worksheet is the shared ``ArticleAmountTickListPDF`` under the
// cleaning list's title.

export type CleaningListPDFProps = Omit<ArticleAmountTickListPDFProps, "titleKey">;

const CleaningListPDF = (props: CleaningListPDFProps) => (
  <ArticleAmountTickListPDF {...props} titleKey="commissioning.cleaning_list" />
);

export default CleaningListPDF;
