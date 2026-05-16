import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import App from "./App.tsx";
import { I18nProvider, LOCALE_STORAGE_KEY } from "./i18n/I18nProvider.tsx";

const mockCatalog = {
  _meta: {
    attenuation_unit: "dB/100m",
    frequency_unit: "MHz",
    last_verified: "2099-01-01",
  },
  "test-coax": {
    name: "Test coax 50 Ω",
    manufacturer: "Test",
    type: "Fixture",
    attenuation: { "1": 1, "100": 10 },
    data_source: "https://example.com",
    additional_info: {},
  },
};

describe("App", () => {
  beforeEach(() => {
    localStorage.setItem(LOCALE_STORAGE_KEY, "en");
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  function renderApp() {
    return render(
      <I18nProvider>
        <App />
      </I18nProvider>
    );
  }

  it("loads cables and shows total loss after calculate", async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn(async () => ({
      ok: true,
      json: () => Promise.resolve(mockCatalog),
    }));
    vi.stubGlobal("fetch", fetchMock);

    renderApp();

    await waitFor(() => {
      expect(screen.getByRole("button", { name: /calculate loss/i })).not.toBeDisabled();
    });

    expect(fetchMock).toHaveBeenCalledWith(
      `${import.meta.env.BASE_URL}cables.json`
    );

    await user.clear(screen.getByLabelText(/frequency/i));
    await user.type(screen.getByLabelText(/frequency/i), "144");

    await user.clear(screen.getByLabelText(/length/i));
    await user.type(screen.getByLabelText(/length/i), "100");

    await user.click(screen.getByRole("button", { name: /calculate loss/i }));

    expect(await screen.findByText(/^Total loss$/)).toBeInTheDocument();
    const table = screen.getByRole("table");
    expect(
      within(table).getByRole("cell", { name: /^Test coax 50 Ω$/ })
    ).toBeInTheDocument();
    const lossStrong = document.querySelector(".highlight strong");
    expect(lossStrong?.textContent).toMatch(/^\d+\.\d{2} dB$/);

    const chartPanel = screen
      .getByRole("heading", { name: /total loss \(db\) vs cable length/i })
      .closest("section");
    expect(chartPanel).toBeTruthy();
    const tickLabels = chartPanel!.querySelectorAll(
      ".recharts-cartesian-axis-tick-value"
    );
    expect(tickLabels.length).toBeGreaterThan(0);
    for (const el of tickLabels) {
      const t = el.textContent ?? "";
      expect(t).not.toMatch(/\d\.\d{5}/);
    }
  });

  it("surfaces fetch errors", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({
        ok: false,
        status: 500,
        json: () => Promise.resolve({}),
      }))
    );

    renderApp();

    expect(
      await screen.findByText(/could not load cables\.json \(500\)/i)
    ).toBeInTheDocument();
  });
});
