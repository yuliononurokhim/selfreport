import React from 'react';

interface AppErrorBoundaryState {
  error: Error | null;
}

export class AppErrorBoundary extends React.Component<
  React.PropsWithChildren,
  AppErrorBoundaryState
> {
  state: AppErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): AppErrorBoundaryState {
    return { error };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error('Aplikasi mengalami runtime error.', error, errorInfo);
  }

  render() {
    const { error } = this.state;
    if (!error) return this.props.children;

    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-100 p-6">
        <section
          role="alert"
          className="w-full max-w-2xl rounded-2xl border border-rose-200 bg-white p-6 shadow-lg"
        >
          <h1 className="text-xl font-bold text-slate-900">
            Aplikasi mengalami kendala
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            Muat ulang aplikasi atau coba render kembali. Jika masalah berulang,
            detail error berikut dapat membantu proses perbaikan.
          </p>
          {import.meta.env.DEV && (
            <pre className="mt-4 max-h-64 overflow-auto whitespace-pre-wrap rounded-lg bg-rose-50 p-3 text-xs text-rose-900">
              {error.stack ?? error.message}
            </pre>
          )}
          <div className="mt-5 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
            >
              Muat ulang aplikasi
            </button>
            <button
              type="button"
              onClick={() => this.setState({ error: null })}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Coba render kembali
            </button>
          </div>
        </section>
      </main>
    );
  }
}
