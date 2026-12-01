import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";

import { axe } from "@/test/axe";
import ProfileHeader from "../ProfileHeader";

describe("ProfileHeader", () => {
  it("names the page's owner as its heading, with the status beside it", () => {
    render(
      <ProfileHeader title="Mara Holzinger" status={<span>Aktiv</span>} />,
    );
    expect(
      screen.getByRole("heading", { level: 1, name: "Mara Holzinger" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Aktiv")).toBeInTheDocument();
  });

  it("leaves out the empty details", () => {
    const { container } = render(
      <ProfileHeader
        title="Mara Holzinger"
        details={["mara@example.org", null, "", "Am Mühlbach 4"]}
      />,
    );
    const details = container.querySelectorAll(".profile-header__details > *");
    expect([...details].map((detail) => detail.textContent)).toEqual([
      "mara@example.org",
      "Am Mühlbach 4",
    ]);
  });

  it("renders no details line and no facts without any", () => {
    const { container } = render(<ProfileHeader title="Mara Holzinger" />);
    expect(container.querySelector(".profile-header__details")).toBeNull();
    expect(container.querySelector("dl")).toBeNull();
  });

  it("labels each fact", () => {
    render(
      <ProfileHeader
        title="Naturkost Weber GmbH"
        facts={[
          { label: "Kundennummer", value: 17 },
          { label: "Zahlungsziel", value: "14 Tage" },
        ]}
      />,
    );
    const terms = screen.getAllByRole("term").map((term) => term.textContent);
    const values = screen
      .getAllByRole("definition")
      .map((value) => value.textContent);
    expect(terms).toEqual(["Kundennummer", "Zahlungsziel"]);
    expect(values).toEqual(["17", "14 Tage"]);
  });

  it("has no axe violations", async () => {
    const { container } = render(
      <ProfileHeader
        title="Mara Holzinger"
        status={<span>Aktiv</span>}
        details={["mara@example.org"]}
        facts={[{ label: "Mitgliedsnummer", value: 142 }]}
      />,
    );
    expect(await axe(container)).toHaveNoViolations();
  });
});
