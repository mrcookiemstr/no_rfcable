import { useI18n } from "../i18n/I18nProvider.tsx";

export function DataSheetLink({ href }: { href: string | undefined }) {
  const { t } = useI18n();
  if (!href) return <>—</>;
  return (
    <a
      className="outline-btn"
      href={href}
      target="_blank"
      rel="noopener noreferrer"
    >
      {t("summary.dataSheetLink")}
    </a>
  );
}
