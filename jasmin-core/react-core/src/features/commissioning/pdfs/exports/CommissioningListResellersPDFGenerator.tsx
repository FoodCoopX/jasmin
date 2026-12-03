import { useNumberFormat } from "@hooks/index";
import type { CommissioningListResellersPDFProps } from "./CommissioningListResellersPDF";
import ListPDFGenerator from "./ListPDFGenerator";

type CommissioningListResellersPDFGeneratorProps = Omit<
  CommissioningListResellersPDFProps,
  "data" | "locale"
> & {
  data: CommissioningListResellersPDFProps["data"] | null;
  filename: string;
  buttonText: string;
};

export default function CommissioningListResellersPDFGenerator({
  data,
  filename,
  buttonText,
  ...documentProps
}: CommissioningListResellersPDFGeneratorProps) {
  const { locale } = useNumberFormat();
  return (
    <ListPDFGenerator
      data={data}
      filename={filename}
      buttonText={buttonText}
      documentLoader={() => import("./CommissioningListResellersPDF")}
      documentProps={{ ...documentProps, data: data ?? [], locale }}
    />
  );
}
