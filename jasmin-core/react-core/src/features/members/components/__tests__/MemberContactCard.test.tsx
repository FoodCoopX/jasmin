/**
 * The contact card lists only the details the member has given, and tells the
 * member, not the office, where to change them.
 */
import React from "react";
import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import type { Member } from "@shared/api/generated/models";

vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string, fallback?: unknown) =>
      typeof fallback === "string" ? fallback : key,
    i18n: { language: "de", changeLanguage: () => Promise.resolve() },
  }),
  Trans: ({ children }: { children?: React.ReactNode }) => <>{children}</>,
  initReactI18next: { type: "3rdParty", init: () => {} },
}));

import MemberContactCard from "../MemberContactCard";

const member = (over: Partial<Member>): Member =>
  ({
    id: "m1",
    first_name: "Mara",
    last_name: "Holz",
    email: "mara@example.org",
    ...over,
  }) as unknown as Member;

describe("MemberContactCard", () => {
  it("lists the pickup name, every email address and the address", () => {
    render(
      <MemberContactCard
        member={member({
          pickup_name: "Rübe 7",
          email_2: "second@example.org",
          address: "Am Mühlbach 4",
          zip_code: "79098",
          city: "Freiburg",
          country: "DE",
        })}
        selfService={false}
      />,
    );

    expect(screen.getByText("Mara Holz")).toBeInTheDocument();
    expect(screen.getByText("Rübe 7")).toBeInTheDocument();
    expect(screen.getByText("mara@example.org")).toBeInTheDocument();
    expect(screen.getByText("second@example.org")).toBeInTheDocument();
    expect(screen.getByText("Am Mühlbach 4")).toBeInTheDocument();
    expect(screen.getByText("79098 Freiburg")).toBeInTheDocument();
    expect(screen.getByText("DE")).toBeInTheDocument();
  });

  it("leaves out what the member hasn't given, a blank pickup name included", () => {
    render(
      <MemberContactCard
        member={member({ pickup_name: "   " })}
        selfService={false}
      />,
    );

    expect(screen.queryByText("profile.pickup_name")).not.toBeInTheDocument();
    expect(screen.queryByText("profile.email_2")).not.toBeInTheDocument();
    expect(screen.queryByText("profile.address")).not.toBeInTheDocument();
    expect(screen.getByText("profile.email")).toBeInTheDocument();
  });

  it("tells only the member where to change the details", () => {
    const { rerender } = render(
      <MemberContactCard member={member({})} selfService />,
    );
    expect(screen.getByText("members.contact_change_hint")).toBeInTheDocument();

    rerender(<MemberContactCard member={member({})} selfService={false} />);
    expect(
      screen.queryByText("members.contact_change_hint"),
    ).not.toBeInTheDocument();
  });
});
