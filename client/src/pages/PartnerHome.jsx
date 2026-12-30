import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router";
import "../css/partner-home.css";
import { getSupabase } from "@/services/supabaseClient";
import { Activity, ArrowLeft, ArrowRight, CircleHelp, Search, ShieldCheck, Wallet } from "lucide-react";

const SUPABASE_URL = "https://mnhrljqoejijuiuhiwni.supabase.co";
const SUPABASE_KEY = "sb_publishable_1_lPCnLZJsg6nc3g3i4iMQ_iNEEXXMi";
const FUNCTIONS_URL = "/api";
const dateKey = (value) => new Intl.DateTimeFormat("en-CA", {
  timeZone: "Europe/Berlin", year: "numeric", month: "2-digit", day: "2-digit"
}).format(value);
const tomorrowKey = () => {
  const d = new Date(dateKey(new Date()) + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() + 1);
  return dateKey(d);
};
const formatTime = (value) => new Date(value).toLocaleTimeString("en-GB", {
  timeZone: "Europe/Berlin", hour: "2-digit", minute: "2-digit"
});
const formatDay = (value) => dateKey(new Date(value)) === dateKey(new Date()) ? "TODAY" :
  dateKey(new Date(value)) === tomorrowKey() ? "TOMORROW" : dateKey(new Date(value));
const SCORE_SPORTS = [
  { key: "football", label: "فوتبال", icon: "⚽" },
  { key: "basketball", label: "بسکتبال", icon: "🏀" },
  { key: "cricket", label: "کریکت", icon: "🏏" },
  { key: "tennis", label: "تنیس", icon: "🎾" }
];
const scoreStatus = (status) => ({
  live: "زنده", finished: "پایان‌یافته", upcoming: "پیش‌رو",
  postponed: "به‌تعویق‌افتاده", interrupted: "متوقف", abandoned: "ناتمام",
  cancelled: "لغوشده", unknown: "نامشخص"
})[String(status || "unknown").toLowerCase()] || "نامشخص";

async function apiRequest(path) {
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 50000);
  try {
    const response = await fetch(FUNCTIONS_URL + path, {
      headers: { apikey: SUPABASE_KEY, Accept: "application/json" },
      signal: controller.signal
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(payload?.details?.message || payload?.error || payload?.errors?.provider || "Sports data request failed (" + response.status + ")");
    }
    if (payload?.error || payload?.errors?.provider || payload?.errors?.config) {
      throw new Error(payload?.details?.message || payload?.error || payload?.errors?.provider || payload?.errors?.config);
    }
    return payload;
  } catch (error) {
    if (error?.name === "AbortError") {
      throw new Error("پاسخ سرویس مسابقات بیش از ۵۰ ثانیه طول کشید. لطفاً بعداً دوباره تلاش کنید.");
    }
    throw error;
  } finally {
    window.clearTimeout(timeout);
  }
}

function mapEvents(events, leagueName) {
  return (Array.isArray(events) ? events : []).filter((event) => { const status=String(event.status||"").toLowerCase(); return !["finished","complete","completed","ended","ft","aet","pen","cancelled","canceled","postponed","abandoned"].includes(status); }).map((event) => {
    const best = {};
    (event.bookmakers || []).forEach((bookmaker) => {
      (bookmaker.markets || []).filter((market) => ["h2h", "moneyline", "moneyline_3-way"].includes(market.key)).forEach((market) => {
        (market.outcomes || []).forEach((outcome) => {
          const price = Number(outcome.price);
          if (Number.isFinite(price) && price > 1 && (!best[outcome.name] || price > best[outcome.name].price)) {
            best[outcome.name] = { price, bookmaker: bookmaker.title || bookmaker.key || "Bookmaker" };
          }
        });
      });
    });
    const home = event.home_team || "Home";
    const away = event.away_team || "Away";
    const hasDraw = Boolean(best.Draw || best.draw);
    const offers = [
      ["1", best[home]],
      ...(hasDraw ? [["X", best.Draw || best.draw]] : []),
      ["2", best[away]]
    ].filter((item) => item[1]);
    return {
      id: String(event.id),
      league: event.sport_title || leagueName || "Sports",
      flag: "🌐",
      time: formatTime(event.commence_time),
      kickoff: event.commence_time,
      home, away,
      date: formatDay(event.commence_time),
      markets: offers.map(([label, offer]) => [label, offer.price.toFixed(2), offer.bookmaker]),
      source: "SharpAPI"
    };
  });
}

export default function PartnerHome() {
  const navigate = useNavigate();
  const [league, setLeague] = useState("All matches");
  const [sports, setSports] = useState([]);
  const [selectedGroup, setSelectedGroup] = useState("Soccer");
  const [selectedSportKey, setSelectedSportKey] = useState("");
  const [slip, setSlip] = useState([]);
  const [slipOpen, setSlipOpen] = useState(false);
  const [slipStake, setSlipStake] = useState("");
  const [slipConfirmed, setSlipConfirmed] = useState(false);
  const [slipSubmitting, setSlipSubmitting] = useState(false);
  const [search, setSearch] = useState("");
  const [activeDate, setActiveDate] = useState("ALL");
  const [games, setGames] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [updatedAt, setUpdatedAt] = useState(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const [posterIndex, setPosterIndex] = useState(0);
  const [posters, setPosters] = useState([]);
  const [scoreSport, setScoreSport] = useState("football");
  const [scoreMatches, setScoreMatches] = useState([]);
  const [scoreLoading, setScoreLoading] = useState(true);
  const [scoreError, setScoreError] = useState("");
  const [scoreRefreshKey, setScoreRefreshKey] = useState(0);

  useEffect(() => {
    let alive = true;
    const loadPosters = async () => {
      try {
        const { data, error } = await getSupabase().storage.from("homepage-posters").list("", { limit: 100, sortBy: { column: "created_at", order: "desc" } });
        if (error) throw error;
        const items = (data || []).filter(file => file.name && !file.name.startsWith(".")).map(file => getSupabase().storage.from("homepage-posters").getPublicUrl(file.name).data.publicUrl);
        if (alive) { setPosters(items); setPosterIndex(0); }
      } catch (error) { console.warn("Could not load homepage posters:", error); }
    };
    loadPosters();
    const refresh = window.setInterval(loadPosters, 60000);
    return () => { alive = false; window.clearInterval(refresh); };
  }, []);

  const posterSlides = posters.length ? posters : [null, null, null];

  useEffect(() => {
    let alive = true;
    const controller = new AbortController();
    const loadScoreboard = async () => {
      setScoreLoading(true);
      setScoreError("");
      try {
        const utcDate = new Date().toISOString().slice(0, 10);
        const params = new URLSearchParams({ sport: scoreSport, date: utcDate, limit: "200" });
        const response = await fetch("https://sportscore.com/api/v1/fixtures/?" + params.toString(), {
          headers: { Accept: "application/json" }, cache: "no-store", signal: controller.signal
        });
        const payload = await response.json().catch(() => ({}));
        if (!response.ok || payload?.error) throw new Error(payload?.error || "SportScore request failed (" + response.status + ")");
        const rows = Array.isArray(payload?.matches) ? payload.matches : [];
        const normalized = rows.map((item) => ({
          id: String(item.id || item.slug || ""),
          home: item.home || "میزبان",
          away: item.away || "میهمان",
          homeLogo: item.home_logo || "",
          awayLogo: item.away_logo || "",
          homeScore: item.home_score,
          awayScore: item.away_score,
          homeScoreText: item.home_score_text || "",
          awayScoreText: item.away_score_text || "",
          resultText: item.result_text || "",
          status: String(item.status || "unknown").toLowerCase(),
          statusText: item.status_text || "",
          time: item.time || "",
          competition: item.competition || item.competition_slug || scoreSport
        })).filter((item) => item.id);
        if (alive) setScoreMatches(normalized);
      } catch (error) {
        if (alive && error?.name !== "AbortError") {
          setScoreError(error?.message || "دریافت مسابقات SportScore ناموفق بود.");
          setScoreMatches([]);
        }
      } finally {
        if (alive) setScoreLoading(false);
      }
    };
    loadScoreboard();
    const timer = window.setInterval(loadScoreboard, 60000);
    return () => { alive = false; controller.abort(); window.clearInterval(timer); };
  }, [scoreSport, scoreRefreshKey]);

  useEffect(() => {
    const timer = window.setInterval(() => setPosterIndex((index) => (index + 1) % posterSlides.length), 5000);
    return () => window.clearInterval(timer);
  }, [posterSlides.length]);

  useEffect(() => {
    let alive = true;
    apiRequest("/sharpapi?mode=sports").then((catalog) => {
      if (!alive) return;
      const available = (catalog.sports || []).filter((item) => item.active !== false && item.key);
      setSports(available);
      const groups = [...new Set(available.map((item) => item.group || "Other"))];
      const soccer = available.find((item) => /soccer|football/i.test(item.key + " " + item.title) && Number(item.eventCount || 0) > 0);
      const initial = soccer || [...available].sort((a, b) => Number(b.eventCount || 0) - Number(a.eventCount || 0))[0];
      const initialGroup = initial?.group || groups[0];
      if (initial) { setSelectedGroup(initialGroup); setSelectedSportKey(initial.key); }
      if (!available.length) {
        setError("No active sports are currently available from the provider.");
        setLoading(false);
      }
    }).catch((e) => {
      if (alive) {
        setError(e?.message || "Could not load sports catalog.");
        setLoading(false);
      }
    });
    return () => { alive = false; };
  }, []);

  useEffect(() => {
    if (!selectedSportKey) return;
    let alive = true;
    const load = async () => {
      setLoading(true);
      setError("");
      try {
        const selected = sports.find((item) => item.key === selectedSportKey);
        if (!selected) throw new Error("Selected competition is unavailable.");
        const dateFilter = activeDate === "ALL" ? "date_range=week" : "date_range=" + (activeDate === "TOMORROW" ? "tomorrow" : "today");
        const isBasketball = /basketball/i.test((selected.group || "") + " " + (selected.title || "") + " " + selected.key);
        const leagueFilter = isBasketball ? "&league=nba" : "";
        const data = await apiRequest("/sharpapi?mode=odds&sport_key=" + encodeURIComponent(selected.key) + "&market=moneyline" + leagueFilter + "&" + dateFilter);
        const nextGames = mapEvents(data.events, selected.title || selected.key)
          .sort((a, b) => new Date(a.kickoff) - new Date(b.kickoff));
        if (!alive) return;
        setGames(nextGames);
        setUpdatedAt(new Date());
        if (!nextGames.length) setError("The provider has no upcoming events with available prices for this competition right now.");
      } catch (e) {
        if (alive) setError(e?.message || "Could not load live sports data.");
      } finally {
        if (alive) setLoading(false);
      }
    };
    load();
    const timer = window.setInterval(load, 15 * 60 * 1000);
    return () => { alive = false; window.clearInterval(timer); };
  }, [refreshKey, selectedSportKey, sports, activeDate]);

  const groups = useMemo(() => [...new Set(sports.map((item) => item.group || "Other"))], [sports]);
  const leagues = useMemo(() => ["All matches", ...new Set(games.map((game) => game.league))], [games]);
  const competitions = useMemo(() => leagues.slice(1), [leagues]);
  const shown = useMemo(() => games.filter((game) =>
    (league === "All matches" || game.league === league) &&
    (activeDate === "ALL" || game.date === activeDate) &&
    (!search || [game.home, game.away, game.league].join(" ").toLowerCase().includes(search.toLowerCase()))
  ), [games, league, activeDate, search]);

  const choose = (game, market) => {
    setSlip((old) =>
      old.some((item) => item.id === game.id)
        ? old.map((item) => item.id === game.id ? { id: game.id, match: game.home + " – " + game.away, home: game.home, away: game.away, kickoff: game.kickoff, selection: market[0], odd: market[1] } : item)
        : [...old, { id: game.id, match: game.home + " – " + game.away, home: game.home, away: game.away, kickoff: game.kickoff, selection: market[0], odd: market[1] }]
    );
    setSlipConfirmed(false);
    setSlipOpen(true);
  };


  const confirmSlip = async () => {
    const stake = Number(slipStake);
    if (!Number.isSafeInteger(stake) || stake < 1000 || !slip.length || slipSubmitting) return;
    const combinedOdds = slip.reduce((total, item) => total * Number(item.odd), 1);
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
        selections: slip.map((item) => ({ matchId: item.id, match: item.match, home: item.home || games.find((game) => game.id === item.id)?.home, away: item.away || games.find((game) => game.id === item.id)?.away, kickoff: item.kickoff || games.find((game) => game.id === item.id)?.kickoff, marketKey: "1x2", selection: item.selection, odd: Number(item.odd) })),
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

  return <div className="db-site db-book">
    <header className="db-header db-pro-header">
      <a className="db-brand db-pro-brand" href="#home" aria-label="DerbyBet home"><span>DERBY<span className="db-brand-accent">BET</span></span><small>SPORTS</small></a>
      <nav className="db-header-nav" aria-label="Main navigation">
        <a className="active" href="#matches">Matches</a>
        <a href="#competitions">Competitions</a>
        <a href="#about">About</a>
        <a className="db-history-nav-link" href="/user/bets" onClick={(event) => { event.preventDefault(); navigate("/user/bets"); }}>سابقه شرط</a>
      </nav>
    </header>
    <main id="home">
      <section className="db-poster-slider" aria-label="Featured posters">
        <div className="db-poster-track">
          {posterSlides.map((poster, index) => <div className={"db-poster-slide db-poster-slide-" + ((index % 3) + 1)} style={{ display: index === posterIndex ? "block" : "none" }} key={poster || index}>
            {poster ? <img className="db-poster-image" src={poster} alt={"پوستر شماره " + (index + 1)} loading="eager" /> : <div className="db-poster-placeholder"><span>DERBYBET</span><b>جایگاه پوستر {index + 1}</b><small>تصویر پوستر در این قسمت قرار می‌گیرد</small></div>}
          </div>)}
        </div>
        <button className="db-poster-arrow db-poster-prev" aria-label="Previous poster" onClick={() => setPosterIndex((index) => (index + posterSlides.length - 1) % posterSlides.length)}><ArrowLeft size={19}/></button>
        <button className="db-poster-arrow db-poster-next" aria-label="Next poster" onClick={() => setPosterIndex((index) => (index + 1) % posterSlides.length)}><ArrowRight size={19}/></button>
        <div className="db-poster-dots">{posterSlides.map((_, index) => <button key={index} aria-label={"Show poster " + (index + 1)} className={posterIndex === index ? "active" : ""} onClick={() => setPosterIndex(index)}/>)}</div>
      </section>
      <div className="db-demo-strip"><ShieldCheck size={16}/> <span>INFORMATION ONLY</span> Live sports information, fixtures and scores. No deposits, real-money bets or payouts are available on this preview.</div>
      <section className="db-scoreboard-panel" aria-label="مسابقات و نتایج زنده">
        <div className="db-scoreboard-heading"><div><div className="db-eyebrow">SPORTSCORE · LIVE FIXTURES & RESULTS</div><h2>نتایج و مسابقات چهار ورزش</h2></div><button type="button" onClick={() => setScoreRefreshKey((key) => key + 1)} disabled={scoreLoading}>{scoreLoading ? "در حال بروزرسانی…" : "بروزرسانی"}</button></div>
        <div className="db-scoreboard-sports">{SCORE_SPORTS.map((sport) => <button type="button" key={sport.key} className={scoreSport === sport.key ? "active" : ""} onClick={() => setScoreSport(sport.key)}><span>{sport.icon}</span>{sport.label}</button>)}</div>
        {scoreLoading && !scoreMatches.length ? <div className="db-scoreboard-empty">در حال دریافت مسابقات از SportScore…</div> : scoreError ? <div className="db-scoreboard-empty">{scoreError}</div> : !scoreMatches.length ? <div className="db-scoreboard-empty">برای امروز مسابقه‌ای در این ورزش ثبت نشده است.</div> :
          <div className="db-scoreboard-list">{scoreMatches.map((game) => {
            const started = ["live", "finished"].includes(game.status);
            const score = scoreSport === "cricket" && (game.homeScoreText || game.awayScoreText)
              ? (game.homeScoreText || "—") + " : " + (game.awayScoreText || "—")
              : game.homeScore != null && game.awayScore != null
                ? game.homeScore + " : " + game.awayScore : "";
            const kickoff = game.time ? formatTime(game.time) : "زمان نامشخص";
            return <button type="button" className="db-scoreboard-row" key={game.id} onClick={() => navigate("/match-centre/" + encodeURIComponent(game.id) + "?provider=sportscore&sport=" + encodeURIComponent(scoreSport), { state: { provider: "sportscore", sportKey: scoreSport, match: { homeTeam: game.home, awayTeam: game.away, leagueName: game.competition, matchDate: game.time, status: game.status, homeScore: game.homeScore, awayScore: game.awayScore, scoreText: score } } })}>
              <span className="db-scoreboard-competition">{game.competition}</span>
              <span className="db-scoreboard-team">{game.homeLogo ? <img src={game.homeLogo} alt="" loading="lazy"/> : null}<b>{game.home}</b></span>
              <strong className="db-scoreboard-score">{started ? score || "—" : kickoff}</strong>
              <span className="db-scoreboard-team away">{game.awayLogo ? <img src={game.awayLogo} alt="" loading="lazy"/> : null}<b>{game.away}</b></span>
              <small className={"db-scoreboard-status "+(game.status==="live"?"is-live":"")}>{scoreStatus(game.status)}</small>
            </button>;
          })}</div>}
        <p className="db-scoreboard-attribution">Powered by <a href="https://sportscore.com/" target="_blank" rel="noreferrer">SportScore</a></p>
      </section>
      <section className="db-book-layout" id="matches">
        <aside className="db-sports-sidebar"><div className="db-side-title">SPORTS</div>{groups.map((group) => <button key={group} className={selectedGroup === group ? "selected" : ""} onClick={() => { const first = sports.find((item) => (item.group || "Other") === group); setSelectedGroup(group); setSelectedSportKey(first?.key || ""); setLeague("All matches"); setGames([]); }}><span>{/soccer|football/i.test(group) ? "⚽" : /basketball/i.test(group) ? "🏀" : /tennis/i.test(group) ? "🎾" : "🏅"}</span>{group}</button>)}<div className="db-side-title db-side-leagues">COMPETITIONS</div><button className={league === "All matches" ? "selected" : ""} onClick={() => setLeague("All matches")}><span>☆</span>All competitions</button>{competitions.map((item) => <button key={item} className={league === item ? "selected" : ""} onClick={() => setLeague(item)}><span>☆</span>{item}</button>)}</aside>
        <section className="db-fixtures-main">
          <div className="db-main-head"><div><div className="db-eyebrow">{selectedGroup.toUpperCase()} / LIVE DATA</div><h2>Upcoming matches</h2></div><div className="db-search"><Search size={15}/><input placeholder="Search teams or leagues" value={search} onChange={(e) => setSearch(e.target.value)}/></div></div>
          <div className="db-data-status"><span>{loading ? "Updating live data…" : error ? error : "Connected to SharpAPI"}</span><button onClick={() => setRefreshKey((key) => key + 1)} disabled={loading}>{loading ? "Loading" : "Refresh"}</button></div>
          <div className="db-date-tabs"><button className={activeDate === "TODAY" ? "active" : ""} onClick={() => setActiveDate("TODAY")}><b>Today</b><small>{dateKey(new Date())}</small></button><button className={activeDate === "TOMORROW" ? "active" : ""} onClick={() => setActiveDate("TOMORROW")}><b>Tomorrow</b><small>{tomorrowKey()}</small></button><button className={activeDate === "ALL" ? "active" : ""} onClick={() => setActiveDate("ALL")}><b>All dates</b><small>Available events</small></button></div>
          <div className="db-market-head"><span>COMPETITION / MATCH</span><div>{(shown[0]?.markets || []).map((market) => <span key={market[0]}>{market[0]}</span>)}</div></div>
          {shown.map((game) => <article className="db-match-row db-match-row-clickable" key={game.id} role="link" tabIndex={0} onClick={() => navigate("/match-centre/" + game.id, { state: { sportKey: selectedSportKey, match: game } })} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); navigate("/match-centre/" + game.id, { state: { sportKey: selectedSportKey, match: game } }); } }}>
            <div className="db-match-league"><span>{game.flag}</span><b>{game.league}</b><small>{game.date}</small></div>
            <div className="db-match-detail"><span className="db-match-time">{game.time}</span><div className="db-match-clubs"><b>{game.home}</b><b>{game.away}</b></div></div>
            <div className="db-market-buttons">{game.markets.length ? game.markets.map((market) => <button key={market[0]} title={"Best available price · " + market[2]} className={slip.find((item) => item.id === game.id)?.selection === market[0] ? "picked" : ""} onClick={(e) => { e.stopPropagation(); choose(game, market); }}><small>{market[0]}</small><b>{market[1]}</b></button>) : <span className="db-no-prices">Match details</span>}</div>
          </article>)}
          {!shown.length && <div className="db-empty">{loading ? "Loading live matches…" : error || "No live events match your filters."}</div>}
          <div className="db-section-foot"><CircleHelp size={14}/> Pre-match prices are supplied by SharpAPI and may be delayed by 60 seconds on the free plan. <a href="https://sharpapi.io/" target="_blank" rel="noreferrer">Source: SharpAPI</a>.</div>
          <div className="db-popular" id="competitions"><div className="db-popular-head"><div><div className="db-eyebrow">EXPLORE</div><h2>Competitions</h2></div></div><div className="db-league-cards">{competitions.slice(0, 8).map((item) => <button key={item} onClick={() => setLeague(item)}><span>{/soccer|football/i.test(selectedGroup) ? "⚽" : /basketball/i.test(selectedGroup) ? "🏀" : /baseball/i.test(selectedGroup) ? "⚾" : /hockey/i.test(selectedGroup) ? "🏒" : "🏈"}</span><b>{item}</b><small>SharpAPI sports odds feed</small><ArrowRight size={14}/></button>)}</div></div>
        </section>
        <aside className="db-slip"><div className="db-slip-head"><span>PREVIEW SLIP</span><span className="db-slip-count">{slip.length}</span></div><div className="db-slip-tabs"><b>Selections</b></div>{slip.length ? <div className="db-slip-items">{slip.map((item) => <div className="db-slip-item" key={item.id}><button onClick={() => setSlip((old) => old.filter((entry) => entry.id !== item.id))}>×</button><b>{item.match}</b><span>{item.selection}<strong>{item.odd}</strong></span></div>)}</div> : <div className="db-slip-empty"><div>＋</div><b>Your slip is empty</b><span>Select a price to preview your selections.</span></div>}<div className="db-slip-total"><span>Combined prices</span><b>{slip.length ? slip.reduce((total, item) => total * Number(item.odd), 1).toFixed(2) : "—"}</b></div><button className="db-slip-cta" disabled={!slip.length} onClick={() => setSlipOpen(true)}>مشاهده برگه انتخاب‌ها</button><p>Selections stay in this browser preview and are never submitted.</p></aside>
      </section>
      <section className="db-about-band" id="about"><div><div className="db-eyebrow">THE DERBYBET EXPERIENCE</div><h2>Designed around<br/>the matchday.</h2></div><p>Live fixture discovery and current market information, presented in a responsive sports platform concept. Regulated services will only be introduced after formal partner and compliance approval.</p><div className="db-about-points"><span><ShieldCheck/> Transparent information display</span><span><Activity/> Mobile-first match centre</span><span><Wallet/> No real-money transactions</span></div></section>
    </main>

      {slipOpen && <div className="db-slip-modal-backdrop" role="presentation" onClick={() => setSlipOpen(false)}><section className="db-slip-modal" role="dialog" aria-modal="true" aria-label="برگه ثبت آزمایشی" onClick={(e) => e.stopPropagation()}>
      <div className="db-slip-modal-head"><div><small>DERBYBET · برگه آزمایشی</small><h2>{slipConfirmed ? "رسید ثبت آزمایشی" : "برگه انتخاب‌ها"}</h2></div><button onClick={() => setSlipOpen(false)} aria-label="بستن">×</button></div>
      {slip.map((item) => <div className="db-slip-modal-item" key={item.id}><div><b>{item.match}</b><span>انتخاب: {item.selection} · ضریب: {Number(item.odd).toFixed(2)}</span></div><button onClick={() => { setSlipConfirmed(false); setSlip((old) => old.filter((x) => x.id !== item.id)); }}>حذف</button></div>)}
      <div className="db-slip-modal-total"><span>ضریب ترکیبی</span><b>{slip.reduce((total, item) => total * Number(item.odd), 1).toFixed(2)}</b></div>
      <label className="db-slip-stake-label" htmlFor="db-demo-stake">مبلغ موردنظر (ریال)</label>
      <input id="db-demo-stake" className="db-slip-stake-input" type="text" inputMode="numeric" placeholder="مبلغ را وارد کنید" value={slipStake ? Number(slipStake).toLocaleString("en-US").replace(/,/g, "/") : ""} disabled={slipConfirmed} onChange={(e) => { setSlipStake(e.target.value.replace(/[^0-9]/g, "")); setSlipConfirmed(false); }} />
      {Number(slipStake) > 0 && <div className="db-slip-calculation"><div><span>مبلغ انتخاب‌شده</span><b>{(Math.max(0, Number(slipStake)||0)).toLocaleString("en-US").replace(/,/g, "/")} ریال</b></div><div><span>سود احتمالی</span><b>{(Math.max(0, Number(slipStake)||0) * ( slip.reduce((total, item) => total * Number(item.odd), 1) - 1)).toLocaleString("en-US", {maximumFractionDigits:0}).replace(/,/g, "/")} ریال</b></div><div className="db-slip-return"><span>مبلغ برگشت احتمالی</span><b>{(Math.max(0, Number(slipStake)||0) * slip.reduce((total, item) => total * Number(item.odd), 1)).toLocaleString("en-US", {maximumFractionDigits:0})} ریال</b></div></div>}
      {slipConfirmed ? <div className="db-slip-confirmed"><b>✓ ثبت آزمایشی انجام شد</b><span>مبلغ شرط از اعتبار آزمایشی کیف پول کسر و در سابقه تراکنش‌ها ثبت شد.</span><button className="db-slip-history-link" onClick={() => navigate("/user/bets")}>مشاهده سابقه</button></div> : <button className="db-slip-modal-close" disabled={!slip.length || !(Number(slipStake)>=1000) || slipSubmitting} onClick={confirmSlip}>{slipSubmitting ? "در حال ثبت…" : "تأیید و ثبت آزمایشی"}</button>}
      <p>این عملیات فقط با اعتبار آزمایشی انجام می‌شود و ارزش پول واقعی ندارد.</p>
    </section></div>}
    <footer className="db-footer"><a className="db-brand" href="#home"><span>DERBY<span className="db-brand-accent">BET</span></span></a><div className="db-footer-links"><a href="#about">About</a><a href="#matches">Matches</a></div><div className="db-footer-note">© 2026 DerbyBet · Sports information preview<br/><span>No real-money gambling or wagering services are provided.</span></div></footer>
  </div>;
}
