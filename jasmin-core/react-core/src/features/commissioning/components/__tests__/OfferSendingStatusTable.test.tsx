/**
 * The sent offers' table links to the PDF a reseller's email carried.
 */

import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type { OfferSendingStatus } from "@shared/api/generated/models";
import type { EditableTableProps } from "@shared/tables/BasicEditableTable/types";

vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string, values?: unknown) =>
      values ? `${key} ${JSON.stringify(values)}` : key,
    i18n: { language: "de", changeLanguage: () => Promise.resolve() },
  }),
  Trans: ({ children }: { children?: React.ReactNode }) => <>{children}</>,
  initReactI18next: { type: "3rdParty", init: () => {} },
}));

vi.mock("@hooks/index", () => ({
  useDateFormat: () => ({ formatDate: (value: string) => value.slice(0, 10) }),
}));

vi.mock("../OpenResellerButton", () => ({ default: () => null }));

vi.mock("@shared/tables", () => ({
  READ_ONLY_PERMISSION: {},
  EditableTable: ({ columns, initialData }: EditableTableProps) => (
    <ul>
      {(initialData ?? []).map((row, index) => (
        <li key={String(row.id)}>
          {columns.map((column) => (
            <div key={column.key}>
              {column.render?.(
                (row as Record<string, unknown>)[column.dataIndex],
                row as never,
                index,
              )}
            </div>
          ))}
        </li>
      ))}
    </ul>
  ),
}));

import OfferSendingStatusTable from "../OfferSendingStatusTable";

const reseller = (overrides: Partial<OfferSendingStatus>) =>
  ({
    id: "res-1",
    name: "Bistro Blau",
    sent: true,
    sent_at: "2026-09-28T09:00:00",
    sent_pdf: null,
    ...overrides,
  }) as OfferSendingStatus;

describe("OfferSendingStatusTable", () => {
  it("links to the PDF that was sent", () => {
    render(
      <OfferSendingStatusTable
        sendingStatus={[reseller({ sent_pdf: "https://farm.test/media/a.pdf?st=x" })]}
        loading={false}
      />,
    );

    expect(
      screen.getByRole("link", {
        name: /commissioning\.open_sent_offer_pdf.*Bistro Blau/,
      }),
    ).toHaveAttribute("href", "https://farm.test/media/a.pdf?st=x");
  });

  it("shows only the date for an offer sent without a stored PDF", () => {
    render(<OfferSendingStatusTable sendingStatus={[reseller({})]} loading={false} />);

    expect(screen.getByText(/2026-09-28/)).toBeInTheDocument();
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
  });
});
