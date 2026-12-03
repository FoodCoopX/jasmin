/* eslint-disable react-refresh/only-export-components --
   react-pdf renders the documents built from these blocks to a file on
   demand, not into the page, so there is no mounted component for Fast
   Refresh to keep. */
import { StyleSheet, Text, View } from "@react-pdf/renderer";
import type { Styles } from "@react-pdf/renderer";
import type { TFunction } from "i18next";
import { splitAtDecimalMark } from "@features/commissioning/utils/splitNumber";
import {
  SheetFigures,
  SheetFooter,
  SheetHeader,
  type TenantInfo,
} from "./ListPDFSharedComponents";
import { pdfTheme } from "./pdfTheme";

/**
 * The parts the team's lists of a day share — washing, cleaning, packing and
 * the resellers' commissioning: their head and foot, a table's rows, and an
 * amount set so that the decimal marks of a column stand one under another.
 */

const { sheet } = pdfTheme.colors;

type Style = Styles[string];

export const articleSheetStyles = StyleSheet.create({
  // A row's height, on top of ``sheetStyles.row``.
  row: {
    minHeight: 27,
    paddingVertical: 3,
  },
  // The name a group of rows goes by: a share option, a reseller.
  groupName: {
    fontSize: 12,
    fontWeight: 700,
    color: sheet.ink,
  },
  article: {
    fontSize: 11.25,
    fontWeight: 500,
    lineHeight: 1.2,
    color: sheet.ink,
  },
  size: {
    fontSize: 9.75,
    color: sheet.secondary,
  },
  note: {
    fontSize: 9.75,
    lineHeight: 1.25,
    color: sheet.muted,
  },
  centered: { textAlign: "center" },
  done: { width: 54, alignItems: "center" },

  figures: {
    flexDirection: "row",
    alignItems: "baseline",
  },
  figure: {
    fontSize: 11.25,
    fontWeight: 700,
    color: sheet.ink,
  },
  unit: {
    minWidth: 27,
    flexShrink: 0,
    paddingLeft: 3,
    fontSize: 9,
    fontWeight: 500,
    color: sheet.secondary,
  },
  missing: {
    color: sheet.secondary,
  },
});

/** The width an amount's unit takes, by which an amount column's label stops
 *  short of the column's right edge to stand over the figures. */
export const UNIT_WIDTH = 27;

/**
 * An amount: its whole part flush right in a box ``wholeWidth`` wide, then its
 * decimal part and its unit, each in a box of its own; a grey dash where
 * ``text`` is empty.
 */
export function SheetAmount({
  text,
  unit,
  decimalChar,
  wholeWidth,
  style,
}: {
  /** The amount in the tenant's number format, without its unit. */
  text: string;
  unit: string;
  decimalChar: string;
  wholeWidth: number;
  style?: Style;
}) {
  const { figures, figure, missing } = articleSheetStyles;
  const { whole, fraction } = text
    ? splitAtDecimalMark(text, decimalChar)
    : { whole: "—", fraction: "" };
  return (
    <View style={style ? [figures, style] : figures}>
      <SheetFigures
        whole={whole}
        fraction={fraction}
        wholeWidth={wholeWidth}
        fractionWidth={21}
        style={figure}
        wholeStyle={text ? figure : [figure, missing]}
      />
      <Text style={articleSheetStyles.unit}>{text ? unit : ""}</Text>
    </View>
  );
}

/** What names the day a list is for. ``week`` is null while none is chosen,
 *  and ``dayName`` empty while no day is. */
export interface ListDay {
  year: number;
  week: number | null;
  dayName: string;
}

/** A list's head: the farm, the list's name, and its week large with the
 *  weekday and the year under it. */
export function DayListHeader({
  tenant,
  title,
  day,
  t,
}: {
  tenant: TenantInfo;
  title: string;
  day: ListDay;
  t: TFunction;
}) {
  return (
    <SheetHeader
      tenant={tenant}
      title={title}
      sheetDate={
        day.week === null
          ? undefined
          : {
              week: day.week,
              weekday: day.dayName || undefined,
              date: String(day.year),
            }
      }
      t={t}
    />
  );
}

/** A list's foot, on every page: a quiet line naming the list, its week and
 *  day, and the page. */
export function DayListFooter({
  title,
  day,
  pages = "document",
  pagePrefix,
  t,
}: {
  title: string;
  day: ListDay;
  pages?: "document" | "station";
  pagePrefix?: string;
  t: TFunction;
}) {
  const text = [
    title,
    day.week === null ? "" : `${t("commissioning.KW")} ${day.week}/${day.year}`,
    day.dayName,
  ]
    .filter(Boolean)
    .join(" · ");
  return (
    <SheetFooter text={text} pages={pages} pagePrefix={pagePrefix} t={t} />
  );
}
