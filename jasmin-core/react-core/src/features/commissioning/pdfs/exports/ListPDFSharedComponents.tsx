import { Image, Text, View } from "@react-pdf/renderer";
import type { Styles } from "@react-pdf/renderer";
import type { TFunction } from "i18next";
import type { ReactNode } from "react";
import { pdfImageSource } from "../pdfImage";
import { sheetStyles } from "./sheetBase";

// NOTE: ``ListPDFGenerator`` lives in ./ListPDFGenerator.tsx, not here, so
// the click-to-load button doesn't drag ``@react-pdf/renderer`` (eagerly
// imported in this file) into every page's eager bundle. The pieces here are
// only used INSIDE PDF document components, which are themselves dynamically
// imported.

/** The farm as a sheet names it: name and logo in the head, phone and email
 *  where the foot says whom to tell. */
export interface TenantInfo {
  name?: string;
  logoUrl?: string | null;
  email?: string;
  phone?: string;
}

// ─── Sheet head and foot ────────────────────────────────────────────────────

/** The week a sheet is for: its number printed large, and under it the
 *  weekday and the date, or the year where no single date fits. */
export interface SheetDate {
  week: number;
  weekday?: string;
  date?: string;
}

/**
 * A printed sheet's head: the farm's logo and name over the sheet's title, its
 * week large on the right, and a green rule under both. On a sheet hung at a
 * station the title is the station and ``question`` says what the sheet
 * answers.
 */
export function SheetHeader({
  tenant,
  title,
  subtitle,
  question,
  sheetDate,
  t,
}: {
  tenant: TenantInfo;
  title: string;
  subtitle?: string;
  question?: string;
  sheetDate?: SheetDate;
  t: TFunction;
}) {
  return (
    <View>
      <View style={sheetStyles.head}>
        {tenant.logoUrl && (
          <Image
            src={pdfImageSource(tenant.logoUrl)}
            style={sheetStyles.logo}
          />
        )}
        <View style={sheetStyles.headMain}>
          {tenant.name && (
            <Text style={sheetStyles.farmName}>{tenant.name}</Text>
          )}
          <Text style={sheetStyles.title}>{title}</Text>
          {subtitle && <Text style={sheetStyles.subtitle}>{subtitle}</Text>}
          {question && <Text style={sheetStyles.question}>{question}</Text>}
        </View>
        {sheetDate && (
          <View style={sheetStyles.headWeek}>
            <Text style={sheetStyles.weekLabel}>{t("commissioning.KW")}</Text>
            <Text style={sheetStyles.week}>{sheetDate.week}</Text>
            {(sheetDate.weekday || sheetDate.date) && (
              <View style={sheetStyles.weekDay}>
                {sheetDate.weekday && (
                  <Text style={sheetStyles.weekday}>{sheetDate.weekday}</Text>
                )}
                {sheetDate.date && (
                  <Text style={sheetStyles.date}>{sheetDate.date}</Text>
                )}
              </View>
            )}
          </View>
        )}
      </View>
      <View style={sheetStyles.headRule} />
    </View>
  );
}

/**
 * A printed sheet's foot, on every page: whom to tell when something is wrong
 * (``lead`` in bold over ``text``), or ``text`` alone as a quiet line naming
 * the sheet; on the right the page, counted through the document, or through
 * one station's pages where ``pages`` is ``"station"``, after ``pagePrefix``.
 */
export function SheetFooter({
  lead,
  text,
  pages,
  pagePrefix,
  t,
}: {
  lead?: string;
  text?: string;
  pages?: "document" | "station";
  pagePrefix?: string;
  t: TFunction;
}) {
  return (
    <View style={sheetStyles.foot} fixed>
      <View style={sheetStyles.footMain}>
        {lead ? (
          <>
            <Text style={sheetStyles.footLead}>{lead}</Text>
            {text && <Text style={sheetStyles.footText}>{text}</Text>}
          </>
        ) : (
          text && <Text style={sheetStyles.footPlain}>{text}</Text>
        )}
      </View>
      {pages && (
        <Text
          style={sheetStyles.footPage}
          render={({
            pageNumber,
            totalPages,
            subPageNumber,
            subPageTotalPages,
          }) => {
            const [page, total] =
              pages === "station"
                ? [subPageNumber, subPageTotalPages]
                : [pageNumber, totalPages];
            const counted = `${t("common.page")} ${page} ${t("common.of")} ${total}`;
            return pagePrefix ? `${pagePrefix} · ${counted}` : counted;
          }}
        />
      )}
    </View>
  );
}

// ─── Headed section ─────────────────────────────────────────────────────────

/** A section whose heading, a ``fixed`` child, repeats on every page the
 *  section runs over. react-pdf never moves a fixed element to keep room
 *  after it, so such a heading could stand alone at a page's foot; the empty
 *  mark in front moves the whole section to the next page instead when less
 *  than ``room`` points, the heading and a first row, are left. The mark is
 *  a child of the parent too, so the parent sets no ``gap``: the sections
 *  space themselves through ``style``. */
export function HeadedSection({
  room,
  style,
  children,
}: {
  room: number;
  style?: Style;
  children: ReactNode;
}) {
  return (
    <>
      <View minPresenceAhead={room} />
      <View style={style}>{children}</View>
    </>
  );
}

// ─── Tick box ───────────────────────────────────────────────────────────────

/** The printed sheets' square to tick. */
export function SheetTickBox() {
  return <View style={sheetStyles.tickBox} />;
}

// ─── Figures ────────────────────────────────────────────────────────────────

type Style = Styles[string];

/**
 * A number set so that the decimal marks of a column stand one under another:
 * its whole part flush right in a box ``wholeWidth`` wide, then its decimal
 * part in one ``fractionWidth`` wide. A number too long for its box widens it
 * rather than running over the next one. The whole part's box is a View
 * around the Text, since a Text aligns its lines only within the width it
 * measured for itself. Goes inside a row whose baseline it shares with what
 * follows, a unit say.
 */
export function SheetFigures({
  whole,
  fraction,
  wholeWidth,
  fractionWidth,
  style,
  wholeStyle = style,
}: {
  whole: string;
  fraction: string;
  wholeWidth: number;
  fractionWidth: number;
  style?: Style;
  /** The whole part's own style, where it differs: a dash for no number. */
  wholeStyle?: Style | Style[];
}) {
  const fractionBox = { minWidth: fractionWidth, flexShrink: 0 };
  return (
    <>
      <View
        style={{ minWidth: wholeWidth, flexShrink: 0, alignItems: "flex-end" }}
      >
        <Text style={wholeStyle}>{whole}</Text>
      </View>
      <Text style={style ? [style, fractionBox] : fractionBox}>{fraction}</Text>
    </>
  );
}

// ─── Variation totals ───────────────────────────────────────────────────────

/** A share size and how many boxes of it go out, as a sheet's summary lists
 *  them. ``id`` takes ``string | number`` because the page layer's
 *  ``VariationsTotalEntry`` uses numeric ids. */
export interface VariationTotal {
  id?: string | number;
  size: string;
  sizeName?: string;
  shareTypeName?: string;
  totalQuantity: number | string;
}
