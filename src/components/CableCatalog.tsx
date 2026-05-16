import { useMemo, useState } from "react";
import type { Cable } from "../lib/cableLoss.ts";
import { formatPeakPowerWatts } from "../lib/cableLoss.ts";
import {
  formatDiameter,
  formatImpedance,
  formatProductType,
  formatVelocityFactor,
  manufacturerSubtitleRedundant,
  withDash,
} from "../lib/cableFormat.ts";
import { useI18n } from "../i18n/I18nProvider.tsx";
import { DataSheetLink } from "./DataSheetLink.tsx";

function compareCatalogRows(a: Cable, b: Cable): number {
  const an = a.name?.trim() || a.id;
  const bn = b.name?.trim() || b.id;
  const byName = an.localeCompare(bn, undefined, { sensitivity: "base" });
  if (byName !== 0) return byName;
  return (a.manufacturer?.trim() ?? "").localeCompare(
    b.manufacturer?.trim() ?? "",
    undefined,
    { sensitivity: "base" }
  );
}

function cableSearchHaystack(c: Cable): string {
  return [
    c.name,
    c.id,
    c.notes,
    c.manufacturer,
    c.productType,
    c.outerDiameterMm !== undefined ? String(c.outerDiameterMm) : "",
    c.velocityFactor !== undefined ? String(c.velocityFactor) : "",
    c.impedanceOhm !== undefined ? String(c.impedanceOhm) : "",
    c.powerHandling?.note,
    c.powerHandling?.peakW !== undefined ? String(c.powerHandling.peakW) : "",
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
}

export function CableCatalog({
  cables,
  configLoading,
  loadError,
  onUseInCalculator,
}: {
  cables: Cable[];
  configLoading: boolean;
  loadError: string | null;
  onUseInCalculator: (cableId: string) => void;
}) {
  const { t } = useI18n();
  const [q, setQ] = useState("");

  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase();
    const base = [...cables].sort(compareCatalogRows);
    if (!s) return base;
    return base.filter((c) => cableSearchHaystack(c).includes(s));
  }, [cables, q]);

  if (configLoading) {
    return (
      <section className="panel catalog-panel">
        <h2>{t("catalog.panelTitle")}</h2>
        <p className="muted">{t("catalog.loading")}</p>
      </section>
    );
  }

  return (
    <section className="panel catalog-panel">
      <h2>{t("catalog.panelTitle")}</h2>
      {loadError ? (
        <p className="error" role="alert">
          {loadError}
        </p>
      ) : null}
      <div className="catalog-toolbar">
        <label className="field catalog-search">
          <span>{t("catalog.searchLabel")}</span>
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={t("catalog.searchPlaceholder")}
            autoComplete="off"
          />
        </label>
        <p className="catalog-count muted">
          {t("catalog.cableCount", { n: filtered.length })}
        </p>
      </div>
      {filtered.length === 0 && !loadError ? (
        <p className="muted">{t("catalog.noResults")}</p>
      ) : null}
      {filtered.length > 0 ? (
        <div className="catalog-table-wrap">
          <table className="catalog-table">
            <thead>
              <tr>
                <th>{t("catalog.colName")}</th>
                <th>{t("summary.specType")}</th>
                <th>{t("summary.specOuterDiameter")}</th>
                <th>{t("summary.specVelocityFactor")}</th>
                <th>{t("summary.specImpedance")}</th>
                <th>{t("catalog.colPeakPower")}</th>
                <th>{t("catalog.colSpec")}</th>
                <th>{t("catalog.colAction")}</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((c) => (
                <tr key={c.id}>
                  <td className="catalog-table__name">
                    <div className="catalog-name__primary">
                      {c.name?.trim() || c.id}
                    </div>
                    {c.manufacturer?.trim() &&
                    !manufacturerSubtitleRedundant(
                      c.name?.trim() || c.id,
                      c.manufacturer
                    ) ? (
                      <div className="catalog-name__mfr">
                        ({c.manufacturer.trim()})
                      </div>
                    ) : null}
                  </td>
                  <td className="catalog-table__spec">{withDash(formatProductType(c))}</td>
                  <td className="catalog-table__spec">{withDash(formatDiameter(c))}</td>
                  <td className="catalog-table__spec">{withDash(formatVelocityFactor(c))}</td>
                  <td className="catalog-table__spec">{withDash(formatImpedance(c))}</td>
                  <td
                    className="catalog-table__peak"
                    title={c.powerHandling?.note ?? undefined}
                  >
                    {c.powerHandling?.peakW
                      ? formatPeakPowerWatts(c.powerHandling.peakW)
                      : "—"}
                  </td>
                  <td>
                    <DataSheetLink href={c.dataSource} />
                  </td>
                  <td>
                    <button
                      type="button"
                      className="outline-btn"
                      onClick={() => onUseInCalculator(c.id)}
                    >
                      {t("catalog.useInCalculator")}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </section>
  );
}
