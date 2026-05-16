import { AppWidgetNav, type AppView } from "./AppWidgetNav.tsx";
import { LanguageSwitcher } from "../i18n/LanguageSwitcher.tsx";
import { useI18n } from "../i18n/I18nProvider.tsx";

export function AppHeader({
  view,
  onViewChange,
}: {
  view: AppView;
  onViewChange: (v: AppView) => void;
}) {
  const { t } = useI18n();

  return (
    <header className="hero">
      <div className="hero-toolbar">
        <AppWidgetNav view={view} onViewChange={onViewChange} />
        <div className="hero-toolbar__lang">
          <LanguageSwitcher />
        </div>
      </div>
      <p
        className="lede"
        dangerouslySetInnerHTML={{
          __html:
            view === "calculator"
              ? t("header.ledeHtml")
              : t("header.catalogLedeHtml"),
        }}
      />
    </header>
  );
}
