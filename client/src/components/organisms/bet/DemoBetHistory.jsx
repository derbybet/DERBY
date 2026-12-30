import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router";
import { Clock3, ReceiptText, ShieldCheck } from "lucide-react";
import { getSupabase } from "@/services/supabaseClient";
import "@/css/partner-home.css";

const HISTORY_KEY = "derbybet_demo_history";
const money = (value) => Number(value || 0).toLocaleString("en-US").replace(/,/g, "/") + " ریال";

export default function DemoBetHistory() {
  const [records, setRecords] = useState([]);
  const [ready, setReady] = useState(false);
  const [activeTab, setActiveTab] = useState("open");
  const navigate = useNavigate();

  useEffect(() => {
    let alive = true;
    const load = async () => {
      try {
        const supabase = getSupabase();
        const { data: { user }, error: authError } = await supabase.auth.getUser();
        if (authError) throw authError;
        let remote = [];
        if (user) {
          const { data, error } = await supabase.from("demo_bets")
            .select("id,user_id,record,settlement_status,selection_results,payout_irr,payout_status,created_at,settled_at")
            .eq("user_id", user.id)
            .order("created_at", { ascending: false })
            .limit(300);
          if (error) throw error;
          remote = (data || []).map((row) => ({
            ...(row.record || {}),
            id: row.id,
            userId: row.user_id,
            createdAt: row.record?.createdAt || row.created_at,
            settlementStatus: row.settlement_status,
            selectionResults: row.selection_results,
            payoutStatus: row.payout_status,
            actualReturn: Number(row.payout_irr || 0),
            settledAt: row.settled_at,
            status: row.settlement_status === "won" ? "برنده" : row.settlement_status === "lost" ? "بازنده" : "ثبت آزمایشی"
          }));
        }
        const local = JSON.parse(window.localStorage.getItem(HISTORY_KEY) || "[]");
        const remoteIds = new Set(remote.map((item) => item.id));
        const legacyOnly = (Array.isArray(local) ? local : []).filter((item) => item.userId === user?.id && !remoteIds.has(item.id));
        if (alive) {
          setRecords([...remote, ...legacyOnly]);
          setReady(true);
        }
      } catch (error) {
        console.warn("Could not load demo bet history", error);
        if (alive) {
          try { setRecords(JSON.parse(window.localStorage.getItem(HISTORY_KEY) || "[]")); } catch { setRecords([]); }
          setReady(true);
        }
      }
    };
    load();
    const timer = window.setInterval(load, 30000);
    window.addEventListener("derbybet-history-updated", load);
    window.addEventListener("storage", load);
    return () => {
      alive = false;
      window.clearInterval(timer);
      window.removeEventListener("derbybet-history-updated", load);
      window.removeEventListener("storage", load);
    };
  }, []);

  const isSettled = (record) => {
    const settlement = String(record.settlementStatus || "").toLowerCase();
    return ["won", "lost", "void", "cancelled", "canceled"].includes(settlement) ||
      ["برنده", "بازنده", "لغو شد"].some((word) => String(record.status || "").includes(word));
  };
  const isLive = (record) => {
    const times = (record.selections || []).map((s) => new Date(s.kickoff || record.createdAt).getTime()).filter(Number.isFinite);
    return times.length > 0 && times.some((time) => time <= Date.now());
  };
  // شرط تا زمان تسویه نهایی در «شرط باز» باقی می‌ماند؛ مسابقات شروع‌شده علاوه بر آن در «زنده» هم دیده می‌شوند.
  const visibleRecords = records.filter((record) => {
    if (activeTab === "settled") return isSettled(record);
    if (isSettled(record)) return false;
    if (activeTab === "live") return isLive(record);
    return activeTab === "open";
  });
  const tabs = [
    { id: "open", label: "شرط باز", count: records.filter((r) => !isSettled(r)).length },
    { id: "live", label: "زنده", count: records.filter((r) => !isSettled(r) && isLive(r)).length },
    { id: "settled", label: "تسویه‌شده", count: records.filter(isSettled).length }
  ];

  return <section className="db-demo-history" dir="rtl">
    <header><div><span>DERBYBET / BETTING CENTER</span><h2>مرکز مدیریت شرط‌ها</h2><p>وضعیت و جزئیات تمام شرط‌های آزمایشی شما</p></div><div className="db-history-header-actions"><b>{records.length} شرط</b><button type="button" className="db-history-back" onClick={() => navigate("/")}> <span aria-hidden="true">←</span> بازگشت به صفحه اصلی</button></div></header>
    <nav className="db-bet-history-tabs" aria-label="دسته‌بندی شرط‌ها">
      {tabs.map((tab) => <button type="button" key={tab.id} className={activeTab === tab.id ? "active" : ""} onClick={() => setActiveTab(tab.id)}>
        <span>{tab.label}</span><b>{tab.count}</b>
      </button>)}
    </nav>
    {!ready ? <div className="db-demo-history-empty">در حال دریافت سابقه…</div> : !visibleRecords.length ? <div className="db-demo-history-empty"><ReceiptText size={28}/><b>هنوز سابقه‌ای ثبت نشده است</b><span>پس از تأیید برگه آزمایشی، جزئیات آن در این قسمت نمایش داده می‌شود.</span></div> :
      <div className="db-demo-history-list">{visibleRecords.map((record) => <article key={record.id}>
        <div className="db-demo-history-top"><div><small>شناسه ثبت</small><b>{record.id}</b></div><span className={record.settlementStatus === "won" ? "is-won" : record.settlementStatus === "lost" ? "is-lost" : record.settlementStatus === "void" ? "is-void" : ""}><ShieldCheck size={14}/> {record.status || "ثبت آزمایشی"}</span></div>
        <div className="db-demo-history-meta"><span><Clock3 size={13}/> {new Date(record.createdAt).toLocaleString("fa-IR")}</span><b>ضریب {Number(record.combinedOdds).toFixed(2)}</b></div>
        <div className="db-demo-history-selections">{(record.selections || []).map((item, index) => {
          const outcome = record.selectionResults?.[index];
          return <div className={outcome === "won" ? "is-won" : outcome === "lost" ? "is-lost" : outcome === "void" ? "is-void" : "is-pending"} key={index}>
            <b>{item.match || item.market || "انتخاب"}</b>
            <span>{item.market ? item.market + " · " : ""}{item.selection} · {Number(item.odd).toFixed(2)}</span>
            {outcome && <strong className="db-demo-selection-result">{outcome === "won" ? "✓ درست" : outcome === "lost" ? "✕ اشتباه" : "— لغو شد"}</strong>}
          </div>;
        })}</div>
        <div className="db-demo-history-values"><div><span>مبلغ ثبت</span><b>{money(record.stake)}</b></div><div><span>سود احتمالی</span><b>{money(record.profit)}</b></div><div><span>بازگشت احتمالی</span><b>{money(record.returnAmount)}</b></div></div>
        <p>{record.settlementStatus === "won" ? (record.payoutStatus === "credited" ? "همه انتخاب‌ها درست بود؛ مبلغ برگشت به کیف پول آزمایشی اضافه شد: " + money(record.actualReturn) + "." : "همه انتخاب‌ها درست بود؛ واریز مبلغ برگشت به کیف پول در حال تلاش مجدد است.") : record.settlementStatus === "lost" ? "حداقل یک انتخاب اشتباه بود؛ مبلغ برگشتی ندارد." : record.settlementStatus === "void" ? (record.payoutStatus === "credited" ? "نتیجه رسمی در دسترس نبود؛ شرط لغو شد و مبلغ ثبت‌شده به کیف پول آزمایشی برگشت: " + money(record.actualReturn) + "." : "شرط لغو شد؛ بازگشت مبلغ به کیف پول در حال تلاش مجدد است.") : "نتیجه تا پایان مسابقه و دریافت نتیجه رسمی در انتظار است."} این مورد صرفاً آزمایشی است.</p>
      </article>)}</div>}
  </section>;
}
