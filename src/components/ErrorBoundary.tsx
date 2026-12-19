import React from 'react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message || 'An unexpected error occurred.' };
  }

  componentDidCatch(error: Error): void {
    console.error('PulseCare OPD Error:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <main className="min-h-screen flex items-center justify-center bg-[#F5F7F8] dark:bg-[#0B1215] p-6">
          <div className="max-w-md w-full bg-white dark:bg-[#111A1E] border border-slate-200 dark:border-slate-800 rounded-xl p-8 text-center">
            <h1 className="font-display text-xl font-bold text-slate-900 dark:text-slate-100">
              Something went wrong
            </h1>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-6 px-5 py-2.5 rounded-lg bg-[#0B6E69] text-white text-sm font-medium hover:bg-[#085652] transition-colors"
            >
              Reload Application
            </button>
          </div>
        </main>
      );
    }
    return this.props.children;
  }
}
