import type { TFunction } from "i18next";
import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { useCommissioningMarketProductGroupsList } from "@shared/api/generated/commissioning/commissioning";
import type { MarketPrice } from "@shared/api/generated/models";
import { useCurrency } from "@hooks/configuration/useCurrency";
import { useTenantLanguageT } from "@hooks/configuration/useTenantLanguageT";
import { getUnitLabelPure } from "@hooks/useUnitOptions";
import type { MarketOrderListGroup } from "@features/commissioning/pdfs/exports/MarketOrderListPDF";
import type { MarketListGroup } from "@features/commissioning/pdfs/exports/marketListStyles";
import { useMarketArticles } from "./useMarketArticles";

/** A product group's heading in the market lists, e.g. "4 Apples". The price
 *  list and the order list share it, so one choice of groups narrows both. */
export const marketProductGroupLabel = (
  number: number | null | undefined,
  name: string | null | undefined,
  t: TFunction,
) =>
  number == null
    ? t("commissioning.market_price_list_without_group")
    : `${number} ${name ?? ""}`;

/** A product group's heading as the printed lists set it: its number in the
 *  PLU column, then its name in the farm's language, under the label the page
 *  picks it by. */
export const marketProductGroupHeading = (
  number: number | null | undefined,
  name: string | null | undefined,
  t: TFunction,
  tenantT: TFunction,
): MarketListGroup => ({
  label: marketProductGroupLabel(number, name, t),
  number: number ?? null,
  name:
    number == null
      ? tenantT("commissioning.market_price_list_without_group")
      : (name ?? ""),
});

/** Whether the group labelled `label` is among the picked ones; none picked
 *  means all of them. */
export const isPickedGroup = (pickedGroups: string[], label: string) =>
  pickedGroups.length === 0 || pickedGroups.includes(label);

/**
 * The market's order list for a week: every active PLU by product group (by
 * group number, then PLU, the PLUs without a group last), with the week's
 * price and origin where it has one. Null while anything is still loading.
 */
export const useMarketOrderListGroups = (
  prices: MarketPrice[] | undefined,
): MarketOrderListGroup[] | null => {
  const { t } = useTranslation();
  const tenantT = useTenantLanguageT();
  const { formatCurrency } = useCurrency();
  const { marketArticles, loading: articlesLoading } = useMarketArticles();
  // Every group, the inactive ones too: an active PLU may still be filed
  // under a group switched off, and the price list names it all the same.
  const { data: productGroups, isLoading: groupsLoading } =
    useCommissioningMarketProductGroupsList();

  return useMemo(() => {
    if (!prices || !productGroups || articlesLoading || groupsLoading) return null;
    const groupById = new Map(productGroups.map((group) => [group.id, group]));
    const priceByArticle = new Map(
      prices.map((price) => [price.market_article, price]),
    );
    const byLabel = new Map<string, MarketOrderListGroup>();
    for (const plu of [...marketArticles].sort(
      (a, b) => a.plu_number - b.plu_number,
    )) {
      const group = plu.product_group ? groupById.get(plu.product_group) : null;
      const heading = marketProductGroupHeading(
        group?.number,
        group?.name,
        t,
        tenantT,
      );
      const entry = byLabel.get(heading.label) ?? { ...heading, rows: [] };
      const price = priceByArticle.get(plu.id);
      entry.rows.push({
        id: plu.id,
        plu_number: plu.plu_number,
        name: [plu.name, price?.origin].filter(Boolean).join(" "),
        unit_label: getUnitLabelPure(plu.unit, tenantT),
        price_text: price ? formatCurrency(Number(price.gross_price)) : "",
      });
      byLabel.set(heading.label, entry);
    }
    const sortNumber = (group: MarketOrderListGroup) =>
      group.number ?? Number.MAX_SAFE_INTEGER;
    return [...byLabel.values()].sort((a, b) => sortNumber(a) - sortNumber(b));
  }, [
    prices,
    articlesLoading,
    groupsLoading,
    productGroups,
    marketArticles,
    t,
    tenantT,
    formatCurrency,
  ]);
};
