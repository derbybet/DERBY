import AuthContext from "@/context/authContext";
import React, { useContext, useState } from "react";
import { Link, useNavigate } from "react-router";
import { Button } from "@/components/ui/button";
import UserNavigationMenu from "./UserNavigationMenu";

const Navbar = () => {
  const { user, logout } = useContext(AuthContext);
  const navigate = useNavigate();
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  return (
    <nav className="derby-navbar" dir="rtl">
      <div className="derby-navbar-inner">
        <Link to="/" className="derby-brand" aria-label="دربی بت">
          <span className="derby-brand-mark">D</span>
          <span><span className="derby-brand-name block">DERBY BET</span><span className="derby-brand-sub block">SPORTS EXPERIENCE</span></span>
        </Link>
        <div className="derby-nav-links">
          <Link to="/" className="derby-nav-link active">صفحه اصلی</Link>
          <Link to="/" className="derby-nav-link">مسابقات</Link>
          <Link to="/user/bets" className="derby-nav-link">پیش‌بینی‌های من</Link>
        </div>
        <div className="derby-nav-actions">
          {user ? (
            <>
              <button className="derby-account-chip" onClick={() => navigate("/balance")}><span>موجودی</span><strong>{user.balance} $</strong></button>
              <UserNavigationMenu user={user} />
              <Button onClick={logout} className="derby-primary-btn">خروج</Button>
            </>
          ) : (
            <>
              <Link to="/login" className="derby-ghost-btn">ورود</Link>
              <Link to="/register" className="derby-primary-btn">ثبت‌نام</Link>
            </>
          )}
          <button className="derby-ghost-btn md:hidden" onClick={() => setIsMenuOpen(!isMenuOpen)} aria-label="باز کردن منو">☰</button>
        </div>
      </div>
      {isMenuOpen && <div className="derby-panel p-4 mx-3 flex flex-col gap-3 md:hidden"><Link to="/">صفحه اصلی</Link><Link to="/user/bets">پیش‌بینی‌های من</Link>{user && <button onClick={logout}>خروج</button>}</div>}
    </nav>
  );
};
export default Navbar;
