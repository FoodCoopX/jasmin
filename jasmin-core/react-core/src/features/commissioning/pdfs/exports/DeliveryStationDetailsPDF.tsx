import { Document, Page, StyleSheet, Text, View } from "@react-pdf/renderer";
import type { TFunction } from "i18next";
import { Fragment } from "react";

import type {
  PackingBoxesMatrixColumn,
  PackingModeEnum,
} from "@shared/api/generated/models";
import { getShareSizeLabelOrEmptyPure } from "@features/commissioning/utils/sizeLabel";
import { marksPackingKind } from "@features/commissioning/utils/stationContents";
import {
  combinationIsLoose,
  deliveredBoxes,
  type StationDeliveryNoteDetails,
} from "@features/commissioning/utils/stationDeliveryNote";

import {
  ComboAddOn,
  ComboBaseSize,
  ComboGroupRow,
  comboColumnWidth,
  comboEdge,
  formatComboCount,
  groupComboColumns,
  groupFirstKeys,
  pickComboOrientation,
  type PdfOrientation,
} from "./boxComboPdf";
import {
  SheetHeader,
  SheetTickBox,
  type SheetDate,
  type TenantInfo,
} from "./ListPDFSharedComponents";
import { pdfTheme } from "./pdfTheme";
import { sheetStyles } from "./sheetBase";
import { StationDeliveryNotePage } from "./StationDeliveryNotePDF";
import { StationSheetFooter, StationSheetLegend } from "./stationSheet";

// Re-exported so ``DeliveryStationDetailsPDFGenerator`` keeps importing the
// tenant-info shape from here; it's the shared ``ListPDFSharedComponents`` type.
export type { TenantInfo };

const { sheet } = pdfTheme.colors;

// Fixed pt widths; the member-name column takes the rest. The tick column
// leaves room for initials, not only a tick.
const TICK_WIDTH = 51;
const NAME_MIN_WIDTH = 130;

const styles = StyleSheet.create({
  table: {
    borderBottomWidth: 0.75,
    borderBottomColor: sheet.accent,
  },
  nameColumn: {
    flex: 1,
    minWidth: NAME_MIN_WIDTH,
  },
  columnHeaderRow: {
    flexDirection: "row",
    borderBottomWidth: 1.1,
    borderBottomColor: sheet.accent,
  },
  nameHeader: {
    justifyContent: "flex-end",
    paddingBottom: 6,
  },
  columnHeader: {
    alignItems: "center",
    paddingVertical: 6,
    paddingHorizontal: 1.5,
  },
  size: {
    fontSize: 15,
    fontWeight: 700,
    color: sheet.ink,
  },
  oneSize: {
    paddingVertical: 4,
    fontSize: 7.5,
    fontWeight: 600,
    color: sheet.label,
  },
  addOns: {
    minHeight: 21,
    alignItems: "center",
  },
  addOn: {
    fontSize: 7.5,
    fontWeight: 500,
    color: sheet.text,
    textAlign: "center",
  },
  kind: {
    marginTop: 3,
    fontSize: 7.5,
  },
  tickColumn: {
    width: TICK_WIDTH,
    alignItems: "center",
    justifyContent: "center",
    borderLeftWidth: 0.75,
    borderLeftColor: sheet.groupRule,
  },
  tickHeader: {
    justifyContent: "flex-end",
    paddingBottom: 6,
  },
  memberRow: {
    flexDirection: "row",
    minHeight: 22.5,
  },
  memberRowRule: {
    borderTopWidth: 0.75,
    borderTopColor: sheet.rowRule,
  },
  cell: {
    justifyContent: "center",
  },
  name: {
    paddingVertical: 3,
    paddingRight: 3,
    fontSize: 11.25,
    fontWeight: 500,
    color: sheet.ink,
  },
  count: {
    alignItems: "center",
    justifyContent: "center",
  },
  countText: {
    fontSize: 13.5,
    fontWeight: 700,
    color: sheet.ink,
  },
  totalRow: {
    flexDirection: "row",
    minHeight: 27,
    borderTopWidth: 1.1,
    borderTopColor: sheet.accent,
  },
  totalLabel: {
    fontSize: 9.75,
    fontWeight: 700,
    color: sheet.ink,
  },
});

interface MemberRow {
  id?: string;
  name?: string;
  [key: string]: unknown;
}

export interface StationPageData {
  stationName: string;
  /** The delivery day as the page's head shows it; see
   *  ``useStationSheetLabels``. */
  sheetDate: SheetDate;
  // Each station has its OWN box-combination columns (different members ⇒
  // different combinations), so the columns travel with the page, not shared.
  columns: PackingBoxesMatrixColumn[];
  rows: MemberRow[];
  /** The station's address, for the delivery note in front of its list. */
  recipient?: string[];
}

export interface DeliveryStationDetailsPDFProps {
  pages: StationPageData[];
  packingMode: PackingModeEnum;
  tenant: TenantInfo;
  /** Given, each station's list gets a delivery note in front of it. */
  deliveryNote?: StationDeliveryNoteDetails;
  t: TFunction;
}

function ColumnHeader({
  column,
  loose,
  width,
  firstOfShareType,
  packingMode,
  t,
}: {
  column: PackingBoxesMatrixColumn;
  loose: boolean;
  width: number;
  firstOfShareType: boolean;
  packingMode: PackingModeEnum;
  t: TFunction;
}) {
  const marksKind = marksPackingKind(packingMode);
  const baseSize = getShareSizeLabelOrEmptyPure(column.base_size, t, column.base_size_name);
  return (
    <View
      style={[styles.columnHeader, comboEdge(firstOfShareType), { width }]}
    >
      {baseSize ? (
        <ComboBaseSize
          column={column}
          comboWidth={width}
          style={styles.size}
          t={t}
        />
      ) : (
        <Text style={styles.oneSize}>
          {column.base_variation_id
            ? t("commissioning.pickup_sheet.one_size")
            : "—"}
        </Text>
      )}
      <View style={styles.addOns}>
        {column.add_ons.map((addOn) => {
          const addOnSize = getShareSizeLabelOrEmptyPure(addOn.size, t, addOn.size_name);
          // An add-on that lies loose beside a boxed base says so itself.
          const addOnLoose = marksKind && !loose && addOn.is_packed_bulk;
          return (
            <ComboAddOn
              key={addOn.variation_id}
              addOn={addOn}
              label={`+ ${addOn.share_type_short_name}${addOnSize ? ` ${addOnSize}` : ""}${
                addOnLoose
                  ? ` · ${t("commissioning.pickup_sheet.loose_chip")}`
                  : ""
              }`}
              comboWidth={width}
              style={styles.addOn}
              t={t}
            />
          );
        })}
      </View>
      {marksKind && (
        <Text style={[sheetStyles.groupLabel, styles.kind]}>
          {loose
            ? t("commissioning.pickup_sheet.loose_chip")
            : t("commissioning.pickup_sheet.box_chip")}
        </Text>
      )}
    </View>
  );
}

function StationPage({
  page,
  orientation,
  packingMode,
  tenant,
  t,
}: {
  page: StationPageData;
  orientation: PdfOrientation;
  packingMode: PackingModeEnum;
  tenant: TenantInfo;
  t: TFunction;
}) {
  const { columns, rows } = page;
  const groups = groupComboColumns(columns, t);
  const comboWidth = comboColumnWidth({
    orientation,
    comboCount: columns.length,
    fixedWidth: TICK_WIDTH,
    flexMinWidth: NAME_MIN_WIDTH,
  });
  const looseByKey = new Map(
    columns.map((column) => [column.key, combinationIsLoose(column)]),
  );
  const looseKinds = [...looseByKey.values()];
  const firstOfShareType = groupFirstKeys(groups);
  const edgeOf = (column: PackingBoxesMatrixColumn) =>
    comboEdge(firstOfShareType.has(column.key));

  return (
    <Page size="A4" orientation={orientation} style={sheetStyles.page}>
      <SheetHeader
        tenant={{ name: tenant.name, logoUrl: tenant.logoUrl }}
        title={page.stationName}
        question={t("commissioning.pickup_sheet.pill")}
        sheetDate={page.sheetDate}
        t={t}
      />
      {marksPackingKind(packingMode) && (
        <StationSheetLegend
          boxed={
            looseKinds.includes(false)
              ? {
                  label: t("commissioning.pickup_sheet.box"),
                  hint: t("commissioning.pickup_sheet.box_hint"),
                }
              : null
          }
          loose={
            looseKinds.includes(true)
              ? {
                  label: t("commissioning.pickup_sheet.loose"),
                  hint: t("commissioning.pickup_sheet.loose_hint"),
                }
              : null
          }
        />
      )}

      <View style={styles.table}>
        {/* Both header rows repeat on every page the list runs over. */}
        <ComboGroupRow
          groups={groups}
          comboWidth={comboWidth}
          leading={<View style={styles.nameColumn} />}
          trailing={<View style={{ width: TICK_WIDTH }} />}
        />
        <View style={styles.columnHeaderRow} fixed>
          <View style={[styles.nameColumn, styles.nameHeader]}>
            <Text style={sheetStyles.columnLabel}>
              {t("commissioning.pickup_sheet.find_your_name")}
            </Text>
          </View>
          {groups.flatMap((group) =>
            group.cols.map((column, index) => (
              <ColumnHeader
                key={column.key}
                column={column}
                loose={looseByKey.get(column.key) ?? false}
                width={comboWidth}
                firstOfShareType={index === 0}
                packingMode={packingMode}
                t={t}
              />
            )),
          )}
          <View style={[styles.tickColumn, styles.tickHeader]}>
            <Text style={sheetStyles.columnLabel}>
              {t("commissioning.pickup_sheet.collected")}
            </Text>
          </View>
        </View>

        {rows.map((member, index) => (
          <View
            key={member.id || index}
            style={
              index === 0
                ? styles.memberRow
                : [styles.memberRow, styles.memberRowRule]
            }
            wrap={false}
          >
            <View style={[styles.nameColumn, styles.cell]}>
              <Text style={styles.name}>{member.name || "-"}</Text>
            </View>
            {columns.map((column) => (
              <View
                key={column.key}
                style={[styles.count, edgeOf(column), { width: comboWidth }]}
              >
                <Text style={styles.countText}>
                  {formatComboCount(member[column.key])}
                </Text>
              </View>
            ))}
            <View style={styles.tickColumn}>
              <SheetTickBox />
            </View>
          </View>
        ))}

        <View style={styles.totalRow} wrap={false}>
          <View style={[styles.nameColumn, styles.cell]}>
            <Text style={styles.totalLabel}>
              {t("commissioning.pickup_sheet.total")}
            </Text>
          </View>
          {columns.map((column) => (
            <View
              key={column.key}
              style={[styles.count, edgeOf(column), { width: comboWidth }]}
            >
              <Text style={styles.countText}>
                {formatComboCount(column.count)}
              </Text>
            </View>
          ))}
          <View style={styles.tickColumn} />
        </View>
      </View>

      <StationSheetFooter
        question={t("commissioning.pickup_sheet.missing")}
        stationName={page.stationName}
        tenant={tenant}
        numbered
        t={t}
      />
    </Page>
  );
}

/** The pickup lists printed for the stations: one page per station and
 *  delivery day, a row per member with the boxes of each combination, each
 *  after the station's delivery note where the farm prints them. */
export default function DeliveryStationDetailsPDF({
  pages,
  packingMode,
  tenant,
  deliveryNote,
  t,
}: DeliveryStationDetailsPDFProps) {
  // One orientation for the whole document, chosen from the widest station page.
  const maxComboCount = pages.reduce(
    (max, page) => Math.max(max, page.columns.length),
    0,
  );
  const orientation = pickComboOrientation({
    maxComboCount,
    fixedWidth: TICK_WIDTH,
    flexMinWidth: NAME_MIN_WIDTH,
  });

  return (
    <Document>
      {pages.map((page, index) => {
        // A station that gets only loose goods has nothing to sign for.
        const boxes = deliveryNote ? deliveredBoxes(page.columns) : [];
        return (
          <Fragment key={index}>
            {deliveryNote && boxes.length > 0 && (
              <StationDeliveryNotePage
                stationName={page.stationName}
                recipient={page.recipient ?? []}
                sheetDate={page.sheetDate}
                boxes={boxes}
                details={deliveryNote}
                tenant={tenant}
                t={t}
              />
            )}
            <StationPage
              page={page}
              orientation={orientation}
              packingMode={packingMode}
              tenant={tenant}
              t={t}
            />
          </Fragment>
        );
      })}
    </Document>
  );
}
