import HomeContent from "@/components/organisms/HomeContent";
import LeftPanel from "@/components/organisms/panels/LeftPanel";
import Navbar from "@/components/organisms/navigation/Navbar";
import RightPanel from "@/components/organisms/panels/RightPanel";
import { BetsProvider } from "@/context/betsContext";
import React from "react";
import { Link } from "react-router";

const HomePage = () => (
  <div className="derby-app-shell" dir="rtl">
    <Navbar />
    <BetsProvider>
      <main className="derby-main-grid">
        <section className="derby-side-column"><LeftPanel /></section>
        <section className="derby-content-column"><HomeContent /></section>
        <section className="derby-side-column"><RightPanel /></section>
      </main>
      <nav className="derby-mobile-bottom" aria-label="ناوبری اصلی">
        <Link className="active" to="/">⌂<span>خانه</span></Link>
        <Link to="/user/bets">▤<span>پیش‌بینی‌ها</span></Link>
        <Link to="/balance">◈<span>کیف پول</span></Link>
        <Link to="/login">♙<span>حساب</span></Link>
      </nav>
    </BetsProvider>
  </div>
);
export default HomePage;
