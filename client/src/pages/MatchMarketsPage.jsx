import React, { useEffect, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router";
import { ArrowLeft, Clock3, ShieldCheck } from "lucide-react";
import { getSupabase } from "@/services/supabaseClient";
import "../css/partner-home.css";

const SUPABASE_URL = "https://mnhrljqoejijuiuhiwni.supabase.co";
const SUPABASE_KEY = "sb_publishable_1_lPCnLZJsg6nc3g3i4iMQ_iNEEXXMi";

async function loadMatch(matchId, sportKey, signal, provider) {
  if (!/^[a-zA-Z0-9_-]+$/.test(String(matchId || ""))) throw new Error("شناسه مسابقه معتبر نیست. لطفاً از فهرست مسابقات دوباره وارد شوید.");
  if (provider === "sportscore") {
    const params = new URLSearchParams({ sport: sportKey || "football", id: String(matchId) });
    const response = await fetch("https://sportscore.com/api/widget/match/?" + params.toString(), {
      headers: { Accept: "application/json" }, cache: "no-store", signal
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok || payload?.error) throw new Error(payload?.error || "دریافت اطلاعات مسابقه از SportScore ناموفق بود.");
    const raw = payload.match || payload.data?.match || (Array.isArray(payload.matches) ? payload.matches[0] : null) || payload;
    if (!raw || (!raw.id && !raw.slug)) throw new Error("جزئیات مسابقه در SportScore پیدا نشد.");
    return {
      match: {
        id: String(raw.id || matchId),
        homeTeam: raw.home || "میزبان",
        awayTeam: raw.away || "میهمان",
        leagueName: raw.competition || raw.competition_slug || sportKey,
        matchDate: raw.time || null,
        status: raw.status || "unknown",
        statusText: raw.status_text || "",
        homeScore: raw.home_score ?? null,
        awayScore: raw.away_score ?? null,
        scoreText: sportKey === "cricket"
          ? String(raw.home_score_text || raw.home_score || "—") + " : " + String(raw.away_score_text || raw.away_score || "—")
          : ""
      },
      markets: [],
      notice: "اطلاعات مسابقه و نتیجه از SportScore دریافت می‌شود. این منبع ضریب یا بازار شرط ارائه نمی‌کند."
    };
  }
  const params = new URLSearchParams({ mode: "match-detail", match_id: String(matchId), sport_key: sportKey || "football" });
  const response = await fetch(SUPABASE_URL + "/functions/v1/oddsgrid-preview?" + params.toString(), {
    headers: { apikey: SUPABASE_KEY, Accept: "application/json" },
    signal
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok || data?.error) throw new Error(data?.details || data?.error || "دریافت اطلاعات مسابقه ناموفق بود.");
  return data;
}

export default function MatchMarketsPage() {
  const { matchId } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const params = new URLSearchParams(location.search);
  const provider = params.get("provider") || location.state?.provider || "oddsgrid";
  const sportKey = params.get("sport") || location.state?.sportKey || "football";
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState([]);
  const [slipOpen, setSlipOpen] = useState(false);
  const [slipStake, setSlipStake] = useState("");
  const [slipConfirmed, setSlipConfirmed] = useState(false);
  const [slipSubmitting, setSlipSubmitting] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let alive = true;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 45000);
    setLoading(true);
    setError("");
    loadMatch(matchId, sportKey, controller.signal, provider).then((result) => {
      if (alive) { setData(result); setError(""); }
    }).catch((e) => {
      if (alive) setError(e.name === "AbortError"
        ? "پاسخ سرویس مسابقات بیش از ۴۵ ثانیه طول کشید. دوباره تلاش کنید."
        : (e.message || "دریافت اطلاعات بازارها ناموفق بود."));
    }).finally(() => {
      clearTimeout(timeout);
      if (alive) setLoading(false);
    });
    return () => { alive = false; clearTimeout(timeout); controller.abort(); };
  }, [matchId, sportKey, provider, reloadKey]);

  const match = data?.match || location.state?.match;
  const matchFinished = /^(finished|complete|completed|ended|ft|aet|pen)$/i.test(String(match?.status || ""));
  const choose = (market, offer, outcome) => {
    const item = {
      id: market.id + "-" + offer.bookmakerKey + "-" + offer.period + "-" + outcome.name,
      title: market.name + " · " + offer.period,
      marketKey: market.key || String(market.id || "").split("-").slice(1).join("-"),
      bookmaker: offer.bookmaker,
      selection: outcome.name,
      price: outcome.price
    };
    setSelected((old) => old.some((entry) => entry.id === item.id)
      ? old.filter((entry) => entry.id !== item.id)
      : [...old, item]);
    setSlipConfirmed(false);
    setSlipOpen(true);
  };


  const confirmSlip = async () => {
    const stake = Number(slipStake);
    if (!Number.isSafeInteger(stake) || stake < 1000 || !selected.length || slipSubmitting) return;
    const combinedOdds = selected.reduce((total, item) => total * Number(item.price), 1);
    setSlipSubmitting(true);
    try {
      const supabase = getSupabase();
      const { data: { user }, error: userError } = await supabase.auth.getUser();
      if (userError) throw userError;
      if (!user) throw new Error("برای ثبت شرط آزمایشی ابتدا وارد حساب شوید.");
      const { error: walletError } = await supabase.rpc("demo_wallet_transaction", {
        p_type: "demo_bet",
        p_amount_irr: stake
      });
      if (walletError) throw walletError;
      const record = {
        id: "DB-" + Date.now(),
        userId: user.id,
        createdAt: new Date().toISOString(),
        stake,
        combinedOdds,
        profit: Math.round(stake * (combinedOdds - 1)),
        returnAmount: Math.round(stake * combinedOdds),
        selections: selected.map((item) => ({ matchId, match: (match?.homeTeam || match?.home || "مسابقه") + " – " + (match?.awayTeam || match?.away || ""), market: item.title, marketKey: item.marketKey, home: match?.homeTeam || match?.home, away: match?.awayTeam || match?.away, kickoff: match?.matchDate || match?.kickoff || null, selection: item.selection, odd: Number(item.price), bookmaker: item.bookmaker })),
        status: "ثبت آزمایشی"
      };
      const previous = JSON.parse(window.localStorage.getItem("derbybet_demo_history") || "[]");
      window.localStorage.setItem("derbybet_demo_history", JSON.stringify([record, ...(Array.isArray(previous) ? previous : [])]));
      window.dispatchEvent(new Event("derbybet-history-updated"));
      window.dispatchEvent(new Event("demo-wallet-updated"));
      setSlipConfirmed(true);
    } catch (error) {
      console.error("Could not place demo selection:", error);
      window.alert(error?.message || "ثبت شرط انجام نشد. موجودی کیف پول را بررسی کنید.");
    } finally {
      setSlipSubmitting(false);
    }
  };

  return <div className="db-site db-book db-match-centre">
    <header className="db-header db-pro-header">
      <a className="db-brand db-pro-brand" href="/" onClick={(e) => { e.preventDefault(); navigate("/"); }}>
        <span>DERBY<span className="db-brand-accent">BET</span></span><small>SPORTS</small>
      </a>
      <nav className="db-header-nav"><a href="/" onClick={(e) => { e.preventDefault(); navigate("/"); }}>Matches</a><a className="active">Match centre</a></nav>
      <div className="db-account db-pro-account"><span className="db-live-status"><i className="db-dot"/> DATA FEED</span></div>
    </header>
    <main className="db-match-centre-main">
      <button className="db-back-link" onClick={() => navigate(-1)}><ArrowLeft size={16}/> Back to matches</button>
      {match && <section className="db-match-hero-card">
        <div className="db-eyebrow">{match.leagueName || match.league || sportKey} · MATCH CENTRE</div>
        <div className="db-match-hero-teams"><b>{match.homeTeam || match.home}</b><span>VS</span><b>{match.awayTeam || match.away}</b></div>
        <div className="db-match-hero-time"><Clock3 size={14}/> {match.matchDate ? new Date(match.matchDate).toLocaleString("en-GB", { timeZone:"Europe/Berlin", dateStyle:"medium", timeStyle:"short" }) : match.time || "Scheduled"}</div>
        {match.homeScore != null && match.awayScore != null && <div className="db-match-hero-score">{match.scoreText || (match.homeScore + " : " + match.awayScore)}<small>{match.statusText || match.status}</small></div>}
      </section>}
      <div className="db-demo-strip"><ShieldCheck size={16}/> <span>INFORMATION ONLY</span> Market prices are for display and comparison only. No bets or payments are accepted.</div>
      <div className="db-market-page-layout">
        <section className="db-market-list">
          <div className="db-market-page-heading"><div><div className="db-eyebrow">MATCH INFORMATION</div><h1>Match centre</h1></div><span>{provider === "sportscore" ? "SportScore feed" : "OddsGrid feed"}</span></div>
          {matchFinished && <div className="db-empty">این مسابقه به پایان رسیده و ثبت انتخاب جدید برای آن غیرفعال است.</div>}
          {data?.notice && <div className="db-section-foot">{data.notice} <a href={provider === "sportscore" ? "https://sportscore.com/" : "https://oddsgrid.dev/"} target="_blank" rel="noreferrer">{provider === "sportscore" ? "Powered by SportScore" : "Source: OddsGrid"}</a></div>}
          {loading && <div className="db-empty">Loading match markets and prices…</div>}
          {error && <div className="db-empty">{error}<div style={{marginTop:12}}><button className="db-back-link" onClick={() => setReloadKey((v) => v + 1)}>Try again</button></div></div>}
          {!loading && !error && data?.markets?.map((market) => {
            const offers = [...(market.prematch || []), ...(market.inplay || [])];
            return <section className="db-market-card" key={market.id}>
              <div className="db-market-card-head"><h2>{market.name}</h2><span>{offers.length ? offers.length + " prices" : "No prices available"}</span></div>
              {offers.length ? offers.map((offer, index) => <div className="db-market-offer" key={market.id + "-" + offer.bookmakerKey + "-" + offer.period + "-" + index}>
                <div className="db-market-offer-meta"><b>{offer.bookmaker}</b><small>{offer.period}{offer.live ? " · LIVE" : ""}</small></div>
                <div className="db-market-outcomes">{offer.outcomes.map((outcome) => {
                  const id = market.id + "-" + offer.bookmakerKey + "-" + offer.period + "-" + outcome.name;
                  const active = selected.some((item) => item.id === id);
                  return <button key={outcome.name} disabled={matchFinished} className={active ? "picked" : ""} onClick={() => choose(market, offer, outcome)}>
                    <small>{outcome.name}</small><b>{Number(outcome.price).toFixed(2)}</b>
                  </button>;
                })}</div>
              </div>) : <div className="db-market-unavailable">این بازار برای این مسابقه فعلاً ضریب قابل‌نمایشی ندارد.</div>}
            </section>;
          })}
          {!loading && !error && !data?.markets?.length && <div className="db-empty">{provider === "sportscore" ? "SportScore اطلاعات مسابقه و نتیجه را ارائه می‌کند، اما ضریب و بازار شرط در مستندات این API وجود ندارد." : "در حال حاضر برای این مسابقه بازار یا ضریب قابل‌نمایشی از فید OddsGrid دریافت نشده است."}</div>}
        </section>
        <aside className="db-market-preview-slip">
          <div className="db-slip-head"><span>PREVIEW SELECTIONS</span><span className="db-slip-count">{selected.length}</span></div>
          {selected.length ? selected.map((item) => <div className="db-preview-selection" key={item.id}>
            <button onClick={() => setSelected((old) => old.filter((entry) => entry.id !== item.id))}>×</button>
            <b>{item.title}</b><span>{item.selection}<strong>{Number(item.price).toFixed(2)}</strong></span><small>{item.bookmaker}</small>
          </div>) : <div className="db-slip-empty"><div>＋</div><b>No selections yet</b><span>Choose an available price to add it to this local preview.</span></div>}
          <button className="db-slip-cta" disabled={!selected.length} onClick={() => setSlipOpen(true)}>مشاهده برگه انتخاب‌ها</button>
          <p>Preview only. Nothing is submitted and no real-money betting is available.</p>
        </aside>
      </div>
    </main>

      {slipOpen && <div className="db-slip-modal-backdrop" role="presentation" onClick={() => setSlipOpen(false)}><section className="db-slip-modal" role="dialog" aria-modal="true" aria-label="برگه ثبت آزمایشی" onClick={(e) => e.stopPropagation()}>
      <div className="db-slip-modal-head"><div><small>DERBYBET · برگه آزمایشی</small><h2>{slipConfirmed ? "رسید ثبت آزمایشی" : "برگه انتخاب‌ها"}</h2></div><button onClick={() => setSlipOpen(false)} aria-label="بستن">×</button></div>
      {selected.map((item) => <div className="db-slip-modal-item" key={item.id}><div><b>{item.title}</b><span>انتخاب: {item.selection} · ضریب: {Number(item.price).toFixed(2)}</span><small>{item.bookmaker}</small></div><button onClick={() => { setSlipConfirmed(false); setSelected((old) => old.filter((x) => x.id !== item.id)); }}>حذف</button></div>)}
      <div className="db-slip-modal-total"><span>ضریب ترکیبی</span><b>{selected.reduce((total, item) => total * Number(item.price), 1).toFixed(2)}</b></div>
      <label className="db-slip-stake-label" htmlFor="db-demo-stake">مبلغ موردنظر (ریال)</label>
      <input id="db-demo-stake" className="db-slip-stake-input" type="text" inputMode="numeric" placeholder="مبلغ را وارد کنید" value={slipStake ? Number(slipStake).toLocaleString("en-US").replace(/,/g, "/") : ""} disabled={slipConfirmed} onChange={(e) => { setSlipStake(e.target.value.replace(/[^0-9]/g, "")); setSlipConfirmed(false); }} />
      {Number(slipStake) > 0 && <div className="db-slip-calculation"><div><span>مبلغ انتخاب‌شده</span><b>{(Math.max(0, Number(slipStake)||0)).toLocaleString("en-US").replace(/,/g, "/")} ریال</b></div><div><span>سود احتمالی</span><b>{(Math.max(0, Number(slipStake)||0) * ( selected.reduce((total, item) => total * Number(item.price), 1) - 1)).toLocaleString("en-US", {maximumFractionDigits:0}).replace(/,/g, "/")} ریال</b></div><div className="db-slip-return"><span>مبلغ برگشت احتمالی</span><b>{(Math.max(0, Number(slipStake)||0) * selected.reduce((total, item) => total * Number(item.price), 1)).toLocaleString("en-US", {maximumFractionDigits:0})} ریال</b></div></div>}
      {slipConfirmed ? <div className="db-slip-confirmed"><b>✓ ثبت آزمایشی انجام شد</b><span>مبلغ شرط از اعتبار آزمایشی کیف پول کسر و در سابقه تراکنش‌ها ثبت شد.</span><button className="db-slip-history-link" onClick={() => navigate("/user/bets")}>مشاهده سابقه</button></div> : <button className="db-slip-modal-close" disabled={!selected.length || !(Number(slipStake)>=1000) || slipSubmitting} onClick={confirmSlip}>{slipSubmitting ? "در حال ثبت…" : "تأیید و ثبت آزمایشی"}</button>}
      <p>این عملیات فقط با اعتبار آزمایشی انجام می‌شود و ارزش پول واقعی ندارد.</p>
    </section></div>}
    <footer className="db-footer"><a className="db-brand" href="/" onClick={(e) => {e.preventDefault();navigate("/");}}><span>DERBY<span className="db-brand-accent">BET</span></span></a><div className="db-footer-note">© 2026 DerbyBet · Sports information preview</div></footer>
  </div>;
}
