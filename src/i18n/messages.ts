export type Locale = "en" | "pl";

export const LOCALES: Locale[] = ["en", "pl"];

/** Translation rows: [message id, English, Polish]. */
const rows = [
  ["lang.switchGroup", "Language", "Język"],
  ["lang.en", "English", "English"],
  ["lang.pl", "Polski", "Polski"],

  [
    "header.ledeHtml",
    "RF feedline loss from catalog attenuation vs frequency — set length, run calculate, optionally compare a second cable.",
    "Straty na linii z tłumienia z katalogu vs częstotliwość — ustaw długość, oblicz, opcjonalnie porównaj drugi kabel.",
  ],
  [
    "header.catalogLedeHtml",
    "Browse every cable in the dataset: search by name or id, open manufacturer specs, or jump straight into the loss calculator.",
    "Przeglądaj wszystkie kable: wyszukaj po nazwie lub id, otwórz specyfikację producenta albo przejdź od razu do kalkulatora strat.",
  ],

  [
    "nav.widgetsAria",
    "App sections",
    "Sekcje aplikacji",
  ],
  [
    "nav.calculatorWidget",
    "Coax cable loss calculator",
    "Kalkulator strat kabla koncentrycznego",
  ],
  [
    "nav.calculatorBlurb",
    "Frequency, length, loss table, and chart — including optional cable comparison.",
    "Częstotliwość, długość, tabela strat i wykres — z opcjonalnym porównaniem dwóch kabli.",
  ],
  ["nav.catalogWidget", "Catalog", "Katalog"],
  [
    "nav.catalogBlurb",
    "Search and explore every cable in the loaded catalog.",
    "Szukaj i przeglądaj każdy kabel z wczytanego katalogu.",
  ],

  ["catalog.panelTitle", "All cables", "Wszystkie kable"],
  ["catalog.loading", "Loading catalog…", "Wczytywanie katalogu…"],
  ["catalog.searchLabel", "Search", "Szukaj"],
  [
    "catalog.searchPlaceholder",
    "Name, type, specs…",
    "Nazwa, typ, parametry…",
  ],
  ["catalog.cableCount", "{{n}} cables", "{{n}} kabli"],
  [
    "catalog.noResults",
    "No cables match your search.",
    "Żaden kabel nie pasuje do wyszukiwania.",
  ],
  ["catalog.colName", "Name", "Nazwa"],
  ["catalog.colSpec", "Data sheet", "Karta katalogowa"],
  ["catalog.colPeakPower", "Peak power", "Moc szczytowa"],
  ["catalog.colAction", "Calculator", "Kalkulator"],
  [
    "catalog.useInCalculator",
    "Use in calculator",
    "Użyj w kalkulatorze",
  ],

  ["form.title", "Inputs", "Dane wejściowe"],
  ["form.frequency", "Frequency (MHz)", "Częstotliwość (MHz)"],
  [
    "form.frequencyHint",
    "Examples: 7.1 (40 m), 144, 432, 1296",
    "Przykłady: 7,1 (40 m), 144, 432, 1296",
  ],
  ["form.cableType", "Cable type", "Typ kabla"],
  ["form.length", "Length (metres)", "Długość (metry)"],
  [
    "form.compareWith",
    "Compare with (optional)",
    "Porównaj z (opcjonalnie)",
  ],
  ["form.compareNone", "None", "—"],
  ["form.submit", "Calculate loss", "Oblicz straty"],

  [
    "errors.loadCatalog",
    "Could not load cables.json ({{status}})",
    "Nie udało się wczytać cables.json ({{status}})",
  ],
  ["errors.selectCable", "Select a cable", "Wybierz kabel"],

  ["summary.title", "Summary", "Podsumowanie"],
  [
    "summary.empty",
    "Submit the form to see loss figures.",
    "Wyślij formularz, aby zobaczyć wyniki strat.",
  ],
  ["summary.cable", "Cable", "Kabel"],
  ["summary.dataSheet", "Data sheet", "Karta katalogowa"],
  [
    "summary.dataSheetLink",
    "Download",
    "Pobierz",
  ],
  ["summary.specManufacturer", "Manufacturer", "Producent"],
  ["summary.specType", "Type", "Typ"],
  [
    "summary.specOuterDiameter",
    "Outer diameter",
    "Średnica zewnętrzna",
  ],
  ["summary.specVelocityFactor", "Velocity factor", "Współczynnik prędkości"],
  ["summary.specImpedance", "Impedance", "Impedancja"],
  [
    "summary.powerHandling",
    "Peak power (manufacturer)",
    "Moc szczytowa (producent)",
  ],
  ["summary.peakSuffix", "peak", "szczyt"],
  [
    "summary.frequencyFit",
    "Frequency fit",
    "Dopasowanie częstotliwości",
  ],
  [
    "summary.freqCatalogOk",
    "Within the catalog table ({{min}} to {{max}}). Reliable at your frequency.",
    "W zakresie tabeli ({{min}} do {{max}}). Wiarygodne przy tej częstotliwości.",
  ],
  [
    "summary.freqCatalogBelow",
    "Below the table minimum ({{min}}). Extrapolated: check the datasheet.",
    "Poniżej minimum tabeli ({{min}}). Ekstrapolacja: sprawdź kartę katalogową.",
  ],
  [
    "summary.freqCatalogAbove",
    "Above the table maximum ({{max}}). Extrapolated: check the datasheet.",
    "Powyżej maksimum tabeli ({{max}}). Ekstrapolacja: sprawdź kartę katalogową.",
  ],
  [
    "summary.lengthFit",
    "Run length & loss",
    "Długość odcinka i straty",
  ],
  [
    "summary.lengthAdviceLow",
    "Low loss on this run. This cable fits the length well.",
    "Niskie straty na tym odcinku. Kabel dobrze pasuje do tej długości.",
  ],
  [
    "summary.lengthAdviceModerate",
    "Moderate loss. Fine for most uses. For tighter budgets, try thicker cable or a shorter run.",
    "Umiarkowane straty. W porządku w większości zastosowań. Dokładniejszy bilans: grubszy kabel lub krótszy odcinek.",
  ],
  [
    "summary.lengthAdviceElevated",
    "High loss. Thicker cable or a shorter run usually beats more power.",
    "Wysokie straty. Grubszy kabel lub krótszy odcinek zwykle lepsze niż dokładanie mocy.",
  ],
  [
    "summary.lengthAdviceHigh",
    "Very high loss. Upgrade the line or shorten it before adding power.",
    "Bardzo wysokie straty. Najpierw mocniejszy kabel lub krótsza linia, potem więcej mocy.",
  ],
  [
    "summary.attenuationRef",
    "Attenuation (reference)",
    "Tłumienie (wartość odniesienia)",
  ],
  ["summary.dbPer100m", "dB / 100 m", "dB / 100 m"],
  ["summary.totalLoss", "Total loss", "Straty całkowite"],
  [
    "summary.powerReachingLoad",
    "Power reaching load",
    "Moc docierająca do obciążenia",
  ],
  [
    "summary.powerLoadDetail",
    "{{pct}}% linear ({{db}} dB down)",
    "{{pct}}% mocy liniowo (o {{db}} dB mniej)",
  ],
  [
    "summary.powerAbsorbedInCable",
    "Power absorbed in cable",
    "Moc pochłonięta w kablu",
  ],
  [
    "summary.powerAbsorbedDetail",
    "{{pct}}% of incident",
    "{{pct}}% padającej mocy",
  ],
  [
    "summary.lossDeltaLabel",
    "Loss difference (B − A)",
    "Różnica strat (B − A)",
  ],

  [
    "chart.title",
    "Total loss (dB) vs cable length (m)",
    "Straty całkowite (dB) vs długość kabla (m)",
  ],
  [
    "chart.titleCompare",
    "Loss vs length · cable comparison",
    "Straty vs długość · porównanie kabli",
  ],
  [
    "chart.empty",
    "The chart appears after you calculate.",
    "Wykres pojawi się po obliczeniu.",
  ],
  [
    "chart.caption",
    "Frequency and cable type are fixed ({{freq}}). Horizontal: metres. Vertical: dB. Marker: your run length.",
    "Częstotliwość i typ kabla są stałe ({{freq}}). Oś pozioma: metry. Pionowa: dB. Znacznik: Twoja długość odcinka.",
  ],
  [
    "chart.captionCompare",
    "{{freq}}. Two cables (see legend). Vertical marker: your run length.",
    "{{freq}}. Dwa kable (patrz legenda). Pionowy znacznik: Twój odcinek.",
  ],
  ["chart.axisLength", "Length (m)", "Długość (m)"],
  ["chart.axisLoss", "Loss (dB)", "Straty (dB)"],
  ["chart.tooltipLoss", "Total loss", "Straty całkowite"],
  ["chart.tooltipLength", "Length = {{m}} m", "Długość = {{m}} m"],
  ["chart.refYourLength", "Your length", "Twój odcinek"],

  [
    "footer.text",
    "Educational tool — not a substitute for instrument measurement or vendor specs. Connector and adapter losses are extra.",
    "Narzędzie edukacyjne — nie zastępuje pomiaru przyrządowego ani danych producenta. Straty złączy i adapterów trzeba doliczyć osobno.",
  ],
] as const;

export type MessageKey = (typeof rows)[number][0];

function tableColumn(locale: Locale): Record<MessageKey, string> {
  const col = locale === "en" ? 1 : 2;
  return Object.fromEntries(rows.map((r) => [r[0], r[col]])) as Record<
    MessageKey,
    string
  >;
}

export const messages: Record<Locale, Record<MessageKey, string>> = {
  en: tableColumn("en"),
  pl: tableColumn("pl"),
};

export function formatMessage(
  locale: Locale,
  key: MessageKey,
  vars?: Record<string, string | number>
): string {
  let template = messages[locale][key];
  if (vars) {
    for (const [k, v] of Object.entries(vars)) {
      template = template.replaceAll(`{{${k}}}`, String(v));
    }
  }
  return template;
}
