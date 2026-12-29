import { isSupabaseConfigured } from "./lib/supabase";
import { formatMoney } from "./lib/money";

const zero = formatMoney(0n, "IDR");

function App() {
  return (
    <main className="app-shell">
      <aside className="sidebar">
        <a className="brand" href="/" aria-label="UANG KAS home"><span className="brand-mark">UK</span><span>UANG KAS</span></a>
        <div className="workspace-label">PERSONAL FINANCE OS</div>
        <nav aria-label="Main navigation">
          <a className="nav-item active" href="#overview">◫ <span>Overview</span></a>
          <a className="nav-item" href="#wallets">▣ <span>Wallets</span></a>
          <a className="nav-item" href="#transactions">↕ <span>Transactions</span></a>
          <a className="nav-item" href="#budgets">▤ <span>Budgets</span></a>
          <a className="nav-item" href="#savings">◎ <span>Savings goals</span></a>
        </nav>
        <div className="sidebar-bottom"><span className="status-dot" /> Secure finance workspace</div>
      </aside>

      <section className="main-panel" id="overview">
        <header className="topbar">
          <div><div className="eyebrow">MONDAY / PERSONAL WORKSPACE</div><h1>Overview<span className="period">.</span></h1></div>
          <div className="profile-chip"><span className="avatar">UK</span><span>Local preview</span></div>
        </header>

        {!isSupabaseConfigured && (
          <div className="notice" role="status">
            <strong>Preview environment</strong>
            <span>Supabase is not connected. Data entry and persistence are intentionally disabled until the backend is configured.</span>
          </div>
        )}

        <section className="hero-balance" aria-label="Total balance">
          <div className="eyebrow light">TOTAL BALANCE · IDR</div>
          <div className="balance">{zero}</div>
          <div className="balance-foot"><span className="balance-dot" /> No accounts connected yet</div>
          <div className="hero-index">01 / FINANCIAL POSITION</div>
        </section>

        <div className="section-heading"><div><div className="eyebrow">YOUR MONEY, CLEARLY</div><h2>Financial snapshot</h2></div><span className="date-tag">ALL TIME</span></div>
        <section className="metric-grid">
          <article className="metric-card"><div className="metric-label">INCOME</div><div className="metric-value">{zero}</div><div className="metric-note">No records yet</div></article>
          <article className="metric-card"><div className="metric-label">EXPENSES</div><div className="metric-value">{zero}</div><div className="metric-note">No records yet</div></article>
          <article className="metric-card"><div className="metric-label">SAVINGS GOALS</div><div className="metric-value">0 <small>ACTIVE</small></div><div className="metric-note">Start with a clear target</div></article>
        </section>

        <section className="lower-grid">
          <article className="panel-card"><div className="panel-head"><div><div className="eyebrow">ACTIVITY</div><h3>Recent transactions</h3></div><span className="subtle">LATEST</span></div><div className="empty-state"><span className="empty-icon">↕</span><strong>Nothing to report. Yet.</strong><p>Your transactions will appear here after a wallet is connected.</p></div></article>
          <article className="panel-card insight-card"><div className="eyebrow">FINANCIAL COMPASS</div><h3>Build clarity<br/>before complexity.</h3><p>Your dashboard starts at zero. Connect a secure database to begin tracking money with an auditable ledger.</p><span className="compass-mark">UK<span>↗</span></span></article>
        </section>
        <footer>UANG KAS <span>·</span> PRIVATE BY DESIGN <span>·</span> MVP FOUNDATION 0.1</footer>
      </section>
    </main>
  );
}

export default App;
