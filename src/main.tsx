import { Component, useEffect, useState, type ErrorInfo, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

// Online demo link expires 1 month after project completion (2027-01-08 23:59:59 KST).
// Local offline standalone HTML (file://) remains permanently accessible.
const ONLINE_EXPIRES_AT_MS = Date.parse('2027-01-08T23:59:59+09:00');

function isOnlineHosted(): boolean {
  return typeof window !== 'undefined' && window.location.protocol !== 'file:';
}

function ExpiredDemoNotice() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 p-6">
      <div className="max-w-md w-full bg-white border border-slate-200 rounded-2xl p-7 shadow-sm text-center space-y-3">
        <div className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-slate-100 text-slate-700 font-bold text-sm">
          D4
        </div>
        <h1 className="text-lg font-bold text-slate-900">
          웹 시연 링크 열람 기간이 만료되었습니다
        </h1>
        <p className="text-sm text-slate-600 leading-relaxed">
          본 페이지(GitHub Pages)는 <strong>2026년 2학기 임베디드시스템 Term Project</strong> 발표 기간 종료(<strong>2027.01.08</strong>)에 따라 공개 열람이 자동 종료되었습니다.
        </p>
        <p className="text-xs text-slate-400 pt-1">
          강남대학교 ICT융합공학부 · D4 (4팀)
        </p>
      </div>
    </div>
  );
}

function ExpirationGate({ children }: { children: ReactNode }) {
  const online = isOnlineHosted();
  const [expired, setExpired] = useState<boolean>(
    () => online && Date.now() > ONLINE_EXPIRES_AT_MS,
  );

  useEffect(() => {
    if (!online || expired) return;
    let active = true;
    fetch(window.location.href, { method: 'HEAD', cache: 'no-store' })
      .then((res) => {
        const serverDate = res.headers.get('date');
        if (!active || !serverDate) return;
        const serverMs = Date.parse(serverDate);
        if (!Number.isNaN(serverMs) && serverMs > ONLINE_EXPIRES_AT_MS) {
          setExpired(true);
        }
      })
      .catch(() => {
        // Ignore transient offline/HEAD errors; local clock check already ran.
      });
    return () => {
      active = false;
    };
  }, [online, expired]);

  if (expired) {
    return <ExpiredDemoNotice />;
  }
  return <>{children}</>;
}

interface ErrorBoundaryState {
  errorMessage: string | null;
}

class RootErrorBoundary extends Component<{ children: ReactNode }, ErrorBoundaryState> {
  state: ErrorBoundaryState = { errorMessage: null };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { errorMessage: error?.message || '알 수 없는 렌더링 오류가 발생했습니다.' };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('SmartHelmet CAD runtime error:', error, info);
  }

  render() {
    if (this.state.errorMessage) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-slate-50 p-6">
          <div className="max-w-lg w-full bg-white border border-slate-200 rounded-xl p-6 shadow-sm space-y-3">
            <h1 className="text-base font-bold text-slate-900">
              화면을 불러오는 중 오류가 발생했습니다
            </h1>
            <p className="text-xs font-mono-tabular text-red-700 bg-red-50 border border-red-200 rounded-lg p-3 break-all">
              {this.state.errorMessage}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800"
            >
              페이지 새로고침
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

const rootEl = document.getElementById('root');
if (rootEl) {
  createRoot(rootEl).render(
    <RootErrorBoundary>
      <ExpirationGate>
        <App />
      </ExpirationGate>
    </RootErrorBoundary>,
  );
}
