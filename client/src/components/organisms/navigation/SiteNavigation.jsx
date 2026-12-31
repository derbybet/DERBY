import React, { useState } from "react";
import { Link, useLocation } from "react-router";
import { Menu, X, Home, Trophy, ReceiptText, Wallet, UserRound } from "lucide-react";

const items = [
  { label: "صفحه اصلی", to: "/", Icon: Home, exact: true },
  { label: "مسابقات", to: "/#matches", Icon: Trophy },
  { label: "سابقه شرط‌ها", to: "/user/bets", Icon: ReceiptText },
  { label: "کیف پول", to: "/balance", Icon: Wallet },
  { label: "حساب کاربری", to: "/account", Icon: UserRound },
];

export default function SiteNavigation() {
  const [open, setOpen] = useState(false);
  const location = useLocation();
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
        {location.pathname === "/" && <div className="db-site-home-actions"><Link to="/login">ورود</Link><Link to="/register">ثبت‌نام</Link></div>}
      </div>
      {open && <button className="db-site-menu-backdrop" aria-label="بستن منو" onClick={() => setOpen(false)}/>}
      <nav className={`db-site-mobile-menu ${open ? "is-open" : ""}`} aria-label="منوی موبایل">
        <div className="db-site-mobile-heading">منوی اصلی <span>DERBYBET</span></div>
        {items.map(({label,to,Icon,...rest}) => <Link key={label} to={to} onClick={() => setOpen(false)} className={`db-site-mobile-link ${active({to,...rest}) ? "is-active" : ""}`}><Icon size={19}/><span>{label}</span><b>‹</b></Link>)}
        {location.pathname === "/" && <><Link className="db-site-mobile-link db-site-mobile-auth" to="/login" onClick={() => setOpen(false)}>ورود به حساب <b>‹</b></Link><Link className="db-site-mobile-link db-site-mobile-auth" to="/register" onClick={() => setOpen(false)}>ساخت حساب <b>‹</b></Link></>}
      </nav>
    </header>
  );
}
