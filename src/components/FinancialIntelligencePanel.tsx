import { useMemo, type CSSProperties } from "react";
import { analyzeFinancialTrend, type DailyFinancePoint } from "../lib/financial-intelligence";
import { formatMoney, type CurrencyCode } from "../lib/money";

type Props = { points: DailyFinancePoint[]; currency: CurrencyCode };

function metric(value: number | null, suffix = "%") {
  return value === null ? "—" : `${value.toFixed(1)}${suffix}`;
}

export function FinancialIntelligencePanel({ points, currency }: Props) {
  const analysis = useMemo(() => analyzeFinancialTrend(points), [points]);
  return (
    <section className="intelligence-panel panel-card" aria-labelledby="intelligence-title">
      <div className="panel-head">
        <div>
          <div className="eyebrow">FINANCIAL INTELLIGENCE / ADAPTED ANALYTICS</div>
          <h3 id="intelligence-title">Financial health engine</h3>
        </div>
        <span className="intelligence-status">BETA · {currency}</span>
      </div>
      {!analysis.hasData ? (
        <div className="trend-empty">Belum ada data pemasukan atau pengeluaran untuk dianalisis.</div>
      ) : (
        <>
          <div className="intelligence-score">
            <div className="score-ring" style={{ "--score": `${analysis.healthScore ?? 0}%` } as CSSProperties}>
              <strong>{analysis.healthScore ?? "—"}</strong><span>HEALTH INDEX</span>
            </div>
            <div className="score-explainer">
              <strong>Financial signal overview</strong>
              <p>Skor eksperimental berbasis tabungan bersih, tekanan pengeluaran, stabilitas biaya, dan momentum arus kas. Bukan penilaian kredit atau rekomendasi investasi.</p>
              <small>{analysis.observedDays} hari kalender · {currency} · data ledger tercatat</small>
            </div>
          </div>
          <div className="intelligence-metrics">
            <div><span>SAVINGS RATE</span><strong>{metric(analysis.savingsRatePct)}</strong></div>
            <div><span>EXPENSE PRESSURE</span><strong>{metric(analysis.expensePressurePct)}</strong></div>
            <div><span>EXPENSE VOLATILITY</span><strong>{metric(analysis.expenseVolatilityPct)}</strong></div>
            <div><span>NET MOMENTUM</span><strong>{metric(analysis.netMomentumPct)}</strong></div>
          </div>
          <div className="intelligence-forecast">
            <div><span>30-DAY NET RUN-RATE · SIMPLE PROJECTION</span><strong>{analysis.projected30DayNetMinor === null ? "—" : formatMoney(analysis.projected30DayNetMinor, currency)}</strong></div>
            <small>Ekstrapolasi rata-rata net harian dari jendela yang dipilih; bukan prediksi AI dan tidak memperhitungkan transaksi mendatang.</small>
          </div>
        </>
      )}
      <p className="intelligence-disclaimer">Model analitik transparan tahap awal. Nilai dihitung per mata uang tanpa menggabungkan atau mengonversi IDR, JPY, dan USD.</p>
    </section>
  );
}
