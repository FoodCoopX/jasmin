import layoutDocument from "@react-pdf/layout";
import { Font, pdf } from "@react-pdf/renderer";
import type { ReactElement } from "react";

/**
 * Lays a document out with the real react-pdf engine and its fonts, and gives
 * each page's text in lower case with single spaces, as printed (capitals by
 * ``textTransform`` included), so a test can read what lands on which page: a long list's
 * rows on later pages, the column labels repeated over them.
 */

interface LaidOutNode {
  type: string;
  lines?: { string: string }[];
  children?: LaidOutNode[];
}

// The engine takes the font store as a second argument its typings leave out.
const layOut = layoutDocument as unknown as (
  document: unknown,
  fontStore: typeof Font,
) => Promise<LaidOutNode>;

const textOf = (node: LaidOutNode): string =>
  node.type === "TEXT"
    ? (node.lines ?? []).map((line) => line.string).join(" ")
    : (node.children ?? []).map(textOf).join(" ");

export async function pageTexts(document: ReactElement): Promise<string[]> {
  const { container } = pdf(document);
  const laidOut = await layOut(container.document, Font);
  return (laidOut.children ?? []).map((page) =>
    textOf(page).replace(/\s+/g, " ").toLowerCase(),
  );
}
