import { useI18n } from "../i18n/I18nProvider.tsx";

export type AppView = "calculator" | "catalog";

export function AppWidgetNav({
  view,
  onViewChange,
}: {
  view: AppView;
  onViewChange: (v: AppView) => void;
}) {
  const { t } = useI18n();

  return (
    <nav className="view-switch" aria-label={t("nav.widgetsAria")}>
      <button
        type="button"
        className={
          view === "calculator" ? "view-switch__btn is-active" : "view-switch__btn"
        }
        onClick={() => onViewChange("calculator")}
        aria-current={view === "calculator" ? "page" : undefined}
        title={t("nav.calculatorBlurb")}
      >
        {t("nav.calculatorWidget")}
      </button>
      <button
        type="button"
        className={
          view === "catalog" ? "view-switch__btn is-active" : "view-switch__btn"
        }
        onClick={() => onViewChange("catalog")}
        aria-current={view === "catalog" ? "page" : undefined}
        title={t("nav.catalogBlurb")}
      >
        {t("nav.catalogWidget")}
      </button>
    </nav>
  );
}
