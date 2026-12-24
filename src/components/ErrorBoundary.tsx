import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  isPermissionError: boolean;
  detailMessage: string;
}

export class ErrorBoundary extends Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  public state: ErrorBoundaryState = {
    hasError: false,
    isPermissionError: false,
    detailMessage: '',
  };

  public static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    let isPermissionError = false;
    let detailMessage =
      '일시적인 통신 또는 화면 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.';

    try {
      const parsed = JSON.parse(error.message) as {
        error?: string;
        operationType?: string;
      };
      if (parsed && typeof parsed.error === 'string') {
        if (
          parsed.error.toLowerCase().includes('permission') ||
          parsed.error.toLowerCase().includes('insufficient')
        ) {
          isPermissionError = true;
          detailMessage =
            '접근 권한이 없거나 계정 승인 상태가 변경되었습니다. 다시 로그인하거나 관리자에게 문의해 주세요.';
        } else if (parsed.error.toLowerCase().includes('offline')) {
          detailMessage =
            '네트워크 연결을 확인할 수 없습니다. 인터넷 연결 상태를 확인한 뒤 다시 시도해 주세요.';
        }
      }
    } catch {
      // Non-JSON runtime error: keep friendly default Korean message
    }

    return {
      hasError: true,
      isPermissionError,
      detailMessage,
    };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Application ErrorBoundary caught:', error, errorInfo);
  }

  private handleReload = () => {
    window.location.reload();
  };

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-white border border-slate-200 shadow-sm p-6 sm:p-8 text-center space-y-4">
            <div className="w-12 h-12 rounded-xl bg-amber-50 border border-amber-200 text-amber-700 flex items-center justify-center mx-auto">
              <AlertTriangle className="w-6 h-6" aria-hidden="true" />
            </div>
            <div className="space-y-1.5">
              <h1 className="text-lg font-bold text-slate-900">
                {this.state.isPermissionError
                  ? '접근 권한을 확인해 주세요'
                  : '화면을 불러오는 중 문제가 발생했습니다'}
              </h1>
              <p className="text-sm text-slate-600 leading-relaxed">
                {this.state.detailMessage}
              </p>
            </div>
            <button
              type="button"
              onClick={this.handleReload}
              className="w-full inline-flex items-center justify-center gap-2 min-h-[46px] px-4 rounded-xl bg-[#1E3A8A] text-white text-sm font-bold hover:bg-[#1E40AF] transition-colors"
            >
              <RefreshCw className="w-4 h-4" aria-hidden="true" />
              <span>페이지 새로고침</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
