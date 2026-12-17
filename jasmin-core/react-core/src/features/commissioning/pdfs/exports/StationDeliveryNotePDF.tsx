import { Page, StyleSheet, Text, View } from "@react-pdf/renderer";
import type { TFunction } from "i18next";

import type { PackingBoxesMatrixColumn } from "@shared/api/generated/models";
import { getShareSizeLabelOrEmptyPure } from "@features/commissioning/utils/sizeLabel";
import {
  stationCrates,
  type StationDeliveryNoteDetails,
} from "@features/commissioning/utils/stationDeliveryNote";

import { comboAddOnLabel, comboSizeNames } from "./boxComboPdf";
import { SheetHeader, type SheetDate, type TenantInfo } from "./ListPDFSharedComponents";
import { pdfTheme } from "./pdfTheme";
import { ShareSizeText } from "./shareSizeText";
import { rowStyle, sheetStyles } from "./sheetBase";

const { sheet } = pdfTheme.colors;

const COUNT_WIDTH = 72;
const RETURNED_WIDTH = 96;
// What the count leaves a box's label of the page's 515 pt.
const BOX_LABEL_WIDTH = 515 - COUNT_WIDTH;

const styles = StyleSheet.create({
  parties: {
    flexDirection: "row",
    gap: 24,
    marginBottom: 24,
  },
  party: {
    flex: 1,
    gap: 2,
  },
  partyLabel: {
    marginBottom: 3,
  },
  partyName: {
    fontSize: 11.25,
    fontWeight: 600,
    color: sheet.ink,
  },
  partyLine: {
    fontSize: 10.5,
    color: sheet.text,
  },
  section: {
    marginBottom: 24,
  },
  sectionLabel: {
    marginBottom: 6,
  },
  row: {
    minHeight: 22.5,
  },
  label: {
    flex: 1,
    paddingVertical: 3,
    fontSize: 11.25,
    fontWeight: 500,
    color: sheet.ink,
  },
  count: {
    width: COUNT_WIDTH,
    textAlign: "right",
    fontSize: 12,
    fontWeight: 700,
    color: sheet.ink,
  },
  countLabel: {
    width: COUNT_WIDTH,
    textAlign: "right",
  },
  returned: {
    width: RETURNED_WIDTH,
    alignItems: "flex-end",
  },
  returnedLabel: {
    width: RETURNED_WIDTH,
    textAlign: "right",
  },
  returnedBox: {
    width: 60,
    height: 16.5,
    borderWidth: 0.75,
    borderColor: sheet.tick,
  },
  totalLabel: {
    flex: 1,
    fontSize: 9.75,
    fontWeight: 700,
    color: sheet.ink,
  },
  organic: {
    marginBottom: 30,
    fontSize: 9,
    color: sheet.text,
  },
  signatures: {
    flexDirection: "row",
    gap: 36,
  },
  signature: {
    gap: 3,
  },
  signatureLine: {
    height: 30,
    borderBottomWidth: 0.75,
    borderBottomColor: sheet.ink,
  },
  signatureCaption: {
    fontSize: 8.25,
    color: sheet.secondary,
  },
});

/** A box as the note names it: the base share type and size, then each
 *  add-on. */
function boxLabel(column: PackingBoxesMatrixColumn, t: TFunction): string {
  const base = column.base_variation_id
    ? [
        column.base_share_type_name,
        getShareSizeLabelOrEmptyPure(column.base_size, t, column.base_size_name),
      ]
        .filter(Boolean)
        .join(" ")
    : "";
  return [base, ...column.add_ons.map((addOn) => comboAddOnLabel(addOn, t))]
    .filter(Boolean)
    .join(" + ");
}

function Party({ label, lines }: { label: string; lines: string[] }) {
  const [name, ...rest] = lines;
  return (
    <View style={styles.party}>
      <Text style={[sheetStyles.groupLabel, styles.partyLabel]}>{label}</Text>
      {name && <Text style={styles.partyName}>{name}</Text>}
      {rest.map((line) => (
        <Text key={line} style={styles.partyLine}>
          {line}
        </Text>
      ))}
    </View>
  );
}

function Signature({ caption, width }: { caption: string; width: number }) {
  return (
    <View style={[styles.signature, { width }]}>
      <View style={styles.signatureLine} />
      <Text style={styles.signatureCaption}>{caption}</Text>
    </View>
  );
}

/** The delivery note printed in front of a station's pickup list: who sends
 *  what to whom, the boxes and the crates they go out in, with room to note
 *  the empty crates taken back and to sign. Loose goods aren't on it. */
export function StationDeliveryNotePage({
  stationName,
  recipient,
  sheetDate,
  boxes: delivered,
  details,
  tenant,
  t,
}: {
  stationName: string;
  recipient: string[];
  sheetDate: SheetDate;
  /** The station's boxes, as `deliveredBoxes` lists them. */
  boxes: PackingBoxesMatrixColumn[];
  details: StationDeliveryNoteDetails;
  tenant: TenantInfo;
  t: TFunction;
}) {
  const total = delivered.reduce((sum, column) => sum + column.count, 0);
  const crates = stationCrates(delivered, details.crateNameOfVariation);

  return (
    <Page size="A4" style={sheetStyles.page}>
      <SheetHeader
        tenant={{ name: tenant.name, logoUrl: tenant.logoUrl }}
        title={t("commissioning.station_delivery_note.title")}
        subtitle={stationName}
        sheetDate={sheetDate}
        t={t}
      />

      <View style={styles.parties}>
        <Party
          label={t("commissioning.station_delivery_note.from")}
          lines={details.sender}
        />
        <Party
          label={t("commissioning.station_delivery_note.to")}
          lines={recipient.length > 0 ? recipient : [stationName]}
        />
      </View>

      <View style={styles.section}>
        <Text style={[sheetStyles.groupLabel, styles.sectionLabel]}>
          {t("commissioning.station_delivery_note.shares")}
        </Text>
        <View style={sheetStyles.columnLabels}>
          <Text style={[sheetStyles.columnLabel, { flex: 1 }]}>
            {t("commissioning.station_delivery_note.share")}
          </Text>
          <Text style={[sheetStyles.columnLabel, styles.countLabel]}>
            {t("commissioning.station_delivery_note.count")}
          </Text>
        </View>
        {delivered.map((column) => (
          <View key={column.key} style={rowStyle(false, styles.row)} wrap={false}>
            <ShareSizeText
              text={boxLabel(column, t)}
              named={comboSizeNames(column, t).length > 0}
              width={BOX_LABEL_WIDTH}
              maxFontSize={styles.label.fontSize}
              style={styles.label}
            />
            <Text style={styles.count}>{column.count}</Text>
          </View>
        ))}
        <View style={rowStyle(true, styles.row)} wrap={false}>
          <Text style={styles.totalLabel}>
            {t("commissioning.station_delivery_note.total")}
          </Text>
          <Text style={styles.count}>{total}</Text>
        </View>
      </View>

      {crates.length > 0 && (
        <View style={styles.section} wrap={false}>
          <Text style={[sheetStyles.groupLabel, styles.sectionLabel]}>
            {t("commissioning.station_delivery_note.crates")}
          </Text>
          <View style={sheetStyles.columnLabels}>
            <Text style={[sheetStyles.columnLabel, { flex: 1 }]}>
              {t("commissioning.station_delivery_note.crate")}
            </Text>
            <Text style={[sheetStyles.columnLabel, styles.countLabel]}>
              {t("commissioning.station_delivery_note.delivered")}
            </Text>
            <Text style={[sheetStyles.columnLabel, styles.returnedLabel]}>
              {t("commissioning.station_delivery_note.returned")}
            </Text>
          </View>
          {crates.map((crate, index) => (
            <View
              key={crate.name}
              style={rowStyle(index === crates.length - 1, styles.row)}
            >
              <Text style={styles.label}>{crate.name}</Text>
              <Text style={styles.count}>{crate.count}</Text>
              <View style={styles.returned}>
                <View style={styles.returnedBox} />
              </View>
            </View>
          ))}
        </View>
      )}

      {details.organicControlNumber && (
        <Text style={styles.organic}>
          {`${t("commissioning.station_delivery_note.organic_control_number")}: ${details.organicControlNumber}`}
        </Text>
      )}

      <View style={styles.signatures} wrap={false}>
        <Signature
          caption={t("commissioning.station_delivery_note.received")}
          width={240}
        />
        <Signature
          caption={t("commissioning.station_delivery_note.date")}
          width={120}
        />
      </View>
    </Page>
  );
}
