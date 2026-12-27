import { Component, type ErrorInfo, type ReactNode } from 'react';
import { t } from '../../i18n';
import { Button } from '../ui';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
}

export class ErrorBoundary extends Component<Props, State> {
  public override state: State = { hasError: false };

  public static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  public override componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('UI ErrorBoundary caught an error:', error.message, info.componentStack);
  }

  public override render(): ReactNode {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen flex-col items-center justify-center bg-cream px-4 text-center">
          <div className="max-w-md rounded-[16px] bg-surface p-8 shadow-soft border border-light-pink">
            <h1 className="text-2xl font-semibold text-dark">{t.common.errorTitle}</h1>
            <p className="mt-2 text-sm text-gray-text">{t.common.unexpectedError}</p>
            <Button
              className="mt-6"
              onClick={() => {
                this.setState({ hasError: false });
                window.location.href = '/';
              }}
            >
              {t.common.errorRetry}
            </Button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
