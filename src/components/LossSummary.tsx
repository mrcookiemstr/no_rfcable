import type {
  CalculateResult,
  CableMeta,
  FrequencyCatalogContext,
} from "../lib/cableLoss.ts";
import { formatPeakPowerWatts, lengthLossTier } from "../lib/cableLoss.ts";
import {
  formatDiameter,
  formatImpedance,
  formatManufacturer,
  formatProductType,
  formatVelocityFactor,
} from "../lib/cableFormat.ts";
import type { MessageKey } from "../i18n/messages.ts";
import { formatMHz } from "../lib/formatMHz.ts";
import { useI18n, type TFn } from "../i18n/I18nProvider.tsx";
import { DataSheetLink } from "./DataSheetLink.tsx";

function frequencyCatalogHint(
  t: TFn,
  ctx: FrequencyCatalogContext
): string {
  const min = formatMHz(ctx.minMHz);
  const max = formatMHz(ctx.maxMHz);
  if (ctx.trust === "in-range")
    return t("summary.freqCatalogOk", { min, max });
  if (ctx.trust === "below") return t("summary.freqCatalogBelow", { min });
  return t("summary.freqCatalogAbove", { max });
}

function lengthAdviceMessage(t: TFn, lossDb: number): string {
  const tier = lengthLossTier(lossDb);
  if (tier === "low") return t("summary.lengthAdviceLow");
  if (tier === "moderate") return t("summary.lengthAdviceModerate");
  if (tier === "elevated") return t("summary.lengthAdviceElevated");
  return t("summary.lengthAdviceHigh");
}

export function LossSummary({
  result,
  compareResult,
}: {
  result: CalculateResult | null;
  compareResult: CalculateResult | null;
}) {
  const { t } = useI18n();

  if (!result) {
    return (
      <section className="panel">
        <h2>{t("summary.title")}</h2>
        <p className="muted">{t("summary.empty")}</p>
      </section>
    );
  }

  const cmp = compareResult;
  let deltaSigned = "";
  if (cmp) {
    const d = Number((cmp.summary.lossDb - result.summary.lossDb).toFixed(2));
    deltaSigned = `${d > 0 ? "+" : ""}${d.toFixed(2)} dB`;
  }

  function fmtPowerHandling(c: CableMeta): string | undefined {
    const ph = c.powerHandling;
    if (!ph?.peakW || !Number.isFinite(ph.peakW) || ph.peakW <= 0)
      return undefined;
    const w = ph.peakW;
    let s = `${formatPeakPowerWatts(w)} ${t("summary.peakSuffix")}`;
    const note = ph.note?.trim();
    if (note) s += ` — ${note}`;
    return s;
  }

  function specRow(
    res: CalculateResult,
    label: MessageKey,
    fmt: (c: CableMeta) => string | undefined
  ) {
    const av = fmt(res.cable);
    const bv = cmp ? fmt(cmp.cable) : undefined;
    if (cmp) {
      if (!av && !bv) return null;
    } else if (!av) {
      return null;
    }
    return (
      <tr key={label}>
        <th scope="row">{t(label)}</th>
        <td className="result-table__details">{av ?? "—"}</td>
        {cmp ? (
          <td className="result-table__details">{bv ?? "—"}</td>
        ) : null}
      </tr>
    );
  }

  return (
    <section className="panel">
      <h2>{t("summary.title")}</h2>
      <table className={`result-table${cmp ? " is-compare" : ""}`}>
        <tbody>
          <tr>
            <th scope="row">{t("summary.cable")}</th>
            <td>{result.cable.name}</td>
            {cmp ? <td>{cmp.cable.name}</td> : null}
          </tr>
          {specRow(result, "summary.specManufacturer", formatManufacturer)}
          {specRow(result, "summary.specType", formatProductType)}
          {specRow(result, "summary.specOuterDiameter", formatDiameter)}
          {specRow(result, "summary.specVelocityFactor", formatVelocityFactor)}
          {specRow(result, "summary.specImpedance", formatImpedance)}
          {specRow(result, "summary.powerHandling", fmtPowerHandling)}
          {(result.cable.dataSource || cmp?.cable.dataSource) && (
            <tr>
              <th scope="row">{t("summary.dataSheet")}</th>
              <td>
                <DataSheetLink href={result.cable.dataSource} />
              </td>
              {cmp ? (
                <td>
                  <DataSheetLink href={cmp.cable.dataSource} />
                </td>
              ) : null}
            </tr>
          )}
          <tr className="result-table__fit-row">
            <th scope="row">{t("summary.frequencyFit")}</th>
            {cmp ? (
              <>
                <td className="result-table__details result-table__fit-cell">
                  <div
                    className={
                      result.frequencyCatalog.trust === "in-range"
                        ? "summary-fit summary-fit--freq-ok"
                        : "summary-fit summary-fit--freq-warn"
                    }
                  >
                    <p className="summary-fit__text">
                      {frequencyCatalogHint(t, result.frequencyCatalog)}
                    </p>
                  </div>
                </td>
                <td className="result-table__details result-table__fit-cell">
                  <div
                    className={
                      cmp.frequencyCatalog.trust === "in-range"
                        ? "summary-fit summary-fit--freq-ok"
                        : "summary-fit summary-fit--freq-warn"
                    }
                  >
                    <p className="summary-fit__text">
                      {frequencyCatalogHint(t, cmp.frequencyCatalog)}
                    </p>
                  </div>
                </td>
              </>
            ) : (
              <td className="result-table__details result-table__fit-cell">
                <div
                  className={
                    result.frequencyCatalog.trust === "in-range"
                      ? "summary-fit summary-fit--freq-ok"
                      : "summary-fit summary-fit--freq-warn"
                  }
                >
                  <p className="summary-fit__text">
                    {frequencyCatalogHint(t, result.frequencyCatalog)}
                  </p>
                </div>
              </td>
            )}
          </tr>
          <tr className="result-table__fit-row">
            <th scope="row">{t("summary.lengthFit")}</th>
            {cmp ? (
              <>
                <td className="result-table__details result-table__fit-cell">
                  <div
                    className={`summary-fit summary-fit--len-${lengthLossTier(result.summary.lossDb)}`}
                  >
                    <p className="summary-fit__text">
                      {lengthAdviceMessage(t, result.summary.lossDb)}
                    </p>
                  </div>
                </td>
                <td className="result-table__details result-table__fit-cell">
                  <div
                    className={`summary-fit summary-fit--len-${lengthLossTier(cmp.summary.lossDb)}`}
                  >
                    <p className="summary-fit__text">
                      {lengthAdviceMessage(t, cmp.summary.lossDb)}
                    </p>
                  </div>
                </td>
              </>
            ) : (
              <td className="result-table__details result-table__fit-cell">
                <div
                  className={`summary-fit summary-fit--len-${lengthLossTier(result.summary.lossDb)}`}
                >
                  <p className="summary-fit__text">
                    {lengthAdviceMessage(t, result.summary.lossDb)}
                  </p>
                </div>
              </td>
            )}
          </tr>
          <tr>
            <th scope="row">{t("summary.attenuationRef")}</th>
            <td>
              {result.summary.attenuationDbPer100m.toFixed(2)}{" "}
              {t("summary.dbPer100m")}
            </td>
            {cmp ? (
              <td>
                {cmp.summary.attenuationDbPer100m.toFixed(2)}{" "}
                {t("summary.dbPer100m")}
              </td>
            ) : null}
          </tr>
          <tr className="highlight">
            <th scope="row">{t("summary.totalLoss")}</th>
            <td>
              <strong>{result.summary.lossDb.toFixed(2)} dB</strong>
            </td>
            {cmp ? (
              <td>
                <strong>{cmp.summary.lossDb.toFixed(2)} dB</strong>
              </td>
            ) : null}
          </tr>
          {cmp ? (
            <tr className="compare-delta">
              <th scope="row">{t("summary.lossDeltaLabel")}</th>
              <td colSpan={2} className="compare-delta__value">
                {deltaSigned}
              </td>
            </tr>
          ) : null}
          <tr>
            <th scope="row">{t("summary.powerAbsorbedInCable")}</th>
            <td>
              {t("summary.powerAbsorbedDetail", {
                pct: result.summary.powerLostPercent.toFixed(2),
              })}
            </td>
            {cmp ? (
              <td>
                {t("summary.powerAbsorbedDetail", {
                  pct: cmp.summary.powerLostPercent.toFixed(2),
                })}
              </td>
            ) : null}
          </tr>
          <tr>
            <th scope="row">{t("summary.powerReachingLoad")}</th>
            <td>
              {t("summary.powerLoadDetail", {
                pct: (result.summary.powerRemainingLinear * 100).toFixed(2),
                db: result.summary.lossDb.toFixed(2),
              })}
            </td>
            {cmp ? (
              <td>
                {t("summary.powerLoadDetail", {
                  pct: (cmp.summary.powerRemainingLinear * 100).toFixed(2),
                  db: cmp.summary.lossDb.toFixed(2),
                })}
              </td>
            ) : null}
          </tr>
        </tbody>
      </table>
    </section>
  );
}
