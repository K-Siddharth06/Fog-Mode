import { afterEach, describe, expect, it, vi } from "vitest";
import {
  formatIstTime,
  formatNumber,
  getLocale,
  LOCALE_STORAGE_KEY,
  localizeStationName,
  registerLocaleBundle,
  resetLocaleForTests,
  setLocale,
  translate,
  USE_LATIN_DIGITS
} from "../src/i18n";

afterEach(() => {
  resetLocaleForTests("en");
  vi.restoreAllMocks();
});

describe("custom typed i18n module", () => {
  it("interpolates placeholders and selects Intl.PluralRules _one/_other variants", () => {
    expect(translate("en", "hero.agePill", { age: 24 })).toBe("AGE 24 MIN");
    expect(translate("en", "feedback.availableTripsTitle", { count: 1 })).toBe(
      "1 tracked trip available on backend"
    );
    expect(translate("en", "feedback.availableTripsTitle", { count: 3 })).toBe(
      "3 tracked trips available on backend"
    );
    expect(translate("en", "feedback.availableTripsTitle", { count: 0 })).toBe(
      "0 tracked trips available on backend"
    );
  });

  it("falls back to English on missing keys and never renders raw keys", () => {
    registerLocaleBundle("hi", {
      language: { label: "भाषा" }
    });
    expect(translate("hi", "language.label")).toBe("भाषा");
    expect(translate("hi", "nav.overview")).toBe("Overview");
    expect(translate("hi", "does.not.exist")).toBe("");
  });

  it("handles missing interpolation placeholders cleanly without crashing", () => {
    expect(translate("en", "hero.agePill", {})).toBe("AGE  MIN");
  });

  it("persists locale safely even when localStorage throws and syncs <html lang>", () => {
    const fakeDocument = {
      documentElement: { lang: "en" },
      title: ""
    };
    const fakeWindow = {
      localStorage: {
        getItem: () => {
          throw new Error("SecurityError");
        },
        setItem: () => {
          throw new Error("QuotaExceededError");
        }
      }
    };
    vi.stubGlobal("document", fakeDocument);
    vi.stubGlobal("window", fakeWindow);

    registerLocaleBundle("hi", {
      meta: { documentTitle: "Fog Mode — परीक्षण" }
    });
    expect(() => setLocale("hi")).not.toThrow();
    expect(getLocale()).toBe("hi");
    expect(fakeDocument.documentElement.lang).toBe("hi");
    expect(fakeDocument.title).toBe("Fog Mode — परीक्षण");

    // Verify storage key constant is stable.
    expect(LOCALE_STORAGE_KEY).toBe("fog-mode.locale");
    vi.unstubAllGlobals();
  });

  it("formats IST times and numbers using Latin digits by default", () => {
    expect(USE_LATIN_DIGITS).toBe(true);
    expect(formatIstTime("2026-12-17T06:51:00+05:30", "en")).toBe("06:51 IST");
    expect(formatIstTime("2026-12-17T06:51:00+05:30", "hi")).toBe("06:51 IST");
    expect(formatNumber(42, "kn")).toBe("42");
  });

  it("localizes known real and fictional fixture stations and passes custom names through", () => {
    expect(localizeStationName("Mysuru Junction", "en")).toBe("Mysuru Junction");
    expect(localizeStationName("Mysuru Junction", "kn")).toBe("ಮೈಸೂರು ಜಂಕ್ಷನ್");
    expect(localizeStationName("Frostwick Junction", "hi")).toBe("फ़्रॉस्टविक जंक्शन");
    expect(localizeStationName("Custom Halt", "hi")).toBe("Custom Halt");
  });
});
