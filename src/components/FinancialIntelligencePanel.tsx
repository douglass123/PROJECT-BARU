import { useMemo, type CSSProperties } from "react";
import { analyzeFinancialTrend, detectExpenseAnomalies, type DailyFinancePoint } from "../lib/financial-intelligence";
import { formatMoney, type CurrencyCode } from "../lib/money";

type Props = { points: DailyFinancePoint[]; currency: CurrencyCode };

function metric(value: number | null, suffix = "%") {
  return value === null ? "—" : `${value.toFixed(1)}${suffix}`;
}

export function FinancialIntelligencePanel({ points, currency }: Props) {
  const analysis = useMemo(() => analyzeFinancialTrend(points), [points]);
  const anomalies = useMemo(() => detectExpenseAnomalies(points), [points]);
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
          <div className="anomaly-section">
            <div className="anomaly-heading"><span>ANOMALY SCANNER / EXPENSE SIGNALS</span><strong>{anomalies.length} DETECTED</strong></div>
            {anomalies.length === 0 ? (
              <p className="anomaly-empty">Tidak ada lonjakan pengeluaran yang melewati ambang deteksi pada jendela ini.</p>
            ) : (
              <ul className="anomaly-list">
                {anomalies.map(item => (
                  <li key={item.day}>
                    <span><strong>{item.day}</strong><small>{item.baselineDays}-day median baseline · {item.multipleOfMedian.toFixed(1)}× normal</small></span>
                    <b>{formatMoney(item.amountMinor, currency)}</b>
                  </li>
                ))}
              </ul>
            )}
            <small className="anomaly-note">Butuh 7 hari baseline non-zero. Ambang berbasis median dan median absolute deviation; sinyal perlu diperiksa, bukan bukti transaksi salah.</small>
          </div>
        </>
      )}
      <p className="intelligence-disclaimer">Model analitik transparan tahap awal. Nilai dihitung per mata uang tanpa menggabungkan atau mengonversi IDR, JPY, dan USD.</p>
    </section>
  );
}
