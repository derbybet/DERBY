import React, { useEffect, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router";
import { ArrowLeft, Clock3 } from "lucide-react";
import { getSupabase } from "@/services/supabaseClient";
import "../css/partner-home.css";
import { useLanguage } from "@/context/languageContext";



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
  const params = new URLSearchParams({ mode: "match-detail", match_id: String(matchId), sport_key: sportKey || "soccer" });
  const response = await fetch("/api/prop-line?" + params.toString(), {
    headers: { Accept: "application/json" }, signal
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok || data?.error) throw new Error(data?.details || data?.error || "دریافت اطلاعات مسابقه ناموفق بود.");
  return data;
}

export default function MatchMarketsPage() {
  const { matchId } = useParams();
  const { language, t } = useLanguage();
  const location = useLocation();
  const navigate = useNavigate();
  const params = new URLSearchParams(location.search);
  const provider = "prop-line";
  const sportKey = params.get("sport") || location.state?.sportKey || "football";
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState(() => { try { const saved = JSON.parse(localStorage.getItem("derbybet-slip-v1") || "[]"); return Array.isArray(saved) ? saved.map((item) => ({ ...item, price: Number(item.price ?? item.odd), title: item.title || item.match || "انتخاب مسابقه", bookmaker: item.bookmaker || "Odds provider" })).filter((item) => Number.isFinite(item.price) && item.price > 1) : []; } catch { return []; } });
  const [slipOpen, setSlipOpen] = useState(false);
  const [slipStake, setSlipStake] = useState("");
  const [slipConfirmed, setSlipConfirmed] = useState(false);
  const [slipSubmitting, setSlipSubmitting] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [activeCategory, setActiveCategory] = useState("popular");
  const [teamLogos, setTeamLogos] = useState({});

  useEffect(() => {
    try { localStorage.setItem("derbybet-slip-v1", JSON.stringify(selected)); } catch (error) { console.warn("Could not persist bet slip:", error); }
  }, [selected]);

  useEffect(() => {
    let alive = true;
    fetch("/api/prop-line?mode=team-logos&sport_key=" + encodeURIComponent(sportKey), { headers: { Accept: "application/json" } })
      .then(response => response.ok ? response.json() : Promise.reject(new Error("Team logos unavailable")))
      .then(payload => {
        if (!alive) return;
        const map = {};
        (payload.logos || []).forEach(team => [team.name, team.shortName, team.abbreviation].filter(Boolean).forEach(name => { map[String(name).trim().toLowerCase()] = team.logo; }));
        setTeamLogos(map);
      })
      .catch(() => { if (alive) setTeamLogos({}); });
    return () => { alive = false; };
  }, [sportKey]);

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
    const refresh = window.setInterval(() => setReloadKey((value) => value + 1), 10 * 60 * 1000);
    return () => { alive = false; clearTimeout(timeout); window.clearInterval(refresh); controller.abort(); };
  }, [matchId, sportKey, provider, reloadKey]);

  const match = data?.match ? {
    ...location.state?.match,
    ...data.match,
    matchDate: data.match.matchDate || location.state?.match?.matchDate || location.state?.match?.kickoff || null,
    status: data.match.status && data.match.status !== "unknown" ? data.match.status : (location.state?.match?.status || data.match.status),
    statusText: data.match.statusText || location.state?.match?.statusText || "",
    homeScore: data.match.homeScore ?? location.state?.match?.homeScore ?? null,
    awayScore: data.match.awayScore ?? location.state?.match?.awayScore ?? null,
    homeLogo: data.match.homeLogo || location.state?.match?.homeLogo || null,
    awayLogo: data.match.awayLogo || location.state?.match?.awayLogo || null
  } : location.state?.match;
  const logoForTeam = (name, directLogo) => directLogo || teamLogos[String(name || "").trim().toLowerCase()] || "";
  const teamNamesFa = {"Coventry City":"کاونتری سیتی","Fulham":"فولام","Brentford":"برنتفورد","Manchester City":"منچسترسیتی","Manchester United":"منچستریونایتد","Liverpool":"لیورپول","Arsenal":"آرسنال","Chelsea":"چلسی","Tottenham":"تاتنهام","Newcastle United":"نیوکاسل یونایتد","Aston Villa":"استون ویلا","Brighton":"برایتون","West Ham United":"وستهم یونایتد","Everton":"اورتون","Real Madrid":"رئال مادرید","Barcelona":"بارسلونا","Atletico Madrid":"اتلتیکو مادرید","Bayern Munich":"بایرن مونیخ","Borussia Dortmund":"بوروسیا دورتموند","Juventus":"یوونتوس","Inter":"اینتر","AC Milan":"آث میلان","Paris Saint-Germain":"پاری سن ژرمن","PSG":"پاری سن ژرمن"};
  const displayTeam = (name) => language === "fa" ? (teamNamesFa[name] || name) : name;
  const displayOutcome = (name) => { const parts = String(name || "").split(/\s*[·•]\s*/).map((part) => part.trim()).filter(Boolean); const raw = parts.filter((part, index) => index === 0 || part.toLowerCase() !== parts[index - 1].toLowerCase()).join(" · "); if (language === "fa") { if (/^(draw|tie|x)$/i.test(raw)) return "مساوی"; if (/^home$/i.test(raw)) return "میزبان"; if (/^away$/i.test(raw)) return "میهمان"; if (/^over\s*/i.test(raw)) return raw.replace(/^Over/i, "بیشتر از"); if (/^under\s*/i.test(raw)) return raw.replace(/^Under/i, "کمتر از"); if (match?.homeTeam && raw === match.homeTeam) return displayTeam(raw); if (match?.awayTeam && raw === match.awayTeam) return displayTeam(raw); } return raw; };
  const matchFinished = /^(finished|complete|completed|ended|ft|aet|pen)$/i.test(String(match?.status || ""));
  const liveMatch = /^(live|in_play|in-play)$/i.test(String(match?.status || ""));
  const hasUsableOffer = (market) => liveMatch
    ? (market.inplay || []).length > 0
    : (market.prematch || []).length + (market.inplay || []).length > 0;
  const pricedMarkets = (data?.markets || []).filter(hasUsableOffer);
  const popularMarketKeys = ["h2h","totals","spreads","both_teams_to_score","double_chance","draw_no_bet","team_totals","h2h_h1","totals_h1"];
  const marketCategoryDefinitions = [
    { id: "popular", keys: popularMarketKeys, label: language === "fa" ? "بازارهای پرطرفدار" : "Popular" },
    { id: "all", keys: null, label: language === "fa" ? "همه بازارها" : "All markets" },
    { id: "result", keys: ["h2h","double_chance","draw_no_bet","correct_score","first_team_to_score","result_total_goals","result_btts","double_chance_total_goals","double_chance_btts","btts_total_goals"], label: language === "fa" ? (sportKey.startsWith("basketball") || sportKey === "tennis" ? "برنده" : "نتیجه") : "Result" },
    { id: "goals", keys: ["totals","alternate_totals","team_totals","total_games","total_sets","total_tiebreaks","both_teams_to_score"], label: language === "fa" ? (sportKey.startsWith("basketball") ? "امتیازها" : sportKey === "tennis" ? "گیم‌ها" : "گل‌ها") : "Totals" },
    { id: "handicap", keys: ["spreads","alternate_spreads","european_handicap","corners_spread"], label: language === "fa" ? (sportKey.startsWith("basketball") ? "هندیکپ امتیازی" : sportKey === "tennis" ? "هندیکپ گیم" : "هندیکپ") : "Handicap" },
    { id: "first", keys: ["h2h_h1","totals_h1","spreads_h1","team_totals_h1"], label: language === "fa" ? "نیمه اول" : "First half" }
  ];
  const marketCategories = marketCategoryDefinitions.map((category) => ({
    ...category,
    count: category.id === "all" ? pricedMarkets.length : pricedMarkets.filter((market) => category.keys.includes(market.key) || (category.id === "first" && /first half|1st half|half 1/i.test(String(market.period || "")))).length
  }));
  const effectiveCategory = marketCategories.some((category) => category.id === activeCategory)
    ? activeCategory
    : "all";
  const visibleMarkets = pricedMarkets.filter((market) => {
    if (effectiveCategory === "all") return true;
    const category = marketCategories.find((item) => item.id === effectiveCategory);
    return category !== undefined && (category.keys.includes(market.key) || (category.id === "first" && /first half|1st half|half 1/i.test(String(market.period || ""))));
  });
  const choose = (market, offer, outcome) => {
    const item = {
      id: market.id + "-" + offer.bookmakerKey + "-" + offer.period + "-" + (offer.line || "") + "-" + outcome.name,
      title: market.name + (offer.line ? " · " + offer.line : "") + " · " + offer.period,
      marketKey: market.key || String(market.id || "").split("-").slice(1).join("-"),
      bookmaker: offer.bookmaker,
      selection: outcome.name,
      price: outcome.price
    };
    setSelected((old) => { const next = old.some((entry) => entry.id === item.id) ? old.filter((entry) => entry.id !== item.id) : [...old, { ...item, matchId, match: (match?.homeTeam || match?.home || "مسابقه") + " – " + (match?.awayTeam || match?.away || ""), home: match?.homeTeam || match?.home, away: match?.awayTeam || match?.away, kickoff: match?.matchDate || match?.kickoff || null }]; return next; });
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
      const record = {
        id: "DB-" + Date.now(),
        userId: user.id,
        createdAt: new Date().toISOString(),
        stake,
        combinedOdds,
        profit: Math.round(stake * (combinedOdds - 1)),
        returnAmount: Math.round(stake * combinedOdds),
        selections: selected.map((item) => ({ matchId: item.matchId || matchId, match: (match?.homeTeam || match?.home || "مسابقه") + " – " + (match?.awayTeam || match?.away || ""), market: item.title, marketKey: item.marketKey, home: match?.homeTeam || match?.home, away: match?.awayTeam || match?.away, kickoff: match?.matchDate || match?.kickoff || null, selection: item.selection, odd: Number(item.price), bookmaker: item.bookmaker })),
        status: "ثبت آزمایشی"
      };
      const { error: placeError } = await supabase.rpc("demo_bet_place", { p_record: record });
      if (placeError) throw placeError;
      window.dispatchEvent(new Event("demo-wallet-updated"));
      window.dispatchEvent(new Event("derbybet-history-updated"));
      try { localStorage.removeItem("derbybet-slip-v1"); } catch (error) { console.warn("Could not clear persisted bet slip:", error); }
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
      <nav className="db-header-nav"><a href="/" onClick={(e) => { e.preventDefault(); navigate("/"); }}>{t("Matches")}</a></nav>
      <div className="db-account db-pro-account"><span className="db-live-status"><i className="db-dot"/> DATA FEED</span></div>
    </header>
    <main className="db-match-centre-main">
      <button className="db-back-link" onClick={() => navigate(-1)}><ArrowLeft size={16}/> {t("Back to matches")}</button>
      {match && <section className="db-match-hero-card">
        <div className="db-eyebrow">{match.leagueName || match.league || sportKey}</div>
        <div className="db-match-hero-teams">
          <div className="db-match-hero-side">{logoForTeam(match.homeTeam || match.home, match.homeLogo) && <img src={logoForTeam(match.homeTeam || match.home, match.homeLogo)} alt="" onError={(e) => { e.currentTarget.style.visibility = "hidden"; }} />}<b>{displayTeam(match.homeTeam || match.home)}</b></div>
          <span>{t("VS")}</span>
          <div className="db-match-hero-side">{logoForTeam(match.awayTeam || match.away, match.awayLogo) && <img src={logoForTeam(match.awayTeam || match.away, match.awayLogo)} alt="" onError={(e) => { e.currentTarget.style.visibility = "hidden"; }} />}<b>{displayTeam(match.awayTeam || match.away)}</b></div>
        </div>
        <div className="db-match-hero-time"><Clock3 size={14}/> {match.matchDate ? new Date(match.matchDate).toLocaleString("en-GB", { timeZone:"Asia/Tehran", dateStyle:"medium", timeStyle:"short" }) : match.time || "Scheduled"}</div>
        {match.homeScore != null && match.awayScore != null && <div className="db-match-hero-score">{match.scoreText || (match.homeScore + " : " + match.awayScore)}<small>{match.statusText || match.status}</small></div>}
      </section>}
      <div className="db-market-page-layout">
        <section className="db-market-list">
          
          {match && <div className="db-market-category-nav" role="tablist" aria-label="دسته‌بندی بازارها">
            {marketCategories.map((category) => {
              return <button key={category.id} type="button" role="tab" aria-selected={effectiveCategory === category.id} className={effectiveCategory === category.id ? "active" : ""} onClick={() => setActiveCategory(category.id)}>{category.label}<small>{category.count.toLocaleString(language === "fa" ? "fa-IR" : "en-US")}</small></button>;
            })}
          </div>}
          {matchFinished && <div className="db-empty">این مسابقه به پایان رسیده و ثبت انتخاب جدید برای آن غیرفعال است.</div>}
          {data?.notice && <div className="db-section-foot">{language === "fa" ? "ضرایب از PropLine دریافت می‌شوند. موجود بودن بازارها و دفعات به‌روزرسانی به ورزش، بازار و ارائه‌دهنده ضریب بستگی دارد." : data.notice} <a href={provider === "sportscore" ? "https://sportscore.com/" : "https://parlay-api.com/"} target="_blank" rel="noreferrer">{language === "fa" ? "منبع: PropLine" : "Source: PropLine"}</a><small>{language === "fa" ? "به‌روزرسانی خودکار اطلاعات هر ۱۰ دقیقه انجام می‌شود." : "Data refreshes automatically every 10 minutes."}</small></div>}
          {loading && <div className="db-empty">{t("Loading match markets and prices…")}</div>}
          {error && <div className="db-empty">{error}<div style={{marginTop:12}}><button className="db-back-link" onClick={() => setReloadKey((v) => v + 1)}>{t("Try again")}</button></div></div>}
          {!loading && !error && visibleMarkets.map((market) => {
            const availableOffers = liveMatch ? [...(market.inplay || [])] : [...(market.prematch || []), ...(market.inplay || [])];
            const offers = availableOffers.filter((offer) => Array.isArray(offer.outcomes) && offer.outcomes.length).sort((a, b) => Number(a.ageSeconds ?? 999999) - Number(b.ageSeconds ?? 999999)).slice(0, 1);
            return <section className="db-market-card" key={market.id}>
              <div className="db-market-card-head"><h2>{t(market.name)}</h2></div>
              {offers.length ? offers.map((offer, index) => <div className="db-market-offer" key={market.id + "-" + offer.bookmakerKey + "-" + offer.period + "-" + (offer.line || "") + "-" + index}>
                {(offer.period && offer.period !== "full_time" || offer.line) && <div className="db-market-offer-meta"><small>{offer.period && offer.period !== "full_time" ? t(offer.period) : ""}{offer.line ? " · " + offer.line : ""}</small></div>}
                <div className="db-market-outcomes">{offer.outcomes.map((outcome) => {
                  const id = market.id + "-" + offer.bookmakerKey + "-" + offer.period + "-" + (offer.line || "") + "-" + outcome.name;
                  const active = selected.some((item) => item.id === id);
                  return <button key={outcome.name} disabled={matchFinished} className={active ? "picked" : ""} onClick={() => choose(market, offer, outcome)}>
                    <small>{displayOutcome(outcome.name)}</small><b>{Number(outcome.price).toFixed(2)}</b>
                  </button>;
                })}</div>
              </div>) : <div className="db-market-unavailable">این بازار برای این مسابقه فعلاً ضریب قابل‌نمایشی ندارد.</div>}
            </section>;
          })}
          {!loading && !error && !visibleMarkets.length && <div className="db-empty">{provider === "sportscore" ? "SportScore اطلاعات مسابقه و نتیجه را ارائه می‌کند، اما ضریب و بازار شرط در مستندات این API وجود ندارد." : "در حال حاضر PropLine برای این مسابقه ضریب قابل‌نمایشی ارائه نکرده است. در پلن رایگان، ضرایب مسابقات زنده ممکن است در دسترس نباشند."}</div>}
        </section>
      </div>
    </main>

      {slipOpen && <div className="db-slip-modal-backdrop" role="presentation" onClick={() => setSlipOpen(false)}><section className="db-slip-modal" role="dialog" aria-modal="true" aria-label="برگه ثبت آزمایشی" onClick={(e) => e.stopPropagation()}>
      <div className="db-slip-modal-head"><div><small>DERBYBET · برگه آزمایشی</small><h2>{slipConfirmed ? "رسید ثبت آزمایشی" : "برگه انتخاب‌ها"}</h2></div><button onClick={() => setSlipOpen(false)} aria-label="بستن">×</button></div>
      {selected.map((item) => <div className="db-slip-modal-item" key={item.id}><div><b>{item.title}</b><span>انتخاب: {item.selection} · ضریب: {Number(item.price).toFixed(2)}</span><small>{item.bookmaker}</small></div><button onClick={() => { setSlipConfirmed(false); setSelected((old) => old.filter((x) => x.id !== item.id)); }}>حذف</button></div>)}
      <div className="db-slip-modal-total"><span>ضریب ترکیبی</span><b>{selected.reduce((total, item) => total * Number(item.price), 1).toFixed(2)}</b></div>
      <label className="db-slip-stake-label" htmlFor="db-demo-stake">مبلغ موردنظر (ریال)</label>
      <input id="db-demo-stake" className="db-slip-stake-input" type="text" inputMode="numeric" placeholder="مبلغ را وارد کنید" value={slipStake ? Number(slipStake).toLocaleString("en-US") : ""} disabled={slipConfirmed} onChange={(e) => { setSlipStake(e.target.value.replace(/[^0-9]/g, "")); setSlipConfirmed(false); }} />
      {Number(slipStake) > 0 && <div className="db-slip-calculation"><div><span>مبلغ انتخاب‌شده</span><b>{(Math.max(0, Number(slipStake)||0)).toLocaleString("en-US")} ریال</b></div><div><span>سود احتمالی</span><b>{(Math.max(0, Number(slipStake)||0) * ( selected.reduce((total, item) => total * Number(item.price), 1) - 1)).toLocaleString("en-US", {maximumFractionDigits:0})} ریال</b></div><div className="db-slip-return"><span>مبلغ برگشت احتمالی</span><b>{(Math.max(0, Number(slipStake)||0) * selected.reduce((total, item) => total * Number(item.price), 1)).toLocaleString("en-US", {maximumFractionDigits:0})} ریال</b></div></div>}
      {slipConfirmed ? <div className="db-slip-confirmed"><b>✓ ثبت آزمایشی انجام شد</b><span>مبلغ شرط از اعتبار آزمایشی کیف پول کسر و در سابقه تراکنش‌ها ثبت شد.</span><button className="db-slip-history-link" onClick={() => navigate("/user/bets")}>مشاهده سابقه</button></div> : <button className="db-slip-modal-close" disabled={!selected.length || !(Number(slipStake)>=1000) || slipSubmitting} onClick={confirmSlip}>{slipSubmitting ? "در حال ثبت…" : "تأیید و ثبت آزمایشی"}</button>}
      <p>این عملیات فقط با اعتبار آزمایشی انجام می‌شود و ارزش پول واقعی ندارد.</p>
    </section></div>}
    <footer className="db-footer"><a className="db-brand" href="/" onClick={(e) => {e.preventDefault();navigate("/");}}><span>DERBY<span className="db-brand-accent">BET</span></span></a><div className="db-footer-note">© 2026 DerbyBet · Sports information preview</div></footer>
  </div>;
}
