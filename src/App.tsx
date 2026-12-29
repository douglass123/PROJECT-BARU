import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { isSupabaseConfigured, supabase } from "./lib/supabase";
import { formatMoney, parseMoney, type CurrencyCode } from "./lib/money";

type Wallet = {
  id: string;
  name: string;
  currency: CurrencyCode;
  opening_balance_minor: number | string;
  archived_at: string | null;
};
type LedgerEntry = { wallet_id: string; signed_amount_minor: number | string };
type Transaction = {
  id: string;
  kind: "income" | "expense" | "transfer";
  amount_minor: number | string;
  currency: CurrencyCode;
  description: string | null;
  occurred_at: string;
};

const currencies: CurrencyCode[] = ["IDR", "JPY", "USD"];

function friendlyError(message: string) {
  if (/invalid login credentials/i.test(message)) return "Email atau password tidak sesuai.";
  if (/email not confirmed/i.test(message)) return "Silakan verifikasi email terlebih dahulu.";
  if (/user already registered/i.test(message)) return "Email sudah terdaftar. Silakan masuk.";
  if (/password should be at least/i.test(message)) return "Password terlalu pendek.";
  return message;
}

function AuthPanel() {
  const [mode, setMode] = useState<"login" | "signup" | "reset">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!supabase) return;
    setBusy(true);
    setMessage("");
    try {
      if (mode === "signup") {
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: { data: { display_name: displayName.trim() } },
        });
        if (error) throw error;
        setMessage(data.session
          ? "Akun berhasil dibuat. Workspace sedang disiapkan."
          : "Akun dibuat. Periksa email untuk verifikasi sebelum masuk.");
        if (data.session) setMode("login");
      } else if (mode === "reset") {
        const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
          redirectTo: window.location.origin,
        });
        if (error) throw error;
        setMessage("Jika alamat terdaftar, instruksi pemulihan akan dikirim melalui email.");
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (error) throw error;
      }
    } catch (error) {
      setMessage(friendlyError(error instanceof Error ? error.message : "Terjadi kesalahan."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth-layout">
      <section className="auth-aside">
        <a className="brand" href="/"><span className="brand-mark">UK</span><span>UANG KAS</span></a>
        <div className="auth-manifesto"><div className="eyebrow light">PERSONAL FINANCE OS</div><h1>Make every<br/>rupiah <em>count.</em></h1><p>Keuangan yang lebih jernih dimulai dari catatan yang akurat, privat, dan bisa diaudit.</p><div className="auth-stamp">IDR / JPY / USD<br/>PRIVATE BY DESIGN</div></div>
      </section>
      <section className="auth-main">
        <div className="auth-card">
          <div className="eyebrow">SECURE ACCOUNT ACCESS</div>
          <h2>{mode === "signup" ? "Create workspace." : mode === "reset" ? "Recover access." : "Welcome back."}</h2>
          <p className="auth-description">{mode === "signup" ? "Buat akun pribadi untuk mulai mengelola keuangan." : mode === "reset" ? "Kami akan mengirim tautan pemulihan ke email Anda." : "Masuk untuk melihat posisi keuangan Anda."}</p>
          <form onSubmit={submit} className="auth-form">
            {mode === "signup" && <label>Nama tampilan<input autoComplete="name" value={displayName} onChange={e=>setDisplayName(e.target.value)} required maxLength={80} placeholder="Nama Anda"/></label>}
            <label>Email<input type="email" autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)} required placeholder="nama@email.com"/></label>
            {mode !== "reset" && <label>Password<input type="password" autoComplete={mode === "signup" ? "new-password" : "current-password"} value={password} onChange={e=>setPassword(e.target.value)} required minLength={8} placeholder="Minimal 8 karakter"/></label>}
            <button className="primary-button" disabled={busy}>{busy ? "Memproses..." : mode === "signup" ? "Buat akun" : mode === "reset" ? "Kirim tautan pemulihan" : "Masuk ke workspace"}</button>
          </form>
          {message && <div className="form-message" role="status">{message}</div>}
          <div className="auth-links">
            {mode === "login" && <><button onClick={()=>{setMode("reset");setMessage("");}}>Lupa password?</button><button onClick={()=>{setMode("signup");setMessage("");}}>Buat akun baru</button></>}
            {mode !== "login" && <button onClick={()=>{setMode("login");setMessage("");}}>Kembali ke masuk</button>}
          </div>
          <div className="security-note"><span className="status-dot"/> Sesi dikelola oleh Supabase Auth · Data dilindungi RLS</div>
        </div>
      </section>
    </main>
  );
}

function FinanceWorkspace({ session }: { session: Session }) {
  const user = session.user;
  const [wallets, setWallets] = useState<Wallet[]>([]);
  const [ledger, setLedger] = useState<LedgerEntry[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState("");
  const [walletName, setWalletName] = useState("");
  const [walletCurrency, setWalletCurrency] = useState<CurrencyCode>("IDR");
  const [kind, setKind] = useState<"income" | "expense" | "transfer">("expense");
  const [amount, setAmount] = useState("");
  const [currency, setCurrency] = useState<CurrencyCode>("IDR");
  const [sourceId, setSourceId] = useState("");
  const [destinationId, setDestinationId] = useState("");
  const [description, setDescription] = useState("");
  const [busy, setBusy] = useState(false);

  const loadData = useCallback(async () => {
    if (!supabase) return;
    setLoading(true);
    const [walletResult, ledgerResult, transactionResult] = await Promise.all([
      supabase.from("wallets").select("id,name,currency,opening_balance_minor,archived_at").order("created_at", { ascending: false }),
      supabase.from("ledger_entries").select("wallet_id,signed_amount_minor"),
      supabase.from("financial_transactions").select("id,kind,amount_minor,currency,description,occurred_at").order("occurred_at", { ascending: false }).limit(8),
    ]);
    const error = walletResult.error ?? ledgerResult.error ?? transactionResult.error;
    if (error) setNotice(friendlyError(error.message));
    else {
      setWallets((walletResult.data ?? []) as Wallet[]);
      setLedger((ledgerResult.data ?? []) as LedgerEntry[]);
      setTransactions((transactionResult.data ?? []) as Transaction[]);
    }
    setLoading(false);
  }, []);

  useEffect(() => { void loadData(); }, [loadData]);

  const balances = useMemo(() => {
    const totals = new Map<string, bigint>();
    for (const entry of ledger) {
      totals.set(entry.wallet_id, (totals.get(entry.wallet_id) ?? 0n) + BigInt(entry.signed_amount_minor));
    }
    return new Map(wallets.map(wallet => [wallet.id, BigInt(wallet.opening_balance_minor) + (totals.get(wallet.id) ?? 0n)]));
  }, [wallets, ledger]);

  async function createWallet(event: FormEvent) {
    event.preventDefault();
    if (!supabase) return;
    setBusy(true); setNotice("");
    const { error } = await supabase.from("wallets").insert({
      user_id: user.id, name: walletName.trim(), currency: walletCurrency, opening_balance_minor: 0,
    });
    if (error) setNotice(friendlyError(error.message));
    else { setWalletName(""); setNotice("Wallet berhasil dibuat dengan saldo awal nol."); await loadData(); }
    setBusy(false);
  }

  async function postTransaction(event: FormEvent) {
    event.preventDefault();
    if (!supabase) return;
    setBusy(true); setNotice("");
    try {
      const amountMinor = parseMoney(amount, currency);
      const source = kind === "income" ? null : sourceId;
      const destination = kind === "expense" ? null : destinationId;
      if (kind !== "income" && !source) throw new Error("Pilih wallet sumber.");
      if (kind !== "expense" && !destination) throw new Error("Pilih wallet tujuan.");
      const { error } = await supabase.rpc("post_financial_transaction", {
        p_kind: kind,
        p_amount_minor: amountMinor.toString(),
        p_currency: currency,
        p_source_wallet_id: source,
        p_destination_wallet_id: destination,
        p_category_id: null,
        p_description: description.trim() || null,
        p_occurred_at: new Date().toISOString(),
        p_idempotency_key: crypto.randomUUID(),
      });
      if (error) throw error;
      setAmount(""); setDescription(""); setNotice("Transaksi tersimpan dan ledger berhasil diperbarui secara atomik.");
      await loadData();
    } catch (error) {
      setNotice(friendlyError(error instanceof Error ? error.message : "Transaksi gagal disimpan."));
    } finally { setBusy(false); }
  }

  const activeWallets = wallets.filter(w => !w.archived_at);
  const eligible = activeWallets.filter(w => w.currency === currency);
  const totalByCurrency = currencies.map(code => ({
    code,
    total: activeWallets.filter(w=>w.currency===code).reduce((sum,w)=>sum+(balances.get(w.id)??0n),0n),
  }));
  const income = transactions.filter(t=>t.kind==="income").reduce((sum,t)=>sum+BigInt(t.amount_minor),0n);
  const expense = transactions.filter(t=>t.kind==="expense").reduce((sum,t)=>sum+BigInt(t.amount_minor),0n);

  return (
    <main className="app-shell">
      <aside className="sidebar">
        <a className="brand" href="/"><span className="brand-mark">UK</span><span>UANG KAS</span></a>
        <div className="workspace-label">PERSONAL FINANCE OS</div>
        <nav aria-label="Main navigation">
          <a className="nav-item active" href="#overview">◫ <span>Overview</span></a>
          <a className="nav-item" href="#wallets">▣ <span>Wallets</span></a>
          <a className="nav-item" href="#transactions">↕ <span>Transactions</span></a>
        </nav>
        <div className="sidebar-bottom"><span className="status-dot"/> Secure finance workspace</div>
      </aside>
      <section className="main-panel" id="overview">
        <header className="topbar"><div><div className="eyebrow">PERSONAL WORKSPACE / LIVE DATA</div><h1>Overview<span className="period">.</span></h1></div><div className="profile-chip"><span className="avatar">{(user.user_metadata?.display_name as string | undefined)?.slice(0,2).toUpperCase() || user.email?.slice(0,2).toUpperCase()}</span><span>{user.email}</span><button className="text-button" onClick={()=>void supabase?.auth.signOut()}>Keluar</button></div></header>
        {notice && <div className="notice" role="status">{notice}</div>}
        <section className="hero-balance"><div className="eyebrow light">FINANCIAL POSITION · BY CURRENCY</div><div className="multi-balance">{totalByCurrency.map(item=><div key={item.code}><span>{item.code}</span><strong>{formatMoney(item.total,item.code)}</strong></div>)}</div><div className="balance-foot"><span className="balance-dot"/> {activeWallets.length} wallet aktif · {loading ? "Memuat..." : "Data tersinkron dari database"}</div><div className="hero-index">01 / VERIFIED LEDGER</div></section>
        <div className="section-heading"><div><div className="eyebrow">RECENT ACTIVITY</div><h2>Financial snapshot</h2></div><span className="date-tag">LAST 8 RECORDS</span></div>
        <section className="metric-grid"><article className="metric-card"><div className="metric-label">INCOME · MIXED CURRENCY</div><div className="metric-value">{transactions.filter(t=>t.kind==="income").length} <small>RECORDS</small></div><div className="metric-note">Aggregate nominal: {income.toString()} minor units (not FX converted)</div></article><article className="metric-card"><div className="metric-label">EXPENSE · MIXED CURRENCY</div><div className="metric-value">{transactions.filter(t=>t.kind==="expense").length} <small>RECORDS</small></div><div className="metric-note">Aggregate nominal: {expense.toString()} minor units (not FX converted)</div></article><article className="metric-card"><div className="metric-label">WALLETS</div><div className="metric-value">{activeWallets.length} <small>ACTIVE</small></div><div className="metric-note">Balances stay separated by currency</div></article></section>
        <section className="lower-grid" id="wallets">
          <article className="panel-card"><div className="panel-head"><div><div className="eyebrow">ACCOUNTS</div><h3>Your wallets</h3></div><span className="subtle">{activeWallets.length} ACTIVE</span></div>
            <form className="inline-form" onSubmit={createWallet}><input value={walletName} onChange={e=>setWalletName(e.target.value)} required maxLength={80} placeholder="Nama wallet"/><select value={walletCurrency} onChange={e=>setWalletCurrency(e.target.value as CurrencyCode)}>{currencies.map(c=><option key={c}>{c}</option>)}</select><button className="small-button" disabled={busy}>+ Add</button></form>
            <div className="wallet-list">{activeWallets.map(w=><div className="wallet-row" key={w.id}><div><strong>{w.name}</strong><small>{w.currency} · Opening balance zero</small></div><b>{formatMoney(balances.get(w.id)??0n,w.currency)}</b></div>)}{!activeWallets.length && <p className="muted-copy">Belum ada wallet. Buat wallet pertama untuk mulai mencatat.</p>}</div>
          </article>
          <article className="panel-card" id="transactions"><div className="eyebrow">POSTED THROUGH ATOMIC RPC</div><h3>New transaction</h3>
            <form className="transaction-form" onSubmit={postTransaction}>
              <label>Jenis<select value={kind} onChange={e=>setKind(e.target.value as typeof kind)}><option value="expense">Pengeluaran</option><option value="income">Pemasukan</option><option value="transfer">Transfer</option></select></label>
              <div className="form-pair"><label>Nominal<input inputMode="decimal" value={amount} onChange={e=>setAmount(e.target.value)} placeholder={currency==="USD"?"0.00":"0"} required/></label><label>Mata uang<select value={currency} onChange={e=>{setCurrency(e.target.value as CurrencyCode);setSourceId("");setDestinationId("");}}>{currencies.map(c=><option key={c}>{c}</option>)}</select></label></div>
              {kind !== "income" && <label>Wallet sumber<select value={sourceId} onChange={e=>setSourceId(e.target.value)} required><option value="">Pilih wallet</option>{eligible.map(w=><option key={w.id} value={w.id}>{w.name}</option>)}</select></label>}
              {kind !== "expense" && <label>Wallet tujuan<select value={destinationId} onChange={e=>setDestinationId(e.target.value)} required><option value="">Pilih wallet</option>{eligible.filter(w=>kind!=="transfer"||w.id!==sourceId).map(w=><option key={w.id} value={w.id}>{w.name}</option>)}</select></label>}
              <label>Catatan<input value={description} onChange={e=>setDescription(e.target.value)} maxLength={500} placeholder="Opsional"/></label>
              <button className="primary-button" disabled={busy || !eligible.length}>{busy ? "Menyimpan..." : "Simpan transaksi"}</button>
              {!eligible.length && <p className="muted-copy">Buat wallet dengan mata uang {currency} terlebih dahulu.</p>}
            </form>
          </article>
        </section>
        <article className="panel-card activity-panel"><div className="panel-head"><div><div className="eyebrow">AUDIT TRAIL</div><h3>Recent transactions</h3></div><span className="subtle">{transactions.length} RECORDS</span></div><div className="transaction-list">{transactions.map(t=><div className="transaction-row" key={t.id}><div><strong>{t.description || (t.kind==="income"?"Pemasukan":t.kind==="expense"?"Pengeluaran":"Transfer")}</strong><small>{new Date(t.occurred_at).toLocaleString("id-ID")} · {t.kind}</small></div><b className={t.kind==="expense"?"negative":t.kind==="income"?"positive":""}>{t.kind==="expense"?"−":t.kind==="income"?"+":"↔"} {formatMoney(BigInt(t.amount_minor),t.currency)}</b></div>)}{!transactions.length && <p className="muted-copy">Belum ada transaksi tercatat.</p>}</div></article>
        <footer>UANG KAS <span>·</span> PRIVATE BY DESIGN <span>·</span> FINANCE CORE 0.2</footer>
      </section>
    </main>
  );
}

function PasswordUpdatePanel({ onComplete }: { onComplete: () => void }) {
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!supabase) return;
    setBusy(true); setMessage("");
    const { error } = await supabase.auth.updateUser({ password });
    if (error) setMessage(friendlyError(error.message));
    else { setMessage("Password berhasil diperbarui."); onComplete(); }
    setBusy(false);
  }
  return <main className="setup-screen"><section className="auth-card"><div className="eyebrow">ACCOUNT RECOVERY</div><h2>Set a new password.</h2><p className="auth-description">Gunakan password baru minimal 8 karakter.</p><form className="auth-form" onSubmit={submit}><label>Password baru<input type="password" minLength={8} autoComplete="new-password" value={password} onChange={e=>setPassword(e.target.value)} required/></label><button className="primary-button" disabled={busy}>{busy?"Menyimpan...":"Perbarui password"}</button></form>{message&&<div className="form-message" role="status">{message}</div>}</section></main>;
}

function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [checking, setChecking] = useState(true);
  const [recoveryMode, setRecoveryMode] = useState(false);

  useEffect(() => {
    if (!supabase) { setChecking(false); return; }
    void supabase.auth.getSession().then(({data})=>{setSession(data.session);setChecking(false);});
    const {data:{subscription}} = supabase.auth.onAuthStateChange((event,nextSession)=>{
      setSession(nextSession);
      if (event === "PASSWORD_RECOVERY") setRecoveryMode(true);
    });
    return ()=>subscription.unsubscribe();
  }, []);

  if (!isSupabaseConfigured) return <div className="setup-screen"><div className="setup-card"><span className="brand-mark">UK</span><div className="eyebrow">CONFIGURATION REQUIRED</div><h1>Connect your<br/>finance workspace.</h1><p>Tambahkan VITE_SUPABASE_URL dan VITE_SUPABASE_PUBLISHABLE_KEY ke file .env.local. Jangan gunakan service-role key di browser.</p></div></div>;
  if (checking) return <div className="setup-screen"><div className="setup-card"><span className="brand-mark">UK</span><p>Memeriksa sesi aman...</p></div></div>;
  if (session && recoveryMode) return <PasswordUpdatePanel onComplete={()=>setRecoveryMode(false)}/>;
  return session ? <FinanceWorkspace session={session}/> : <AuthPanel/>;
}

export default App;
