/**
 * ListPDFSharedComponents: the head, foot and tick box every printed sheet is
 * built from.
 */
import { render, screen } from "@testing-library/react";
import type { TFunction } from "i18next";
import { describe, expect, it, vi } from "vitest";

vi.mock("@react-pdf/renderer", async (importOriginal) => {
  const { pdfDomPrimitives } = await import(
    "@features/commissioning/pdfs/__tests__/pdfDomPrimitives"
  );
  return {
    ...(await importOriginal<typeof import("@react-pdf/renderer")>()),
    ...pdfDomPrimitives(),
  };
});

import { styleOf } from "../../__tests__/pdfDomPrimitives";
import {
  SheetFooter,
  SheetHeader,
  SheetTickBox,
} from "../ListPDFSharedComponents";
import { pdfTheme } from "../pdfTheme";

const LABELS: Record<string, string> = {
  "common.page": "Page",
  "common.of": "of",
  "commissioning.KW": "Week",
};
const t = ((key: string) => LABELS[key] ?? key) as unknown as TFunction;

describe("SheetHeader", () => {
  it("names the farm over the title, with the week large and its weekday and date", () => {
    const { container } = render(
      <SheetHeader
        tenant={{ name: "Green Farm", logoUrl: "data:image/png;base64,AAA" }}
        title="Harvest list"
        subtitle="Tour 2"
        sheetDate={{ week: 12, weekday: "Tuesday", date: "17.03.2026" }}
        t={t}
      />,
    );
    expect(container.querySelector("img")).toHaveAttribute(
      "src",
      "data:image/png;base64,AAA",
    );
    expect(container.textContent).toBe(
      "Green FarmHarvest listTour 2Week12Tuesday17.03.2026",
    );
  });

  it("prints a station's question in green capitals, and no week where it has none", () => {
    const { container } = render(
      <SheetHeader
        tenant={{ name: "Green Farm", logoUrl: null }}
        title="Farm shop"
        question="Who collects what?"
        t={t}
      />,
    );
    expect(container.querySelector("img")).toBeNull();
    expect(container.textContent).toBe("Green FarmFarm shopWho collects what?");
    expect(styleOf(screen.getByText("Who collects what?"))).toMatchObject({
      textTransform: "uppercase",
      color: pdfTheme.colors.sheet.accent,
    });
  });
});

describe("SheetFooter", () => {
  it("prints whom to tell over its text, and the page through the document on every page", () => {
    const { container } = render(
      <SheetFooter lead="Something missing?" text="Call us" pages="document" t={t} />,
    );
    expect(container.firstElementChild).toHaveAttribute("data-fixed", "true");
    expect(container.textContent).toBe("Something missing?Call usPage 2 of 5");
  });

  it("counts a station's own pages after the station's name", () => {
    render(<SheetFooter text="Notice" pages="station" pagePrefix="Farm shop" t={t} />);
    expect(screen.getByText("Farm shop · Page 1 of 2")).toBeInTheDocument();
  });

  it("prints no page number unless asked", () => {
    const { container } = render(<SheetFooter text="Notice" t={t} />);
    expect(container.textContent).toBe("Notice");
  });
});

describe("SheetTickBox", () => {
  it("draws an empty square", () => {
    const { container } = render(<SheetTickBox />);
    const box = container.firstElementChild!;
    expect(box.textContent).toBe("");
    expect(styleOf(box)).toMatchObject({ width: 10.5, height: 10.5 });
  });
});
