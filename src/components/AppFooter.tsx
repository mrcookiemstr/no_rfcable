import { useI18n } from "../i18n/I18nProvider.tsx";

export function AppFooter() {
  const { t } = useI18n();

  return (
    <footer className="footer">
      <p>{t("footer.text")}</p>
    </footer>
  );
}
