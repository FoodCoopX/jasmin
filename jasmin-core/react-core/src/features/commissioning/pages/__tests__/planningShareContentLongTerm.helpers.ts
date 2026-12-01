/**
 * The labels and DOM steps the long-term planning tests read and drive the
 * rendered plan with.
 */
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect } from "vitest";

export const ARTICLE = /commissioning\.vegetables_and_fruits/;
export const SMALL = "commissioning.S";
export const LARGE = "commissioning.L";
export const FROM = "commissioning.from";
export const UNTIL = "commissioning.until";
export const ONLY_ODD = "commissioning.only_odd_weeks";
export const ONLY_EVEN = "commissioning.only_even_weeks";
export const SELLER = "commissioning.seller";
export const TARGET = "commissioning.planning_long_term.target_total";
export const MODE_TOTAL = "commissioning.planning_long_term.mode_total";
export const ADD_ROW = /table\.add_record/;
export const ADD_ARTICLE = /commissioning\.add_share_article/;

export function tableBody(): HTMLElement {
  const body = document.querySelector<HTMLElement>(".ant-table-tbody");
  if (!body) throw new Error("The planning table is not rendered");
  return body;
}

export function rowOf(articleName: string): HTMLElement {
  const row = within(tableBody()).getByText(articleName).closest("tr");
  if (!row) throw new Error(`No planning row shows ${articleName}`);
  return row;
}

export function editingRow(): HTMLElement {
  const row = screen.getByRole("button", { name: "table.save" }).closest("tr");
  if (!row) throw new Error("No row is being edited");
  return row;
}

export const bodyRows = () =>
  Array.from(tableBody().querySelectorAll<HTMLElement>("tr.ant-table-row"));

/** The blocks the row's timeline draws, one per delivery week. */
export const timelineBlocks = (row: HTMLElement) =>
  Array.from(row.querySelectorAll<HTMLElement>("div")).filter(
    (block) => block.style.position === "absolute" && block.style.left !== "",
  );

export const field = (label: string) => within(editingRow()).getByLabelText(label);
// AntD's Spin turns itself off in an effect, a render after the rows arrive,
// so a test waits for it to go.
export const isSpinning = () =>
  document.querySelector(".ant-table-wrapper .ant-spin-spinning") !== null;
export const button = (name: string | RegExp) => screen.getByRole("button", { name });

export async function pickOption(combobox: HTMLElement, label: string) {
  await userEvent.click(combobox);
  const option = await waitFor(() => {
    const match = Array.from(
      document.querySelectorAll<HTMLElement>(
        ".ant-select-dropdown:not(.ant-select-dropdown-hidden) .ant-select-item-option",
      ),
    ).find((item) => item.getAttribute("title") === label);
    if (!match) throw new Error(`No option ${label} is offered`);
    return match;
  });
  await userEvent.click(option);
}

export async function pickArticle(name: string) {
  await pickOption(within(editingRow()).getByRole("combobox", { name: ARTICLE }), name);
}

export async function typeInto(label: string, text: string) {
  await userEvent.clear(field(label));
  await userEvent.type(field(label), text);
}

export const save = () => userEvent.click(button("table.save"));

export async function deleteRow(articleName: string) {
  await userEvent.click(within(rowOf(articleName)).getByRole("button", { name: "table.delete" }));
  await userEvent.click(await screen.findByRole("button", { name: "table.yes" }));
}

export async function loaded() {
  await within(await screen.findByRole("table")).findByText("Carrots");
}

/** Waits until the row of ``articleName`` shows ``text``. */
export const rowShows = (articleName: string, text: string) =>
  waitFor(() => expect(within(rowOf(articleName)).getByText(text)).toBeInTheDocument());
