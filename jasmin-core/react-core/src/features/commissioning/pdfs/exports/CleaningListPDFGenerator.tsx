import ArticleAmountTickListPDFGenerator, {
  type ArticleAmountTickListPDFGeneratorProps,
} from "./ArticleAmountTickListPDFGenerator";

export default function CleaningListPDFGenerator(
  props: Omit<ArticleAmountTickListPDFGeneratorProps, "titleKey">,
) {
  return (
    <ArticleAmountTickListPDFGenerator
      {...props}
      titleKey="commissioning.cleaning_list"
    />
  );
}
