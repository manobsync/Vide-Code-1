import { Component, type ErrorInfo, type ReactNode } from 'react';
import { RefreshCw } from 'lucide-react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    let readable = 'Something went wrong while syncing your grocery list.';
    try {
      const parsed = JSON.parse(error.message) as { error?: string };
      if (parsed && typeof parsed.error === 'string') {
        readable = parsed.error.includes('Quota exceeded')
          ? 'Daily database quota exceeded. Please try again tomorrow after midnight Pacific.'
          : parsed.error;
      }
    } catch {
      if (error.message) readable = error.message;
    }
    return { hasError: true, message: readable };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('App ErrorBoundary caught error:', error, info);
  }

  handleReload = (): void => {
    this.setState({ hasError: false, message: '' });
    window.location.reload();
  };

  render(): ReactNode {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F7F8F7] flex items-center justify-center p-6">
          <div className="w-full max-w-md bg-white border border-[#E3E7E3] rounded-2xl p-6 text-center shadow-sm">
            <h1 className="font-display text-lg font-semibold text-[#161B18]">
              Couldn&apos;t load your list
            </h1>
            <p className="mt-2 text-sm text-[#4D5751] leading-relaxed">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={this.handleReload}
              className="mt-5 inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-xl bg-[#1F5E43] text-white text-sm font-medium hover:bg-[#184B35] transition-colors cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              Reload PantryRun
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
