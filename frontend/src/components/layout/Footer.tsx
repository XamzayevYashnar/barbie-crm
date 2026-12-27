import { formatMessage, t } from '../../i18n';

export function Footer() {
  return (
    <footer className="mt-auto border-t border-light-pink bg-surface">
      <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-2 px-4 py-6 text-center text-xs text-gray-text sm:flex-row sm:px-6 lg:px-8 sm:text-left">
        <p>{formatMessage(t.footer.rights, { year: new Date().getFullYear() })}</p>
        <p>{t.footer.note}</p>
      </div>
    </footer>
  );
}
