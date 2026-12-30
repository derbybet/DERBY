import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router";
import { Clock3, ReceiptText, ShieldCheck } from "lucide-react";
import { getSupabase } from "@/services/supabaseClient";
import "@/css/partner-home.css";

const HISTORY_KEY = "derbybet_demo_history";
const REMOVED_LEGACY_BETS = new Set(["DB-1798575816531","DB-1798575456964","DB-1798575079651","DB-1798575041864"]);
const money = (value) => Number(value || 0).toLocaleString("en-US").replace(/,/g, "/") + " ریال";
const isFinal = (status) => /^(finished|complete|completed|ended|ft|aet|pen|awarded)$/i.test(String(status || "").trim());

const resultCache = new Map();
const normalizeTeam = (value) => String(value || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");
async function loadFootballDataDay(date) {
  if (resultCache.has(date)) return resultCache.get(date);
  const task = (async () => {
    const params = new URLSearchParams({ sport: "football", date, limit: "200" });
    const response = await fetch("https://sportscore.com/api/v1/fixtures/?" + params.toString(), {
      headers: { Accept: "application/json" },
      cache: "no-store"
    });
    if (!response.ok) return [];
    const payload = await response.json();
    return Array.isArray(payload?.matches) ? payload.matches : [];
  })().catch(() => []);
  resultCache.set(date, task);
  const rows = await task;
  resultCache.set(date, rows);
  return rows;
}
async function resolveFinalMatch(selection, record) {
  const created = new Date(selection.kickoff || record.createdAt);
  if (Number.isNaN(created.getTime())) return null;
  const date = created.toISOString().slice(0, 10);
  const rows = await loadFootballDataDay(date);
  const home = normalizeTeam(selection.home);
  const away = normalizeTeam(selection.away);
  const found = rows.find((row) => {
    const rowHome = normalizeTeam(row?.home);
    const rowAway = normalizeTeam(row?.away);
    return rowHome && rowAway && (
      (rowHome === home && rowAway === away) ||
      (rowHome.includes(home) && rowAway.includes(away)) ||
      (home.includes(rowHome) && away.includes(rowAway))
    );
  });
  if (!found || !isFinal(found?.status)) return null;
  const homeScore = found?.home_score;
  const awayScore = found?.away_score;
  if (homeScore == null || awayScore == null || !Number.isFinite(Number(homeScore)) || !Number.isFinite(Number(awayScore))) return null;
  return { homeScore: Number(homeScore), awayScore: Number(awayScore), status: "FT" };
}

function evaluate(selection, homeScore, awayScore) {
  const key = String(selection.marketKey || "").toLowerCase();
  const pick = String(selection.selection || "").trim().toLowerCase();
  const home = Number(homeScore), away = Number(awayScore), total = home + away;
  if (!Number.isFinite(home) || !Number.isFinite(away)) return null;
  const homeName = String(selection.home || "").trim().toLowerCase();
  const awayName = String(selection.away || "").trim().toLowerCase();
  const homeWin = home > away, awayWin = away > home, draw = home === away;
  if (key === "1x2" || key === "h2h") return (pick === "1" || pick === homeName) ? homeWin : (pick === "2" || pick === awayName) ? awayWin : (pick === "x" || pick === "draw") ? draw : null;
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
  const [activeTab, setActiveTab] = useState("open");
  const navigate = useNavigate();

  useEffect(() => {
    let alive = true;
    const load = () => {
      try {
        const value = JSON.parse(window.localStorage.getItem(HISTORY_KEY) || "[]");
        const cleaned = Array.isArray(value) ? value.filter((record) => !REMOVED_LEGACY_BETS.has(record.id)) : [];
        if (cleaned.length !== (Array.isArray(value) ? value.length : 0)) window.localStorage.setItem(HISTORY_KEY, JSON.stringify(cleaned));
        if (alive) setRecords(cleaned);
      } catch { if (alive) setRecords([]); }
      if (alive) setReady(true);
    };

    const settle = async () => {
      try {
        const supabase = getSupabase();
        const { data: { user }, error: userError } = await supabase.auth.getUser();
        if (userError || !user) return;
        const current = JSON.parse(window.localStorage.getItem(HISTORY_KEY) || "[]");
        if (!Array.isArray(current) || !current.length) return;
        let changed = false;
        const updated = await Promise.all(current.map(async (record) => {
          if (record.userId !== user.id) return record;

          // A winning record whose credit call previously failed is retried safely.
          if ((record.settlementStatus === "won" || record.settlementStatus === "void") && record.payoutStatus !== "credited") {
            try {
              const { error } = await supabase.rpc("demo_wallet_settle_bet", {
                p_record_id: record.id,
                p_amount_irr: Math.round(Number(record.settlementStatus === "void" ? record.actualReturn : record.returnAmount) || 0)
              });
              if (error) throw error;
              changed = true;
              return { ...record, payoutStatus: "credited", payoutCreditedAt: new Date().toISOString() };
            } catch (error) {
              console.warn("Demo bet payout will retry", error);
              return { ...record, payoutStatus: "pending" };
            }
          }

          if (record.settlementStatus || !(record.selections || []).length || (record.selections || []).some((s) => !s.matchId)) return record;
          const outcomes = await Promise.all(record.selections.map(async (selection) => {
            // OddsGrid removes finished events from its free odds feed. Resolve final
            // scores from the football results feed using the stored team names/date.
            const finalMatch = await resolveFinalMatch(selection, record);
            if (!finalMatch) return null;
            return evaluate(selection, finalMatch.homeScore, finalMatch.awayScore);
          }));
          if (outcomes.some((value) => value === null)) {
            // Give the results provider time to publish a final score. If no
            // official result is available 24 hours after kickoff, void the
            // demo slip and refund its original stake exactly once.
            const kickoffs = (record.selections || []).map((s) => new Date(s.kickoff || record.createdAt).getTime());
            const latestKickoff = Math.max(...kickoffs);
            const refundDue = Number.isFinite(latestKickoff) && Date.now() >= latestKickoff + 24 * 60 * 60 * 1000;
            if (!refundDue) return record;
            const refundAmount = Math.round(Number(record.stake) || 0);
            if (refundAmount < 1) return record;
            const voidRecord = {
              ...record,
              settlementStatus: "void",
              status: "لغو شد · مبلغ برگشت خورد",
              settledAt: new Date().toISOString(),
              selectionResults: (record.selections || []).map(() => "void"),
              actualReturn: refundAmount,
              payoutStatus: "pending"
            };
            try {
              const { error } = await supabase.rpc("demo_wallet_settle_bet", {
                p_record_id: record.id,
                p_amount_irr: refundAmount
              });
              if (error) throw error;
              changed = true;
              return { ...voidRecord, payoutStatus: "credited", payoutCreditedAt: new Date().toISOString() };
            } catch (error) {
              console.warn("Demo bet refund will retry", error);
              changed = true;
              return voidRecord;
            }
          }

          const won = outcomes.every(Boolean);
          let next = {
            ...record,
            settlementStatus: won ? "won" : "lost",
            status: won ? "برنده" : "بازنده",
            settledAt: new Date().toISOString(),
            selectionResults: outcomes.map((value) => value ? "won" : "lost"),
            actualReturn: won ? Math.round(Number(record.returnAmount) || 0) : 0,
            payoutStatus: won ? "pending" : "not_required"
          };
          changed = true;
          if (won) {
            try {
              const { error } = await supabase.rpc("demo_wallet_settle_bet", {
                p_record_id: record.id,
                p_amount_irr: next.actualReturn
              });
              if (error) throw error;
              next = { ...next, payoutStatus: "credited", payoutCreditedAt: new Date().toISOString() };
            } catch (error) {
              console.warn("Demo bet payout will retry", error);
            }
          }
          return next;
        }));
        if (alive && changed) {
          window.localStorage.setItem(HISTORY_KEY, JSON.stringify(updated));
          setRecords(updated);
          window.dispatchEvent(new Event("derbybet-history-updated"));
          if (updated.some((r) => r.userId === user.id && r.payoutStatus === "credited")) {
            window.dispatchEvent(new Event("demo-wallet-updated"));
          }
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

  const classify = (record) => {
    if (record.settlementStatus || ["برنده", "بازنده", "لغو شد"].some((word) => String(record.status || "").includes(word))) return "settled";
    const times = (record.selections || []).map((s) => new Date(s.kickoff || record.createdAt).getTime()).filter(Number.isFinite);
    return times.length && times.some((time) => time <= Date.now()) ? "live" : "open";
  };
  const visibleRecords = records.filter((record) => classify(record) === activeTab);
  const tabs = [
    { id: "open", label: "شرط باز", count: records.filter((r) => classify(r) === "open").length },
    { id: "live", label: "زنده", count: records.filter((r) => classify(r) === "live").length },
    { id: "settled", label: "تسویه‌شده", count: records.filter((r) => classify(r) === "settled").length }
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
