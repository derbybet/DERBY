import React, { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router";
import { Menu, X, Home, Trophy, ReceiptText, Wallet, UserRound, ShieldCheck } from "lucide-react";
import { getSupabase } from "@/services/supabaseClient";

const items = [
  { label: "صفحه اصلی", to: "/", Icon: Home, exact: true },
  { label: "مسابقات", to: "/#matches", Icon: Trophy },
  { label: "سابقه شرط‌ها", to: "/user/bets", Icon: ReceiptText },
  { label: "کیف پول", to: "/balance", Icon: Wallet },
  { label: "حساب کاربری", to: "/account", Icon: UserRound },
];

export default function SiteNavigation() {
  const [open, setOpen] = useState(false);
  const [showAuthActions, setShowAuthActions] = useState(false);
  const [showAdminLink, setShowAdminLink] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  useEffect(() => {
    let alive = true;
    let supabase;
    try { supabase = getSupabase(); } catch { if (alive) setShowAuthActions(true); return () => { alive = false; }; }
    const syncSession = async (session) => {
      if (!alive) return;
      setShowAuthActions(!session?.user);
      if (!session?.user) { setShowAdminLink(false); return; }
      try {
        const { data: profile, error } = await supabase.from("profiles").select("role").eq("id", session.user.id).maybeSingle();
        if (alive) setShowAdminLink(!error && ["admin", "super_admin"].includes(profile?.role));
      } catch { if (alive) setShowAdminLink(false); }
    };
    supabase.auth.getSession().then(({ data }) => syncSession(data?.session));
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => { syncSession(session); });
    return () => { alive = false; subscription.unsubscribe(); };
  }, []);
  const handleLogout = async () => {
    try {
      const supabase = getSupabase();
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
      setOpen(false);
      setShowAuthActions(true);
      navigate("/login", { replace: true });
    } catch (error) {
      console.error("Logout failed:", error);
    }
  };
  const active = (item) => item.exact ? location.pathname === "/" : item.to.startsWith("/#") ? false : location.pathname === item.to || location.pathname.startsWith(item.to + "/");
  return (
    <header className="db-site-nav" dir="rtl">
      <div className="db-site-nav-inner">
        <button className="db-site-menu-toggle" aria-label={open ? "بستن منو" : "باز کردن منو"} aria-expanded={open} onClick={() => setOpen(v => !v)}>
          {open ? <X size={23}/> : <Menu size={23}/>}
        </button>
        <Link to="/" className="db-site-brand" onClick={() => setOpen(false)}>
          <span className="db-site-brand-mark">D</span><span>DERBY<span className="db-site-brand-gold">BET</span></span>
        </Link>
        {location.pathname === "/" && showAuthActions && <div className="db-site-home-actions"><Link to="/login">ورود</Link><Link to="/register">ثبت‌نام</Link></div>}
      </div>
      {open && <button className="db-site-menu-backdrop" aria-label="بستن منو" onClick={() => setOpen(false)}/>}
      <nav className={`db-site-mobile-menu ${open ? "is-open" : ""}`} aria-label="منوی موبایل">
        <div className="db-site-mobile-heading">منوی اصلی <span>DERBYBET</span></div>
        {items.map(({label,to,Icon,...rest}) => <Link key={label} to={to} onClick={() => setOpen(false)} className={`db-site-mobile-link ${active({to,...rest}) ? "is-active" : ""}`}><Icon size={19}/><span>{label}</span><b>‹</b></Link>)}
        {showAdminLink && <Link className="db-site-mobile-link" to="/admin" onClick={() => setOpen(false)}><ShieldCheck size={19}/><span>مدیریت</span><b>‹</b></Link>}
        {showAuthActions ? (location.pathname === "/" && <><Link className="db-site-mobile-link db-site-mobile-auth" to="/login" onClick={() => setOpen(false)}>ورود به حساب <b>‹</b></Link><Link className="db-site-mobile-link db-site-mobile-auth" to="/register" onClick={() => setOpen(false)}>ساخت حساب <b>‹</b></Link></>) : <button type="button" className="db-site-mobile-link db-site-mobile-auth" onClick={handleLogout}><span>خروج</span><b>↪</b></button> }
      </nav>
    </header>
  );
}
