import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";

import PageHeader from "../PageHeader";

describe("PageHeader", () => {
  it("renders the title as the page's heading", () => {
    render(<PageHeader title="Crates" />);

    expect(
      screen.getByRole("heading", { level: 1, name: "Crates" }),
    ).toBeInTheDocument();
  });

  it("renders the line under the title", () => {
    render(<PageHeader title="Crates" subtitle="What the crates are for" />);

    expect(screen.getByText("What the crates are for")).toHaveClass(
      "page-subtitle",
    );
  });

  it.each([
    ["no subtitle", undefined],
    ["an empty subtitle", ""],
  ])("renders no line under the title for %s", (_label, subtitle) => {
    const { container } = render(
      <PageHeader title="Crates" subtitle={subtitle} />,
    );

    expect(container.querySelector(".page-subtitle")).toBeNull();
  });

  it("puts the actions beside the title", () => {
    const { container } = render(
      <PageHeader title="Crates" actions={<button>Export</button>} />,
    );

    expect(screen.getByRole("button", { name: "Export" })).toBeInTheDocument();
    expect(container.firstChild).toHaveClass("page-header--with-actions");
  });

  it.each([
    ["no actions", undefined],
    ["actions that are switched off", false],
  ])("lays out a plain title row for %s", (_label, actions) => {
    const { container } = render(
      <PageHeader title="Crates" actions={actions} />,
    );

    expect(container.firstChild).not.toHaveClass("page-header--with-actions");
    expect(container.querySelector(".page-header__actions")).toBeNull();
  });
});
