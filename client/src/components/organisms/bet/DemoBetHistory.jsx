import React, { useEffect, useState } from "react";
import { Clock3, ReceiptText, ShieldCheck } from "lucide-react";
import "@/css/partner-home.css";

const HISTORY_KEY = "derbybet_demo_history";
const money = (value) => Number(value || 0).toLocaleString("en-US").replace(/,/g, "/") + " ریال";

export default function DemoBetHistory() {
  const [records, setRecords] = useState([]);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const load = () => {
      try {
        const value = JSON.parse(window.localStorage.getItem(HISTORY_KEY) || "[]");
        setRecords(Array.isArray(value) ? value : []);
      } catch { setRecords([]); }
      setReady(true);
    };
    load();
    window.addEventListener("derbybet-history-updated", load);
    window.addEventListener("storage", load);
    return () => {
      window.removeEventListener("derbybet-history-updated", load);
      window.removeEventListener("storage", load);
    };
  }, []);
  return <section className="db-demo-history" dir="rtl">
    <header><div><span>DERBYBET / ACTIVITY</span><h2>سابقه ثبت‌های آزمایشی</h2><p>فهرست ثبت‌های نمایشی ذخیره‌شده در همین مرورگر</p></div><b>{records.length} مورد</b></header>
    {!ready ? <div className="db-demo-history-empty">در حال دریافت سابقه…</div> : !records.length ? <div className="db-demo-history-empty"><ReceiptText size={28}/><b>هنوز سابقه‌ای ثبت نشده است</b><span>پس از تأیید برگه آزمایشی، جزئیات آن در این قسمت نمایش داده می‌شود.</span></div> :
      <div className="db-demo-history-list">{records.map((record) => <article key={record.id}>
        <div className="db-demo-history-top"><div><small>شناسه ثبت</small><b>{record.id}</b></div><span><ShieldCheck size={14}/> {record.status || "ثبت آزمایشی"}</span></div>
        <div className="db-demo-history-meta"><span><Clock3 size={13}/> {new Date(record.createdAt).toLocaleString("fa-IR")}</span><b>ضریب {Number(record.combinedOdds).toFixed(2)}</b></div>
        <div className="db-demo-history-selections">{(record.selections || []).map((item, index) => <div key={index}><b>{item.match || item.market || "انتخاب"}</b><span>{item.market ? item.market + " · " : ""}{item.selection} · {Number(item.odd).toFixed(2)}</span></div>)}</div>
        <div className="db-demo-history-values"><div><span>مبلغ ثبت</span><b>{money(record.stake)}</b></div><div><span>سود احتمالی</span><b>{money(record.profit)}</b></div><div><span>بازگشت احتمالی</span><b>{money(record.returnAmount)}</b></div></div>
        <p>این مورد صرفاً آزمایشی است و هیچ تراکنش یا پرداختی انجام نشده است.</p>
      </article>)}</div>}
  </section>;
}
