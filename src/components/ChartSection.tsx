import {
  mergeLossCurvesForChart,
  type CalculateResult,
} from "../lib/cableLoss.ts";
import { formatMHz } from "../lib/formatMHz.ts";
import { LossChart, type AxisTicks } from "./LossChart.tsx";
import { useI18n } from "../i18n/I18nProvider.tsx";
import { useMemo } from "react";

export function ChartSection({
  result,
  resultCompare,
  axisTicks,
}: {
  result: CalculateResult | null;
  resultCompare: CalculateResult | null;
  axisTicks: AxisTicks;
}) {
  const { t } = useI18n();

  const compareMode = Boolean(result && resultCompare);
  const chartData = useMemo(() => {
    if (!result?.curve.length) return [];
    if (!resultCompare) {
      return result.curve.map((p) => ({
        lengthM: p.lengthM,
        lossDb: p.lossDb,
      }));
    }
    return mergeLossCurvesForChart(result, resultCompare);
  }, [result, resultCompare]);

  const chartKey = useMemo(() => {
    if (!result) return "";
    const tail = result.curve.at(-1)?.lengthM ?? 0;
    const c2 = resultCompare?.cable.id ?? "";
    return `${result.cable.id}-${c2}-${result.input.freqMHz}-${result.input.lengthM}-${result.curve.length}-${tail}`;
  }, [result, resultCompare]);

  return (
    <section className="panel chart-panel">
      <h2>{compareMode ? t("chart.titleCompare") : t("chart.title")}</h2>
      {!result || !chartData.length ? (
        <p className="muted">{t("chart.empty")}</p>
      ) : (
        <LossChart
          chartData={chartData}
          chartKey={chartKey}
          inputLengthM={result.input.lengthM}
          axisTicks={axisTicks}
          compareMode={compareMode}
          ui={{
            caption: compareMode
              ? t("chart.captionCompare", {
                  freq: formatMHz(result.input.freqMHz),
                })
              : t("chart.caption", {
                  freq: formatMHz(result.input.freqMHz),
                }),
            axisLength: t("chart.axisLength"),
            axisLoss: t("chart.axisLoss"),
            tooltipLength: (v) =>
              t("chart.tooltipLength", { m: Math.round(Number(v)) }),
            refYourLength: t("chart.refYourLength"),
            legendPrimary: result.cable.name,
            legendCompare: resultCompare?.cable.name,
          }}
        />
      )}
    </section>
  );
}
