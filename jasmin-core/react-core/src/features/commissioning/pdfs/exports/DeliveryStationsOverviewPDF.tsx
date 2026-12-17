import { Document, Page, StyleSheet, Text, View } from "@react-pdf/renderer";
import type { TFunction } from "i18next";

import type { PackingBoxesMatrixColumn } from "@shared/api/generated/models";

import {
  ComboGroupRow,
  ComboAddOn,
  ComboBaseSize,
  comboColumnWidth,
  comboEdge,
  formatComboCount,
  groupComboColumns,
  groupFirstKeys,
  pickComboOrientation,
  type PdfOrientation,
} from "./boxComboPdf";
import {
  SheetFooter,
  SheetHeader,
  type TenantInfo,
} from "./ListPDFSharedComponents";
import { pdfTheme } from "./pdfTheme";
import { sheetStyles } from "./sheetBase";

const { sheet, page: paper } = pdfTheme.colors;

// The route line beside the stations, the station names' least width, and
// the widest a combination column grows; the names take what the
// combinations leave.
const ROUTE_WIDTH = 21;
const NAME_MIN_WIDTH = 120;
const COMBO_IDEAL = 54;
const STOP_SIZE = 9;

const styles = StyleSheet.create({
  table: {
    borderBottomWidth: 0.75,
    borderBottomColor: sheet.accent,
  },
  name: { flex: 1, minWidth: NAME_MIN_WIDTH },
  besideRoute: { marginLeft: ROUTE_WIDTH },
  columnLabels: {
    flexDirection: "row",
    borderBottomWidth: 1.1,
    borderBottomColor: sheet.accent,
  },
  stationLabel: {
    flex: 1,
    minWidth: NAME_MIN_WIDTH + ROUTE_WIDTH,
    justifyContent: "flex-end",
    paddingBottom: 6,
    paddingLeft: ROUTE_WIDTH + 6,
    paddingRight: 6,
  },
  combo: {
    alignItems: "center",
    paddingVertical: 6,
    paddingHorizontal: 1.5,
  },
  comboSize: {
    fontSize: 15,
    fontWeight: 700,
    color: sheet.ink,
  },
  addOns: {
    minHeight: 21,
    alignItems: "center",
  },
  addOn: {
    fontSize: 8.25,
    fontWeight: 500,
    color: sheet.muted,
    textAlign: "center",
  },

  stationRow: {
    flexDirection: "row",
    minHeight: 36,
  },
  // The route runs outside the rows' rules, unbroken from stop to stop.
  route: {
    width: ROUTE_WIDTH,
    alignItems: "center",
  },
  routeLine: {
    flex: 1,
    width: 1.5,
  },
  routeLineDrawn: {
    backgroundColor: sheet.accent,
  },
  stop: {
    width: STOP_SIZE,
    height: STOP_SIZE,
    borderRadius: STOP_SIZE / 2,
    borderWidth: 1.5,
    borderColor: sheet.accent,
    backgroundColor: paper,
  },
  stationCells: {
    flex: 1,
    flexDirection: "row",
  },
  rowRule: {
    borderTopWidth: 0.75,
    borderTopColor: sheet.rowRule,
  },
  stationName: {
    justifyContent: "center",
    paddingVertical: 3,
    paddingHorizontal: 6,
  },
  stationNameText: {
    fontSize: 12,
    fontWeight: 600,
    color: sheet.ink,
  },
  count: {
    alignItems: "center",
    justifyContent: "center",
  },
  countText: {
    fontSize: 15,
    fontWeight: 600,
    color: sheet.ink,
  },
});

// A minimal, strict subset of the generated ``StationOverview`` (the name
// fields are ``allow_null`` on the backend serializer). No index signature —
// keeping it a subset lets a ``StationOverview[]`` assign straight in; the
// dynamic per-combination ``combo_<key>`` counts are read with a local cast.
interface StationRow {
  delivery_station_day_id?: string;
  delivery_station_short_name?: string | null;
  delivery_station_name?: string | null;
}

interface TourPageData {
  tour_number: number;
  // Each tour carries its OWN box-combination columns (they differ per tour).
  columns: PackingBoxesMatrixColumn[];
  stations: StationRow[];
}

export interface DeliveryStationsOverviewPDFProps {
  tours: TourPageData[];
  tenant: TenantInfo;
  year: number;
  week: number;
  dayName: string;
  t: TFunction;
}

interface TourLayout {
  columns: PackingBoxesMatrixColumn[];
  comboWidth: number;
  firstOfShareType: Set<string>;
}

const comboCell = (layout: TourLayout, column: PackingBoxesMatrixColumn) => [
  comboEdge(layout.firstOfShareType.has(column.key)),
  { width: layout.comboWidth },
];

function ColumnLabels({ layout, t }: { layout: TourLayout; t: TFunction }) {
  return (
    <View style={styles.columnLabels} fixed>
      <View style={styles.stationLabel}>
        <Text style={sheetStyles.columnLabel}>
          {t("commissioning.delivery_station")}
        </Text>
      </View>
      {layout.columns.map((column) => (
        <View key={column.key} style={[styles.combo, ...comboCell(layout, column)]}>
          <ComboBaseSize
            column={column}
            comboWidth={layout.comboWidth}
            style={styles.comboSize}
            t={t}
          />
          <View style={styles.addOns}>
            {column.add_ons.map((addOn) => (
              <ComboAddOn
                key={addOn.variation_id}
                addOn={addOn}
                comboWidth={layout.comboWidth}
                style={styles.addOn}
                t={t}
              />
            ))}
          </View>
        </View>
      ))}
    </View>
  );
}

function StationLine({
  station,
  first,
  last,
  layout,
}: {
  station: StationRow;
  first: boolean;
  last: boolean;
  layout: TourLayout;
}) {
  const line = (drawn: boolean) => (
    <View
      style={drawn ? [styles.routeLine, styles.routeLineDrawn] : styles.routeLine}
    />
  );
  return (
    <View style={styles.stationRow} wrap={false}>
      <View style={styles.route}>
        {line(!first)}
        <View style={styles.stop} />
        {line(!last)}
      </View>
      <View
        style={first ? styles.stationCells : [styles.stationCells, styles.rowRule]}
      >
        <View style={[styles.name, styles.stationName]}>
          <Text style={styles.stationNameText}>
            {station.delivery_station_short_name ||
              station.delivery_station_name ||
              "-"}
          </Text>
        </View>
        {layout.columns.map((column) => (
          <View key={column.key} style={[styles.count, ...comboCell(layout, column)]}>
            <Text style={styles.countText}>
              {formatComboCount(
                (station as Record<string, unknown>)[column.key],
              )}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}

function TourPage({
  tour,
  orientation,
  tenant,
  year,
  week,
  dayName,
  t,
}: {
  tour: TourPageData;
  orientation: PdfOrientation;
} & Omit<DeliveryStationsOverviewPDFProps, "tours">) {
  const groups = groupComboColumns(tour.columns, t);
  const layout: TourLayout = {
    columns: tour.columns,
    comboWidth: comboColumnWidth({
      orientation,
      comboCount: tour.columns.length,
      fixedWidth: ROUTE_WIDTH,
      flexMinWidth: NAME_MIN_WIDTH,
      comboIdeal: COMBO_IDEAL,
    }),
    firstOfShareType: groupFirstKeys(groups),
  };
  const listName = t("commissioning.deliveries_overview");
  const tourName = t("commissioning.tour_number", { number: tour.tour_number });
  return (
    <Page size="A4" orientation={orientation} style={sheetStyles.page}>
      <SheetHeader
        tenant={{ name: tenant.name, logoUrl: tenant.logoUrl }}
        title={listName}
        subtitle={tourName}
        sheetDate={{ week, weekday: dayName, date: String(year) }}
        t={t}
      />
      <View style={styles.table}>
        <ComboGroupRow
          groups={groups}
          comboWidth={layout.comboWidth}
          leading={<View style={[styles.name, styles.besideRoute]} />}
        />
        <ColumnLabels layout={layout} t={t} />
        {tour.stations.map((station, index) => (
          <StationLine
            key={station.delivery_station_day_id || index}
            station={station}
            first={index === 0}
            last={index === tour.stations.length - 1}
            layout={layout}
          />
        ))}
      </View>
      <SheetFooter
        text={`${listName} · ${t("commissioning.KW")} ${week}/${year} · ${dayName} · ${tourName}`}
        pages="document"
        t={t}
      />
    </Page>
  );
}

/** The tour lists: a page per tour, a row per station on its route with the
 *  boxes of each combination to unload there. */
export default function DeliveryStationsOverviewPDF({
  tours,
  ...sheetProps
}: DeliveryStationsOverviewPDFProps) {
  // One orientation for the whole document, chosen from the widest tour.
  const maxComboCount = tours.reduce(
    (max, tour) => Math.max(max, tour.columns.length),
    0,
  );
  const orientation = pickComboOrientation({
    maxComboCount,
    fixedWidth: ROUTE_WIDTH,
    flexMinWidth: NAME_MIN_WIDTH,
  });

  return (
    <Document>
      {tours.map((tour) => (
        <TourPage
          key={tour.tour_number}
          tour={tour}
          orientation={orientation}
          {...sheetProps}
        />
      ))}
    </Document>
  );
}
