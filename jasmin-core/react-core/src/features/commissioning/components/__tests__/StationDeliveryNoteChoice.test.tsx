import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import StationDeliveryNoteChoice from "../StationDeliveryNoteChoice";

vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string, fallback?: unknown) =>
      typeof fallback === "string" ? fallback : key,
    i18n: { language: "de", changeLanguage: () => Promise.resolve() },
  }),
  Trans: ({ children }: { children?: React.ReactNode }) => <>{children}</>,
  initReactI18next: { type: "3rdParty", init: () => {} },
}));

const choice = vi.hoisted(() => ({
  isOffice: true,
  value: true,
  saving: false,
  packingMode: "BOXES",
  keys: [] as unknown[],
  onChange: vi.fn(),
}));

vi.mock("@shared/auth", () => ({
  useRoles: () => ({ isOffice: choice.isOffice }),
}));

vi.mock("@hooks/index", () => ({
  useTenant: () => ({
    getSetting: (key: string, defaultValue?: unknown) =>
      key === "packing_mode" ? choice.packingMode : defaultValue,
  }),
  useTenantSettingToggle: (...args: unknown[]) => {
    choice.keys.push(args);
    return { value: choice.value, onChange: choice.onChange, saving: choice.saving };
  },
}));

const CHOICE = { name: "commissioning.station_delivery_note.toggle" };

beforeEach(() => {
  choice.isOffice = true;
  choice.value = true;
  choice.saving = false;
  choice.packingMode = "BOXES";
  choice.keys = [];
  choice.onChange = vi.fn();
});

describe("StationDeliveryNoteChoice", () => {
  it("shows the farm's setting, which is on unless the farm turned it off", () => {
    render(<StationDeliveryNoteChoice printsSeveralWeeks={false} />);

    expect(screen.getByRole("checkbox", CHOICE)).toBeChecked();
    expect(choice.keys).toContainEqual(["pickup_lists_include_delivery_note", true]);
  });

  it("saves the office's choice as the farm's setting", async () => {
    render(<StationDeliveryNoteChoice printsSeveralWeeks={false} />);

    await userEvent.click(screen.getByRole("checkbox", CHOICE));

    expect(choice.onChange).toHaveBeenCalledWith(false);
  });

  it("shows the field team the choice without letting them change it", () => {
    choice.isOffice = false;
    render(<StationDeliveryNoteChoice printsSeveralWeeks={false} />);

    expect(screen.getByRole("checkbox", CHOICE)).toBeDisabled();
  });

  it("isn't offered for the sheets over several weeks, which print no notes", () => {
    render(<StationDeliveryNoteChoice printsSeveralWeeks />);

    expect(screen.queryByRole("checkbox", CHOICE)).not.toBeInTheDocument();
  });

  it("isn't offered on a farm that packs everything loose", () => {
    choice.packingMode = "BULK";
    render(<StationDeliveryNoteChoice printsSeveralWeeks={false} />);

    expect(screen.queryByRole("checkbox", CHOICE)).not.toBeInTheDocument();
  });

  it("holds the box still while a change is being saved", () => {
    choice.saving = true;
    render(<StationDeliveryNoteChoice printsSeveralWeeks={false} />);

    expect(screen.getByRole("checkbox", CHOICE)).toBeDisabled();
  });
});
