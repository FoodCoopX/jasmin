// EmailStatusTag shows a short status label; an email held back on purpose —
// suppressed in onboarding mode, or past the tenant's hourly limit — also
// explains, in an info icon beside the tag and as the tag's accessible
// description, why it wasn't sent.

import React from "react";
import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string, fallback?: unknown) =>
      typeof fallback === "string" ? fallback : key,
    i18n: { language: "de", changeLanguage: () => Promise.resolve() },
  }),
  Trans: ({ children }: { children?: React.ReactNode }) => <>{children}</>,
  initReactI18next: { type: "3rdParty", init: () => {} },
}));

import EmailStatusTag from "../EmailStatusTag";

const tagOf = (label: string) =>
  screen.getByText(label).closest(".email-status-tag") as HTMLElement;

describe("EmailStatusTag", () => {
  it("shows a sent email's label without a hint", () => {
    render(<EmailStatusTag status="sent" />);

    const tag = tagOf("email_matrix.status.sent");
    expect(tag).not.toHaveAttribute("aria-describedby");
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
  });

  it.each([
    ["failed", "ant-tag-error"],
    ["pending", "ant-tag-processing"],
    ["rate_limited", "ant-tag-warning"],
    ["sent", "ant-tag-success"],
    ["suppressed", "ant-tag-default"],
  ])("shows a %s email in the look of its state", (status, look) => {
    render(<EmailStatusTag status={status} />);

    expect(tagOf(`email_matrix.status.${status}`)).toHaveClass(look);
  });

  it("explains a suppressed email in an info icon and to assistive technology", async () => {
    render(<EmailStatusTag status="suppressed" />);

    const tag = tagOf("email_matrix.status.suppressed");
    expect(tag).toHaveAccessibleDescription(
      "email_matrix.status_hint.suppressed",
    );

    await userEvent.hover(
      screen.getByRole("img", { name: "email_matrix.status_hint.suppressed" }),
    );
    const tooltip = await screen.findByRole("tooltip");
    expect(tooltip).toHaveTextContent("email_matrix.status_hint.suppressed");
    expect(tooltip.closest(".custom-tooltip")).not.toBeNull();
  });

  it("explains an email held back by the hourly limit", () => {
    render(<EmailStatusTag status="rate_limited" />);

    expect(tagOf("email_matrix.status.rate_limited")).toHaveAccessibleDescription(
      "email_matrix.status_hint.rate_limited",
    );
  });
});
