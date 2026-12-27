import { useState } from 'react';
import { registerSchema, type RegisterInput } from '@bella/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { Button, Input, useToast } from '../components/ui';
import { t } from '../i18n';
import { getApiErrorMessage } from '../lib/api';

export function RegisterPage() {
  const { register: registerUser } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterInput>({
    resolver: zodResolver(registerSchema),
    defaultValues: { fullName: '', email: '', phone: '', password: '' },
  });

  const onSubmit = async (values: RegisterInput) => {
    setServerError(null);
    try {
      await registerUser(values);
      toast.success(t.auth.registerSuccess);
      navigate('/profile', { replace: true });
    } catch (err) {
      setServerError(getApiErrorMessage(err, t.common.unexpectedError));
    }
  };

  return (
    <div className="mx-auto flex max-w-md flex-col px-4 py-12 sm:py-16">
      <div className="rounded-[16px] bg-surface p-6 sm:p-8 shadow-soft border border-light-pink">
        <h1 className="text-2xl font-semibold text-dark">{t.auth.registerTitle}</h1>
        <p className="mt-1.5 text-sm text-gray-text">{t.auth.registerSubtitle}</p>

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
            label={t.auth.fullName}
            type="text"
            autoComplete="name"
            placeholder={t.auth.fullNamePlaceholder}
            required
            error={errors.fullName?.message}
            {...register('fullName')}
          />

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
            label={`${t.auth.phone} (${t.common.optional})`}
            type="tel"
            autoComplete="tel"
            placeholder={t.auth.phonePlaceholder}
            error={errors.phone?.message}
            {...register('phone')}
          />

          <Input
            label={t.auth.password}
            type="password"
            autoComplete="new-password"
            placeholder={t.auth.passwordPlaceholder}
            required
            error={errors.password?.message}
            {...register('password')}
          />

          <Button type="submit" fullWidth isLoading={isSubmitting} className="mt-2">
            {t.auth.submitRegister}
          </Button>
        </form>

        <p className="mt-6 text-center text-sm text-gray-text">
          {t.auth.haveAccount}{' '}
          <Link to="/login" className="font-medium text-dark underline underline-offset-4">
            {t.nav.login}
          </Link>
        </p>
      </div>
    </div>
  );
}
