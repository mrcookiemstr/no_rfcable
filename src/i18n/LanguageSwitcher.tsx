import { LOCALES, type Locale, type MessageKey } from "./messages.ts";
import { useI18n } from "./I18nProvider.tsx";

export function LanguageSwitcher() {
  const { locale, setLocale, t } = useI18n();

  return (
    <div
      className="lang-switch"
      role="group"
      aria-label={t("lang.switchGroup")}
    >
      {LOCALES.map((code) => (
        <button
          key={code}
          type="button"
          className={
            code === locale ? "lang-switch__btn is-active" : "lang-switch__btn"
          }
          onClick={() => setLocale(code as Locale)}
          aria-pressed={code === locale}
        >
          {t(`lang.${code}` as MessageKey)}
        </button>
      ))}
    </div>
  );
}
