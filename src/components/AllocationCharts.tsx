import React from 'react';
import { PieChart, Shield, Globe, CheckCircle } from 'lucide-react';
import { CurrencyRates, FXValuationConfig, PortfolioSummary, Transaction } from '../types/investment';
import { calculateETFValues, formatPLN, safeFixed, safeNum } from '../utils/calculations';
import { ExplainedTile } from './TileHelp';

interface AllocationChartsProps {
  summary: PortfolioSummary;
  transactions: Transaction[];
  rates?: CurrencyRates;
  fxConfig?: FXValuationConfig;
}

export const AllocationCharts: React.FC<AllocationChartsProps> = ({
  summary,
  transactions,
  rates = { PLN: 1, EUR: 4.28, USD: 3.95, GBP: 5.238 },
  fxConfig,
}) => {
  const bondsShare = summary.bondsSharePercent || 0;
  const etfShare = summary.etfSharePercent || 0;

  // Currency breakdown using live rates & active FX config
  let plnTotal = 0;
  let eurTotal = 0;
  let usdTotal = 0;
  let gbpTotal = 0;

  transactions.forEach((t) => {
    if (t.type === 'bond') {
      plnTotal += t.quantity * 100;
    } else if (t.type === 'etf') {
      const valPLN = calculateETFValues(t, rates, fxConfig).currentValuePLN;
      if (t.currency === 'GBP') gbpTotal += valPLN;
      else if (t.currency === 'EUR') eurTotal += valPLN;
      else if (t.currency === 'USD') usdTotal += valPLN;
      else plnTotal += valPLN;
    } else if (t.type === 'gold') {
      const price = t.etfDetails?.currentPrice ?? t.purchasePrice;
      const exRate = safeNum(rates[t.currency], 1.0) || 1.0;
      const fxPct = t.currency !== 'PLN' ? safeNum(fxConfig?.fxFeePercent, 0) : 0;
      const valPLN = t.quantity * price * exRate * (1 - fxPct / 100);
      if (t.currency === 'GBP') gbpTotal += valPLN;
      else if (t.currency === 'EUR') eurTotal += valPLN;
      else if (t.currency === 'USD') usdTotal += valPLN;
      else plnTotal += valPLN;
    }
  });

  const totalCurrencies = plnTotal + eurTotal + usdTotal + gbpTotal || 1;
  const plnShare = (plnTotal / totalCurrencies) * 100;
  const eurShare = (eurTotal / totalCurrencies) * 100;
  const usdShare = (usdTotal / totalCurrencies) * 100;
  const gbpShare = (gbpTotal / totalCurrencies) * 100;

  // SVG Donut calculation
  const r = 40;
  const circumference = 2 * Math.PI * r;
  const bondsDash = (bondsShare / 100) * circumference;
  const etfDash = (etfShare / 100) * circumference;

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-slate-800 flex items-center justify-center text-emerald-400">
          <PieChart className="w-5 h-5" />
        </div>
        <div>
          <h1 className="text-xl font-bold text-white tracking-tight">
            Alokacja Portfela i Dywersyfikacja
          </h1>
          <p className="text-xs text-slate-400">
            Struktura podziału na aktywa bezpieczne (obligacje) oraz filar wzrostowy (ETF)
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Chart 1: ETF vs Bonds Donut */}
        <ExplainedTile
          title="Podział Klas Aktywów"
          purpose="Obrazuje proporcję między częścią bezpieczną (obligacje skarbowe) a wzrostową (ETF)."
          formula="Udział % klasy = (Bieżąca wartość brutto klasy / Całkowita wartość portfela) × 100%."
        >
          <div className="h-full p-5 rounded-2xl bg-slate-900 border border-slate-800 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-white flex items-center gap-2">
                <Shield className="w-4 h-4 text-emerald-400" />
                Podział Klas Aktywów
              </h2>
              <span className="text-xs text-slate-400 font-mono">
                Wycena: {formatPLN(summary.currentValueGrossPLN, false)}
              </span>
            </div>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-6 py-3">
              {/* SVG Donut */}
              <div className="relative w-44 h-44 flex items-center justify-center">
                <svg className="w-full h-full transform -rotate-90" viewBox="0 0 100 100">
                  <circle
                    cx="50"
                    cy="50"
                    r={r}
                    fill="transparent"
                    stroke="#1e293b"
                    strokeWidth="14"
                  />
                  <circle
                    cx="50"
                    cy="50"
                    r={r}
                    fill="transparent"
                    stroke="#10b981"
                    strokeWidth="14"
                    strokeDasharray={`${bondsDash} ${circumference}`}
                    strokeDashoffset="0"
                    strokeLinecap="round"
                  />
                  <circle
                    cx="50"
                    cy="50"
                    r={r}
                    fill="transparent"
                    stroke="#06b6d4"
                    strokeWidth="14"
                    strokeDasharray={`${etfDash} ${circumference}`}
                    strokeDashoffset={-bondsDash}
                    strokeLinecap="round"
                  />
                </svg>

                <div className="absolute text-center">
                  <span className="text-xs text-slate-400 uppercase font-mono">Obligacje</span>
                  <div className="text-xl font-bold font-mono text-emerald-400">
                    {safeFixed(bondsShare, 0)}%
                  </div>
                </div>
              </div>

              <div className="space-y-3 font-mono text-xs w-full sm:w-auto">
                <div className="p-2.5 rounded-lg bg-slate-950/60 border border-slate-800/80 flex items-center justify-between gap-4">
                  <div className="flex items-center gap-2">
                    <span className="w-3 h-3 rounded-xs bg-emerald-400" />
                    <span className="font-sans text-slate-200">Obligacje Skarbowe:</span>
                  </div>
                  <div className="text-right">
                    <strong className="text-emerald-400 font-bold">{safeFixed(bondsShare, 1)}%</strong>
                    <div className="text-[10px] text-slate-400">{formatPLN(summary.bondsValueGrossPLN, false)}</div>
                  </div>
                </div>

                <div className="p-2.5 rounded-lg bg-slate-950/60 border border-slate-800/80 flex items-center justify-between gap-4">
                  <div className="flex items-center gap-2">
                    <span className="w-3 h-3 rounded-xs bg-cyan-400" />
                    <span className="font-sans text-slate-200">Fundusze ETF:</span>
                  </div>
                  <div className="text-right">
                    <strong className="text-cyan-400 font-bold">{safeFixed(etfShare, 1)}%</strong>
                    <div className="text-[10px] text-slate-400">{formatPLN(summary.etfValueGrossPLN, false)}</div>
                  </div>
                </div>
              </div>
            </div>

            <div className="p-3 rounded-xl bg-slate-950/50 border border-slate-800 text-xs text-slate-300 flex items-start gap-2">
              <CheckCircle className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <p className="leading-relaxed">
                <strong className="text-white">Klasyczny portfel zrównoważony:</strong> ~60-70% w obligacjach chroni przed bessą i inflacją, a ~30-40% w akcjach ETF dostarcza paliwa do wzrostu realnej siły nabywczej.
              </p>
            </div>
          </div>
        </ExplainedTile>

        {/* Chart 2: Currency Allocation */}
        <ExplainedTile
          title="Ekspozycja Walutowa Portfela"
          purpose="Pokazuje w jakich walutach pracują Twoje aktywa i jak rozłożone jest ryzyko kursowe."
          formula="Przeliczenie bieżącej wyceny w PLN według aktualnych kursów walut oraz ustawionej prowizji FX XTB."
        >
          <div className="h-full p-5 rounded-2xl bg-slate-900 border border-slate-800 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-white flex items-center gap-2">
                <Globe className="w-4 h-4 text-cyan-400" />
                Ekspozycja Walutowa
              </h2>
              <span className="text-xs text-slate-400 font-mono">PLN / EUR / USD / GBP</span>
            </div>

            <div className="space-y-4 pt-2">
              <div className="space-y-2">
                <div className="flex justify-between text-xs font-mono">
                  <span className="flex items-center gap-1.5 text-slate-200">
                    <span className="w-2.5 h-2.5 rounded-xs bg-emerald-400" />
                    PLN (Polski Złoty - Obligacje & Krajowe ETF):
                  </span>
                  <strong className="text-emerald-400">{safeFixed(plnShare, 1)}% ({formatPLN(plnTotal, false)})</strong>
                </div>
                <div className="h-2 w-full bg-slate-800 rounded-full overflow-hidden">
                  <div className="h-full bg-emerald-400 rounded-full" style={{ width: `${safeNum(plnShare, 0)}%` }} />
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex justify-between text-xs font-mono">
                  <span className="flex items-center gap-1.5 text-slate-200">
                    <span className="w-2.5 h-2.5 rounded-xs bg-cyan-400" />
                    EUR (Strefa Euro - np. VWCE, MSCI World):
                  </span>
                  <strong className="text-cyan-400">{safeFixed(eurShare, 1)}% ({formatPLN(eurTotal, false)})</strong>
                </div>
                <div className="h-2 w-full bg-slate-800 rounded-full overflow-hidden">
                  <div className="h-full bg-cyan-400 rounded-full" style={{ width: `${safeNum(eurShare, 0)}%` }} />
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex justify-between text-xs font-mono">
                  <span className="flex items-center gap-1.5 text-slate-200">
                    <span className="w-2.5 h-2.5 rounded-xs bg-indigo-400" />
                    USD (Dolar Amerykański - np. EIMI, CSPX):
                  </span>
                  <strong className="text-indigo-400">{safeFixed(usdShare, 1)}% ({formatPLN(usdTotal, false)})</strong>
                </div>
                <div className="h-2 w-full bg-slate-800 rounded-full overflow-hidden">
                  <div className="h-full bg-indigo-400 rounded-full" style={{ width: `${safeNum(usdShare, 0)}%` }} />
                </div>
              </div>

              {gbpTotal > 0 && (
                <div className="space-y-2">
                  <div className="flex justify-between text-xs font-mono">
                    <span className="flex items-center gap-1.5 text-slate-200">
                      <span className="w-2.5 h-2.5 rounded-xs bg-amber-400" />
                      GBP (Funt Brytyjski - np. SWDA.UK na LSE):
                    </span>
                    <strong className="text-amber-400">{safeFixed(gbpShare, 1)}% ({formatPLN(gbpTotal, false)})</strong>
                  </div>
                  <div className="h-2 w-full bg-slate-800 rounded-full overflow-hidden">
                    <div className="h-full bg-amber-400 rounded-full" style={{ width: `${safeNum(gbpShare, 0)}%` }} />
                  </div>
                </div>
              )}
            </div>

            <div className="p-3 rounded-xl bg-slate-950/50 border border-slate-800 text-xs text-slate-300 flex items-start gap-2">
              <CheckCircle className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
              <p className="leading-relaxed">
                <strong className="text-white">Dywersyfikacja geopolityczna:</strong> Część walutowa w EUR, USD i GBP chroni przed osłabieniem złotego, a obligacje w PLN gwarantują pokrycie kosztów życia w kraju.
              </p>
            </div>
          </div>
        </ExplainedTile>
      </div>
    </div>
  );
};

