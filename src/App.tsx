import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { isSupabaseConfigured, supabase } from "./lib/supabase";
import { formatMoney, parseMoney, type CurrencyCode } from "./lib/money";
import { toCsv } from "./lib/csv";
import { splitAllocation } from "./lib/allocation";
import { FinancialIntelligencePanel } from "./components/FinancialIntelligencePanel";
import { budgetUsagePercent, localDateInputValue, localDayEndIso, localDayStartIso, periodEndDate, summarizeCashflow } from "./lib/finance";
import { analyzeBudgetPlanning, analyzeGoalPace } from "./lib/planning-intelligence";

type Wallet = { id: string; name: string; currency: CurrencyCode; opening_balance_minor: number | string; archived_at: string | null };
type LedgerEntry = { wallet_id: string; signed_amount_minor: number | string };
type Transaction = { id: string; kind: "income" | "expense" | "transfer" | "reversal"; amount_minor: number | string; currency: CurrencyCode; description: string | null; category_id: string | null; occurred_at: string; reversal_of_transaction_id: string | null };
type Category = { id: string; name: string; kind: "income" | "expense"; is_system: boolean; user_id: string | null };
type Budget = { id: string; name: string; category_id: string | null; amount_minor: number | string; currency: CurrencyCode; period: "weekly" | "monthly" | "yearly"; starts_on: string; ends_on: string | null };
type Goal = { id: string; name: string; target_amount_minor: number | string; currency: CurrencyCode; target_date: string | null };
type BudgetSpend = { budget_id: string; spent_minor: number | string };
type GoalBalance = { goal_id: string; saved_minor: number | string };
type GoalAllocationEntry = { wallet_id: string; signed_amount_minor: number | string };
type ReceiptDocument = { id: string; storage_path: string; original_filename: string; content_type: string; file_size_bytes: number; status: string; merchant_name: string | null; receipt_date: string | null; currency: CurrencyCode | null; total_minor: number | string | null; created_at: string };
type CashflowRow = { occurred_on: string; kind: "income" | "expense"; currency: CurrencyCode; amount_minor: number | string; transaction_count: number | string };
const currencies: CurrencyCode[] = ["IDR", "JPY", "USD"];
type TransactionKind = "income" | "expense" | "transfer";

function minorToInput(value: number | string, currency: CurrencyCode) {
  const minor = BigInt(value);
  if (currency !== "USD") return minor.toString();
  return (minor / 100n).toString() + "." + (minor % 100n).toString().padStart(2, "0");
}

function friendlyError(message: string) {
  if (/invalid login credentials/i.test(message)) return "Email atau password tidak sesuai.";
  if (/email not confirmed/i.test(message)) return "Silakan verifikasi email terlebih dahulu.";
  if (/user already registered/i.test(message)) return "Email sudah terdaftar. Silakan masuk.";
  if (/password should be at least/i.test(message)) return "Password terlalu pendek.";
  if (/duplicate key/i.test(message)) return "Nama kategori tersebut sudah digunakan.";
  if (/foreign key constraint/i.test(message)) return "Data masih digunakan oleh transaksi atau anggaran lain.";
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
    event.preventDefault(); if (!supabase) return;
    setBusy(true); setMessage("");
    try {
      if (mode === "signup") {
        const { data, error } = await supabase.auth.signUp({ email: email.trim(), password, options: { data: { display_name: displayName.trim() } } });
        if (error) throw error;
        setMessage(data.session ? "Akun berhasil dibuat." : "Akun dibuat. Periksa email untuk verifikasi.");
        if (data.session) setMode("login");
      } else if (mode === "reset") {
        const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: window.location.origin });
        if (error) throw error;
        setMessage("Jika alamat terdaftar, instruksi pemulihan akan dikirim melalui email.");
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (error) throw error;
      }
    } catch (error) { setMessage(friendlyError(error instanceof Error ? error.message : "Terjadi kesalahan.")); }
    finally { setBusy(false); }
  }
  return <main className="auth-layout">
    <section className="auth-aside"><a className="brand" href="/"><span className="brand-mark">UK</span><span>UANG KAS</span></a><div className="auth-manifesto"><div className="eyebrow light">PERSONAL FINANCE OS</div><h1>Make every<br/>rupiah <em>count.</em></h1><p>Keuangan yang lebih jernih dimulai dari catatan yang akurat, privat, dan bisa diaudit.</p><div className="auth-stamp">IDR / JPY / USD<br/>PRIVATE BY DESIGN</div></div></section>
    <section className="auth-main"><div className="auth-card"><div className="eyebrow">SECURE ACCOUNT ACCESS</div><h2>{mode === "signup" ? "Create workspace." : mode === "reset" ? "Recover access." : "Welcome back."}</h2>
      <p className="auth-description">{mode === "signup" ? "Buat akun pribadi untuk mulai mengelola keuangan." : mode === "reset" ? "Kami akan mengirim tautan pemulihan ke email Anda." : "Masuk untuk melihat posisi keuangan Anda."}</p>
      <form onSubmit={submit} className="auth-form">
        {mode === "signup" && <label>Nama tampilan<input autoComplete="name" value={displayName} onChange={e=>setDisplayName(e.target.value)} required maxLength={80} placeholder="Nama Anda"/></label>}
        <label>Email<input type="email" autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)} required placeholder="nama@email.com"/></label>
        {mode !== "reset" && <label>Password<input type="password" autoComplete={mode === "signup" ? "new-password" : "current-password"} value={password} onChange={e=>setPassword(e.target.value)} required minLength={8} placeholder="Minimal 8 karakter"/></label>}
        <button className="primary-button" disabled={busy}>{busy ? "Memproses..." : mode === "signup" ? "Buat akun" : mode === "reset" ? "Kirim tautan pemulihan" : "Masuk ke workspace"}</button>
      </form>
      {message && <div className="form-message" role="status">{message}</div>}
      <div className="auth-links">{mode === "login" ? <><button onClick={()=>{setMode("reset");setMessage("");}}>Lupa password?</button><button onClick={()=>{setMode("signup");setMessage("");}}>Buat akun baru</button></> : <button onClick={()=>{setMode("login");setMessage("");}}>Kembali ke masuk</button>}</div>
      <div className="security-note"><span className="status-dot"/> Sesi dikelola Supabase Auth · Data dilindungi RLS</div>
    </div></section>
  </main>;
}

function FinanceWorkspace({ session }: { session: Session }) {
  const user = session.user;
  const today = localDateInputValue();
  const monthStart = today.slice(0, 8) + "01";
  const [wallets,setWallets] = useState<Wallet[]>([]);
  const [ledger,setLedger] = useState<LedgerEntry[]>([]);
  const [transactions,setTransactions] = useState<Transaction[]>([]);
  const [reversedTransactionIds,setReversedTransactionIds] = useState<Set<string>>(new Set());
  const [cashflowRows,setCashflowRows] = useState<CashflowRow[]>([]);
  const [analyticsCurrency,setAnalyticsCurrency] = useState<CurrencyCode>("IDR");
  const [categories,setCategories] = useState<Category[]>([]);
  const [budgets,setBudgets] = useState<Budget[]>([]);
  const [goals,setGoals] = useState<Goal[]>([]);
  const [goalBalances,setGoalBalances] = useState<Map<string,bigint>>(new Map());
  const [goalAllocationEntries,setGoalAllocationEntries] = useState<GoalAllocationEntry[]>([]);
  const [receipts,setReceipts] = useState<ReceiptDocument[]>([]);
  const [receiptFile,setReceiptFile] = useState<File|null>(null);
  const [budgetSpend,setBudgetSpend] = useState<Map<string,bigint>>(new Map());
  const [loading,setLoading] = useState(true);
  const [notice,setNotice] = useState("");
  const [busy,setBusy] = useState(false);
  const [activeSection,setActiveSection] = useState("overview");
  const [receiptPreview,setReceiptPreview] = useState<{url:string;type:string;name:string}|null>(null);

  const [walletName,setWalletName] = useState("");
  const [walletCurrency,setWalletCurrency] = useState<CurrencyCode>("IDR");
  const [kind,setKind] = useState<TransactionKind>("expense");
  const [amount,setAmount] = useState("");
  const [currency,setCurrency] = useState<CurrencyCode>("IDR");
  const [sourceId,setSourceId] = useState("");
  const [destinationId,setDestinationId] = useState("");
  const [description,setDescription] = useState("");
  const [transactionCategory,setTransactionCategory] = useState("");

  const [categoryName,setCategoryName] = useState("");
  const [categoryKind,setCategoryKind] = useState<"income"|"expense">("expense");
  const [budgetName,setBudgetName] = useState("");
  const [budgetAmount,setBudgetAmount] = useState("");
  const [budgetCurrency,setBudgetCurrency] = useState<CurrencyCode>("IDR");
  const [budgetCategory,setBudgetCategory] = useState("");
  const [budgetPeriod,setBudgetPeriod] = useState<"weekly"|"monthly"|"yearly">("monthly");
  const [budgetStart,setBudgetStart] = useState(monthStart);
  const [goalName,setGoalName] = useState("");
  const [goalAmount,setGoalAmount] = useState("");
  const [goalCurrency,setGoalCurrency] = useState<CurrencyCode>("IDR");
  const [goalDate,setGoalDate] = useState("");
  const [allocationGoalId,setAllocationGoalId] = useState("");
  const [allocationWalletId,setAllocationWalletId] = useState("");
  const [allocationKind,setAllocationKind] = useState<"contribution"|"release">("contribution");
  const [allocationAmount,setAllocationAmount] = useState("");
  const [editingCategory,setEditingCategory] = useState<string|null>(null);
  const [editCategoryName,setEditCategoryName] = useState("");
  const [editingBudgetId,setEditingBudgetId] = useState<string|null>(null);
  const [editBudgetName,setEditBudgetName] = useState("");
  const [editBudgetAmount,setEditBudgetAmount] = useState("");
  const [editBudgetCategory,setEditBudgetCategory] = useState("");
  const [editBudgetPeriod,setEditBudgetPeriod] = useState<"weekly"|"monthly"|"yearly">("monthly");
  const [editBudgetStart,setEditBudgetStart] = useState("");
  const [editingGoalId,setEditingGoalId] = useState<string|null>(null);
  const [editGoalName,setEditGoalName] = useState("");
  const [editGoalAmount,setEditGoalAmount] = useState("");
  const [editGoalDate,setEditGoalDate] = useState("");

  const [fromDate,setFromDate] = useState(monthStart);
  const [toDate,setToDate] = useState(today);
  const [kindFilter,setKindFilter] = useState("all");
  const [currencyFilter,setCurrencyFilter] = useState("all");

  const loadData = useCallback(async () => {
    if (!supabase) return;
    setLoading(true);
    const [wr,lr,tr,cr,br,gr,sr,cfr,rr,gbr,gar,rc] = await Promise.all([
      supabase.from("wallets").select("id,name,currency,opening_balance_minor,archived_at").order("created_at",{ascending:false}),
      supabase.from("ledger_entries").select("wallet_id,signed_amount_minor"),
      supabase.from("financial_transactions").select("id,kind,amount_minor,currency,description,category_id,occurred_at,reversal_of_transaction_id").gte("occurred_at",localDayStartIso(fromDate)).lte("occurred_at",localDayEndIso(toDate)).order("occurred_at",{ascending:false}).limit(1000),
      supabase.from("categories").select("id,name,kind,is_system,user_id").order("is_system",{ascending:false}).order("name"),
      supabase.from("budgets").select("id,name,category_id,amount_minor,currency,period,starts_on,ends_on").order("starts_on",{ascending:false}),
      supabase.from("savings_goals").select("id,name,target_amount_minor,currency,target_date").order("created_at",{ascending:false}),
      supabase.from("budget_spending_summary").select("budget_id,spent_minor"),
      supabase.from("cashflow_daily_summary").select("occurred_on,kind,currency,amount_minor,transaction_count").gte("occurred_on",fromDate).lte("occurred_on",toDate),
      supabase.from("financial_transactions").select("reversal_of_transaction_id").not("reversal_of_transaction_id","is",null),
      supabase.from("savings_goal_balances").select("goal_id,saved_minor"),
      supabase.from("savings_goal_allocation_entries").select("wallet_id,signed_amount_minor"),
      supabase.from("receipt_documents").select("id,storage_path,original_filename,content_type,file_size_bytes,status,merchant_name,receipt_date,currency,total_minor,created_at").order("created_at",{ascending:false}).limit(20),
    ]);
    const error = wr.error ?? lr.error ?? tr.error ?? cr.error ?? br.error ?? gr.error ?? sr.error ?? cfr.error ?? rr.error ?? gbr.error ?? gar.error ?? rc.error;
    if (error) setNotice(friendlyError(error.message));
    else {
      setWallets((wr.data??[]) as Wallet[]); setLedger((lr.data??[]) as LedgerEntry[]);
      setTransactions((tr.data??[]) as Transaction[]); setCategories((cr.data??[]) as Category[]);
      setBudgets((br.data??[]) as Budget[]); setGoals((gr.data??[]) as Goal[]);
      setBudgetSpend(new Map((sr.data??[]).map((row:BudgetSpend)=>[row.budget_id,BigInt(row.spent_minor)])));
      setCashflowRows((cfr.data??[]) as CashflowRow[]);
      setReversedTransactionIds(new Set((rr.data??[]).map((row:{reversal_of_transaction_id:string|null})=>row.reversal_of_transaction_id).filter((id:string|null):id is string=>Boolean(id))));
      setGoalBalances(new Map((gbr.data??[]).map((row:GoalBalance)=>[row.goal_id,BigInt(row.saved_minor)])));
      setGoalAllocationEntries((gar.data??[]) as GoalAllocationEntry[]);
      setReceipts((rc.data??[]) as ReceiptDocument[]);
    }
    setLoading(false);
  },[fromDate,toDate]);
  useEffect(()=>{void loadData();},[loadData]);

  // Scroll reveals are progressive enhancements: content remains visible if
  // IntersectionObserver is unavailable or the user requests reduced motion.
  useEffect(()=>{
    if(window.matchMedia("(prefers-reduced-motion: reduce)").matches||!("IntersectionObserver" in window))return;
    const targets=document.querySelectorAll<HTMLElement>(
      ".main-panel>.section-heading,.main-panel>.report-grid,.main-panel>.allocation-advisor,.main-panel>.lower-grid,.main-panel>.planning-grid,.main-panel>.receipt-panel,.main-panel>.activity-panel"
    );
    targets.forEach(node=>node.classList.add("motion-observed"));
    const observer=new IntersectionObserver(entries=>{
      entries.forEach(entry=>{
        if(entry.isIntersecting){
          entry.target.classList.add("is-visible");
          observer.unobserve(entry.target);
        }
      });
    },{threshold:0.12,rootMargin:"0px 0px -5% 0px"});
    targets.forEach(node=>observer.observe(node));
    return()=>observer.disconnect();
  },[]);

  useEffect(()=>{
    const ids=["overview","wallets","transactions","planning","reports"];
    const nodes=ids.map(id=>document.getElementById(id)).filter((node):node is HTMLElement=>Boolean(node));
    if(!nodes.length||!("IntersectionObserver" in window))return;
    const observer=new IntersectionObserver(entries=>{
      const visible=entries.filter(entry=>entry.isIntersecting).sort((x,y)=>y.intersectionRatio-x.intersectionRatio)[0];
      if(visible)setActiveSection((visible.target as HTMLElement).id);
    },{rootMargin:"-18% 0px -62% 0px",threshold:[0,.1,.25,.5,.75]});
    nodes.forEach(node=>observer.observe(node));
    return()=>observer.disconnect();
  },[]);

  useEffect(()=>{
    if(!receiptPreview)return;
    const close=(event:KeyboardEvent)=>{if(event.key==="Escape")setReceiptPreview(null);};
    window.addEventListener("keydown",close);
    return()=>window.removeEventListener("keydown",close);
  },[receiptPreview]);

  const balances = useMemo(()=>{
    const totals=new Map<string,bigint>();
    for(const entry of ledger) totals.set(entry.wallet_id,(totals.get(entry.wallet_id)??0n)+BigInt(entry.signed_amount_minor));
    return new Map(wallets.map(w=>[w.id,BigInt(w.opening_balance_minor)+(totals.get(w.id)??0n)]));
  },[wallets,ledger]);
  const activeWallets=wallets.filter(w=>!w.archived_at);
  const eligibleWallets=activeWallets.filter(w=>w.currency===currency);
  const totalByCurrency=currencies.map(code=>({code,total:activeWallets.filter(w=>w.currency===code).reduce((sum,w)=>sum+(balances.get(w.id)??0n),0n)}));
  const cashflow=useMemo(()=>summarizeCashflow(cashflowRows),[cashflowRows]);
  const dailyTrend=useMemo(()=>{
    const end=new Date(toDate+"T00:00:00Z");
    const selectedStart=new Date(fromDate+"T00:00:00Z");
    const windowStart=new Date(Math.max(selectedStart.getTime(),end.getTime()-13*86400000));
    const days:string[]=[];
    for(let cursor=windowStart.getTime();cursor<=end.getTime();cursor+=86400000)days.push(new Date(cursor).toISOString().slice(0,10));
    const points=days.map(day=>{
      const rows=cashflowRows.filter(row=>row.occurred_on===day&&row.currency===analyticsCurrency);
      const income=rows.filter(row=>row.kind==="income").reduce((sum,row)=>sum+BigInt(row.amount_minor),0n);
      const expense=rows.filter(row=>row.kind==="expense").reduce((sum,row)=>sum+BigInt(row.amount_minor),0n);
      return {day,income,expense};
    });
    const max=points.reduce((value,point)=>point.income>value?point.income:point.expense>value?point.expense:value,0n);
    return points.map(point=>({...point,incomeHeight:max===0n?0:Number(point.income*1000n/max)/10,expenseHeight:max===0n?0:Number(point.expense*1000n/max)/10}));
  },[cashflowRows,analyticsCurrency,fromDate,toDate]);
  const reservedByWallet=useMemo(()=>{const map=new Map<string,bigint>();for(const entry of goalAllocationEntries)map.set(entry.wallet_id,(map.get(entry.wallet_id)??0n)+BigInt(entry.signed_amount_minor));return map;},[goalAllocationEntries]);
  const allocationGoal=goals.find(g=>g.id===allocationGoalId)??goals[0];
  const allocationWalletOptions=allocationGoal?activeWallets.filter(w=>w.currency===allocationGoal.currency):[];
  const visibleTransactions=transactions.filter(t=>(kindFilter==="all"||t.kind===kindFilter)&&(currencyFilter==="all"||t.currency===currencyFilter));
  const categoryById=useMemo(()=>new Map(categories.map(c=>[c.id,c.name])),[categories]);
  const availableTransactionCategories=categories.filter(c=>c.kind===kind&&(c.is_system||c.user_id===user.id));

  async function createWallet(e:FormEvent){e.preventDefault();if(!supabase)return;setBusy(true);setNotice("");const {error}=await supabase.from("wallets").insert({user_id:user.id,name:walletName.trim(),currency:walletCurrency,opening_balance_minor:0});if(error)setNotice(friendlyError(error.message));else{setWalletName("");setNotice("Wallet berhasil dibuat dengan saldo awal nol.");await loadData();}setBusy(false);}
  async function postTransaction(e:FormEvent){
    e.preventDefault();if(!supabase)return;setBusy(true);setNotice("");
    try{
      const minor=parseMoney(amount,currency);
      const source=kind==="income"?null:sourceId;
      const destination=kind==="expense"?null:destinationId;
      if(kind!=="income"&&!source)throw new Error("Pilih wallet sumber.");
      if(kind!=="expense"&&!destination)throw new Error("Pilih wallet tujuan.");
      const {error}=await supabase.rpc("post_financial_transaction",{p_kind:kind,p_amount_minor:minor.toString(),p_currency:currency,p_source_wallet_id:source,p_destination_wallet_id:destination,p_category_id:kind==="transfer"?null:transactionCategory||null,p_description:description.trim()||null,p_occurred_at:new Date().toISOString(),p_idempotency_key:crypto.randomUUID()});
      if(error)throw error;setAmount("");setDescription("");setTransactionCategory("");setNotice("Transaksi tersimpan. Ledger diperbarui secara atomik.");await loadData();
    }catch(error){setNotice(friendlyError(error instanceof Error?error.message:"Transaksi gagal disimpan."));}finally{setBusy(false);}
  }
  async function previewReceipt(receipt:ReceiptDocument){
    if(!supabase)return;
    const {data,error}=await supabase.storage.from("receipts").createSignedUrl(receipt.storage_path,60);
    if(error){setNotice(friendlyError(error.message));return;}
    setReceiptPreview({url:data.signedUrl,type:receipt.content_type,name:receipt.original_filename});
  }
  async function uploadReceipt(e:FormEvent){
    e.preventDefault();if(!supabase||!receiptFile)return;
    const allowed=["image/jpeg","image/png","image/webp","application/pdf"];
    if(!allowed.includes(receiptFile.type)){setNotice("Format struk harus JPG, PNG, WEBP, atau PDF.");return;}
    if(receiptFile.size<1||receiptFile.size>5*1024*1024){setNotice("Ukuran file maksimal 5 MB.");return;}
    setBusy(true);setNotice("");
    const extension=receiptFile.name.split(".").pop()?.toLowerCase()||"bin";
    const path=user.id+"/"+crypto.randomUUID()+"."+extension;
    try{
      const {error:uploadError}=await supabase.storage.from("receipts").upload(path,receiptFile,{contentType:receiptFile.type,upsert:false});
      if(uploadError)throw uploadError;
      const {error:insertError}=await supabase.from("receipt_documents").insert({user_id:user.id,storage_path:path,original_filename:receiptFile.name,content_type:receiptFile.type,file_size_bytes:receiptFile.size,status:"uploaded"});
      if(insertError){await supabase.storage.from("receipts").remove([path]);throw insertError;}
      setReceiptFile(null);
      setNotice("Struk tersimpan di penyimpanan privat. OCR otomatis belum diaktifkan; data belum menjadi transaksi.");
      await loadData();
    }catch(error){setNotice(friendlyError(error instanceof Error?error.message:"Upload struk gagal."));}
    finally{setBusy(false);}
  }
  async function deleteReceipt(receipt:ReceiptDocument){
    if(!supabase||!window.confirm("Hapus file struk dan metadata ini?"))return;
    setBusy(true);setNotice("");
    try{
      const {error:removeError}=await supabase.storage.from("receipts").remove([receipt.storage_path]);
      if(removeError)throw removeError;
      const {error:deleteError}=await supabase.from("receipt_documents").delete().eq("id",receipt.id);
      if(deleteError)throw deleteError;
      setNotice("Struk berhasil dihapus.");await loadData();
    }catch(error){setNotice(friendlyError(error instanceof Error?error.message:"Penghapusan struk gagal."));}
    finally{setBusy(false);}
  }
  async function exportTransactionsCsv(){
    if(!supabase)return;
    setBusy(true);setNotice("");
    try{
      const exported:Transaction[]=[];
      for(let offset=0;;offset+=1000){
        let query=supabase.from("financial_transactions").select("id,kind,amount_minor,currency,description,category_id,occurred_at,reversal_of_transaction_id")
          .gte("occurred_at",localDayStartIso(fromDate)).lte("occurred_at",localDayEndIso(toDate));
        if(kindFilter!=="all")query=query.eq("kind",kindFilter);
        if(currencyFilter!=="all")query=query.eq("currency",currencyFilter);
        const {data,error}=await query.order("occurred_at",{ascending:false}).range(offset,offset+999);
        if(error)throw error;
        const page=(data??[]) as Transaction[];
        exported.push(...page);
        if(page.length<1000)break;
      }
      const rows=[
        ["occurred_at_iso","kind","currency","amount_minor","description","category","transaction_id","reversal_of_transaction_id"],
        ...exported.map(t=>[t.occurred_at,t.kind,t.currency,String(t.amount_minor),t.description??"",categoryById.get(t.category_id??"")??"",t.id,t.reversal_of_transaction_id??""])
      ];
      const csv="\uFEFF"+toCsv(rows);
      const blob=new Blob([csv],{type:"text/csv;charset=utf-8"});
      const url=URL.createObjectURL(blob);
      const link=document.createElement("a");
      link.href=url;link.download="uang-kas-transactions-"+fromDate+"-to-"+toDate+".csv";
      document.body.appendChild(link);link.click();link.remove();window.setTimeout(()=>URL.revokeObjectURL(url),1000);
      setNotice("CSV berhasil dibuat: "+exported.length+" transaksi sesuai rentang dan filter.");
    }catch(error){setNotice(friendlyError(error instanceof Error?error.message:"Ekspor CSV gagal."));}
    finally{setBusy(false);}
  }
  async function reverseTransaction(t:Transaction){
    if(!supabase||t.kind==="reversal"||reversedTransactionIds.has(t.id))return;
    const reason=window.prompt("Alasan koreksi/pembatalan transaksi (opsional):");
    if(reason===null)return;
    setBusy(true);setNotice("");
    try{
      const {error}=await supabase.rpc("reverse_financial_transaction",{p_original_transaction_id:t.id,p_reason:reason.trim()||null,p_idempotency_key:crypto.randomUUID()});
      if(error)throw error;
      setNotice("Transaksi dibalik melalui reversal. Catatan asli tetap tersimpan dan ledger dikoreksi dengan entri baru.");
      await loadData();
    }catch(error){setNotice(friendlyError(error instanceof Error?error.message:"Reversal gagal."));}
    finally{setBusy(false);}
  }
  async function createCategory(e:FormEvent){e.preventDefault();if(!supabase)return;setBusy(true);setNotice("");const {error}=await supabase.from("categories").insert({user_id:user.id,name:categoryName.trim(),kind:categoryKind,is_system:false});if(error)setNotice(friendlyError(error.message));else{setCategoryName("");setNotice("Kategori pribadi berhasil dibuat.");await loadData();}setBusy(false);}
  async function saveCategory(e:FormEvent,id:string){e.preventDefault();if(!supabase)return;setBusy(true);const {error}=await supabase.from("categories").update({name:editCategoryName.trim()}).eq("id",id);if(error)setNotice(friendlyError(error.message));else{setEditingCategory(null);setNotice("Kategori diperbarui.");await loadData();}setBusy(false);}
  async function deleteCategory(id:string){if(!supabase||!window.confirm("Hapus kategori pribadi ini? Kategori yang sudah dipakai transaksi/anggaran tidak dapat dihapus."))return;const {error}=await supabase.from("categories").delete().eq("id",id);if(error)setNotice(friendlyError(error.message));else{setNotice("Kategori dihapus.");await loadData();}}
  async function createBudget(e:FormEvent){
    e.preventDefault();if(!supabase)return;setBusy(true);setNotice("");
    try{const minor=parseMoney(budgetAmount,budgetCurrency);const end=periodEndDate(budgetStart,budgetPeriod);const {error}=await supabase.from("budgets").insert({user_id:user.id,name:budgetName.trim(),category_id:budgetCategory||null,amount_minor:minor.toString(),currency:budgetCurrency,period:budgetPeriod,starts_on:budgetStart,ends_on:end});if(error)throw error;setBudgetName("");setBudgetAmount("");setBudgetCategory("");setNotice("Anggaran berhasil dibuat.");await loadData();}
    catch(error){setNotice(friendlyError(error instanceof Error?error.message:"Anggaran gagal dibuat."));}finally{setBusy(false);}
  }
  function beginBudgetEdit(b:Budget){setEditingBudgetId(b.id);setEditBudgetName(b.name);setEditBudgetAmount(minorToInput(b.amount_minor,b.currency));setEditBudgetCategory(b.category_id??"");setEditBudgetPeriod(b.period);setEditBudgetStart(b.starts_on);}
  async function saveBudget(e:FormEvent,b:Budget){e.preventDefault();if(!supabase)return;setBusy(true);try{const minor=parseMoney(editBudgetAmount,b.currency);const end=periodEndDate(editBudgetStart,editBudgetPeriod);const {error}=await supabase.from("budgets").update({name:editBudgetName.trim(),amount_minor:minor.toString(),category_id:editBudgetCategory||null,period:editBudgetPeriod,starts_on:editBudgetStart,ends_on:end}).eq("id",b.id);if(error)throw error;setEditingBudgetId(null);setNotice("Anggaran diperbarui.");await loadData();}catch(error){setNotice(friendlyError(error instanceof Error?error.message:"Anggaran gagal diperbarui."));}finally{setBusy(false);}}
  async function deleteBudget(id:string){if(!supabase||!window.confirm("Hapus anggaran ini? Riwayat transaksi tidak akan terhapus."))return;const {error}=await supabase.from("budgets").delete().eq("id",id);if(error)setNotice(friendlyError(error.message));else{setNotice("Anggaran dihapus.");await loadData();}}
  async function createGoal(e:FormEvent){
    e.preventDefault();if(!supabase)return;setBusy(true);setNotice("");
    try{const minor=parseMoney(goalAmount,goalCurrency);const {error}=await supabase.from("savings_goals").insert({user_id:user.id,name:goalName.trim(),target_amount_minor:minor.toString(),currency:goalCurrency,target_date:goalDate||null});if(error)throw error;setGoalName("");setGoalAmount("");setGoalDate("");setNotice("Target tabungan berhasil dibuat.");await loadData();}
    catch(error){setNotice(friendlyError(error instanceof Error?error.message:"Target gagal dibuat."));}finally{setBusy(false);}
  }
  async function allocateGoal(e:FormEvent){
    e.preventDefault();if(!supabase)return;
    const goal=goals.find(g=>g.id===(allocationGoalId||goals[0]?.id));
    const wallet=allocationWalletOptions.find(w=>w.id===(allocationWalletId||allocationWalletOptions[0]?.id));
    if(!goal||!wallet){setNotice("Buat wallet dengan mata uang yang sama untuk mengalokasikan target.");return;}
    setBusy(true);setNotice("");
    try{
      const minor=parseMoney(allocationAmount,goal.currency);
      const {error}=await supabase.rpc("allocate_savings_goal",{p_goal_id:goal.id,p_wallet_id:wallet.id,p_kind:allocationKind,p_amount_minor:minor.toString(),p_idempotency_key:crypto.randomUUID()});
      if(error)throw error;
      setAllocationAmount("");
      setNotice(allocationKind==="contribution"?"Dana berhasil dialokasikan ke target. Saldo wallet tetap tercatat; dana tersedia berkurang.":"Alokasi dana berhasil dilepas kembali ke saldo tersedia.");
      await loadData();
    }catch(error){setNotice(friendlyError(error instanceof Error?error.message:"Alokasi gagal."));}
    finally{setBusy(false);}
  }
  function beginGoalEdit(g:Goal){setEditingGoalId(g.id);setEditGoalName(g.name);setEditGoalAmount(minorToInput(g.target_amount_minor,g.currency));setEditGoalDate(g.target_date??"");}
  async function saveGoal(e:FormEvent,g:Goal){e.preventDefault();if(!supabase)return;setBusy(true);try{const minor=parseMoney(editGoalAmount,g.currency);const {error}=await supabase.from("savings_goals").update({name:editGoalName.trim(),target_amount_minor:minor.toString(),target_date:editGoalDate||null}).eq("id",g.id);if(error)throw error;setEditingGoalId(null);setNotice("Target tabungan diperbarui.");await loadData();}catch(error){setNotice(friendlyError(error instanceof Error?error.message:"Target gagal diperbarui."));}finally{setBusy(false);}}
  async function deleteGoal(id:string){if(!supabase||!window.confirm("Hapus target tabungan ini?"))return;const {error}=await supabase.from("savings_goals").delete().eq("id",id);if(error)setNotice(friendlyError(error.message));else{setNotice("Target tabungan dihapus.");await loadData();}}

  return <main className="app-shell">
    <aside className="sidebar"><a className="brand" href="#"><span className="brand-mark">UK</span><span>UANG KAS</span></a><div className="workspace-label">PERSONAL FINANCE OS</div><nav aria-label="Main navigation">
      <a className={"nav-item"+(activeSection==="overview"?" active":"")} aria-current={activeSection==="overview"?"location":undefined} href="#overview">◫ <span>Overview</span></a><a className={"nav-item"+(activeSection==="wallets"?" active":"")} aria-current={activeSection==="wallets"?"location":undefined} href="#wallets">▣ <span>Wallets</span></a><a className={"nav-item"+(activeSection==="transactions"?" active":"")} aria-current={activeSection==="transactions"?"location":undefined} href="#transactions">↕ <span>Transactions</span></a><a className={"nav-item"+(activeSection==="planning"?" active":"")} aria-current={activeSection==="planning"?"location":undefined} href="#planning">▤ <span>Planning</span></a><a className={"nav-item"+(activeSection==="reports"?" active":"")} aria-current={activeSection==="reports"?"location":undefined} href="#reports">▥ <span>Reports</span></a>
    </nav><div className="sidebar-bottom"><span className="status-dot"/> Secure finance workspace</div></aside>
    <section className="main-panel" id="overview">
      <header className="topbar"><div><div className="eyebrow">PERSONAL WORKSPACE / LIVE DATA</div><h1>Overview<span className="period">.</span></h1></div><div className="profile-chip"><span className="avatar">{(user.user_metadata?.display_name as string|undefined)?.slice(0,2).toUpperCase()||user.email?.slice(0,2).toUpperCase()}</span><span>{user.email}</span><button className="text-button" onClick={()=>void supabase?.auth.signOut()}>Keluar</button></div></header>
      {notice&&<div className="notice" role="status">{notice}</div>}
      <section className="hero-balance"
        onPointerMove={event=>{
          if(event.pointerType==="touch")return;
          const rect=event.currentTarget.getBoundingClientRect();
          const x=Math.max(-1,Math.min(1,((event.clientX-rect.left)/rect.width-.5)*2));
          const y=Math.max(-1,Math.min(1,((event.clientY-rect.top)/rect.height-.5)*2));
          event.currentTarget.style.setProperty("--parallax-x",`${x*10}px`);
          event.currentTarget.style.setProperty("--parallax-y",`${y*7}px`);
          event.currentTarget.style.setProperty("--parallax-near-x",`${x*-5}px`);
          event.currentTarget.style.setProperty("--parallax-near-y",`${y*-4}px`);
        }}
        onPointerLeave={event=>{
          event.currentTarget.style.setProperty("--parallax-x","0px");
          event.currentTarget.style.setProperty("--parallax-y","0px");
          event.currentTarget.style.setProperty("--parallax-near-x","0px");
          event.currentTarget.style.setProperty("--parallax-near-y","0px");
        }}>
        <div className="eyebrow light">FINANCIAL POSITION · BY CURRENCY</div><div className="multi-balance">{totalByCurrency.map(x=><div key={x.code}><span>{x.code}</span><strong>{formatMoney(x.total,x.code)}</strong></div>)}</div><div className="balance-foot"><span className="balance-dot"/> {activeWallets.length} wallet aktif · {loading?"Memuat...":"Saldo dihitung dari ledger"}</div><div className="hero-index">01 / VERIFIED LEDGER</div></section>

      <div className="section-heading" id="reports"><div><div className="eyebrow">CASH FLOW / SELECTED PERIOD</div><h2>Cashflow report</h2></div><span className="date-tag">{fromDate} — {toDate}</span></div>
      <div className="report-filter panel-card"><label>Dari tanggal<input type="date" value={fromDate} max={toDate} onChange={e=>setFromDate(e.target.value)}/></label><label>Sampai tanggal<input type="date" value={toDate} min={fromDate} onChange={e=>setToDate(e.target.value)}/></label><button className="small-button" onClick={()=>{setFromDate(monthStart);setToDate(today);}}>Bulan ini</button></div>
      <section className="report-grid">{currencies.map(code=><article className="metric-card tilt-card" key={code}
        onPointerMove={event=>{if(event.pointerType==="touch"||window.matchMedia("(prefers-reduced-motion: reduce)").matches)return;const r=event.currentTarget.getBoundingClientRect();const x=(event.clientX-r.left)/r.width-.5;const y=(event.clientY-r.top)/r.height-.5;event.currentTarget.style.setProperty("--tilt-x",String(y*-3.5)+"deg");event.currentTarget.style.setProperty("--tilt-y",String(x*4)+"deg");}}
        onPointerLeave={event=>{event.currentTarget.style.setProperty("--tilt-x","0deg");event.currentTarget.style.setProperty("--tilt-y","0deg");}}>
        <div className="metric-label">{code} · CASH FLOW</div><div className="report-number positive">{formatMoney(cashflow[code].income,code)}</div><div className="metric-note">Pemasukan · {cashflow[code].incomeCount} transaksi</div><div className="report-number negative">{formatMoney(cashflow[code].expense,code)}</div><div className="metric-note">Pengeluaran · {cashflow[code].expenseCount} transaksi</div><div className="report-net"><span>NET FLOW</span><strong>{formatMoney(cashflow[code].net,code)}</strong></div></article>)}</section>
      <section className="cashflow-visual panel-card" aria-labelledby="cashflow-visual-title">
        <div className="panel-head"><div><div className="eyebrow">VISUAL ANALYTICS / SELECTED PERIOD</div><h3 id="cashflow-visual-title">Cashflow intensity</h3></div><div className="chart-legend"><span className="legend-income">Income</span><span className="legend-expense">Expense</span></div></div>
        {currencies.map(code=>{const income=cashflow[code].income;const expense=cashflow[code].expense;const max=income>expense?income:expense;const iw=max===0n?0:Number(income*1000n/max)/10;const ew=max===0n?0:Number(expense*1000n/max)/10;return <div className="cashflow-chart-row" key={code}><div className="chart-currency">{code}</div><div className="chart-bars"><div className="chart-track"><span className="chart-bar income-bar" style={{width:iw+"%"}}/></div><div className="chart-track"><span className="chart-bar expense-bar" style={{width:ew+"%"}}/></div></div><div className="chart-values"><span>{formatMoney(income,code)}</span><span>{formatMoney(expense,code)}</span></div></div>;})}
        <p className="metric-note">Skala setiap mata uang dinormalisasi sendiri; tidak ada konversi IDR, JPY, atau USD.</p>
      </section>
      <section className="daily-trend panel-card" aria-labelledby="daily-trend-title">
        <div className="panel-head"><div><div className="eyebrow">DAILY LEDGER / 14-DAY WINDOW</div><h3 id="daily-trend-title">Cashflow timeline</h3></div><div className="trend-currency-switch" role="group" aria-label="Pilih mata uang grafik">{currencies.map(code=><button type="button" key={code} className={analyticsCurrency===code?"active":""} aria-pressed={analyticsCurrency===code} onClick={()=>setAnalyticsCurrency(code)}>{code}</button>)}</div></div>
        {dailyTrend.length?<>
          <div className="trend-summary"><div><span>INCOME TOTAL</span><strong className="positive">{formatMoney(dailyTrend.reduce((sum,p)=>sum+p.income,0n),analyticsCurrency)}</strong></div><div><span>EXPENSE TOTAL</span><strong className="negative">{formatMoney(dailyTrend.reduce((sum,p)=>sum+p.expense,0n),analyticsCurrency)}</strong></div><div><span>NET MOVEMENT</span><strong>{(()=>{const net=dailyTrend.reduce((sum,p)=>sum+p.income-p.expense,0n);return (net<0n?"−":net>0n?"+":"")+formatMoney(net<0n?-net:net,analyticsCurrency);})()}</strong></div></div>
          <div className="trend-chart" role="img" aria-label={"Grafik pemasukan dan pengeluaran harian "+analyticsCurrency+" selama "+dailyTrend.length+" hari"}>
            {dailyTrend.map(point=><div className="trend-day" key={point.day} title={point.day+" · Income "+formatMoney(point.income,analyticsCurrency)+" · Expense "+formatMoney(point.expense,analyticsCurrency)}>
              <div className="trend-bars"><span className="trend-bar trend-income" style={{height:Math.max(point.incomeHeight,point.income>0n?2:0)+"%"}}/><span className="trend-bar trend-expense" style={{height:Math.max(point.expenseHeight,point.expense>0n?2:0)+"%"}}/></div><small>{new Date(point.day+"T00:00:00").toLocaleDateString("id-ID",{day:"2-digit",month:"short"})}</small>
            </div>)}
          </div>
          <div className="trend-legend"><span><i className="trend-income"/> Pemasukan</span><span><i className="trend-expense"/> Pengeluaran</span><small>Skala relatif per mata uang · bukan saldo gabungan</small></div>
        </>:<div className="trend-empty">Belum ada aktivitas harian pada rentang tanggal ini.</div>}
      </section>

      <FinancialIntelligencePanel points={dailyTrend.map(({day,income,expense})=>({day,income,expense}))} currency={analyticsCurrency}/>

      <section className="allocation-advisor" aria-labelledby="allocation-title">
        <div className="advisor-heading"><div><div className="eyebrow">PLANNING FRAMEWORK / TRANSPARENT MATH</div><h2 id="allocation-title">Three-priority allocation</h2><p>Kerangka awal 50 / 20 / 30 dari pemasukan pada periode terpilih. Sesuaikan persentase dengan kewajiban dan kondisi nyata.</p></div><span className="advisor-stamp">GUIDANCE<br/>NOT AI</span></div>
        <div className="allocation-grid">{currencies.map(code=>{const income=cashflow[code].income;const {primary,secondary,tertiary}=splitAllocation(income);return <article className="allocation-currency tilt-card" key={code}
          onPointerMove={event=>{if(event.pointerType==="touch"||window.matchMedia("(prefers-reduced-motion: reduce)").matches)return;const r=event.currentTarget.getBoundingClientRect();const x=(event.clientX-r.left)/r.width-.5;const y=(event.clientY-r.top)/r.height-.5;event.currentTarget.style.setProperty("--tilt-x",String(y*-3)+"deg");event.currentTarget.style.setProperty("--tilt-y",String(x*3.5)+"deg");}}
          onPointerLeave={event=>{event.currentTarget.style.setProperty("--tilt-x","0deg");event.currentTarget.style.setProperty("--tilt-y","0deg");}}><div className="allocation-currency-head"><strong>{code}</strong><span>{formatMoney(income,code)} income</span></div><div className="allocation-bar" aria-label={code+" allocation: 50 percent primary, 20 percent secondary, 30 percent tertiary"}><span className="allocation-primary"/><span className="allocation-secondary"/><span className="allocation-tertiary"/></div><div className="allocation-line"><span><i className="allocation-dot primary-dot"/>Primer · kebutuhan (50%)</span><strong>{formatMoney(primary,code)}</strong></div><div className="allocation-line"><span><i className="allocation-dot secondary-dot"/>Sekunder · tabungan & buffer (20%)</span><strong>{formatMoney(secondary,code)}</strong></div><div className="allocation-line"><span><i className="allocation-dot tertiary-dot"/>Tersier · fleksibel (30%)</span><strong>{formatMoney(tertiary,code)}</strong></div>{income===0n&&<small className="metric-note">Belum ada pemasukan pada periode ini; angka alokasi tetap nol.</small>}</article>;})}</div>
        <p className="advisor-disclaimer">Simulasi ini memakai pemasukan yang tercatat, tidak mengonversi IDR / JPY / USD, tidak memindahkan dana, dan tidak menggantikan penilaian pribadi. Prioritas sekunder bukan rekomendasi investasi.</p>
      </section>

      <div className="section-heading" id="wallets"><div><div className="eyebrow">ACCOUNTS</div><h2>Your wallets</h2></div><span className="date-tag">{activeWallets.length} ACTIVE</span></div>
      <section className="lower-grid">
        <article className="panel-card"><div className="panel-head"><h3>Wallet portfolio</h3><span className="subtle">ZERO-OPENING BALANCE</span></div><form className="inline-form" onSubmit={createWallet}><input value={walletName} onChange={e=>setWalletName(e.target.value)} required maxLength={80} placeholder="Nama wallet"/><select value={walletCurrency} onChange={e=>setWalletCurrency(e.target.value as CurrencyCode)}>{currencies.map(c=><option key={c}>{c}</option>)}</select><button className="small-button" disabled={busy}>+ Add</button></form>
          <div className="wallet-list">{activeWallets.map(w=><div className="wallet-row" key={w.id}><div><strong>{w.name}</strong><small>{w.currency} · Opening balance zero</small></div><b>{formatMoney(balances.get(w.id)??0n,w.currency)}</b></div>)}{!activeWallets.length&&<p className="muted-copy">Belum ada wallet. Buat wallet pertama.</p>}</div></article>
        <article className="panel-card" id="transactions"><div className="eyebrow">POSTED THROUGH ATOMIC RPC</div><h3>New transaction</h3><form className="transaction-form" onSubmit={postTransaction}>
          <label>Jenis<select value={kind} onChange={e=>{setKind(e.target.value as TransactionKind);setTransactionCategory("");}}><option value="expense">Pengeluaran</option><option value="income">Pemasukan</option><option value="transfer">Transfer</option></select></label>
          <div className="form-pair"><label>Nominal<input inputMode="decimal" value={amount} onChange={e=>setAmount(e.target.value)} placeholder={currency==="USD"?"0.00":"0"} required/></label><label>Mata uang<select value={currency} onChange={e=>{setCurrency(e.target.value as CurrencyCode);setSourceId("");setDestinationId("");}}>{currencies.map(c=><option key={c}>{c}</option>)}</select></label></div>
          {kind!=="income"&&<label>Wallet sumber<select value={sourceId} onChange={e=>setSourceId(e.target.value)} required><option value="">Pilih wallet</option>{eligibleWallets.map(w=><option key={w.id} value={w.id}>{w.name}</option>)}</select></label>}
          {kind!=="expense"&&<label>Wallet tujuan<select value={destinationId} onChange={e=>setDestinationId(e.target.value)} required><option value="">Pilih wallet</option>{eligibleWallets.filter(w=>kind!=="transfer"||w.id!==sourceId).map(w=><option key={w.id} value={w.id}>{w.name}</option>)}</select></label>}
          {kind!=="transfer"&&<label>Kategori<select value={transactionCategory} onChange={e=>setTransactionCategory(e.target.value)}><option value="">Tanpa kategori</option>{availableTransactionCategories.map(c=><option key={c.id} value={c.id}>{c.name}{c.is_system?" · default":""}</option>)}</select></label>}
          <label>Catatan<input value={description} onChange={e=>setDescription(e.target.value)} maxLength={500} placeholder="Opsional"/></label><button className="primary-button" disabled={busy||!eligibleWallets.length}>{busy?"Menyimpan...":"Simpan transaksi"}</button>
          {!eligibleWallets.length&&<p className="muted-copy">Buat wallet bermata uang {currency} terlebih dahulu.</p>}
        </form></article>
      </section>

      <div className="section-heading" id="planning"><div><div className="eyebrow">PLAN / CONTROL / ACHIEVE</div><h2>Financial planning</h2></div></div>
      <section className="planning-grid">
        <article className="panel-card"><div className="panel-head"><h3>Categories</h3><span className="subtle">SYSTEM + PERSONAL</span></div><form className="inline-form category-form" onSubmit={createCategory}><input value={categoryName} onChange={e=>setCategoryName(e.target.value)} required maxLength={60} placeholder="Kategori baru"/><select value={categoryKind} onChange={e=>setCategoryKind(e.target.value as "income"|"expense")}><option value="expense">Expense</option><option value="income">Income</option></select><button className="small-button" disabled={busy}>+ Add</button></form>
          <div className="category-list">{categories.map(c=><div className="category-row" key={c.id}>{editingCategory===c.id?<form className="edit-inline" onSubmit={e=>void saveCategory(e,c.id)}><input value={editCategoryName} onChange={e=>setEditCategoryName(e.target.value)} required maxLength={60}/><button className="icon-button" disabled={busy}>✓</button><button type="button" className="icon-button" onClick={()=>setEditingCategory(null)}>×</button></form>:<><span>{c.name}<small>{c.kind==="income"?"Pemasukan":"Pengeluaran"} · {c.is_system?"System":"Personal"}</small></span>{!c.is_system&&<div className="row-actions"><button className="icon-button" onClick={()=>{setEditingCategory(c.id);setEditCategoryName(c.name);}} aria-label={"Edit "+c.name}>✎</button><button className="icon-button" onClick={()=>void deleteCategory(c.id)} aria-label={"Hapus "+c.name}>×</button></div>}</>}</div>)}</div></article>
        <article className="panel-card"><div className="panel-head"><h3>Budgets</h3><span className="subtle">SPENDING LIMITS</span></div><form className="transaction-form" onSubmit={createBudget}>
          <label>Nama anggaran<input value={budgetName} onChange={e=>setBudgetName(e.target.value)} required maxLength={100} placeholder="Kebutuhan bulanan"/></label>
          <div className="form-pair"><label>Batas nominal<input value={budgetAmount} onChange={e=>setBudgetAmount(e.target.value)} required inputMode="decimal" placeholder="0"/></label><label>Mata uang<select value={budgetCurrency} onChange={e=>setBudgetCurrency(e.target.value as CurrencyCode)}>{currencies.map(c=><option key={c}>{c}</option>)}</select></label></div>
          <label>Kategori pengeluaran<select value={budgetCategory} onChange={e=>setBudgetCategory(e.target.value)}><option value="">Semua kategori</option>{categories.filter(c=>c.kind==="expense").map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
          <div className="form-pair"><label>Periode<select value={budgetPeriod} onChange={e=>setBudgetPeriod(e.target.value as typeof budgetPeriod)}><option value="weekly">Mingguan</option><option value="monthly">Bulanan</option><option value="yearly">Tahunan</option></select></label><label>Mulai<input type="date" value={budgetStart} onChange={e=>setBudgetStart(e.target.value)} required/></label></div>
          <p className="metric-note">Periode berakhir otomatis pada {budgetStart?periodEndDate(budgetStart,budgetPeriod):"—"}.</p><button className="primary-button" disabled={busy}>Buat anggaran</button>
        </form><div className="budget-list">{budgets.map(b=>{const spent=budgetSpend.get(b.id)??0n;const limit=BigInt(b.amount_minor);const pct=budgetUsagePercent(spent,limit);const insight=analyzeBudgetPlanning({spentMinor:spent,limitMinor:limit,startsOn:b.starts_on,endsOn:b.ends_on,today});return <div className="budget-item" key={b.id}>{editingBudgetId===b.id?<form className="transaction-form edit-form" onSubmit={e=>void saveBudget(e,b)}><label>Nama<input value={editBudgetName} onChange={e=>setEditBudgetName(e.target.value)} required maxLength={100}/></label><label>Batas nominal<input value={editBudgetAmount} onChange={e=>setEditBudgetAmount(e.target.value)} required inputMode="decimal"/></label><label>Kategori<select value={editBudgetCategory} onChange={e=>setEditBudgetCategory(e.target.value)}><option value="">Semua kategori</option>{categories.filter(c=>c.kind==="expense").map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label><div className="form-pair"><label>Periode<select value={editBudgetPeriod} onChange={e=>setEditBudgetPeriod(e.target.value as typeof editBudgetPeriod)}><option value="weekly">Mingguan</option><option value="monthly">Bulanan</option><option value="yearly">Tahunan</option></select></label><label>Mulai<input type="date" value={editBudgetStart} onChange={e=>setEditBudgetStart(e.target.value)} required/></label></div><div className="row-actions"><button className="small-button" disabled={busy}>Simpan perubahan</button><button type="button" className="small-button secondary-button" onClick={()=>setEditingBudgetId(null)}>Batal</button></div></form>:<><div className="budget-title"><div><strong>{b.name}</strong><small>{b.period} · {b.starts_on} — {b.ends_on??"ongoing"} · {categoryById.get(b.category_id??"")??"Semua kategori"}</small></div><div className="row-actions"><button className="icon-button" onClick={()=>beginBudgetEdit(b)} aria-label={"Edit "+b.name}>✎</button><button className="icon-button" onClick={()=>void deleteBudget(b.id)} aria-label={"Hapus "+b.name}>×</button></div></div><div className="budget-amount"><strong>{formatMoney(spent,b.currency)}</strong><span>of {formatMoney(limit,b.currency)}</span></div><div className="progress-track"><div className={pct>=100?"progress-fill over":pct>=80?"progress-fill warning":"progress-fill"} style={{width:String(Math.min(pct,100))+"%"}}/></div><small className="metric-note">{pct.toFixed(1)}% terpakai{pct>100?" · melewati batas":""}</small><small className={"planning-signal "+insight.status}>{insight.status==="upcoming"?"BELUM DIMULAI":insight.status==="ended"?"PERIODE SELESAI":insight.status==="watch"?"PERHATIAN · 70%+":insight.status==="critical"?"KRITIS · 85%+":insight.status==="exceeded"?"BATAS TERLAMPAUI":"DALAM KENDALI"} · {insight.projectedSpendMinor===null?insight.paceLabel:"Proyeksi akhir: "+formatMoney(insight.projectedSpendMinor,b.currency)}{insight.daysRemaining!==null&&insight.status!=="ended"?" · "+insight.daysRemaining+" hari tersisa":""}</small></>}</div>;})}{!budgets.length&&<p className="muted-copy">Belum ada anggaran.</p>}</div></article>
        <article className="panel-card goals-card"><div className="panel-head"><h3>Savings goals</h3><span className="subtle">TARGETS</span></div><form className="transaction-form" onSubmit={createGoal}>
          <label>Nama target<input value={goalName} onChange={e=>setGoalName(e.target.value)} required maxLength={100} placeholder="Dana pendidikan"/></label><div className="form-pair"><label>Target nominal<input value={goalAmount} onChange={e=>setGoalAmount(e.target.value)} required inputMode="decimal" placeholder="0"/></label><label>Mata uang<select value={goalCurrency} onChange={e=>setGoalCurrency(e.target.value as CurrencyCode)}>{currencies.map(c=><option key={c}>{c}</option>)}</select></label></div>
          <label>Tanggal target (opsional)<input type="date" value={goalDate} onChange={e=>setGoalDate(e.target.value)}/></label><button className="primary-button" disabled={busy}>Tambah target</button>
        </form><form className="transaction-form allocation-form" onSubmit={allocateGoal}><div className="eyebrow">VIRTUAL SAVINGS ENVELOPE</div><label>Target<select value={allocationGoal?.id??""} onChange={e=>{setAllocationGoalId(e.target.value);setAllocationWalletId("");}} required><option value="" disabled>Pilih target</option>{goals.map(g=><option key={g.id} value={g.id}>{g.name} · {g.currency}</option>)}</select></label><label>Wallet sumber<select value={allocationWalletId||allocationWalletOptions[0]?.id||""} onChange={e=>setAllocationWalletId(e.target.value)} required><option value="" disabled>Pilih wallet</option>{allocationWalletOptions.map(w=><option key={w.id} value={w.id}>{w.name} · tersedia {formatMoney((balances.get(w.id)??0n)-(reservedByWallet.get(w.id)??0n),w.currency)}</option>)}</select></label><div className="form-pair"><label>Aksi<select value={allocationKind} onChange={e=>setAllocationKind(e.target.value as "contribution"|"release")}><option value="contribution">Tambah alokasi</option><option value="release">Lepas alokasi</option></select></label><label>Nominal<input value={allocationAmount} onChange={e=>setAllocationAmount(e.target.value)} required inputMode="decimal" placeholder="0"/></label></div><button className="primary-button" disabled={busy||!goals.length||!allocationWalletOptions.length}>{busy?"Memproses...":allocationKind==="contribution"?"Alokasikan dana":"Lepas dana"}</button></form><div className="goal-list">{goals.map(g=><div className="goal-row" key={g.id}>{editingGoalId===g.id?<form className="transaction-form edit-form" onSubmit={e=>void saveGoal(e,g)}><label>Nama target<input value={editGoalName} onChange={e=>setEditGoalName(e.target.value)} required maxLength={100}/></label><label>Target nominal<input value={editGoalAmount} onChange={e=>setEditGoalAmount(e.target.value)} required inputMode="decimal"/></label><label>Tanggal target<input type="date" value={editGoalDate} onChange={e=>setEditGoalDate(e.target.value)}/></label><div className="row-actions"><button className="small-button" disabled={busy}>Simpan perubahan</button><button type="button" className="small-button secondary-button" onClick={()=>setEditingGoalId(null)}>Batal</button></div></form>:<><div><strong>{g.name}</strong><small>{g.target_date?"Target "+g.target_date:"Tanpa tanggal target"}</small><b>{formatMoney(goalBalances.get(g.id)??0n,g.currency)} / {formatMoney(BigInt(g.target_amount_minor),g.currency)}</b><div className="progress-track"><div className="progress-fill" style={{width:String(analyzeGoalPace({savedMinor:goalBalances.get(g.id)??0n,targetMinor:BigInt(g.target_amount_minor),targetDate:g.target_date,today}).progressPct)+"%"}}/></div><small>{analyzeGoalPace({savedMinor:goalBalances.get(g.id)??0n,targetMinor:BigInt(g.target_amount_minor),targetDate:g.target_date,today}).progressPct.toFixed(1)}% dialokasikan</small><small className={"planning-signal "+analyzeGoalPace({savedMinor:goalBalances.get(g.id)??0n,targetMinor:BigInt(g.target_amount_minor),targetDate:g.target_date,today}).status}>{(()=>{const pace=analyzeGoalPace({savedMinor:goalBalances.get(g.id)??0n,targetMinor:BigInt(g.target_amount_minor),targetDate:g.target_date,today});return pace.status==="achieved"?"TARGET TERCAPAI":pace.status==="overdue"?"TERLAMBAT · SISA "+formatMoney(pace.remainingMinor,g.currency):pace.status==="no-deadline"?"TENGGAT BELUM DITENTUKAN":"BUTUH "+formatMoney(pace.requiredDailyMinor??0n,g.currency)+" / HARI · "+pace.daysRemaining+" HARI TERSISA";})()}</small></div><div className="row-actions"><button className="icon-button" onClick={()=>beginGoalEdit(g)} aria-label={"Edit "+g.name}>✎</button><button className="icon-button" onClick={()=>void deleteGoal(g.id)} aria-label={"Hapus "+g.name}>×</button></div></>}</div>)}{!goals.length&&<p className="muted-copy">Belum ada target tabungan.</p>}</div><p className="metric-note goal-disclaimer">Alokasi adalah virtual envelope: dana tetap berada di wallet dan saldo akuntansi wallet tidak berubah. Sistem mengurangi saldo tersedia agar dana yang sama tidak dialokasikan berulang.</p></article>
      </section>

      <article className="panel-card receipt-panel"><div className="panel-head"><div><div className="eyebrow">PRIVATE DOCUMENT INBOX</div><h3>Receipt capture</h3></div><span className="subtle">{receipts.length} / 20</span></div><form className="receipt-upload-form" onSubmit={e=>void uploadReceipt(e)}><label>Ambil foto struk atau pilih file<input type="file" accept="image/jpeg,image/png,image/webp,application/pdf" capture="environment" onChange={e=>setReceiptFile(e.target.files?.[0]??null)}/></label><small>JPG, PNG, WEBP, PDF · maksimal 5 MB · disimpan privat per akun.</small><button className="primary-button" disabled={busy||!receiptFile}>{busy?"Mengunggah...":"Simpan struk"}</button></form><div className="receipt-list">{receipts.map(receipt=><div className="receipt-row" key={receipt.id}><div><strong>{receipt.original_filename}</strong><small>{(receipt.file_size_bytes/1024).toFixed(0)} KB · {new Date(receipt.created_at).toLocaleDateString("id-ID")} · {receipt.status}</small><small>{receipt.merchant_name??"Menunggu pemeriksaan"}{receipt.total_minor!==null&&receipt.currency?" · "+formatMoney(BigInt(receipt.total_minor),receipt.currency):""}</small></div><div className="receipt-actions"><button className="small-button receipt-preview-button" type="button" onClick={()=>void previewReceipt(receipt)}>Preview</button><button className="icon-button" disabled={busy} onClick={()=>void deleteReceipt(receipt)} aria-label={"Hapus "+receipt.original_filename}>×</button></div></div>)}{!receipts.length&&<p className="muted-copy">Belum ada struk yang diunggah.</p>}</div><p className="metric-note goal-disclaimer">OCR belum tersambung. Foto tidak otomatis dibaca atau dijadikan pemasukan/pengeluaran. Setiap hasil ekstraksi nantinya harus diperiksa dan dikonfirmasi.</p></article>

      <article className="panel-card activity-panel"><div className="panel-head"><div><div className="eyebrow">AUDIT TRAIL</div><h3>Transaction history</h3></div><span className="subtle">{visibleTransactions.length} RECORDS</span></div>
        <div className="history-filters"><label>Jenis<select value={kindFilter} onChange={e=>setKindFilter(e.target.value)}><option value="all">Semua</option><option value="income">Pemasukan</option><option value="expense">Pengeluaran</option><option value="transfer">Transfer</option></select></label><label>Mata uang<select value={currencyFilter} onChange={e=>setCurrencyFilter(e.target.value)}><option value="all">Semua</option>{currencies.map(c=><option key={c}>{c}</option>)}</select></label><button className="small-button export-button" type="button" onClick={()=>void exportTransactionsCsv()} disabled={busy}>Export CSV</button></div>
        <div className="transaction-list">{visibleTransactions.map(t=><div className="transaction-row" key={t.id}><div><strong>{t.description||categoryById.get(t.category_id??"")||(t.kind==="income"?"Pemasukan":t.kind==="expense"?"Pengeluaran":t.kind==="reversal"?"Koreksi transaksi":"Transfer")}</strong><small>{new Date(t.occurred_at).toLocaleString("id-ID")} · {t.kind} · {categoryById.get(t.category_id??"")??"Tanpa kategori"}</small></div><b className={t.kind==="expense"?"negative":t.kind==="income"?"positive":""}>{t.kind==="expense"?"−":t.kind==="income"?"+":t.kind==="reversal"?"↶":"↔"} {formatMoney(BigInt(t.amount_minor),t.currency)}</b>{t.kind!=="reversal"?(reversedTransactionIds.has(t.id)?<span className="reversal-status">DIBALIK</span>:<button className="icon-button reversal-button" disabled={busy} onClick={()=>void reverseTransaction(t)} aria-label={"Balik transaksi "+t.id} title="Buat reversal">↶</button>):<span className="reversal-status">REVERSAL</span>}</div>)}{!visibleTransactions.length&&<p className="muted-copy">Tidak ada transaksi pada rentang dan filter ini.</p>}</div>
      </article>
      {receiptPreview&&<div className="receipt-lightbox" onMouseDown={event=>{if(event.target===event.currentTarget)setReceiptPreview(null);}}>
        <section className="receipt-viewer" role="dialog" aria-modal="true" aria-labelledby="receipt-viewer-title">
          <header><div><div className="eyebrow">PRIVATE DOCUMENT PREVIEW</div><h3 id="receipt-viewer-title">{receiptPreview.name}</h3></div><button className="icon-button" type="button" onClick={()=>setReceiptPreview(null)} aria-label="Tutup preview">×</button></header>
          {receiptPreview.type==="application/pdf"?<iframe title={"Preview "+receiptPreview.name} src={receiptPreview.url}/>:<img src={receiptPreview.url} alt={"Preview "+receiptPreview.name}/>}
          <p className="metric-note">Tautan preview privat berlaku sementara. Dokumen asli tetap tersimpan di storage akun.</p>
        </section>
      </div>}
      <footer>UANG KAS <span>·</span> PRIVATE BY DESIGN <span>·</span> FINANCE CORE 0.3</footer>
    </section>
  </main>;
}

function PasswordUpdatePanel({onComplete}:{onComplete:()=>void}){
  const [password,setPassword]=useState("");const [busy,setBusy]=useState(false);const [message,setMessage]=useState("");
  async function submit(e:FormEvent){e.preventDefault();if(!supabase)return;setBusy(true);setMessage("");const {error}=await supabase.auth.updateUser({password});if(error)setMessage(friendlyError(error.message));else{setMessage("Password berhasil diperbarui.");onComplete();}setBusy(false);}
  return <main className="setup-screen"><section className="auth-card"><div className="eyebrow">ACCOUNT RECOVERY</div><h2>Set a new password.</h2><p className="auth-description">Gunakan password baru minimal 8 karakter.</p><form className="auth-form" onSubmit={submit}><label>Password baru<input type="password" minLength={8} autoComplete="new-password" value={password} onChange={e=>setPassword(e.target.value)} required/></label><button className="primary-button" disabled={busy}>{busy?"Menyimpan...":"Perbarui password"}</button></form>{message&&<div className="form-message" role="status">{message}</div>}</section></main>;
}

function App(){
  const [session,setSession]=useState<Session|null>(null);const [checking,setChecking]=useState(true);const [recoveryMode,setRecoveryMode]=useState(false);
  useEffect(()=>{if(!supabase){setChecking(false);return;}void supabase.auth.getSession().then(({data})=>{setSession(data.session);setChecking(false);});const {data:{subscription}}=supabase.auth.onAuthStateChange((event,nextSession)=>{setSession(nextSession);if(event==="PASSWORD_RECOVERY")setRecoveryMode(true);});return()=>subscription.unsubscribe();},[]);
  if(!isSupabaseConfigured)return <div className="setup-screen"><div className="setup-card"><span className="brand-mark">UK</span><div className="eyebrow">CONFIGURATION REQUIRED</div><h1>Connect your<br/>finance workspace.</h1><p>Tambahkan VITE_SUPABASE_URL dan VITE_SUPABASE_PUBLISHABLE_KEY ke file .env.local. Jangan gunakan service-role key di browser.</p></div></div>;
  if(checking)return <div className="setup-screen"><div className="setup-card"><span className="brand-mark">UK</span><p>Memeriksa sesi aman...</p></div></div>;
  if(session&&recoveryMode)return <PasswordUpdatePanel onComplete={()=>setRecoveryMode(false)}/>;
  return session?<FinanceWorkspace session={session}/>:<AuthPanel/>;
}
export default App;
