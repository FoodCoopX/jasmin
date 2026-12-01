/**
 * Tier-4 seam test for ``CustomerOrderStatus``: the headline for each state of
 * the day's order, the step it waits on, and what is left out without an
 * ordering deadline.
 */

import { render, screen } from "@testing-library/react";
import dayjs from "dayjs";
import { describe, expect, it, vi } from "vitest";

vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    // Appends the deadline, so a test can see it reached the text.
    t: (key: string, options?: { deadline?: string }) =>
      options?.deadline ? `${key} ${options.deadline}` : key,
    i18n: { language: "de", changeLanguage: () => Promise.resolve() },
  }),
  Trans: ({ children }: { children?: React.ReactNode }) => <>{children}</>,
  initReactI18next: { type: "3rdParty", init: () => {} },
}));

vi.mock("@hooks/index", () => ({
  useTimeFormat: () => ({
    dateFormat: "DD.MM.YYYY",
    formatDateTime: (value: string, dateOnlyFormat: string) =>
      dayjs(value).format(`${dateOnlyFormat} HH:mm`),
  }),
}));

import CustomerOrderStatus from "../CustomerOrderStatus";
import type { OrderDocuments } from "@features/customer/utils/orderDocuments";

// 2026-06-15 is a Monday.
const DEADLINE = dayjs("2026-06-15T18:00");
const DEADLINE_TEXT = "Mo, 15.06.2026 18:00";
const NONE: OrderDocuments = { deliveryNote: null, invoice: null };
const ORDER = { number: "B-0187", isLocked: false };

function renderStatus(
  props: Partial<Parameters<typeof CustomerOrderStatus>[0]> = {},
) {
  return render(
    <CustomerOrderStatus
      order={null}
      deadline={DEADLINE}
      isClosed={false}
      documents={NONE}
      {...props}
    />,
  ).container;
}

/** The title of the step the order waits on. */
const activeStep = (container: HTMLElement) =>
  container.querySelector(".ant-steps-item-active .ant-steps-item-title")
    ?.textContent;

const isOpenBand = (container: HTMLElement) =>
  container
    .querySelector(".customer-order-status")
    ?.classList.contains("customer-order-status--open");

describe("CustomerOrderStatus", () => {
  it("asks for an order by the deadline while nothing is ordered", () => {
    const container = renderStatus();

    expect(screen.getByText("customer.status.open")).toBeInTheDocument();
    expect(
      screen.getByText(`customer.status.order_by ${DEADLINE_TEXT}`),
    ).toBeInTheDocument();
    expect(activeStep(container)).toBe("customer.ordered");
    expect(isOpenBand(container)).toBe(true);
  });

  it("keeps an order changeable until the deadline", () => {
    const container = renderStatus({ order: ORDER });

    expect(screen.getByText("customer.status.ordered")).toBeInTheDocument();
    expect(
      screen.getByText(`customer.status.changeable_until ${DEADLINE_TEXT}`),
    ).toBeInTheDocument();
    expect(screen.getByText("B-0187")).toBeInTheDocument();
    expect(activeStep(container)).toBe("customer.order_deadline");
    expect(isOpenBand(container)).toBe(true);
  });

  it("closes the order once the deadline has passed", () => {
    const container = renderStatus({ order: ORDER, isClosed: true });

    expect(screen.getByText("customer.status.closed")).toBeInTheDocument();
    expect(activeStep(container)).toBe("customer.delivery_note");
    expect(isOpenBand(container)).toBe(false);
  });

  it("closes a locked order before the deadline", () => {
    const container = renderStatus({
      order: { ...ORDER, isLocked: true },
      documents: {
        ...NONE,
        deliveryNote: { id: "dn-1", number: "LS1", finalized: false },
      },
    });

    expect(screen.getByText("customer.status.closed")).toBeInTheDocument();
    // A draft delivery note is not the customer's yet.
    expect(screen.queryByText("LS1")).not.toBeInTheDocument();
    expect(isOpenBand(container)).toBe(false);
  });

  it("names the issued delivery note and waits for the invoice", () => {
    const container = renderStatus({
      order: { ...ORDER, isLocked: true },
      isClosed: true,
      documents: {
        ...NONE,
        deliveryNote: { id: "dn-1", number: "LS1", finalized: true },
      },
    });

    expect(
      screen.getByText("customer.status.delivery_note"),
    ).toBeInTheDocument();
    expect(screen.getByText("LS1")).toBeInTheDocument();
    expect(activeStep(container)).toBe("customer.invoice");
  });

  it("finishes every step once the invoice is issued", () => {
    const container = renderStatus({
      order: { ...ORDER, isLocked: true },
      isClosed: true,
      documents: {
        deliveryNote: { id: "dn-1", number: "LS1", finalized: true },
        invoice: { id: "inv-1", number: "RE9", finalized: true },
      },
    });

    expect(screen.getByText("customer.status.invoice")).toBeInTheDocument();
    expect(screen.getByText("RE9")).toBeInTheDocument();
    expect(
      container.querySelectorAll(".ant-steps-item-finish"),
    ).toHaveLength(4);
  });

  it("says so, without steps, when the day passed without an order", () => {
    const container = renderStatus({ isClosed: true });

    expect(screen.getByText("customer.status.no_order")).toBeInTheDocument();
    expect(container.querySelector(".ant-steps")).toBeNull();
  });

  describe("without an ordering deadline", () => {
    it("leaves out the deadline step and the deadline line", () => {
      const container = renderStatus({ deadline: null, order: ORDER });

      expect(screen.getByText("customer.status.ordered")).toBeInTheDocument();
      expect(
        screen.queryByText("customer.order_deadline"),
      ).not.toBeInTheDocument();
      expect(
        container.querySelector(".customer-order-status__detail"),
      ).toBeNull();
      expect(activeStep(container)).toBe("customer.delivery_note");
      // The delivery note waits; nothing is in progress but the order.
      expect(container.querySelector(".ant-steps-item-process")).toBeNull();
    });

    it("still asks for an order while nothing is ordered", () => {
      const container = renderStatus({ deadline: null });

      expect(screen.getByText("customer.status.open")).toBeInTheDocument();
      expect(activeStep(container)).toBe("customer.ordered");
    });
  });
});
