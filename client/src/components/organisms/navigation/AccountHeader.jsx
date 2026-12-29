import React, { useEffect, useState } from "react";
import { Link } from "react-router";
import { getSupabase } from "@/services/supabaseClient";
import { Wallet, UserRound, LogOut, Languages, Menu, X, Home, Trophy, ReceiptText } from "lucide-react";
import "@/css/account-pages.css";
import { formatCurrencyFromIRR } from "@/utils/currency";
import { useLanguage, LANGUAGES } from "@/context/languageContext";

const RATES = { IRR: 1, USD: 2914000, EUR: 3113000, GBP: 3728500, TRY: 56500, AED: 793500 };
const formatBalance = (irr, currency) => new Intl.NumberFormat("en-US", {
  style: "currency", currency,
  minimumFractionDigits: currency === "IRR" ? 0 : 2,
  maximumFractionDigits: currency === "IRR" ? 0 : 2
}).format(Number(irr || 0) / (RATES[currency] || 1));

const mainLinks = [
  { to: "/", label: "صفحه اصلی", Icon: Home },
  { to: "/#matches", label: "مسابقات", Icon: Trophy },
  { to: "/user/bets", label: "سابقه شرط‌ها", Icon: ReceiptText },
  { to: "/balance", label: "کیف پول", Icon: Wallet }
];

export default function AccountHeader() {
  const [account, setAccount] = useState(null);
  const [ready, setReady] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const { language, setLanguage } = useLanguage();

  useEffect(() => {
    let alive = true;
    let supabase;
    try { supabase = getSupabase(); }
    catch (error) {
      console.error("Account header auth initialization:", error);
      if (alive) setReady(true);
      return () => { alive = false; };
    }
    const load = async (session) => {
      if (!session?.user) { if (alive) setAccount(null); return; }
      const [profileResult, walletResult] = await Promise.all([
        supabase.from("profiles").select("first_name,last_name,currency,member_number").eq("id", session.user.id).maybeSingle(),
        supabase.from("demo_wallets").select("balance_irr").eq("user_id", session.user.id).maybeSingle()
      ]);
      const profile = profileResult.data;
      if (alive) setAccount({
        id: session.user.id,
        name: [profile?.first_name, profile?.last_name].filter(Boolean).join(" ") || session.user.email || "حساب کاربری",
        memberNumber: profile?.member_number,
        currency: profile?.currency || session.user.user_metadata?.currency || "EUR",
        balanceIrr: Number(walletResult.data?.balance_irr || 0)
      });
    };
    supabase.auth.getSession().then(({ data }) => load(data.session)).finally(() => { if (alive) setReady(true); });
    const { data: auth } = supabase.auth.onAuthStateChange((_event, session) => { load(session); if (alive) setReady(true); });
    const refresh = () => { supabase.auth.getSession().then(({ data }) => load(data.session)); };
    window.addEventListener("demo-wallet-updated", refresh);
    return () => { alive = false; auth.subscription?.unsubscribe(); window.removeEventListener("demo-wallet-updated", refresh); };
  }, []);

  if (!ready || !account) return null;
  const memberId = Number(account.memberNumber);
  const memberIdLabel = Number.isSafeInteger(memberId) && memberId >= 100000
    ? `${Math.floor(memberId / 1000)}.${String(memberId % 1000).padStart(3, "0")}`
    : "—";
  return <header className="db-global-accountbar" dir="rtl">
    <Link to="/" className="db-global-brand" aria-label="DerbyBet صفحه اصلی">DERBY<span>BET</span></Link>
    <nav className="db-global-nav" aria-label="منوی اصلی">
      {mainLinks.map(({ to, label, Icon }) => <Link key={to} to={to} onClick={() => setMenuOpen(false)}><Icon size={15}/><span>{label}</span></Link>)}
    </nav>
    <div className="db-global-actions">
      <Link to="/account" className="db-global-user" title="حساب کاربری">
        <UserRound size={16}/>
        <span className="db-global-user-copy"><small>شناسه: {memberIdLabel}</small><b>{account.name}</b></span>
      </Link>
      <label className="db-language-switch" aria-label="زبان سایت">
        <Languages size={15}/>
        <select value={language} onChange={(event) => setLanguage(event.target.value)} aria-label="زبان سایت">
          {LANGUAGES.map(item => <option key={item.code} value={item.code}>{item.code.toUpperCase()} · {item.label}</option>)}
        </select>
      </label>
      <Link to="/balance" className="db-global-balance" title="کیف پول آزمایشی">
        <Wallet size={16}/>
        <span><small>موجودی آزمایشی</small><b>{formatCurrencyFromIRR(account.balanceIrr, account.currency)}</b></span>
      </Link>
      <button className="db-global-logout" type="button" title="خروج از حساب" onClick={async () => { await getSupabase().auth.signOut(); setAccount(null); }}>
        <LogOut size={15}/>
      </button>
      <button className="db-global-menu-toggle" type="button" aria-label={menuOpen ? "بستن منو" : "باز کردن منو"} aria-expanded={menuOpen} onClick={() => setMenuOpen(v => !v)}>
        {menuOpen ? <X size={21}/> : <Menu size={21}/>}
      </button>
    </div>
    {menuOpen && <nav className="db-global-mobile-menu" aria-label="منوی موبایل">
      {mainLinks.map(({ to, label, Icon }) => <Link key={to} to={to} onClick={() => setMenuOpen(false)}><Icon size={17}/>{label}</Link>)}
      <Link to="/account" onClick={() => setMenuOpen(false)}><UserRound size={17}/>حساب کاربری</Link>
    </nav>}
  </header>;
}
