import ArticleAmountTickListPDFGenerator, {
  type ArticleAmountTickListPDFGeneratorProps,
} from "./ArticleAmountTickListPDFGenerator";

export default function WashingListPDFGenerator(
  props: Omit<ArticleAmountTickListPDFGeneratorProps, "titleKey">,
) {
  return (
    <ArticleAmountTickListPDFGenerator
      {...props}
      titleKey="commissioning.washing_list"
    />
  );
}
