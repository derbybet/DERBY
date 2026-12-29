import React, { useEffect, useState } from "react";
import { Link } from "react-router";
import { getSupabase } from "@/services/supabaseClient";
import { Wallet, UserRound, LogOut } from "lucide-react";
import "@/css/account-pages.css";
import { formatCurrencyFromIRR } from "@/utils/currency";

const RATES = { IRR: 1, USD: 2914000, EUR: 3113000, GBP: 3728500, TRY: 56500, AED: 793500 };
const formatBalance = (irr, currency) => new Intl.NumberFormat("en-US", {
  style: "currency", currency,
  minimumFractionDigits: currency === "IRR" ? 0 : 2,
  maximumFractionDigits: currency === "IRR" ? 0 : 2
}).format(Number(irr || 0) / (RATES[currency] || 1));

export default function AccountHeader() {
  const [account, setAccount] = useState(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let alive = true;
    let supabase;
    try {
      supabase = getSupabase();
    } catch (error) {
      console.error("Account header auth initialization:", error);
      if (alive) setReady(true);
      return () => { alive = false; };
    }
    const load = async (session) => {
      if (!session?.user) {
        if (alive) setAccount(null);
        return;
      }
      const [profileResult, walletResult] = await Promise.all([
        supabase.from("profiles").select("first_name,last_name,currency,member_number").eq("id", session.user.id).maybeSingle(),
        supabase.from("demo_wallets").select("balance_irr").eq("user_id", session.user.id).maybeSingle()
      ]);
      const profile = profileResult.data;
      if (alive) setAccount({
        id: session.user.id,
        name: [profile?.first_name, profile?.last_name].filter(Boolean).join(" ") || session.user.email || "My account",
        memberNumber: profile?.member_number,
        currency: profile?.currency || session.user.user_metadata?.currency || "EUR",
        balanceIrr: Number(walletResult.data?.balance_irr || 0)
      });
    };
    supabase.auth.getSession().then(({ data }) => load(data.session)).finally(() => { if (alive) setReady(true); });
    const { data: auth } = supabase.auth.onAuthStateChange((_event, session) => {
      load(session);
      if (alive) setReady(true);
    });
    const refresh = () => {
      supabase.auth.getSession().then(({ data }) => load(data.session));
    };
    window.addEventListener("demo-wallet-updated", refresh);
    return () => {
      alive = false;
      auth.subscription?.unsubscribe();
      window.removeEventListener("demo-wallet-updated", refresh);
    };
  }, []);

  if (!ready || !account) return null;
  return <div className="db-global-accountbar" dir="ltr">
    <Link to="/account" className="db-global-user" title="Account settings">
      <UserRound size={16}/>
      <span className="db-global-user-copy"><small>شناسه: {`${new Intl.NumberFormat("fa-IR", { useGrouping: false }).format(Math.floor(Number(account.memberNumber || 100000) / 1000))}.${new Intl.NumberFormat("fa-IR", { minimumIntegerDigits: 3, useGrouping: false }).format(Number(account.memberNumber || 100000) % 1000)}`}</small><b>{account.name}</b></span>
    </Link>
    <Link to="/balance" className="db-global-balance" title="Open demo wallet">
      <Wallet size={16}/>
      <span><small>DEMO BALANCE</small><b>{formatCurrencyFromIRR(account.balanceIrr, account.currency)}</b></span>
    </Link>
    <button className="db-global-logout" type="button" title="Sign out" onClick={async () => { await getSupabase().auth.signOut(); setAccount(null); }}>
      <LogOut size={15}/>
    </button>
  </div>;
}
