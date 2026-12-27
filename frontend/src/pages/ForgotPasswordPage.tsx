import { useState } from 'react';
import { forgotPasswordSchema, type ForgotPasswordInput } from '@bella/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router-dom';
import { CheckCircle2 } from 'lucide-react';
import { Button, Input } from '../components/ui';
import { t } from '../i18n';
import { api, getApiErrorMessage } from '../lib/api';

export function ForgotPasswordPage() {
  const [submitted, setSubmitted] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ForgotPasswordInput>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: '' },
  });

  const onSubmit = async (values: ForgotPasswordInput) => {
    setServerError(null);
    try {
      await api.post('/auth/forgot-password', values);
      setSubmitted(true);
    } catch (err) {
      setServerError(getApiErrorMessage(err, t.common.unexpectedError));
    }
  };

  return (
    <div className="mx-auto flex max-w-md flex-col px-4 py-12 sm:py-16">
      <div className="rounded-[16px] bg-surface p-6 sm:p-8 shadow-soft border border-light-pink">
        <h1 className="text-2xl font-semibold text-dark">{t.auth.forgotTitle}</h1>
        <p className="mt-1.5 text-sm text-gray-text leading-relaxed">{t.auth.forgotSubtitle}</p>

        {submitted ? (
          <div className="mt-6 rounded-[14px] border border-success/30 bg-success-bg p-4 flex items-start gap-3">
            <CheckCircle2 className="h-5 w-5 text-success shrink-0 mt-0.5" aria-hidden="true" />
            <p className="text-sm text-dark leading-relaxed">{t.auth.forgotSuccess}</p>
          </div>
        ) : (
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

            <Button type="submit" fullWidth isLoading={isSubmitting}>
              {t.auth.submitForgot}
            </Button>
          </form>
        )}

        <p className="mt-6 text-center text-sm text-gray-text">
          <Link to="/login" className="font-medium text-dark underline underline-offset-4">
            {t.auth.backToLogin}
          </Link>
        </p>
      </div>
    </div>
  );
}
