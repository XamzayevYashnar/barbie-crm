import { useState } from 'react';
import { loginSchema, type LoginInput } from '@bella/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { Button, Input, useToast } from '../components/ui';
import { t } from '../i18n';
import { getApiErrorMessage } from '../lib/api';

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();
  const [serverError, setServerError] = useState<string | null>(null);

  const rawNext = new URLSearchParams(location.search).get('next');
  const safeNext = rawNext && rawNext.startsWith('/') && !rawNext.startsWith('//') ? rawNext : null;
  const from = safeNext ?? (location.state as { from?: string } | null)?.from ?? '/profile';

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  const onSubmit = async (values: LoginInput) => {
    setServerError(null);
    try {
      const user = await login(values);
      toast.success(t.auth.loginSuccess);
      navigate(user.role === 'ADMIN' && from === '/profile' ? '/admin' : from, { replace: true });
    } catch (err) {
      setServerError(getApiErrorMessage(err, t.common.unexpectedError));
    }
  };

  return (
    <div className="mx-auto flex max-w-md flex-col px-4 py-12 sm:py-16">
      <div className="rounded-[16px] bg-surface p-6 sm:p-8 shadow-soft border border-light-pink">
        <h1 className="text-2xl font-semibold text-dark">{t.auth.loginTitle}</h1>
        <p className="mt-1.5 text-sm text-gray-text">{t.auth.loginSubtitle}</p>

        <form onSubmit={handleSubmit(onSubmit)} className="mt-6 flex flex-col gap-4" noValidate>
          {serverError && (
            <div
              role="alert"
              className="rounded-[12px] border border-danger/30 bg-danger-bg px-3.5 py-2.5 text-sm text-danger"
            >
              {serverError}
            </div>
          )}

          <Input
            label={t.auth.email}
            type="email"
            autoComplete="email"
            placeholder={t.auth.emailPlaceholder}
            required
            error={errors.email?.message}
            {...register('email')}
          />

          <Input
            label={t.auth.password}
            type="password"
            autoComplete="current-password"
            placeholder="••••••••"
            required
            error={errors.password?.message}
            {...register('password')}
          />

          <div className="flex justify-end">
            <Link
              to="/forgot-password"
              className="text-xs font-medium text-gray-text hover:text-dark underline-offset-4 hover:underline"
            >
              {t.auth.forgotLink}
            </Link>
          </div>

          <Button type="submit" fullWidth isLoading={isSubmitting} className="mt-1">
            {t.auth.submitLogin}
          </Button>
        </form>

        <p className="mt-6 text-center text-sm text-gray-text">
          {t.auth.noAccount}{' '}
          <Link to="/register" className="font-medium text-dark underline underline-offset-4">
            {t.nav.register}
          </Link>
        </p>
      </div>
    </div>
  );
}
