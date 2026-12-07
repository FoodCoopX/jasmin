import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string, fallback?: unknown) =>
      typeof fallback === "string" ? fallback : key,
    i18n: { language: "de", changeLanguage: () => Promise.resolve() },
  }),
  Trans: ({ children }: { children?: React.ReactNode }) => <>{children}</>,
  initReactI18next: { type: "3rdParty", init: () => {} },
}));

import PlanningModeSelector from "../PlanningModeSelector";

const WEEK = "commissioning.planning_mode_weeks";

describe("PlanningModeSelector per week", () => {
  it("offers planning per week, first, where the week has several delivery days", () => {
    render(<PlanningModeSelector value="basic" severalDays />);

    const buttons = screen.getAllByRole("button");
    expect(buttons[0]).toHaveAccessibleName(WEEK);
    expect(buttons[0]).toBeEnabled();
  });

  it("leaves it out for a week of a single delivery day", () => {
    render(<PlanningModeSelector value="basic" />);

    expect(screen.queryByRole("button", { name: WEEK })).not.toBeInTheDocument();
  });

  it("refuses it where the days of the week are planned differently", () => {
    render(<PlanningModeSelector value="basic" severalDays weeksOk={false} />);

    expect(screen.getByRole("button", { name: WEEK })).toBeDisabled();
  });
});

const TOURS = "commissioning.planning_mode_tours";

describe("PlanningModeSelector per tour", () => {
  it("offers planning per tour where a day of the week has several tours", () => {
    render(<PlanningModeSelector value="basic" toursExist />);

    expect(screen.getByRole("button", { name: TOURS })).toBeEnabled();
  });

  it("leaves it out where no day has more than one tour", () => {
    render(<PlanningModeSelector value="basic" />);

    expect(screen.queryByRole("button", { name: TOURS })).not.toBeInTheDocument();
  });

  it("refuses it where the tours of a day are planned differently", () => {
    render(<PlanningModeSelector value="basic" toursExist toursOk={false} />);

    expect(screen.getByRole("button", { name: TOURS })).toBeDisabled();
  });
});
