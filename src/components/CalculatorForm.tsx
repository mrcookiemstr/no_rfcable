import type { Cable } from "../lib/cableLoss.ts";
import { useI18n } from "../i18n/I18nProvider.tsx";

type Props = {
  freqMHz: number;
  lengthM: number;
  cableId: string;
  compareCableId: string;
  cables: Cable[];
  configLoading: boolean;
  error: string | null;
  selectedCable: Cable | undefined;
  selectedCompareCable: Cable | undefined;
  onFreqMHzChange: (mhz: number) => void;
  onLengthMChange: (m: number) => void;
  onCableIdChange: (id: string) => void;
  onCompareCableIdChange: (id: string) => void;
  onCalculate: () => void;
};

export function CalculatorForm({
  freqMHz,
  lengthM,
  cableId,
  compareCableId,
  cables,
  configLoading,
  error,
  selectedCable,
  selectedCompareCable,
  onFreqMHzChange,
  onLengthMChange,
  onCableIdChange,
  onCompareCableIdChange,
  onCalculate,
}: Props) {
  const { t } = useI18n();

  return (
    <section className="panel form-panel">
      <h2>{t("form.title")}</h2>
      <form
        className="form"
        onSubmit={(e) => {
          e.preventDefault();
          onCalculate();
        }}
      >
        <label className="field">
          <span>{t("form.frequency")}</span>
          <input
            type="number"
            step="any"
            min={0.01}
            required
            value={Number.isFinite(freqMHz) ? freqMHz : ""}
            onChange={(e) => onFreqMHzChange(parseFloat(e.target.value))}
          />
          <span className="hint">{t("form.frequencyHint")}</span>
        </label>

        <label className="field">
          <span>{t("form.cableType")}</span>
          <select
            value={cableId}
            onChange={(e) => onCableIdChange(e.target.value)}
            disabled={!cables.length || configLoading}
          >
            {cables.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          {selectedCable && (
            <span className="hint">{selectedCable.notes}</span>
          )}
        </label>

        <label className="field">
          <span>{t("form.compareWith")}</span>
          <select
            value={compareCableId}
            onChange={(e) => onCompareCableIdChange(e.target.value)}
            disabled={!cables.length || configLoading}
          >
            <option value="">{t("form.compareNone")}</option>
            {cables.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          {selectedCompareCable && (
            <span className="hint">{selectedCompareCable.notes}</span>
          )}
        </label>

        <label className="field">
          <span>{t("form.length")}</span>
          <input
            type="number"
            step="any"
            min={0}
            required
            value={Number.isFinite(lengthM) ? lengthM : ""}
            onChange={(e) => onLengthMChange(parseFloat(e.target.value))}
          />
        </label>

        <button
          type="submit"
          className="primary"
          disabled={configLoading || !cableId}
        >
          {t("form.submit")}
        </button>
      </form>

      {error && <p className="error">{error}</p>}
    </section>
  );
}
