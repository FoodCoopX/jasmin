/* eslint-disable react-refresh/only-export-components --
   react-pdf renders the documents built from these blocks to a file on
   demand, not into the page, so there is no mounted component for Fast
   Refresh to keep. */
import { StyleSheet, Text, View } from "@react-pdf/renderer";
import type { TFunction } from "i18next";

import { SheetFooter, type TenantInfo } from "./ListPDFSharedComponents";
import { pdfTheme } from "./pdfTheme";
import { sheetStyles } from "./sheetBase";

/**
 * The parts the two sheets printed for a delivery station share — the
 * members' notice and the pickup list — so a member finds the same legend and
 * foot on both.
 */

const { sheet } = pdfTheme.colors;

export const stationSheetStyles = StyleSheet.create({
  legend: {
    gap: 3,
    marginBottom: 18,
  },
  legendLine: {
    flexDirection: "row",
    alignItems: "baseline",
    gap: 9,
  },
  legendHint: {
    fontSize: 9.75,
    color: sheet.text,
  },
  // The rule a kind's cards are headed with, drawn before its name and
  // lifted from the baseline to the middle of the capitals.
  legendRule: {
    position: "relative",
    top: -3,
    width: 18,
    borderTopWidth: 1.1,
    borderTopColor: sheet.accent,
  },
  // The hints of both kinds start in one column.
  legendLabel: {
    minWidth: 84,
    flexShrink: 0,
  },
});

/** The rule under a share's head on the members' notice: solid for a boxed
 *  share, dashed for a loose one, so the two stay apart in black and white. */
export type HeadRule = "solid" | "dashed";

interface LegendEntry {
  label: string;
  hint: string;
  rule?: HeadRule;
}

/** What a boxed and a loose share mean, a line for each kind on the page: the
 *  kind in green capitals, after the rule its shares are headed with where
 *  they have one, then what to do with it. */
export function StationSheetLegend({
  boxed,
  loose,
}: {
  boxed: LegendEntry | null;
  loose: LegendEntry | null;
}) {
  const entries = [boxed, loose].filter(
    (entry): entry is LegendEntry => entry !== null,
  );
  return (
    <View style={stationSheetStyles.legend}>
      {entries.map((entry) => (
        <View key={entry.label} style={stationSheetStyles.legendLine}>
          {entry.rule && (
            <View
              style={[
                stationSheetStyles.legendRule,
                { borderTopStyle: entry.rule },
              ]}
            />
          )}
          <Text
            style={
              entry.rule
                ? [sheetStyles.groupLabel, stationSheetStyles.legendLabel]
                : sheetStyles.groupLabel
            }
          >
            {entry.label}
          </Text>
          <Text style={stationSheetStyles.legendHint}>{entry.hint}</Text>
        </View>
      ))}
    </View>
  );
}

/** Whom to tell when something is wrong, without a phone number or email
 *  address to give left out; and, on a sheet that runs over several pages,
 *  the station and its page out of the station's pages. */
export function StationSheetFooter({
  question,
  stationName,
  tenant,
  numbered = false,
  t,
}: {
  question: string;
  stationName: string;
  tenant: TenantInfo;
  numbered?: boolean;
  t: TFunction;
}) {
  const contact = [tenant.phone, tenant.email].filter(Boolean).join(" · ");
  if (!contact && !numbered) return null;
  return (
    <SheetFooter
      lead={contact ? question : undefined}
      text={
        contact
          ? `${t("commissioning.station_contents.contact")} ${contact}`
          : undefined
      }
      pages={numbered ? "station" : undefined}
      pagePrefix={numbered ? stationName : undefined}
      t={t}
    />
  );
}
