import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router";
import { Link } from "react-router";
import { getSupabase } from "@/services/supabaseClient";
import { ArrowDownToLine, ArrowUpFromLine, History, Wallet, CheckCircle2, Copy, RefreshCw, ArrowLeft } from "lucide-react";
import "@/css/account-pages.css";
import { formatCurrencyFromIRR, formatCurrencyInput, parseCurrencyAmount, toIRR, demoAmountBounds, demoDepositAmountBounds, isDemoDepositAmountInRange, isDemoAmountInRange, demoFeeIRR, demoNetAfterFeeIRR } from "@/utils/currency";

const fmtDate = (v) => new Date(v).toLocaleString("fa-IR", { dateStyle:"medium", timeStyle:"short" });

export default function BalancePage() {
  const [section, setSection] = useState("deposit");
  const [amount, setAmount] = useState("5828000");
  const [currency, setCurrency] = useState("EUR");
  const [balance, setBalance] = useState(0);
  const [transactions, setTransactions] = useState([]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [withdrawCoin, setWithdrawCoin] = useState("USDT");
  const [withdrawAddress, setWithdrawAddress] = useState("");
  const [prices, setPrices] = useState(null);
  const [ratesLoading, setRatesLoading] = useState(false);
  const [ratesUpdated, setRatesUpdated] = useState(null);
  const navigate = useNavigate();

  const refresh = async () => {
    const supabase = getSupabase();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    const [p, w, t] = await Promise.all([
      supabase.from("profiles").select("currency").eq("id", user.id).maybeSingle(),
      supabase.from("demo_wallets").select("balance_irr").eq("user_id", user.id).maybeSingle(),
      supabase.from("demo_transactions").select("id,type,amount_irr,balance_after_irr,created_at").eq("user_id", user.id).order("created_at", { ascending:false }).limit(100)
    ]);
    const userCurrency = p.data?.currency || user.user_metadata?.currency || "EUR";
    setCurrency(userCurrency);
    setAmount(formatCurrencyInput(demoDepositAmountBounds(userCurrency).min, userCurrency));
    setBalance(Number(w.data?.balance_irr || 0));
    setTransactions(t.data || []);
  };
  useEffect(() => { refresh(); }, []);
  useEffect(() => { let alive=true; const load=async()=>{setRatesLoading(true);try{const res=await fetch("/api/crypto-prices");if(!res.ok)throw new Error();const data=await res.json();if(alive){setPrices(data.prices||null);setRatesUpdated(new Date(data.updatedAt||Date.now()));}}catch{if(alive)setPrices(null);}finally{if(alive)setRatesLoading(false);}};load();const timer=setInterval(load,60000);return()=>{alive=false;clearInterval(timer);};}, []);
  useEffect(() => {
    let alive = true;
    const pollWallet = async () => {
      try {
        const supabase = getSupabase();
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) return;
        const [walletResult, transactionsResult] = await Promise.all([
          supabase.from("demo_wallets").select("balance_irr").eq("user_id", user.id).maybeSingle(),
          supabase.from("demo_transactions").select("id,type,amount_irr,balance_after_irr,created_at").eq("user_id", user.id).order("created_at", { ascending:false }).limit(100)
        ]);
        if (walletResult.error) throw walletResult.error;
        if (transactionsResult.error) throw transactionsResult.error;
        if (alive) {
          setBalance(Number(walletResult.data?.balance_irr || 0));
          setTransactions(transactionsResult.data || []);
        }
      } catch (e) { console.error("Wallet refresh failed", e); }
    };
    const timer = setInterval(pollWallet, 15000);
    return () => { alive = false; clearInterval(timer); };
  }, []);


  const runTransaction = async () => {
    const value = toIRR(parseCurrencyAmount(amount), currency);
    if (!Number.isSafeInteger(value) || value < 1000) {
      setError("مبلغ واردشده معتبر نیست."); setMessage(""); return;
    }
    setBusy(true); setError(""); setMessage("");
    try {
      const supabase = getSupabase();
      const { data: { user }, error: userError } = await supabase.auth.getUser();
      if (userError) throw userError;
      if (!user) throw new Error("برای ثبت درخواست ابتدا وارد حساب شوید.");
      const { data: profile } = await supabase.from("profiles").select("display_name,first_name,last_name,currency").eq("id", user.id).maybeSingle();
      const username = profile?.display_name || [profile?.first_name, profile?.last_name].filter(Boolean).join(" ") || user.email?.split("@")[0] || "کاربر";
      const { error: notificationError } = await supabase.from("admin_wallet_notifications").insert({
        user_id: user.id, username, request_type: "withdrawal",
        currency: profile?.currency || currency, amount: value, amount_irr: value,
        fee_irr: demoFeeIRR(value), total_irr: value,
        crypto_symbol: withdrawCoin, wallet_address: withdrawAddress.trim()
      });
      if (notificationError) throw notificationError;
      setMessage("درخواست برداشت شما ثبت شد و برای تأیید به پنل مدیریت ارسال شد. پس از تأیید، مبلغ از موجودی آزمایشی کسر می‌شود.");
    } catch (e) { setError(e?.message || "ثبت درخواست ناموفق بود."); }
    finally { setBusy(false); }
  };

  const labels = { signup_bonus:"هدیه ثبت‌نام", demo_deposit:"واریز آزمایشی", demo_withdrawal:"برداشت آزمایشی", demo_bet:"ثبت شرط آزمایشی" };
  return <main className="db-account-page" dir="rtl">
    <div className="db-account-page-head">
      <div><span className="db-account-eyebrow">DERBYBET / DEMO WALLET</span><h1>کیف اعتبار آزمایشی</h1><p>تمام مبالغ این بخش نمایشی هستند و ارزش پول واقعی ندارند.</p></div>
      <Link to="/" className="db-account-back">بازگشت به مسابقات</Link>
    </div>
    <div className="db-wallet-layout">
      <aside className="db-wallet-sidebar">
        <div className="db-wallet-side-title"><Wallet size={18}/> مدیریت اعتبار</div>
        <button className={section==="deposit"?"active":""} onClick={()=>{setSection("deposit");setMessage("");setError("");}}><ArrowDownToLine size={17}/> واریز آزمایشی</button>
        <button className={section==="withdraw"?"active":""} onClick={()=>{setSection("withdraw");setMessage("");setError("");}}><ArrowUpFromLine size={17}/> برداشت آزمایشی</button>
        <button className={section==="history"?"active":""} onClick={()=>{setSection("history");setMessage("");setError("");}}><History size={17}/> سابقه تراکنش‌ها</button>
        <Link to="/account">اطلاعات کاربری</Link>
      </aside>
      <section className="db-wallet-content">
        <div className="db-wallet-summary"><span>موجودی فعلی</span><strong>{formatCurrencyFromIRR(balance,currency)}</strong><small>معادل نمایشی: {formatCurrencyFromIRR(balance,currency)}</small></div>
        {section === "deposit" && <div className="db-wallet-panel"><span className="db-wallet-panel-icon"><ArrowDownToLine/></span><h2>واریز آزمایشی</h2><p>مبلغ اعتبار آزمایشی را انتخاب کنید. در مرحله بعد، یکی از شش ارز دیجیتال نمایشی را انتخاب می‌کنید.</p><label>مبلغ واریز ({currency})</label><small className="db-wallet-amount-hint">حداقل {formatCurrencyInput(demoDepositAmountBounds(currency).min,currency)} و حداکثر {formatCurrencyInput(demoDepositAmountBounds(currency).max,currency)} {currency} (معادل ۲ تا ۵۰۰ دلار)</small><input inputMode="decimal" type="text" value={amount} onChange={e=>setAmount(formatCurrencyInput(e.target.value,currency))} placeholder={"مبلغ واریز به "+currency}/><button disabled={busy} onClick={()=>{const entered=parseCurrencyAmount(amount);const value=toIRR(entered,currency);if(!Number.isSafeInteger(value)||!isDemoDepositAmountInRange(entered,currency)){setError("مبلغ واریز باید حداقل معادل ۲ دلار و حداکثر معادل ۵۰۰ دلار آمریکا باشد. مبلغ را اصلاح کنید.");setMessage("");return;}setError("");navigate(`/balance/deposit?amount=${value}`);}}>ادامه و انتخاب ارز دیجیتال</button></div>}
        {section === "withdraw" && <div className="db-wallet-panel db-withdraw-panel"><span className="db-wallet-panel-icon"><ArrowUpFromLine/></span><h2>برداشت آزمایشی</h2><p>مبلغ و ارز موردنظر را انتخاب کنید و آدرس کیف پول خودتان را وارد کنید. این فرایند فقط نمایشی است و هیچ رمزارزی ارسال نمی‌شود.</p><div className="db-withdraw-balance"><span>موجودی قابل استفاده آزمایشی</span><strong>{formatCurrencyFromIRR(balance,currency)}</strong></div><label>مبلغ برداشت ({currency})</label><small className="db-wallet-amount-hint">حداقل {formatCurrencyInput(demoAmountBounds(currency).min,currency)} و حداکثر {formatCurrencyInput(demoAmountBounds(currency).max,currency)} {currency} (معادل ۵ تا ۵۰۰ دلار)</small><input inputMode="decimal" type="text" value={amount} onChange={e=>setAmount(formatCurrencyInput(e.target.value,currency))} placeholder={"مبلغ برداشت به "+currency}/><label className="db-withdraw-coin-label">ارز دیجیتال موردنظر را انتخاب کنید</label><div className="db-withdraw-coin-grid">{[{id:"USDT",name:"تتر",network:"TRC20",symbol:"₮",tone:"tether"},{id:"TRX",name:"ترون",network:"TRON",symbol:"◈",tone:"tron"},{id:"PEPE",name:"پپه",network:"ERC20",symbol:"🐸",tone:"pepe"},{id:"BNB",name:"بایننس کوین",network:"BEP20",symbol:"◆",tone:"bnb"},{id:"SOL",name:"سولانا",network:"SOLANA",symbol:"◎",tone:"sol"},{id:"XRP",name:"ریپل",network:"XRP LEDGER",symbol:"✕",tone:"xrp"}].map(coin=><button type="button" key={coin.id} className={"db-withdraw-coin-card "+(withdrawCoin===coin.id?"selected":"")} onClick={()=>setWithdrawCoin(coin.id)} aria-pressed={withdrawCoin===coin.id}><span className={"db-withdraw-coin-mark "+coin.tone}>{coin.symbol}</span><span className="db-withdraw-coin-copy"><strong>{coin.name}</strong><small>{coin.id}</small><em>{coin.network}</em></span><span className="db-withdraw-coin-check">{withdrawCoin===coin.id?"✓":""}</span></button>)}</div><div className="db-fee-breakdown"><div><span>مبلغ برداشت</span><strong>{formatCurrencyFromIRR(toIRR(parseCurrencyAmount(amount),currency),currency)}</strong></div><div><span>کارمزد ۲٪</span><strong>− {formatCurrencyFromIRR(demoFeeIRR(toIRR(parseCurrencyAmount(amount),currency)),currency)}</strong></div><div className="db-fee-net"><span>مبلغ دریافتی پس از کسر کارمزد</span><strong>{formatCurrencyFromIRR(demoNetAfterFeeIRR(toIRR(parseCurrencyAmount(amount),currency)),currency)}</strong></div></div><div className="db-withdraw-estimate"><span>مقدار تقریبی دریافتی پس از کسر کارمزد</span><strong>{prices?.[withdrawCoin]&&parseCurrencyAmount(amount)>0?(demoNetAfterFeeIRR(toIRR(parseCurrencyAmount(amount),currency))/Number(prices[withdrawCoin])).toLocaleString("en-US",{maximumFractionDigits:withdrawCoin==="PEPE"?2:8}).replace(/,/g,"/")+" "+withdrawCoin:"نرخ این ارز فعلاً در دسترس نیست"}</strong><small>{ratesUpdated?"آخرین نرخ: "+ratesUpdated.toLocaleTimeString("fa-IR"):""} {ratesLoading?" · در حال به‌روزرسانی…":""}</small></div><label>آدرس کیف پول مقصد</label><input dir="ltr" value={withdrawAddress} onChange={e=>setWithdrawAddress(e.target.value)} placeholder="آدرس کیف پول خود را وارد کنید"/><button disabled={busy} onClick={()=>{const value=toIRR(parseCurrencyAmount(amount),currency);const min=toIRR(demoAmountBounds(currency).min,currency);const max=toIRR(demoAmountBounds(currency).max,currency);if(!Number.isSafeInteger(value)||value<min||value>max){setError("مبلغ برداشت باید معادل ۵ تا ۵۰۰ دلار آمریکا باشد.");setMessage("");return;}if(value>balance){setError("مبلغ برداشت از موجودی آزمایشی بیشتر است.");setMessage("");return;}if(!withdrawAddress.trim()){setError("لطفاً آدرس کیف پول مقصد را وارد کنید.");setMessage("");return;}if(!prices?.[withdrawCoin]){setError("نرخ این ارز در حال حاضر در دسترس نیست.");setMessage("");return;}runTransaction();}}>{busy?"در حال ثبت…":"ثبت درخواست برداشت آزمایشی"}</button><div className="db-withdraw-disclaimer">کارمزد ۲٪ از مبلغ برداشت‌شده کسر می‌شود؛ مبلغ خالص پس از کارمزد به‌عنوان دریافتی نمایش داده می‌شود و کل مبلغ واردشده از اعتبار آزمایشی کم می‌شود. انتقال واقعی انجام نمی‌شود.</div></div>}
        {section === "history" && <div className="db-wallet-history"><h2>سابقه تراکنش‌ها</h2>{transactions.length===0?<p className="db-wallet-empty">هنوز تراکنشی ثبت نشده است.</p>:<div className="db-wallet-table-wrap"><table><thead><tr><th>نوع تراکنش</th><th>مبلغ</th><th>موجودی پس از عملیات</th><th>تاریخ</th></tr></thead><tbody>{transactions.map(tx=><tr key={tx.id}><td>{labels[tx.type]||tx.type}</td><td className={tx.type==="demo_withdrawal"?"negative":"positive"}>{tx.type==="demo_withdrawal"?"−":"+"}{formatCurrencyFromIRR(tx.amount_irr,currency)}</td><td>{formatCurrencyFromIRR(tx.balance_after_irr,currency)}</td><td>{fmtDate(tx.created_at)}</td></tr>)}</tbody></table></div>}</div>}
        {message && <div className="db-wallet-success"><CheckCircle2 size={17}/>{message}</div>}
        {error && <div className="db-wallet-error">{error}</div>}
      </section>
    </div>
    <p className="db-demo-warning">اعتبار آزمایشی قابل خرید، فروش، انتقال یا برداشت واقعی نیست.</p>
  </main>;
}
