import { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
  resetKey?: string;
}

interface State {
  hasError: boolean;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  componentDidUpdate(prevProps: Props): void {
    if (this.state.hasError && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ hasError: false });
    }
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('[UI ErrorBoundary]', error, info);
  }

  render() {
    if (this.state.hasError) {
      const isHindi = typeof document !== 'undefined' && document.documentElement.lang === 'hi';
      return (
        <section className="mx-auto max-w-lg px-4 py-20 text-center">
          <div className="glass-panel rounded-2xl p-8">
            <h1 className="font-display text-2xl font-medium text-[#EAD9D0]">
              {isHindi ? 'कुछ गलत हो गया' : 'Something went wrong'}
            </h1>
            <p className="mt-2 text-xs text-[#CBB6AB]">
              {isHindi ? 'कृपया पेज रीलोड करें।' : 'Please reload the page to continue.'}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="btn-gold mt-5 px-6 py-2.5 text-sm cursor-pointer"
            >
              {isHindi ? 'रीलोड करें' : 'Reload'}
            </button>
          </div>
        </section>
      );
    }

    return this.props.children;
  }
}
