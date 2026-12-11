import React from 'react';
import { createRoot } from 'react-dom/client';
import firebaseConfig from '../firebase-applet-config.json';
import App from './App.tsx';
import { FirebaseProvider } from './components/FirebaseProvider.tsx';
import './index.css';

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

class AppErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || '',
    };
  }

  render() {
    if (this.state.hasError) {
      const isQuotaError =
        this.state.errorMessage.includes('Quota exceeded') ||
        this.state.errorMessage.includes('Free daily');
      const quotaUpgradeUrl = `https://console.firebase.google.com/project/${firebaseConfig.projectId}/firestore/databases/${firebaseConfig.firestoreDatabaseId}/data?openUpgradeDialog=true`;

      return (
        <div className="min-h-screen bg-[#efece6] text-[#141414] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white border border-[rgba(20,20,20,0.22)] p-8 text-center space-y-4">
            <p className="font-mono text-[11px] tracking-[0.16em] uppercase text-[#ff5a5f]">
              Ameeri Taj Mahal
            </p>
            <h1 className="font-display text-3xl text-[#141414]">
              {isQuotaError ? 'Daily Database Quota Reached' : 'Unable to Display Page'}
            </h1>
            <p className="text-sm text-[rgba(20,20,20,0.72)] leading-relaxed">
              {isQuotaError
                ? 'Free-tier Firestore daily quota has been reached. Quota resets at midnight Pacific, or you can upgrade the project plan in Firebase Console.'
                : 'Please reload the page to restore the experience.'}
            </p>
            {isQuotaError && (
              <a
                href={quotaUpgradeUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-block px-5 py-2.5 border border-[#141414] text-[#141414] font-mono text-[11px] uppercase tracking-[0.06em] hover:bg-[#141414] hover:text-[#efece6]"
              >
                Open Firebase Quota Settings &#8599;
              </a>
            )}
            <div>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="px-6 py-2.5 bg-[#141414] text-[#efece6] font-mono text-[11px] tracking-[0.06em] uppercase hover:bg-[#ff5a5f] cursor-pointer"
              >
                Reload Page
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

createRoot(document.getElementById('root')!).render(
  <AppErrorBoundary>
    <FirebaseProvider>
      <App />
    </FirebaseProvider>
  </AppErrorBoundary>
);

