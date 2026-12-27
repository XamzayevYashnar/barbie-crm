import { Link } from 'react-router-dom';
import { buttonVariants } from '../components/ui';
import { t } from '../i18n';

export function NotFoundPage() {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center justify-center px-4 py-24 text-center">
      <p className="font-heading text-6xl font-semibold text-soft-pink">{t.notFound.code}</p>
      <h1 className="mt-3 text-2xl font-semibold text-dark">{t.notFound.title}</h1>
      <p className="mt-2 text-sm text-gray-text">{t.notFound.desc}</p>
      <Link to="/" className={buttonVariants({ variant: 'primary', className: 'mt-6' })}>
        {t.notFound.goHome}
      </Link>
    </div>
  );
}
