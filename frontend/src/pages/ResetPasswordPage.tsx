import { useState } from 'react';
import { passwordSchema } from '@bella/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { z } from 'zod';
import { Button, Input, useToast } from '../components/ui';
import { t } from '../i18n';
import { api, getApiErrorMessage } from '../lib/api';

const resetFormSchema = z
  .object({
    password: passwordSchema,
    confirmPassword: z.string().min(1, t.auth.confirmPassword),
  })
  .refine((data) => data.password === data.confirmPassword, {
    path: ['confirmPassword'],
    message: t.auth.passwordsMismatch,
  });

type ResetFormValues = z.infer<typeof resetFormSchema>;

export function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') ?? '';
  const navigate = useNavigate();
  const toast = useToast();
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ResetFormValues>({
    resolver: zodResolver(resetFormSchema),
    defaultValues: { password: '', confirmPassword: '' },
  });

  const onSubmit = async (values: ResetFormValues) => {
    setServerError(null);
    try {
      await api.post('/auth/reset-password', { token, password: values.password });
      toast.success(t.auth.resetSuccess);
      navigate('/login', { replace: true });
    } catch (err) {
      setServerError(getApiErrorMessage(err, t.common.unexpectedError));
    }
  };

  return (
    <div className="mx-auto flex max-w-md flex-col px-4 py-12 sm:py-16">
      <div className="rounded-[16px] bg-surface p-6 sm:p-8 shadow-soft border border-light-pink">
        <h1 className="text-2xl font-semibold text-dark">{t.auth.resetTitle}</h1>
        <p className="mt-1.5 text-sm text-gray-text">{t.auth.resetSubtitle}</p>

        {!token ? (
          <div className="mt-6 rounded-[12px] border border-danger/30 bg-danger-bg px-3.5 py-3 text-sm text-danger">
            {t.auth.missingResetToken}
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
              label={t.auth.newPassword}
              type="password"
              autoComplete="new-password"
              placeholder={t.auth.passwordPlaceholder}
              required
              error={errors.password?.message}
              {...register('password')}
            />

            <Input
              label={t.auth.confirmPassword}
              type="password"
              autoComplete="new-password"
              placeholder="••••••••"
              required
              error={errors.confirmPassword?.message}
              {...register('confirmPassword')}
            />

            <Button type="submit" fullWidth isLoading={isSubmitting}>
              {t.auth.submitReset}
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
