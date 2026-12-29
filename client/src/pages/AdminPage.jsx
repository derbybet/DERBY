import Navbar from "@/components/organisms/navigation/Navbar";
import React, { useCallback, useEffect, useState } from "react";
import { NavLink, useNavigate } from "react-router";
import { Bell, RefreshCw, Check, X, ArrowDownToLine, ArrowUpFromLine } from "lucide-react";
import { getSupabase } from "@/services/supabaseClient";
import { formatCurrencyFromIRR } from "@/utils/currency";
import "@/css/account-pages.css";

const memberIdText = (value) => {
  const number = Number(value);
  return Number.isSafeInteger(number) && number >= 100000
    ? `${Math.floor(number / 1000)}.${String(number % 1000).padStart(3, "0")}`
    : "—";
};

const AdminPage = () => {
  const navigate = useNavigate();
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [adminReady, setAdminReady] = useState(false);
  const [processingId, setProcessingId] = useState(null);

  const loadNotifications = useCallback(async () => {
    try {
      const supabase = getSupabase();
      const { data, error: queryError } = await supabase.from("admin_wallet_notifications")
        .select("id,user_id,username,request_type,currency,amount,amount_irr,fee_irr,total_irr,crypto_symbol,wallet_address,created_at,read_at,status,processed_at")
        .order("created_at", { ascending: false }).limit(100);
      if (queryError) throw queryError;
      const ids = [...new Set((data || []).map(item => item.user_id).filter(Boolean))];
      let profileNumbers = {};
      if (ids.length) {
        const { data: profiles, error: profileError } = await supabase.from("profiles").select("id,member_number").in("id", ids);
        if (profileError) throw profileError;
        profileNumbers = Object.fromEntries((profiles || []).map(profile => [profile.id, profile.member_number]));
      }
      setNotifications((data || []).map(item => ({ ...item, member_number: profileNumbers[item.user_id] })));
      setError("");
    } catch (e) { setError(e?.message || "دریافت اعلان‌ها ناموفق بود."); }
    finally { setLoading(false); }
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
      } catch { if (alive) navigate("/"); }
    })();
    return () => { alive = false; };
  }, [navigate]);

  useEffect(() => {
    if (!adminReady) return;
    loadNotifications();
    const timer = setInterval(loadNotifications, 15000);
    return () => clearInterval(timer);
  }, [adminReady, loadNotifications]);

  const processRequest = async (id, action) => {
    if (processingId !== null) return;
    if (!window.confirm(action === "approve" ? "درخواست تأیید و موجودی دمو به‌روزرسانی شود؟" : "این درخواست رد شود؟")) return;
    setProcessingId(id); setError("");
    try {
      const { error: rpcError } = await getSupabase().rpc("admin_process_wallet_request", { p_request_id: id, p_action: action });
      if (rpcError) throw rpcError;
      await loadNotifications();
    } catch (e) { setError(e?.message || "پردازش درخواست ناموفق بود."); }
    finally { setProcessingId(null); }
  };

  const markRead = async (id) => {
    const { error: updateError } = await getSupabase().from("admin_wallet_notifications").update({ read_at: new Date().toISOString() }).eq("id", id);
    if (updateError) { setError(updateError.message); return; }
    setNotifications(old => old.map(item => item.id === id ? { ...item, read_at: new Date().toISOString() } : item));
  };

  if (!adminReady) return null;
  const unread = notifications.filter(item => !item.read_at).length;
  const pending = notifications.filter(item => item.status === "pending").length;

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
          <div className="db-wallet-summary"><span>در انتظار بررسی: {pending.toLocaleString("en-US")}</span><strong>{unread.toLocaleString("en-US")}</strong><small>اعلان خوانده‌نشده · بروزرسانی خودکار هر ۱۵ ثانیه</small></div>
          <div className="db-wallet-history">
            <h2>درخواست‌های کاربران</h2>
            {loading ? <p className="db-wallet-empty">در حال دریافت اعلان‌ها…</p> : notifications.length === 0 ? <p className="db-wallet-empty">هنوز درخواست مالی آزمایشی ثبت نشده است.</p> :
              <div className="db-admin-notification-list">{notifications.map(item => <article key={item.id} className={"db-admin-notification "+(item.status==="pending"?"unread":"")}>
                <div className="db-admin-notification-top">
                  <span className={"db-admin-notification-kind "+(item.request_type==="deposit"?"deposit":"withdrawal")}>
                    {item.request_type==="deposit" ? <ArrowDownToLine size={15}/> : <ArrowUpFromLine size={15}/>}
                    {item.request_type==="deposit"?"درخواست واریز":"درخواست برداشت"}
                  </span>
                  <time>{new Date(item.created_at).toLocaleString("fa-IR")}</time>
                </div>
                <strong className="db-admin-notification-user">{item.username || "کاربر"}</strong>
                <div className="db-admin-notification-details">
                  <span>شناسه کاربر: <b dir="ltr">{memberIdText(item.member_number)}</b></span>
                  <span>مبلغ پایه: <b>{formatCurrencyFromIRR(Number(item.amount), item.currency || "IRR")}</b></span>
                  <span>کارمزد ۲٪: <b>{item.request_type==="deposit"?"+":"−"} {formatCurrencyFromIRR(Number(item.fee_irr||0), item.currency || "IRR")}</b></span>
                  <span>مبلغ پرداختی/برداشتی: <b>{formatCurrencyFromIRR(Number(item.total_irr||item.amount_irr||item.amount||0), item.currency || "IRR")}</b></span>
                  <span>واحد پول حساب: <b>{item.currency || "IRR"}</b></span>
                  {item.crypto_symbol && <span>ارز دیجیتال: <b>{item.crypto_symbol}</b></span>}
                  {item.wallet_address && <span className="db-admin-wallet-address">آدرس مقصد: <b dir="ltr">{item.wallet_address}</b></span>}
                  <span>وضعیت: <b>{item.status==="pending"?"در انتظار بررسی":item.status==="approved"?"تأیید شده":item.status==="rejected"?"رد شده":"درخواست قدیمی"}</b></span>
                </div>
                {item.status==="pending" && <div className="db-admin-request-actions">
                  <button type="button" className="db-admin-approve" disabled={processingId!==null} onClick={()=>processRequest(item.id,"approve")}>{processingId===item.id?"در حال انجام…":<><Check size={14}/> تأیید و اعمال در موجودی</>}</button>
                  <button type="button" className="db-admin-reject" disabled={processingId!==null} onClick={()=>processRequest(item.id,"reject")}><X size={14}/> رد درخواست</button>
                </div>}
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
