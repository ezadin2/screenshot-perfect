import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { DialogHost, confirmDialog } from "@/components/site/dialogs";
import { LanguageProvider, useI18n } from "./i18n";

afterEach(() => {
  cleanup();
  window.localStorage.clear();
});

function Probe() {
  const {
    lang,
    toggleLang,
    tr,
    methodLabel,
    unitLabelLoc,
    agoLoc,
    roleLabel,
    reportKindLabel,
    planLabel,
    statusLabel,
    kindBlurbLoc,
    categoryBlurbLoc,
    neighborhoodLoc,
  } = useI18n();

  return (
    <div>
      <span data-testid="lang">{lang}</span>
      <span data-testid="greeting">{tr("Overview", "አጠቃላይ እይታ")}</span>
      <span data-testid="method">{methodLabel("telebirr")}</span>
      <span data-testid="unit">{unitLabelLoc("days")}</span>
      <span data-testid="ago">{agoLoc(new Date(Date.now() - 5 * 60_000).toISOString())}</span>
      <span data-testid="role">{roleLabel("owner")}</span>
      <span data-testid="kind">{reportKindLabel("dispute")}</span>
      <span data-testid="plan">{planLabel("business_pro")}</span>
      <span data-testid="status">{statusLabel("eligible")}</span>
      <span data-testid="kind-blurb">{kindBlurbLoc("property", "Apartments, houses, rooms and offices")}</span>
      <span data-testid="cat-blurb">{categoryBlurbLoc("apartment", "Condos and flats across the city")}</span>
      <span data-testid="neighborhood">{neighborhoodLoc("Bole")}</span>
      <button type="button" onClick={toggleLang}>toggle</button>
    </div>
  );
}

describe("i18n LanguageProvider and localization helpers", () => {
  it("toggles between English and Amharic and persists choice", () => {
    render(
      <LanguageProvider>
        <Probe />
      </LanguageProvider>,
    );

    expect(screen.getByTestId("lang")).toHaveTextContent("en");
    expect(screen.getByTestId("greeting")).toHaveTextContent("Overview");
    expect(screen.getByTestId("method")).toHaveTextContent("Telebirr");
    expect(screen.getByTestId("unit")).toHaveTextContent("days");
    expect(screen.getByTestId("ago")).toHaveTextContent("5m ago");
    expect(screen.getByTestId("role")).toHaveTextContent("owner");
    expect(screen.getByTestId("kind")).toHaveTextContent("dispute");
    expect(screen.getByTestId("plan")).toHaveTextContent("Business Pro");
    expect(screen.getByTestId("status")).toHaveTextContent("eligible");
    expect(screen.getByTestId("kind-blurb")).toHaveTextContent("Apartments, houses, rooms and offices");
    expect(screen.getByTestId("cat-blurb")).toHaveTextContent("Condos and flats across the city");
    expect(screen.getByTestId("neighborhood")).toHaveTextContent("Bole");

    fireEvent.click(screen.getByRole("button", { name: "toggle" }));

    expect(screen.getByTestId("lang")).toHaveTextContent("am");
    expect(screen.getByTestId("greeting")).toHaveTextContent("አጠቃላይ እይታ");
    expect(screen.getByTestId("method")).toHaveTextContent("ቴሌብር");
    expect(screen.getByTestId("unit")).toHaveTextContent("ቀናት");
    expect(screen.getByTestId("ago")).toHaveTextContent("ከ5 ደቂቃ በፊት");
    expect(screen.getByTestId("role")).toHaveTextContent("ባለቤት");
    expect(screen.getByTestId("kind")).toHaveTextContent("ክርክር");
    expect(screen.getByTestId("plan")).toHaveTextContent("ቢዝነስ ፕሮ");
    expect(screen.getByTestId("status")).toHaveTextContent("ለመልቀቅ ዝግጁ");
    expect(screen.getByTestId("kind-blurb")).toHaveTextContent("አፓርታማዎች፣ ቤቶች፣ ክፍሎች እና ቢሮዎች");
    expect(screen.getByTestId("cat-blurb")).toHaveTextContent("በከተማው ዙሪያ ያሉ ኮንዶሚኒየሞች እና አፓርታማዎች");
    expect(screen.getByTestId("neighborhood")).toHaveTextContent("ቦሌ");
    expect(window.localStorage.getItem("faydarent.lang")).toBe("am");
  });

  it("localizes default DialogHost confirm buttons in Amharic", async () => {
    window.localStorage.setItem("faydarent.lang", "am");
    render(
      <LanguageProvider>
        <DialogHost />
      </LanguageProvider>,
    );

    let pending: Promise<boolean> = Promise.resolve(false);
    act(() => {
      pending = confirmDialog("እርግጠኛ ነዎት?");
    });

    expect(screen.getByText("እባክዎ ያረጋግጡ")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "ተወው" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "አረጋግጥ" }));
    await expect(pending).resolves.toBe(true);
  });
});
