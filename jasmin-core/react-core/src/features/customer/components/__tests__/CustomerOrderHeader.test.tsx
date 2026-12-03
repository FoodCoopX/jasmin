/**
 * Tier-4 seam test for ``CustomerOrderHeader``.
 *
 * The header is pure-presentational and the source has a few small
 * branching shapes worth pinning:
 *   - the title is the farm's name, the customer's name while it loads
 *   - the customer's name falls back to first/last name when
 *     ``company_name`` is empty
 *   - the contact person, email and phone only render when present
 *   - the customer number and payment terms only render when set
 *   - logo shape (``circle`` vs ``rectangle-wide`` vs ``rectangle-tall``)
 *     drives a different DOM tree + dimensions
 *
 * We control ``useLogoShape`` per test by tweaking the hook mock at call
 * time so each test can pick its own shape.
 */

import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Reseller } from "@shared/api/generated/models";

// ── Mocks ───────────────────────────────────────────────────────────────────

vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string, fallback?: unknown) =>
      typeof fallback === "string" ? fallback : key,
    i18n: { language: "de", changeLanguage: () => Promise.resolve() },
  }),
  Trans: ({ children }: { children?: React.ReactNode }) => <>{children}</>,
  initReactI18next: { type: "3rdParty", init: () => {} },
}));

// useLogoShape is reassigned per-test via this mutable cell so each
// case can pick its own shape + aspect ratio.
const logoShapeState: {
  logoShape: "circle" | "square" | "rectangle-wide" | "rectangle-tall";
  logoAspectRatio: number;
} = { logoShape: "circle", logoAspectRatio: 1 };

// The header's title and its logo's alt text are the tenant's name.
const tenantState: { tenantName: string | undefined } = {
  tenantName: "Test Tenant",
};

vi.mock("@hooks/index", () => ({
  useLogoShape: () => logoShapeState,
  useTenant: () => tenantState,
}));

// CustomerOrderHeader pulls JasminUser fields off ``useAuth`` as a fallback
// when the linked ContactEntity is empty. The stub returns a deterministic
// user so the title/email fallback branches are exercised explicitly per
// test rather than relying on real auth state.
vi.mock("@shared/contexts/AuthContext", () => ({
  useAuth: () => ({
    user: {
      first_name: "Userfn",
      last_name: "Userln",
      email: "user@example.test",
    },
  }),
}));

import CustomerOrderHeader from "../CustomerOrderHeader";

// ── Helpers ─────────────────────────────────────────────────────────────────

function makeReseller(overrides: Partial<Reseller> = {}): Reseller {
  return {
    id: "reseller-1",
    company_name: "Acme Co",
    first_name: "Alice",
    last_name: "Acres",
    email: "alice@acme.test",
    phone: "+49 555 1234",
    ...overrides,
  } as Reseller;
}

function makeProps(
  overrides: Partial<Parameters<typeof CustomerOrderHeader>[0]> = {},
) {
  return {
    reseller: makeReseller(),
    logoUrl: "https://example.test/logo.png",
    ...overrides,
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  // reset shape state to a sane default
  logoShapeState.logoShape = "circle";
  logoShapeState.logoAspectRatio = 1;
  tenantState.tenantName = "Test Tenant";
});

// ── Title and the customer's name ───────────────────────────────────────────

describe("title", () => {
  it("is the farm's name, with the customer's own name below it", () => {
    render(<CustomerOrderHeader {...makeProps()} />);
    expect(
      screen.getByRole("heading", { level: 1, name: "Test Tenant" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Acme Co")).toBeInTheDocument();
  });

  it("is the customer's name while the farm's name is still loading", () => {
    tenantState.tenantName = undefined;
    render(<CustomerOrderHeader {...makeProps()} />);
    expect(
      screen.getByRole("heading", { level: 1, name: "Acme Co" }),
    ).toBeInTheDocument();
    expect(screen.getAllByText("Acme Co")).toHaveLength(1);
  });
});

describe("address block", () => {
  it("lists the customer line by line, like an invoice's address block", () => {
    const props = makeProps({
      reseller: makeReseller({
        address: "Hauptstraße 5",
        zip_code: "1010",
        city: "Wien",
      }),
    });
    const { container } = render(<CustomerOrderHeader {...props} />);
    const lines = container.querySelectorAll(".profile-header__address-line");
    expect([...lines].map((line) => line.textContent)).toEqual([
      "Acme Co",
      "Alice Acres",
      "Hauptstraße 5",
      "1010 Wien",
      "alice@acme.test",
      "+49 555 1234",
    ]);
  });
});

describe("customer's name", () => {
  it("falls back to 'first_name last_name' when company_name is empty", () => {
    const props = makeProps({
      reseller: makeReseller({ company_name: "" }),
    });
    render(<CustomerOrderHeader {...props} />);
    expect(screen.getByText("Alice Acres")).toBeInTheDocument();
  });

  it("falls back to JasminUser first/last name when reseller name parts are empty", () => {
    // No reseller-side name info at all — the header reaches into
    // ``useAuth`` and renders the user's display name instead.
    const props = makeProps({
      reseller: makeReseller({
        company_name: "",
        first_name: "",
        last_name: "",
      }),
    });
    render(<CustomerOrderHeader {...props} />);
    expect(screen.getByText("Userfn Userln")).toBeInTheDocument();
  });
});

// ── Contact line ────────────────────────────────────────────────────────────

describe("contact line", () => {
  it("shows email when reseller.email is set", () => {
    render(<CustomerOrderHeader {...makeProps()} />);
    expect(screen.getByText("alice@acme.test")).toBeInTheDocument();
  });

  it("shows phone when reseller.phone is set", () => {
    render(<CustomerOrderHeader {...makeProps()} />);
    expect(screen.getByText("+49 555 1234")).toBeInTheDocument();
  });

  it("shows the reseller's linked-user email when reseller.email is empty", () => {
    const props = makeProps({
      reseller: makeReseller({
        email: "",
        linked_user_info: { email: "linked@example.test" },
      } as Partial<Reseller>),
    });
    render(<CustomerOrderHeader {...props} />);
    expect(screen.getByText("linked@example.test")).toBeInTheDocument();
    // NEVER the logged-in (office) user's email — an office viewer must not see
    // their own address on a customer's page.
    expect(screen.queryByText("user@example.test")).not.toBeInTheDocument();
  });

  it("shows no email (and NOT the logged-in user's) when the customer has none", () => {
    const props = makeProps({ reseller: makeReseller({ email: "" }) });
    render(<CustomerOrderHeader {...props} />);
    expect(screen.queryByText("alice@acme.test")).not.toBeInTheDocument();
    expect(screen.queryByText("user@example.test")).not.toBeInTheDocument();
  });

  it("hides the phone line when reseller.phone is empty", () => {
    const props = makeProps({ reseller: makeReseller({ phone: "" }) });
    render(<CustomerOrderHeader {...props} />);
    expect(screen.queryByText("+49 555 1234")).not.toBeInTheDocument();
  });

  it("names the contact person after the company's name", () => {
    render(<CustomerOrderHeader {...makeProps()} />);
    expect(screen.getByText("Alice Acres")).toBeInTheDocument();
  });

  it("names the person only once when the customer has no company name", () => {
    const props = makeProps({ reseller: makeReseller({ company_name: "" }) });
    render(<CustomerOrderHeader {...props} />);
    expect(screen.getAllByText("Alice Acres")).toHaveLength(1);
  });
});

// ── Customer number ─────────────────────────────────────────────────────────

describe("customer number", () => {
  it("stands labelled under the customer's lines, and the payment terms aren't shown", () => {
    const props = makeProps({
      reseller: makeReseller({
        customer_number: 1042,
        payment_terms_in_days: 14,
      }),
    });
    const { container } = render(<CustomerOrderHeader {...props} />);
    const address = container.querySelector(".profile-header__address")!;
    expect(address.querySelector("dt")).toHaveTextContent(
      "customer.customer_number",
    );
    expect(address.querySelector("dd")).toHaveTextContent("1042");
    expect(screen.getAllByRole("term")).toHaveLength(1);
    expect(screen.queryByText(/14/)).not.toBeInTheDocument();
  });

  it("is left out while unset", () => {
    const { container } = render(<CustomerOrderHeader {...makeProps()} />);
    expect(container.querySelector("dl")).toBeNull();
  });
});

// ── No inline account affordances ────────────────────────────────────────────
//
// "Edit profile" and "Logout" live in the top-right ``UserMenu``, not on this
// header, so account-level affordances are consistent with the rest of the app.

describe("no inline account affordances", () => {
  it("does NOT render an inline Edit button", () => {
    render(<CustomerOrderHeader {...makeProps()} />);
    expect(
      screen.queryByRole("button", { name: /customer\.edit_profile/ }),
    ).not.toBeInTheDocument();
  });

  it("does NOT render an inline Logout button", () => {
    render(<CustomerOrderHeader {...makeProps()} />);
    expect(
      screen.queryByRole("button", { name: /common\.logout/ }),
    ).not.toBeInTheDocument();
  });
});

// ── Logo shape branches ─────────────────────────────────────────────────────

describe("logo rendering by shape", () => {
  it("renders an AntD Avatar (circle) when logoShape is circle", () => {
    logoShapeState.logoShape = "circle";
    render(<CustomerOrderHeader {...makeProps()} />);
    // AntD Avatar has a stable .ant-avatar class
    const logo = screen.getByAltText("Test Tenant");
    expect(logo.closest(".ant-avatar")).not.toBeNull();
  });

  it("renders a constrained rectangle when logoShape is rectangle-wide (width = SIZE * ratio)", () => {
    logoShapeState.logoShape = "rectangle-wide";
    logoShapeState.logoAspectRatio = 2;
    render(<CustomerOrderHeader {...makeProps()} />);

    const img = screen.getByAltText("Test Tenant");
    expect(img.tagName).toBe("IMG");
    // LOGO_SIZE = 120 in the source; ratio 2 → width 240px, height 120px.
    const box = img.parentElement!;
    expect(box.style.width).toBe("240px");
    expect(box.style.height).toBe("120px");
  });

  it("renders a constrained rectangle when logoShape is rectangle-tall (height = SIZE / ratio)", () => {
    logoShapeState.logoShape = "rectangle-tall";
    logoShapeState.logoAspectRatio = 0.5;
    render(<CustomerOrderHeader {...makeProps()} />);

    const img = screen.getByAltText("Test Tenant");
    expect(img.tagName).toBe("IMG");
    // height = 120 / 0.5 = 240, width = 120.
    const box = img.parentElement!;
    expect(box.style.width).toBe("120px");
    expect(box.style.height).toBe("240px");
  });
});
