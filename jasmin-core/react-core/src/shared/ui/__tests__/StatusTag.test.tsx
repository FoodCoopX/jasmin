import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";

import StatusTag from "../StatusTag";

const tagOf = (text: string) =>
  screen.getByText(text).closest(".ant-tag") as HTMLElement;

describe("StatusTag", () => {
  it.each([
    ["success", "ant-tag-success"],
    ["pending", "ant-tag-processing"],
    ["warning", "ant-tag-warning"],
    ["failed", "ant-tag-error"],
    ["cancelled", "ant-tag-default"],
  ] as const)("shows a %s state in its colour with an icon", (state, look) => {
    render(<StatusTag state={state}>State</StatusTag>);

    const tag = tagOf("State");
    expect(tag).toHaveClass(look);
    expect(tag.querySelector("svg")).not.toBeNull();
  });

  it("shows a neutral state without an icon", () => {
    render(<StatusTag state="neutral">Draft</StatusTag>);

    const tag = tagOf("Draft");
    expect(tag).toHaveClass("ant-tag-default");
    expect(tag.querySelector("svg")).toBeNull();
  });

  it("shows a state it doesn't know as neutral instead of failing", () => {
    render(
      <StatusTag state={undefined as unknown as "success"}>Archived</StatusTag>,
    );

    const tag = tagOf("Archived");
    expect(tag).toHaveClass("ant-tag-default");
    expect(tag.querySelector("svg")).toBeNull();
  });

  it("keeps the icon away from screen readers, so only the words are read", () => {
    render(<StatusTag state="failed">Rejected</StatusTag>);

    expect(screen.queryByRole("img")).not.toBeInTheDocument();
    expect(tagOf("Rejected")).toHaveTextContent("Rejected");
  });

  it("passes the tag's own props through", () => {
    render(
      <StatusTag state="success" className="extra" aria-describedby="hint">
        Sent
      </StatusTag>,
    );

    const tag = tagOf("Sent");
    expect(tag).toHaveClass("extra");
    expect(tag).toHaveAttribute("aria-describedby", "hint");
  });
});
