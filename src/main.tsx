import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { AnimatedBlackGoldLogo } from './components/AnimatedBlackGoldLogo.tsx';
import './index.css';

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

class RootErrorBoundary extends React.Component<{ children: React.ReactNode }, ErrorBoundaryState> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || 'Unexpected rendering error',
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex flex-col items-center justify-center bg-[#0A0A0C] text-[#F5F2EB] p-6 text-center">
          <AnimatedBlackGoldLogo size="lg" className="mb-4" />
          <h1 className="font-editorial text-2xl font-semibold text-[#F3E5AB]">
            Picsine Studio Recovery
          </h1>
          <p className="mt-2 text-xs text-neutral-400 max-w-md font-mono">
            {this.state.errorMessage}
          </p>
          <button
            onClick={() => window.location.reload()}
            className="mt-5 rounded-xl bg-[#D4AF37] px-5 py-2.5 text-xs font-semibold text-[#0A0A0C] cursor-pointer"
          >
            Reload Picsine Studio
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

createRoot(document.getElementById('root')!).render(
  <RootErrorBoundary>
    <App />
  </RootErrorBoundary>
);
