import React from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';

interface ErrorBoundaryState {
  hasError: boolean;
}

class AppErrorBoundary extends React.Component<
  {children: React.ReactNode},
  ErrorBoundaryState
> {
  constructor(props: {children: React.ReactNode}) {
    super(props);
    this.state = {hasError: false};
  }

  static getDerivedStateFromError(): ErrorBoundaryState {
    return {hasError: true};
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F8F5EF] text-[#30251F] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-[#EDE4D5] border border-[#C5A15A]/60 p-8 rounded-sm text-center space-y-4">
            <p className="text-xs tracking-[0.25em] uppercase text-[#173C32] font-semibold">
              Ameeri Taj Mahal
            </p>
            <h1 className="font-display text-3xl text-[#30251F]">
              Unable to Display Page
            </h1>
            <p className="text-sm text-[#5B4B42] leading-relaxed">
              Please reload the page to restore the experience.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-6 py-2.5 bg-[#173C32] text-[#F8F5EF] text-xs font-semibold tracking-[0.16em] uppercase rounded-sm cursor-pointer"
            >
              Reload Page
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

createRoot(document.getElementById('root')!).render(
  <AppErrorBoundary>
    <App />
  </AppErrorBoundary>,
);
