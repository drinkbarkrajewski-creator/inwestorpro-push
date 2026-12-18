import React, { Component, ErrorInfo, ReactNode } from 'react';
import { ShieldAlert, RefreshCw, Download, Home, AlertOctagon, CheckCircle2 } from 'lucide-react';

interface Props {
  children: ReactNode;
  onResetApp?: () => void;
}

interface State {
  hasError: boolean;
  error: Error | null;
  errorInfo: ErrorInfo | null;
  copied: boolean;
}

export class CrashProtectionBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null,
    errorInfo: null,
    copied: false,
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error, errorInfo: null, copied: false };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('System Ochronny przechwycił błąd:', error, errorInfo);
    this.setState({ errorInfo });
  }

  private handleRestartAndGoHome = () => {
    // Clear the error state
    this.setState({ hasError: false, error: null, errorInfo: null });
    // Notify parent or reload if needed
    if (this.props.onResetApp) {
      this.props.onResetApp();
    } else {
      window.location.hash = '';
      window.location.reload();
    }
  };

  private handleDownloadBackup = () => {
    try {
      const tx = localStorage.getItem('inwestorpro_transactions_v1') || '[]';
      const goals = localStorage.getItem('inwestorpro_goals_v1') || '{}';
      const rates = localStorage.getItem('inwestorpro_rates_v1') || '{}';

      const backup = {
        exportedAt: new Date().toISOString(),
        transactions: JSON.parse(tx),
        goals: JSON.parse(goals),
        rates: JSON.parse(rates),
      };

      const blob = new Blob([JSON.stringify(backup, null, 2)], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `inwestorpro_awaryjna_kopia_${new Date().toISOString().split('T')[0]}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (e) {
      console.error('Błąd podczas pobierania kopii zapasowej:', e);
    }
  };

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#0B0F17] text-slate-100 flex items-center justify-center p-4">
          <div className="w-full max-w-xl rounded-2xl bg-slate-900 border border-rose-500/40 p-6 sm:p-8 shadow-2xl space-y-6">
            {/* Header */}
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-xl bg-rose-950/80 border border-rose-500/50 flex items-center justify-center text-rose-400 shrink-0">
                <ShieldAlert className="w-6 h-6 animate-pulse" />
              </div>
              <div>
                <h1 className="text-lg font-bold text-white flex items-center gap-2">
                  <span>System Ochronny Portfela</span>
                  <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-rose-950 text-rose-300 border border-rose-800">
                    Aktywna Ochrona
                  </span>
                </h1>
                <p className="text-xs text-slate-400">
                  Przechwycono nieoczekiwany wyjątek. Twoje pozycje w portfelu są bezpiecznie zachowane.
                </p>
              </div>
            </div>

            {/* Status notice */}
            <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 text-xs space-y-2">
              <div className="flex items-center gap-2 text-emerald-400 font-semibold">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>Baza danych nienaruszona (localStorage)</span>
              </div>
              <p className="text-slate-300">
                Możesz natychmiast zrestartować widok i powrócić do menu głównego lub pobrać plik kopii zapasowej JSON.
              </p>
              {this.state.error && (
                <div className="mt-2 p-2.5 rounded bg-slate-900 border border-slate-800 font-mono text-[11px] text-rose-300 overflow-x-auto">
                  {this.state.error.message || String(this.state.error)}
                </div>
              )}
            </div>

            {/* Action buttons */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
              <button
                type="button"
                onClick={this.handleRestartAndGoHome}
                className="flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-bold text-xs transition-colors shadow-lg shadow-emerald-500/20 cursor-pointer"
              >
                <RefreshCw className="w-4 h-4" />
                <span>Zrestartuj i wróć do menu</span>
              </button>

              <button
                type="button"
                onClick={this.handleDownloadBackup}
                className="flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-semibold text-xs border border-slate-700 transition-colors cursor-pointer"
              >
                <Download className="w-4 h-4 text-cyan-400" />
                <span>Pobierz kopię danych (JSON)</span>
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
