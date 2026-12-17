import { Document, Page, StyleSheet, Text, View } from "@react-pdf/renderer";
import type { Styles } from "@react-pdf/renderer";
import type { TFunction } from "i18next";
import { getShareTypeVariationSizeLabelPure } from "@hooks/useShareTypeVariationSizeOptions";
import {
  groupHarvestSheetByPlot,
  type CrateQuantity,
  type HarvestSheetAmount,
  type HarvestSheetRow,
} from "@features/commissioning/utils/harvestSheet";
import type { SplitNumber } from "@features/commissioning/utils/splitNumber";
import {
  HeadedSection,
  SheetFigures,
  SheetFooter,
  SheetHeader,
  SheetTickBox,
  type TenantInfo,
  type VariationTotal,
} from "./ListPDFSharedComponents";
import { pdfTheme } from "./pdfTheme";
import { keepWordsWhole, printsAsName } from "./shareSizeText";
import { rowStyle, sheetStyles } from "./sheetBase";

const { sheet } = pdfTheme.colors;

type Style = Styles[string];

// A figure's box, its width a minimum: a number too long for it widens it and
// moves the rest of the cell along rather than running over the next box.
const figureBox = (minWidth: number) => ({ minWidth, flexShrink: 0 });
// The same for a number set flush right. Such a box is a View around the
// Text, since a Text aligns its lines only within the width it measured for
// itself, not within the room its minimum width adds.
const flushRightBox = (minWidth: number) => ({
  ...figureBox(minWidth),
  alignItems: "flex-end" as const,
});

const styles = StyleSheet.create({
  // ─── Summary ─────────────────────────────────────────────────────────────
  summary: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    marginBottom: 18,
  },
  // Each group framed in green, as the page's summary cards are.
  countGroup: {
    flexShrink: 1,
    paddingVertical: 6,
    paddingHorizontal: 9,
    borderWidth: 0.75,
    borderColor: sheet.accent,
    borderRadius: 3,
  },
  // Beside sizes with names, which need more lines, the crates keep the width
  // their heading needs.
  keepsWidth: {
    flexShrink: 0,
    maxWidth: "50%",
  },
  counts: {
    flexDirection: "row",
    flexWrap: "wrap",
    columnGap: 18,
    marginTop: 3,
  },
  countPrefix: {
    fontSize: 9,
    fontWeight: 500,
    color: sheet.secondary,
  },
  countLabel: {
    fontSize: 10.5,
    fontWeight: 700,
    color: sheet.ink,
  },
  countValue: {
    fontSize: 16.5,
    fontWeight: 500,
    color: sheet.ink,
  },

  // ─── Table ───────────────────────────────────────────────────────────────
  row: {
    minHeight: 21,
    paddingVertical: 3,
  },
  centered: { textAlign: "center" },

  article: {
    fontSize: 10.5,
    fontWeight: 500,
    lineHeight: 1.3,
    color: sheet.ink,
  },
  shortValue: {
    textAlign: "center",
    fontSize: 9.75,
    fontWeight: 600,
    color: sheet.ink,
  },
  note: {
    fontSize: 9,
    lineHeight: 1.33,
    color: sheet.muted,
  },
  // A plot's table, its name over its column labels.
  plotTable: {
    marginBottom: 15,
  },
  // The name the team looks for in the field: large, behind a green bar.
  plotHeading: {
    flexDirection: "row",
    alignItems: "baseline",
    gap: 6,
    marginBottom: 6,
    paddingVertical: 2,
    paddingLeft: 6,
    borderLeftWidth: 3,
    borderLeftColor: sheet.accent,
  },
  plotName: {
    fontSize: 12,
    fontWeight: 700,
    color: sheet.ink,
  },
  missing: {
    color: sheet.secondary,
  },

  // An amount's whole and decimal part in boxes of their own, so the decimal
  // marks of a column stand one under another.
  figures: {
    flexDirection: "row",
    alignItems: "baseline",
  },
  // The packaging units lead, as the team packs by them; the amount follows
  // quieter.
  packagingUnitsBox: flushRightBox(25.5),
  packagingUnits: {
    fontSize: 10.5,
    fontWeight: 600,
    color: sheet.ink,
  },
  packagingUnitLabel: {
    ...figureBox(28.5),
    paddingLeft: 3,
    fontSize: 9,
    fontWeight: 600,
    color: sheet.ink,
  },
  quieterAmount: {
    fontSize: 9,
    color: sheet.secondary,
  },
  noAmount: {
    width: 28.5,
    textAlign: "right",
    fontSize: 9.75,
    color: sheet.secondary,
  },
  perPuFigures: {
    fontSize: 9,
    color: sheet.muted,
  },
  perPuWholeBox: flushRightBox(18),
  perPuUnit: {
    flexShrink: 0,
    paddingLeft: 3,
    color: sheet.secondary,
  },
});

// The columns across the landscape A4 page's 762 pt between its margins. The
// note takes what the others leave: about 170 pt with both amounts and the
// bed shown, and an amount's width more on a farm without resellers.
const columns = StyleSheet.create({
  article: { width: 104, paddingRight: 6 },
  amount: { width: 128, paddingLeft: 12 },
  perPu: { width: 90, paddingLeft: 12 },
  crate: { width: 38 },
  note: { flex: 1, paddingLeft: 12 },
  bed: { width: 50 },
  done: { width: 54, alignItems: "center" },
});

/** The columns a list needs beyond the ones it always prints: the resellers'
 *  amount for a farm that sells to them; the bed where any row names one. */
interface ShownColumns {
  resellers: boolean;
  bed: boolean;
}

/** A cell's text, or a grey dash where it has none. */
function TextOrDash({ text, style }: { text: string; style: Style }) {
  return text ? (
    <Text style={style}>{text}</Text>
  ) : (
    <Text style={[style, styles.missing]}>—</Text>
  );
}

interface Count {
  key: string;
  /** What the label belongs to, printed quieter before it. */
  prefix?: string;
  label: string;
  /** Whether the label is a share size's name. */
  named?: boolean;
  count: number;
}

function CountGroup({
  label,
  counts,
  keepsWidth,
}: {
  label: string;
  counts: Count[];
  keepsWidth: boolean;
}) {
  return (
    <View
      style={
        keepsWidth ? [styles.countGroup, styles.keepsWidth] : styles.countGroup
      }
    >
      <Text style={sheetStyles.columnLabel}>{label}</Text>
      <View style={styles.counts}>
        {counts.map((count) => (
          <Text
            key={count.key}
            hyphenationCallback={count.named ? keepWordsWhole : undefined}
          >
            {count.prefix && (
              <Text style={styles.countPrefix}>{`${count.prefix} `}</Text>
            )}
            <Text style={styles.countLabel}>{count.label}</Text>
            <Text style={styles.countValue}>{` ${count.count}`}</Text>
          </Text>
        ))}
      </View>
    </View>
  );
}

/** The harvest crates to bring and the boxes to pack per share size, each
 *  left out where there are none. A size names its share type where the
 *  boxes are of more than one. */
function SheetSummary({
  variationsTotals,
  crates,
  t,
}: {
  variationsTotals: VariationTotal[];
  crates: CrateQuantity[];
  t: TFunction;
}) {
  const severalShareTypes =
    new Set(variationsTotals.map((variation) => variation.shareTypeName)).size >
    1;
  const groups: { key: string; label: string; counts: Count[] }[] = [
    {
      key: "crates",
      label: t("commissioning.needed_harvesting_crates"),
      counts: crates.map((crate) => ({
        key: crate.crate_name,
        label: crate.crate_name,
        count: crate.quantity,
      })),
    },
    {
      key: "boxes",
      label: t("commissioning.variations_totals"),
      counts: variationsTotals.map((variation) => ({
        key: String(variation.id ?? variation.size),
        prefix: severalShareTypes ? variation.shareTypeName : undefined,
        label: getShareTypeVariationSizeLabelPure(
          variation.size,
          t,
          variation.sizeName,
        ),
        named: printsAsName(variation.sizeName, t),
        count: Number(variation.totalQuantity),
      })),
    },
  ].filter((group) => group.counts.length > 0);
  if (groups.length === 0) return null;
  const namesSizes = variationsTotals.some((variation) =>
    printsAsName(variation.sizeName, t),
  );
  return (
    <View style={styles.summary}>
      {groups.map((group) => (
        <CountGroup
          key={group.key}
          label={group.label}
          counts={group.counts}
          keepsWidth={namesSizes && group.key === "crates"}
        />
      ))}
    </View>
  );
}

function ColumnLabels({
  shown,
  fixed,
  t,
}: {
  shown: ShownColumns;
  /** Whether the labels repeat on every page, as one table's do. */
  fixed: boolean;
  t: TFunction;
}) {
  const label = sheetStyles.columnLabel;
  return (
    <View style={sheetStyles.columnLabels} fixed={fixed}>
      <Text style={[label, columns.article]}>
        {t("commissioning.vegetables_and_fruits")}
      </Text>
      {/* Without resellers the shares' amount is the only one, so it needs
          no "for shares" qualifier. */}
      <Text style={[label, columns.amount]}>
        {shown.resellers
          ? t("commissioning.for_shares")
          : t("commissioning.amount_harvesting_list")}
      </Text>
      {shown.resellers && (
        <Text style={[label, columns.amount]}>
          {t("commissioning.for_resellers")}
        </Text>
      )}
      <Text style={[label, columns.perPu]}>{t("commissioning.per_pu")}</Text>
      <Text style={[label, styles.centered, columns.crate]}>
        {t("commissioning.harvesting_crate_short")}
      </Text>
      <Text style={[label, columns.note]}>{t("commissioning.note")}</Text>
      {shown.bed && (
        <Text style={[label, styles.centered, columns.bed]}>
          {t("commissioning.bed_number")}
        </Text>
      )}
      <Text style={[label, styles.centered, columns.done]}>
        {t("commissioning.done")}
      </Text>
    </View>
  );
}

/** A plot's name over its table's column labels, repeated on every page the
 *  plot runs over. */
function PlotHeading({
  plot,
  shown,
  t,
}: {
  plot: string;
  shown: ShownColumns;
  t: TFunction;
}) {
  return (
    <View fixed>
      <View style={styles.plotHeading}>
        {plot ? (
          <>
            <Text style={sheetStyles.columnLabel}>{t("commissioning.plot")}</Text>
            <Text style={styles.plotName}>{plot}</Text>
          </>
        ) : (
          <Text style={styles.plotName}>
            {t("commissioning.harvest_without_plot")}
          </Text>
        )}
      </View>
      <ColumnLabels shown={shown} fixed={false} t={t} />
    </View>
  );
}

function FlushRight({
  box,
  text,
  style,
}: {
  box: Style;
  text: string;
  style?: Style | Style[];
}) {
  return (
    <View style={box}>
      <Text style={style}>{text}</Text>
    </View>
  );
}

function AmountCell({
  amount,
  unitLabel,
  puLabel,
  column,
}: {
  amount: HarvestSheetAmount | null;
  unitLabel: string;
  puLabel: string;
  column: Style;
}) {
  return (
    <View style={[column, styles.figures]}>
      {amount ? (
        <>
          <FlushRight
            box={styles.packagingUnitsBox}
            style={
              amount.packagingUnits
                ? styles.packagingUnits
                : [styles.packagingUnits, styles.missing]
            }
            text={amount.packagingUnits || "—"}
          />
          <Text style={styles.packagingUnitLabel}>
            {amount.packagingUnits ? puLabel : ""}
          </Text>
          <Text style={styles.quieterAmount}>
            {`(${amount.amount.whole}${amount.amount.fraction} ${unitLabel})`}
          </Text>
        </>
      ) : (
        <Text style={styles.noAmount}>—</Text>
      )}
    </View>
  );
}

function AmountPerPuCell({
  amount,
  unitLabel,
  puLabel,
  column,
}: {
  amount: SplitNumber | null;
  unitLabel: string;
  puLabel: string;
  column: Style;
}) {
  return (
    <View style={[column, styles.figures, styles.perPuFigures]}>
      {amount ? (
        <>
          <SheetFigures
            whole={amount.whole}
            fraction={amount.fraction}
            wholeWidth={18}
            fractionWidth={16.5}
          />
          <Text style={styles.perPuUnit}>{`${unitLabel}/${puLabel}`}</Text>
        </>
      ) : (
        <FlushRight box={styles.perPuWholeBox} style={styles.missing} text="—" />
      )}
    </View>
  );
}

function HarvestRow({
  row,
  last,
  shown,
  puLabel,
}: {
  row: HarvestSheetRow;
  last: boolean;
  shown: ShownColumns;
  puLabel: string;
}) {
  return (
    <View style={rowStyle(last, styles.row)} wrap={false}>
      <View style={columns.article}>
        <Text style={styles.article}>{row.article}</Text>
      </View>
      <AmountCell
        amount={row.shares}
        unitLabel={row.unitLabel}
        puLabel={puLabel}
        column={columns.amount}
      />
      {shown.resellers && (
        <AmountCell
          amount={row.resellers}
          unitLabel={row.unitLabel}
          puLabel={puLabel}
          column={columns.amount}
        />
      )}
      <AmountPerPuCell
        amount={row.amountPerPu}
        unitLabel={row.unitLabel}
        puLabel={puLabel}
        column={columns.perPu}
      />
      <View style={columns.crate}>
        <TextOrDash text={row.crate} style={styles.shortValue} />
      </View>
      <View style={columns.note}>
        <TextOrDash text={row.note} style={styles.note} />
      </View>
      {shown.bed && (
        <View style={columns.bed}>
          <TextOrDash text={row.bed} style={styles.shortValue} />
        </View>
      )}
      <View style={columns.done}>
        <SheetTickBox />
      </View>
    </View>
  );
}

function HarvestRows({
  rows,
  shown,
  puLabel,
}: {
  rows: HarvestSheetRow[];
  shown: ShownColumns;
  puLabel: string;
}) {
  return rows.map((row, index) => (
    <HarvestRow
      key={row.key}
      row={row}
      last={index === rows.length - 1}
      shown={shown}
      puLabel={puLabel}
    />
  ));
}

export interface HarvestingListPDFProps {
  rows: HarvestSheetRow[];
  variationsTotals: VariationTotal[];
  crates: CrateQuantity[];
  /** Whether the farm sells to resellers, whose amounts get a column. */
  showsResellers: boolean;
  tenant: TenantInfo;
  year: number;
  week: number;
  dayName: string;
  t: TFunction;
}

/** The day's harvest list as the team takes it to the field: the boxes and
 *  crates it is for, then what to harvest, plot by plot and bed by bed. */
export default function HarvestingListPDF({
  rows,
  variationsTotals,
  crates,
  showsResellers,
  tenant,
  year,
  week,
  dayName,
  t,
}: HarvestingListPDFProps) {
  const listName = t("commissioning.harvesting_list");
  const puLabel = t("commissioning.pu");
  const shown: ShownColumns = {
    resellers: showsResellers,
    bed: rows.some((row) => row.bed !== ""),
  };
  const plots = groupHarvestSheetByPlot(rows);
  // A list whose forecasts name no plot is one table without headings.
  const headsPlots = plots.some((plot) => plot.plot !== "");
  return (
    <Document>
      <Page size="A4" orientation="landscape" style={sheetStyles.page}>
        <SheetHeader
          tenant={tenant}
          title={listName}
          sheetDate={{ week, weekday: dayName, date: String(year) }}
          t={t}
        />
        <SheetSummary
          variationsTotals={variationsTotals}
          crates={crates}
          t={t}
        />
        {headsPlots ? (
          plots.map((plot) => (
            <HeadedSection key={plot.plot} room={66} style={styles.plotTable}>
              <PlotHeading plot={plot.plot} shown={shown} t={t} />
              <HarvestRows rows={plot.rows} shown={shown} puLabel={puLabel} />
            </HeadedSection>
          ))
        ) : (
          <View>
            <ColumnLabels shown={shown} fixed t={t} />
            <HarvestRows rows={rows} shown={shown} puLabel={puLabel} />
          </View>
        )}
        <SheetFooter
          text={`${listName} · ${t("commissioning.KW")} ${week}/${year} · ${dayName}`}
          pages="document"
          t={t}
        />
      </Page>
    </Document>
  );
}
