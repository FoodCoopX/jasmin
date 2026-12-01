/**
 * The semantic icons: under IconDefaults the house stroke and class (which
 * sizes them to the text); hidden from screen readers unless labelled.
 */
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { DeleteIcon, IconDefaults, LoadingIcon } from "..";

describe("semantic icons", () => {
  it("take the house stroke and class, hidden from screen readers", () => {
    const { container } = render(
      <IconDefaults>
        <DeleteIcon />
      </IconDefaults>,
    );
    const svg = container.querySelector("svg")!;

    expect(svg).toHaveAttribute("stroke-width", "1.5");
    expect(svg).toHaveAttribute("aria-hidden", "true");
    expect(svg).toHaveClass("app-icon");
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
  });

  it("name themselves when given a label", () => {
    render(<DeleteIcon aria-label="Löschen" role="img" />);

    const svg = screen.getByRole("img", { name: "Löschen" });
    expect(svg).not.toHaveAttribute("aria-hidden");
  });

  it("keep a class of their own beside the house class", () => {
    const { container } = render(
      <IconDefaults>
        <LoadingIcon className="app-icon--spin" />
      </IconDefaults>,
    );

    expect(container.querySelector("svg")).toHaveClass(
      "app-icon",
      "app-icon--spin",
    );
  });
});
