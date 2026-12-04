import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { LanguageProvider } from "@/lib/i18n";
import { IdentityVerifiedBadge } from "./IdentityVerifiedBadge";

afterEach(() => {
  cleanup();
  window.localStorage.clear();
});

beforeEach(() => {
  window.localStorage.clear();
});

describe("IdentityVerifiedBadge", () => {
  it("renders 'Identity Verified' with a checkmark svg when verified", () => {
    const { container } = render(
      <LanguageProvider>
        <IdentityVerifiedBadge verified />
      </LanguageProvider>,
    );

    const badge = screen.getByLabelText("Identity Verified");
    expect(badge.textContent).toContain("Identity Verified");
    expect(container.querySelector("svg")).not.toBeNull();
  });

  it("renders Amharic translation when language is set to 'am'", () => {
    window.localStorage.setItem("faydarent.lang", "am");
    render(
      <LanguageProvider>
        <IdentityVerifiedBadge verified />
      </LanguageProvider>,
    );

    const badge = screen.getByLabelText("ማንነት የተረጋገጠ");
    expect(badge.textContent).toContain("ማንነት የተረጋገጠ");
  });

  it("renders nothing when verified is false", () => {
    const { container } = render(
      <LanguageProvider>
        <IdentityVerifiedBadge verified={false} />
      </LanguageProvider>,
    );

    expect(container.innerHTML).toBe("");
  });
});
