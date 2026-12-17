/**
 * The open items name what still waits: a subscription the office hasn't
 * confirmed (or that sits on the waiting list) and a delivery whose opt-in is
 * still undecided before its deadline, once per ordered share and week. With
 * nothing open, the strip is not there at all.
 */
import React from "react";
import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import type { ShareDelivery, Subscription } from "@shared/api/generated/models";

vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    // The key, followed by the values a line names.
    t: (key: string, options?: unknown) =>
      options && typeof options === "object" && "name" in options
        ? `${key} ${String((options as { name: unknown }).name)}`
        : key,
    i18n: { language: "de", changeLanguage: () => Promise.resolve() },
  }),
  Trans: ({ children }: { children?: React.ReactNode }) => <>{children}</>,
  initReactI18next: { type: "3rdParty", init: () => {} },
}));

vi.mock("@hooks/index", () => ({
  useDateFormat: () => ({ formatDate: (v: unknown) => String(v) }),
  useShareTypeVariationSizeOptions: () => ({
    getShareTypeVariationSizeLabel: (size: string, sizeName?: string | null) =>
      sizeName || size,
  }),
}));

import MemberOpenItems from "../MemberOpenItems";

const subscription = (over: Partial<Subscription>): Subscription =>
  ({
    id: "s",
    admin_confirmed: false,
    valid_from: "2099-01-05",
    valid_until: null,
    share_type_name: "Veg",
    share_type_variation_size: "L",
    ...over,
  }) as unknown as Subscription;

const delivery = (over: Partial<ShareDelivery>): ShareDelivery =>
  ({
    id: "d",
    year: 2099,
    delivery_week: 10,
    delivery_day_number: 2,
    share_type_name: "Eggs",
    share_type_variation_size: "6",
    ordered_share_type_name: "Eggs",
    ordered_variation_name: "6",
    requires_optin: true,
    is_opted_in: false,
    optin_locked: false,
    optin_decided_at: null,
    optin_deadline: "2099-03-01",
    ...over,
  }) as unknown as ShareDelivery;

describe("MemberOpenItems", () => {
  it("renders nothing when nothing is open", () => {
    const { container } = render(
      <MemberOpenItems
        subscriptions={[subscription({ admin_confirmed: true })]}
        deliveries={[delivery({ requires_optin: false })]}
      />,
    );
    expect(container).toBeEmptyDOMElement();
  });

  it("lists a subscription awaiting confirmation and one on the waiting list, not a rejected one", () => {
    render(
      <MemberOpenItems
        subscriptions={[
          subscription({ id: "pending", share_type_name: "Fruit" }),
          subscription({
            id: "waiting",
            share_type_name: "Bread",
            on_waiting_list: true,
          }),
          subscription({
            id: "rejected",
            share_type_name: "Cheese",
            admin_rejected_at: "2099-01-01",
          }),
        ]}
        deliveries={[]}
      />,
    );

    expect(
      screen.getByText("members.open_items.awaiting_confirmation Fruit L"),
    ).toBeInTheDocument();
    expect(
      screen.getByText("members.open_items.waiting_list Bread L"),
    ).toBeInTheDocument();
    expect(screen.queryByText(/Cheese/)).not.toBeInTheDocument();
    expect(screen.getByText("members.open_items.title")).toBeInTheDocument();
  });

  it("lists an undecided opt-in once per ordered share and week", () => {
    render(
      <MemberOpenItems
        subscriptions={[]}
        deliveries={[
          // Two physical deliveries of one ordered share in one week.
          delivery({ id: "a", share_type_variation_size: "S" }),
          delivery({ id: "b", share_type_variation_size: "M" }),
          // Decided, locked or past: nothing to do.
          delivery({
            id: "decided",
            delivery_week: 11,
            optin_decided_at: "2099-02-01T10:00:00Z",
          }),
          delivery({ id: "locked", delivery_week: 12, optin_locked: true }),
          delivery({ id: "past", year: 2000 }),
        ]}
      />,
    );

    expect(
      screen.getAllByText("members.open_items.optin Eggs 6"),
    ).toHaveLength(1);
  });

  it("names a size by its name where it has one, the ordered one for an opt-in", () => {
    render(
      <MemberOpenItems
        subscriptions={[
          subscription({ id: "named", share_type_variation_size_name: "Family box" }),
          subscription({ id: "unnamed", share_type_name: "Fruit", share_type_variation_size_name: "" }),
        ]}
        deliveries={[
          delivery({
            share_type_variation_size_name: "Half dozen",
            ordered_variation_size_name: "Dozen",
          }),
          delivery({
            id: "unnamed",
            delivery_week: 11,
            ordered_variation_size_name: "",
          }),
        ]}
      />,
    );

    expect(
      screen.getByText("members.open_items.awaiting_confirmation Veg Family box"),
    ).toBeInTheDocument();
    expect(
      screen.getByText("members.open_items.awaiting_confirmation Fruit L"),
    ).toBeInTheDocument();
    expect(screen.getByText("members.open_items.optin Eggs Dozen")).toBeInTheDocument();
    expect(screen.getByText("members.open_items.optin Eggs 6")).toBeInTheDocument();
  });
});
