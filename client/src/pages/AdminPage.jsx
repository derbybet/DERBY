import Navbar from "@/components/organisms/navigation/Navbar";
import React, { useCallback, useEffect, useState } from "react";
import { NavLink, useNavigate } from "react-router";
import { Bell, RefreshCw, Check, ArrowDownToLine, ArrowUpFromLine } from "lucide-react";
import { getSupabase } from "@/services/supabaseClient";
import { formatCurrencyFromIRR } from "@/utils/currency";
import "@/css/account-pages.css";

const AdminPage = () => {
  const navigate = useNavigate();
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [adminReady, setAdminReady] = useState(false);

  const loadNotifications = useCallback(async () => {
    try {
      const { data, error: queryError } = await getSupabase()
        .from("admin_wallet_notifications")
        .select("id,user_id,username,request_type,currency,amount,amount_irr,fee_irr,total_irr,crypto_symbol,wallet_address,created_at,read_at")
        .order("created_at", { ascending: false }).limit(100);
      if (queryError) throw queryError;
      setNotifications(data || []);
      setError("");
    } catch (e) {
      setError(e?.message || "دریافت اعلان‌ها ناموفق بود.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const supabase = getSupabase();
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) { navigate("/login"); return; }
        const { data: profile, error: profileError } = await supabase.from("profiles").select("role").eq("id", user.id).maybeSingle();
        if (profileError) throw profileError;
        if (!["admin", "super_admin"].includes(profile?.role)) { navigate("/"); return; }
        if (alive) setAdminReady(true);
      } catch {
        if (alive) navigate("/");
      }
    })();
    return () => { alive = false; };
  }, [navigate]);

  useEffect(() => {
    if (!adminReady) return;
    loadNotifications();
    const timer = setInterval(loadNotifications, 15000);
    return () => clearInterval(timer);
  }, [adminReady, loadNotifications]);

  const markRead = async (id) => {
    const { error: updateError } = await getSupabase().from("admin_wallet_notifications")
      .update({ read_at: new Date().toISOString() }).eq("id", id);
    if (updateError) { setError(updateError.message); return; }
    setNotifications(old => old.map(item => item.id === id ? { ...item, read_at: new Date().toISOString() } : item));
  };

  if (!adminReady) return null;
  const unread = notifications.filter(item => !item.read_at).length;

  return <>
    <Navbar />
    <main className="db-account-page" dir="rtl">
      <div className="db-account-page-head">
        <div><span className="db-account-eyebrow">DERBYBET / ADMINISTRATION</span><h1>مرکز مدیریت</h1><p>درخواست‌های مالی آزمایشی کاربران و اعلان‌های جدید.</p></div>
        <button className="db-account-back" type="button" onClick={loadNotifications}><RefreshCw size={15}/> به‌روزرسانی</button>
      </div>
      <div className="db-wallet-layout">
        <aside className="db-wallet-sidebar">
          <div className="db-wallet-side-title"><Bell size={18}/> منوی مدیریت</div>
          <NavLink to="/admin" className="active">اعلان‌های مالی</NavLink>
          <NavLink to="/admin/sports">Sports</NavLink>
          <NavLink to="/admin/leagues">Leagues</NavLink>
          <NavLink to="/admin/matches">Matches</NavLink>
          <NavLink to="/admin/odds">Odds</NavLink>
        </aside>
        <section className="db-wallet-content">
          <div className="db-wallet-summary"><span>اعلان‌های خوانده‌نشده</span><strong>{unread.toLocaleString("fa-IR")}</strong><small>واریز و برداشت آزمایشی · بروزرسانی خودکار هر ۱۵ ثانیه</small></div>
          <div className="db-wallet-history">
            <h2>درخواست‌های کاربران</h2>
            {loading ? <p className="db-wallet-empty">در حال دریافت اعلان‌ها…</p> : notifications.length === 0 ? <p className="db-wallet-empty">هنوز درخواست مالی آزمایشی ثبت نشده است.</p> :
              <div className="db-admin-notification-list">{notifications.map(item => <article key={item.id} className={"db-admin-notification "+(!item.read_at?"unread":"")}>
                <div className="db-admin-notification-top">
                  <span className={"db-admin-notification-kind "+(item.request_type==="deposit"?"deposit":"withdrawal")}>
                    {item.request_type==="deposit" ? <ArrowDownToLine size={15}/> : <ArrowUpFromLine size={15}/>}
                    {item.request_type==="deposit"?"درخواست واریز":"درخواست برداشت"}
                  </span>
                  <time>{new Date(item.created_at).toLocaleString("fa-IR")}</time>
                </div>
                <strong className="db-admin-notification-user">{item.username || "کاربر"} </strong>
                <div className="db-admin-notification-details">
                  <span>مبلغ پایه: <b>{formatCurrencyFromIRR(Number(item.amount), item.currency || "IRR")}</b></span>\n                  <span>کارمزد ۲٪: <b>{item.request_type==="deposit"?"+":"−"} {formatCurrencyFromIRR(Number(item.fee_irr||0), item.currency || "IRR")}</b></span>\n                  <span>مبلغ نهایی: <b>{formatCurrencyFromIRR(Number(item.request_type==="deposit"?(item.total_irr||item.amount_irr):(Number(item.amount||0)-Number(item.fee_irr||0))), item.currency || "IRR")}</b></span>
                  <span>واحد پول حساب: <b>{item.currency || "IRR"}</b></span>
                  {item.crypto_symbol && <span>ارز دیجیتال: <b>{item.crypto_symbol}</b></span>}
                  {item.wallet_address && <span className="db-admin-wallet-address">آدرس مقصد: <b dir="ltr">{item.wallet_address}</b></span>}
                </div>
                {!item.read_at && <button type="button" className="db-admin-mark-read" onClick={() => markRead(item.id)}><Check size={14}/> علامت‌گذاری به‌عنوان خوانده‌شده</button>}
              </article>)}</div>}
            {error && <div className="db-wallet-error">{error}</div>}
          </div>
        </section>
      </div>
    </main>
  </>;
};

export default AdminPage;
