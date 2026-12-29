import React, { useEffect, useState } from "react";
import { Clock3, ReceiptText, ShieldCheck } from "lucide-react";
import "@/css/partner-home.css";

const HISTORY_KEY = "derbybet_demo_history";
const SUPABASE_URL = "https://mnhrljqoejijuiuhiwni.supabase.co";
const SUPABASE_KEY = "sb_publishable_1_lPCnLZJsg6nc3g3i4iMQ_iNEEXXMi";
const money = (value) => Number(value || 0).toLocaleString("en-US").replace(/,/g, "/") + " ریال";
const isFinal = (status) => /^(finished|complete|completed|ended|ft|aet|pen)$/i.test(String(status || ""));

function evaluate(selection, homeScore, awayScore) {
  const key = String(selection.marketKey || "").toLowerCase();
  const pick = String(selection.selection || "").trim().toLowerCase();
  const home = Number(homeScore), away = Number(awayScore), total = home + away;
  if (!Number.isFinite(home) || !Number.isFinite(away)) return null;
  const homeName = String(selection.home || "").trim().toLowerCase();
  const awayName = String(selection.away || "").trim().toLowerCase();
  const homeWin = home > away, awayWin = away > home, draw = home === away;
  if (key === "1x2") return (pick === "1" || pick === homeName) ? homeWin : (pick === "2" || pick === awayName) ? awayWin : (pick === "x" || pick === "draw") ? draw : null;
  if (key === "double_chance") return /home or draw|1x/.test(pick) ? homeWin || draw : /draw or away|x2/.test(pick) ? awayWin || draw : /home or away|12/.test(pick) ? homeWin || awayWin : null;
  if (key === "btts") return /^(yes|true)$/.test(pick) ? home > 0 && away > 0 : /^(no|false)$/.test(pick) ? home === 0 || away === 0 : null;
  if (key === "totals") {
    const line = Number((pick.match(/[0-9]+(?:\.[0-9]+)?/) || [])[0]);
    if (!Number.isFinite(line)) return null;
    return /over/.test(pick) ? total > line : /under/.test(pick) ? total < line : null;
  }
  if (key === "draw_no_bet") return /draw/.test(pick) ? null : pick === homeName ? homeWin : pick === awayName ? awayWin : null;
  return null;
}

export default function DemoBetHistory() {
  const [records, setRecords] = useState([]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let alive = true;
    const load = () => {
      try {
        const value = JSON.parse(window.localStorage.getItem(HISTORY_KEY) || "[]");
        if (alive) setRecords(Array.isArray(value) ? value : []);
      } catch { if (alive) setRecords([]); }
      if (alive) setReady(true);
    };

    const settle = async () => {
      try {
        const current = JSON.parse(window.localStorage.getItem(HISTORY_KEY) || "[]");
        if (!Array.isArray(current) || !current.length) return;
        let changed = false;
        const updated = await Promise.all(current.map(async (record) => {
          if (record.settlementStatus || !(record.selections || []).length || (record.selections || []).some((s) => !s.matchId)) return record;
          const ids = [...new Set(record.selections.map((s) => String(s.matchId)))];
          const results = await Promise.all(ids.map(async (id) => {
            try {
              const response = await fetch(SUPABASE_URL + "/functions/v1/oddsgrid-preview?mode=match-detail&match_id=" + encodeURIComponent(id) + "&sport_key=football", { headers: { apikey: SUPABASE_KEY, Accept: "application/json" } });
              if (!response.ok) return null;
              const payload = await response.json();
              return payload?.match || null;
            } catch { return null; }
          }));
          const byId = new Map(ids.map((id, index) => [id, results[index]]));
          const outcomes = record.selections.map((selection) => {
            const result = byId.get(String(selection.matchId));
            if (!result || !isFinal(result.status)) return null;
            return evaluate(selection, result.homeScore, result.awayScore);
          });
          if (outcomes.some((value) => value === null)) return record;
          changed = true;
          const won = outcomes.every(Boolean);
          return { ...record, settlementStatus: won ? "won" : "lost", status: won ? "برنده" : "بازنده", settledAt: new Date().toISOString(), actualReturn: won ? record.returnAmount : 0 };
        }));
        if (alive && changed) {
          window.localStorage.setItem(HISTORY_KEY, JSON.stringify(updated));
          setRecords(updated);
          window.dispatchEvent(new Event("derbybet-history-updated"));
        }
      } catch (error) {
        console.warn("Could not settle demo bet history", error);
      }
    };

    load();
    settle();
    const settlementTimer = window.setInterval(settle, 90000);
    window.addEventListener("derbybet-history-updated", load);
    window.addEventListener("storage", load);
    return () => {
      alive = false;
      window.clearInterval(settlementTimer);
      window.removeEventListener("derbybet-history-updated", load);
      window.removeEventListener("storage", load);
    };
  }, []);

  return <section className="db-demo-history" dir="rtl">
    <header><div><span>DERBYBET / ACTIVITY</span><h2>سابقه ثبت‌های آزمایشی</h2><p>فهرست ثبت‌های نمایشی ذخیره‌شده در همین مرورگر</p></div><b>{records.length} مورد</b></header>
    {!ready ? <div className="db-demo-history-empty">در حال دریافت سابقه…</div> : !records.length ? <div className="db-demo-history-empty"><ReceiptText size={28}/><b>هنوز سابقه‌ای ثبت نشده است</b><span>پس از تأیید برگه آزمایشی، جزئیات آن در این قسمت نمایش داده می‌شود.</span></div> :
      <div className="db-demo-history-list">{records.map((record) => <article key={record.id}>
        <div className="db-demo-history-top"><div><small>شناسه ثبت</small><b>{record.id}</b></div><span className={record.settlementStatus === "won" ? "is-won" : record.settlementStatus === "lost" ? "is-lost" : ""}><ShieldCheck size={14}/> {record.status || "ثبت آزمایشی"}</span></div>
        <div className="db-demo-history-meta"><span><Clock3 size={13}/> {new Date(record.createdAt).toLocaleString("fa-IR")}</span><b>ضریب {Number(record.combinedOdds).toFixed(2)}</b></div>
        <div className="db-demo-history-selections">{(record.selections || []).map((item, index) => <div key={index}><b>{item.match || item.market || "انتخاب"}</b><span>{item.market ? item.market + " · " : ""}{item.selection} · {Number(item.odd).toFixed(2)}</span></div>)}</div>
        <div className="db-demo-history-values"><div><span>مبلغ ثبت</span><b>{money(record.stake)}</b></div><div><span>سود احتمالی</span><b>{money(record.profit)}</b></div><div><span>بازگشت احتمالی</span><b>{money(record.returnAmount)}</b></div></div>
        <p>{record.settlementStatus === "won" ? "نتیجه نهایی: شرط برنده شد. مبلغ برگشت محاسباتی: " + money(record.actualReturn) + "." : record.settlementStatus === "lost" ? "نتیجه نهایی: شرط بازنده شد. مبلغ برگشتی: ۰ ریال." : "نتیجه تا پایان مسابقه و دریافت نتیجه رسمی در انتظار است."} این مورد صرفاً آزمایشی است.</p>
      </article>)}</div>}
  </section>;
}
