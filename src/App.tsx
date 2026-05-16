import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  calculateLoss,
  parseCablesConfig,
  type Cable,
  type CalculateResult,
} from "./lib/cableLoss.ts";
import { formatMessage, type Locale } from "./i18n/messages.ts";
import { useI18n } from "./i18n/I18nProvider.tsx";
import { lengthAxisIntegerTicks, lossAxisTicks } from "./lib/chartAxis.ts";
import { AppFooter } from "./components/AppFooter.tsx";
import { AppHeader } from "./components/AppHeader.tsx";
import { type AppView } from "./components/AppWidgetNav.tsx";
import { CableCatalog } from "./components/CableCatalog.tsx";
import { CalculatorForm } from "./components/CalculatorForm.tsx";
import { ChartSection } from "./components/ChartSection.tsx";
import { LossSummary } from "./components/LossSummary.tsx";
import "./App.css";

function readViewFromHash(): AppView {
  if (typeof window === "undefined") return "calculator";
  return window.location.hash === "#catalog" ? "catalog" : "calculator";
}

export default function App() {
  const { locale } = useI18n();
  const localeRef = useRef<Locale>(locale);
  localeRef.current = locale;

  const [cables, setCables] = useState<Cable[]>([]);
  const [cableId, setCableId] = useState("");
  const [compareCableId, setCompareCableId] = useState("");
  const [freqMHz, setFreqMHz] = useState(144);
  const [lengthM, setLengthM] = useState(30);
  const [configLoading, setConfigLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<CalculateResult | null>(null);
  const [resultCompare, setResultCompare] = useState<CalculateResult | null>(
    null
  );
  const [view, setView] = useState<AppView>(() => readViewFromHash());

  useEffect(() => {
    const onHash = () => setView(readViewFromHash());
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  const setAppView = useCallback((v: AppView) => {
    setView(v);
    if (v === "catalog") {
      if (window.location.hash !== "#catalog") {
        window.location.hash = "#catalog";
      }
      return;
    }
    if (window.location.hash) {
      window.history.replaceState(
        null,
        "",
        window.location.pathname + window.location.search
      );
    }
  }, []);

  const useCableFromCatalog = useCallback(
    (id: string) => {
      setCableId(id);
      setCompareCableId("");
      setAppView("calculator");
      window.scrollTo({ top: 0, behavior: "smooth" });
    },
    [setAppView]
  );

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setConfigLoading(true);
      setError(null);
      try {
        const r = await fetch(`${import.meta.env.BASE_URL}cables.json`);
        if (!r.ok) {
          throw new Error(
            formatMessage(localeRef.current, "errors.loadCatalog", {
              status: r.status,
            })
          );
        }
        const raw: unknown = await r.json();
        const list = parseCablesConfig(raw);
        if (cancelled) return;
        setCables(list);
        setCableId((id) => id || list[0]?.id || "");
      } catch (e) {
        if (!cancelled) {
          setError((e as Error).message);
          setCables([]);
        }
      } finally {
        if (!cancelled) setConfigLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const run = useCallback(() => {
    setError(null);
    try {
      const cable = cables.find((c) => c.id === cableId);
      if (!cable) {
        throw new Error(
          formatMessage(localeRef.current, "errors.selectCable")
        );
      }
      const f = Number(freqMHz);
      const L = Number(lengthM);
      setResult(calculateLoss(cable, f, L));

      const c2 =
        compareCableId &&
        compareCableId !== cableId &&
        cables.find((c) => c.id === compareCableId);
      setResultCompare(c2 ? calculateLoss(c2, f, L) : null);
    } catch (e) {
      setResult(null);
      setResultCompare(null);
      setError((e as Error).message);
    }
  }, [cables, cableId, compareCableId, freqMHz, lengthM]);

  const selectedCable = cables.find((c) => c.id === cableId);
  const selectedCompareCable = cables.find((c) => c.id === compareCableId);

  const axisTicks = useMemo(() => {
    if (!result?.curve.length) {
      return { lengthM: [] as number[], lossDb: [] as number[] };
    }
    const maxA = Math.max(...result.curve.map((p) => p.lossDb));
    const maxB = resultCompare
      ? Math.max(...resultCompare.curve.map((p) => p.lossDb))
      : 0;
    const maxLoss = Math.max(maxA, maxB);
    const { curve } = result;
    return {
      lengthM: lengthAxisIntegerTicks(curve[0].lengthM, curve.at(-1)!.lengthM),
      lossDb: lossAxisTicks(maxLoss),
    };
  }, [result, resultCompare]);

  return (
    <div className="page">
      <AppHeader view={view} onViewChange={setAppView} />
      {view === "calculator" ? (
        <main className="grid">
          <CalculatorForm
            freqMHz={freqMHz}
            lengthM={lengthM}
            cableId={cableId}
            compareCableId={compareCableId}
            cables={cables}
            configLoading={configLoading}
            error={error}
            selectedCable={selectedCable}
            selectedCompareCable={selectedCompareCable}
            onFreqMHzChange={setFreqMHz}
            onLengthMChange={setLengthM}
            onCableIdChange={setCableId}
            onCompareCableIdChange={setCompareCableId}
            onCalculate={run}
          />
          <LossSummary result={result} compareResult={resultCompare} />
          <ChartSection
            result={result}
            resultCompare={resultCompare}
            axisTicks={axisTicks}
          />
        </main>
      ) : (
        <main className="main-catalog">
          <CableCatalog
            cables={cables}
            configLoading={configLoading}
            loadError={error}
            onUseInCalculator={useCableFromCatalog}
          />
        </main>
      )}
      <AppFooter />
    </div>
  );
}
