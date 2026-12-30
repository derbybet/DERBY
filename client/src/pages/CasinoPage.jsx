import React from "react";
import { useNavigate } from "react-router";
import "../css/partner-home.css";

export default function CasinoPage() {
  const navigate = useNavigate();
  return <main className="db-casino-page">
    <div className="db-casino-glow"/>
    <section className="db-casino-card">
      <div className="db-casino-brand">DERBY<span>BET</span></div>
      <div className="db-casino-emblem">♛</div>
      <div className="db-casino-kicker">DERBYBET · CASINO</div>
      <h1>به‌زودی</h1>
      <p>بخش کازینو در حال آماده‌سازی است.</p>
      <div className="db-casino-line"/>
      <button type="button" onClick={() => navigate("/")}>بازگشت به مسابقات</button>
    </section>
    <nav className="db-mobile-dock" aria-label="ناوبری اصلی">
      <a href="/" onClick={(event) => { event.preventDefault(); navigate("/"); }}><span>⚽</span><b>مسابقات</b></a>
      <a href="/#matches" onClick={(event) => { event.preventDefault(); navigate("/"); }}><span>🔴</span><b>زنده</b></a>
      <a className="db-dock-active" href="/casino" onClick={(event) => event.preventDefault()}><span>♛</span><b>کازینو</b></a>
      <a href="/user/bets" onClick={(event) => { event.preventDefault(); navigate("/user/bets"); }}><span>▤</span><b>سابقه شرط</b></a>
      <a href="#more" onClick={(event) => event.preventDefault()}><span>☷</span><b>بیشتر</b></a>
    </nav>
  </main>;
}
