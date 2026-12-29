import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router";
import { getSupabase } from "@/services/supabaseClient";
import { useNavigate } from "react-router";
import "../css/partner-home.css";
import { Activity, ArrowRight, CircleHelp, Clock3, Search, ShieldCheck, UserRound, Wallet } from "lucide-react";

const SUPABASE_URL = "https://mnhrljqoejijuiuhiwni.supabase.co";
const SUPABASE_KEY = "sb_publishable_1_lPCnLZJsg6nc3g3i4iMQ_iNEEXXMi";
const FUNCTIONS_URL = SUPABASE_URL + "/functions/v1";
const dateKey = (value) => new Intl.DateTimeFormat("en-CA", {
  timeZone: "Europe/Berlin", year: "numeric", month: "2-digit", day: "2-digit"
}).format(value);
// Indicative IRR-per-unit rates for demo display only (snapshot: 29 Dec 2026).
const DEMO_IRR_RATES = { IRR: 1, USD: 2914000, EUR: 3113000, GBP: 3728500, TRY: 56500, AED: 793500 };
const formatDemoBalance = (balanceIrr, currency) => {
  const rate = DEMO_IRR_RATES[currency] || 1;
  const amount = Number(balanceIrr || 0) / rate;
  return new Intl.NumberFormat("en-US", {
    style: "currency", currency,
    minimumFractionDigits: currency === "IRR" ? 0 : 2,
    maximumFractionDigits: currency === "IRR" ? 0 : 2
  }).format(amount);
};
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
  return (Array.isArray(events) ? events : []).map((event) => {
    const best = {};
    (event.bookmakers || []).forEach((bookmaker) => {
      (bookmaker.markets || []).filter((market) => market.key === "h2h").forEach((market) => {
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
      source: "OddsGrid"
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
  const [search, setSearch] = useState("");
  const [activeDate, setActiveDate] = useState("ALL");
  const [games, setGames] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [updatedAt, setUpdatedAt] = useState(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const [account, setAccount] = useState(null);
  const [accountLoading, setAccountLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    const supabase = getSupabase();
    const loadAccount = async (session) => {
      if (!session?.user) { if (alive) setAccount(null); return; }
      const [profileResult, walletResult] = await Promise.all([
        supabase.from("profiles").select("first_name,last_name,currency").eq("id", session.user.id).maybeSingle(),
        supabase.from("demo_wallets").select("balance_irr").eq("user_id", session.user.id).maybeSingle()
      ]);
      const profile = profileResult.data;
      const currency = profile?.currency || session.user.user_metadata?.currency || "EUR";
      if (alive) setAccount({
        email: session.user.email || "",
        name: [profile?.first_name, profile?.last_name].filter(Boolean).join(" ") || session.user.email || "My account",
        currency,
        balanceIrr: Number(walletResult.data?.balance_irr || 0)
      });
    };
    supabase.auth.getSession().then(async ({ data }) => {
      if (!alive) return;
      await loadAccount(data.session);
      if (alive) setAccountLoading(false);
    }).catch(() => { if (alive) setAccountLoading(false); });
    const auth = supabase.auth.onAuthStateChange((_event, session) => {
      loadAccount(session);
      if (alive) setAccountLoading(false);
    });
    return () => { alive = false; auth.data.subscription?.unsubscribe(); };
  }, []);

  useEffect(() => {
    let alive = true;
    apiRequest("/oddsgrid-preview?mode=sports").then((catalog) => {
      if (!alive) return;
      const available = (catalog.sports || []).filter((item) => item.active === true && item.key);
      setSports(available);
      const groups = [...new Set(available.map((item) => item.group || "Other"))];
      const initialGroup = groups.find((group) => /soccer|football/i.test(group)) || groups[0];
      const initial = available.find((item) => item.group === initialGroup);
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
        const selectedDate = activeDate === "TOMORROW" ? tomorrowKey() : dateKey(new Date());
        const data = await apiRequest("/oddsgrid-preview?mode=odds&sport_key=" + encodeURIComponent(selected.key) + "&date=" + selectedDate);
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

  const choose = (game, market) => setSlip((old) =>
    old.some((item) => item.id === game.id)
      ? old.map((item) => item.id === game.id ? { id: game.id, match: game.home + " – " + game.away, selection: market[0], odd: market[1] } : item)
      : [...old, { id: game.id, match: game.home + " – " + game.away, selection: market[0], odd: market[1] }]
  );

  const featured = games[0];
  return <div className="db-site db-book">
    <header className="db-header db-pro-header">
      <a className="db-brand db-pro-brand" href="#home" aria-label="DerbyBet home"><span>DERBY<span className="db-brand-accent">BET</span></span><small>SPORTS</small></a>
      <nav className="db-header-nav" aria-label="Main navigation">
        <a className="active" href="#matches">Matches</a>
        <a href="#competitions">Competitions</a>
        <a href="#about">About</a>
      </nav>
      <div className="db-account db-pro-account">
        <span className="db-live-status"><i className="db-dot"/> DATA FEED</span>
        {account ? <div className="db-signed-in">
          <button className="db-login" type="button" onClick={async () => { await getSupabase().auth.signOut(); setAccount(null); }}>
            <UserRound size={15}/> {account.name}
          </button>
          <div className="db-wallet-balance" title="Indicative demo conversion only; not real money">
            <span className="db-wallet-label">DEMO CREDIT</span>
            <b>{formatDemoBalance(account.balanceIrr, account.currency)}</b>
            <small>{account.currency === "IRR" ? "5,000,000 IRR" : "≈ " + account.balanceIrr.toLocaleString("en-US") + " IRR"}</small>
          </div>
        </div> : accountLoading ? <span className="db-login" aria-live="polite">Checking account…</span> : <>
          <Link className="db-login" to="/login"><UserRound size={15}/> Log in</Link>
          <Link className="db-register" to="/register">Create account <ArrowRight size={14}/></Link>
        </>}
      </div>
    </header>
    <main id="home">
      <section className="db-book-hero">
        <div><div className="db-eyebrow">DERBYBET · MULTI-SPORTS</div><h1>Feel every<br/><em>moment.</em></h1><p>Explore international competitions, fixtures and live scores from connected sports data.</p><a className="db-primary-btn" href="#matches">Explore matches <ArrowRight size={16}/></a></div>
        <div className="db-hero-score">
          <div className="db-score-top"><span>UPCOMING MATCH</span><span>LIVE FEED</span></div>
          {featured ? <><div className="db-score-league">{featured.flag} {featured.league.toUpperCase()}</div><div className="db-score-teams"><div><b>{featured.home.slice(0, 3).toUpperCase()}</b><span>{featured.home}</span></div><strong>VS</strong><div><b>{featured.away.slice(0, 3).toUpperCase()}</b><span>{featured.away}</span></div></div><div className="db-score-bottom"><span><Clock3 size={14}/> {featured.time} CET</span><span>{formatDay(featured.kickoff)}</span></div></> : <div className="db-score-loading">{loading ? "Loading live fixtures…" : "No upcoming match available"}</div>}
        </div>
      </section>
      <div className="db-demo-strip"><ShieldCheck size={16}/> <span>INFORMATION ONLY</span> Live sports information, fixtures and scores. No deposits, real-money bets or payouts are available on this preview.</div>
      <section className="db-book-layout" id="matches">
        <aside className="db-sports-sidebar"><div className="db-side-title">SPORTS</div>{groups.map((group) => <button key={group} className={selectedGroup === group ? "selected" : ""} onClick={() => { const first = sports.find((item) => (item.group || "Other") === group); setSelectedGroup(group); setSelectedSportKey(first?.key || ""); setLeague("All matches"); setGames([]); }}><span>{/soccer|football/i.test(group) ? "⚽" : /basketball/i.test(group) ? "🏀" : /tennis/i.test(group) ? "🎾" : "🏅"}</span>{group}</button>)}<div className="db-side-title db-side-leagues">COMPETITIONS</div><button className={league === "All matches" ? "selected" : ""} onClick={() => setLeague("All matches")}><span>☆</span>All competitions</button>{competitions.map((item) => <button key={item} className={league === item ? "selected" : ""} onClick={() => setLeague(item)}><span>☆</span>{item}</button>)}</aside>
        <section className="db-fixtures-main">
          <div className="db-main-head"><div><div className="db-eyebrow">{selectedGroup.toUpperCase()} / LIVE DATA</div><h2>Upcoming matches</h2></div><div className="db-search"><Search size={15}/><input placeholder="Search teams or leagues" value={search} onChange={(e) => setSearch(e.target.value)}/></div></div>
          <div className="db-data-status"><span>{loading ? "Updating live data…" : error ? error : "Connected to OddsGrid"}</span><button onClick={() => setRefreshKey((key) => key + 1)} disabled={loading}>{loading ? "Loading" : "Refresh"}</button></div>
          <div className="db-date-tabs"><button className={activeDate === "TODAY" ? "active" : ""} onClick={() => setActiveDate("TODAY")}><b>Today</b><small>{dateKey(new Date())}</small></button><button className={activeDate === "TOMORROW" ? "active" : ""} onClick={() => setActiveDate("TOMORROW")}><b>Tomorrow</b><small>{tomorrowKey()}</small></button><button className={activeDate === "ALL" ? "active" : ""} onClick={() => setActiveDate("ALL")}><b>All dates</b><small>Available events</small></button></div>
          <div className="db-market-head"><span>COMPETITION / MATCH</span><div>{(shown[0]?.markets || []).map((market) => <span key={market[0]}>{market[0]}</span>)}</div></div>
          {shown.map((game) => <article className="db-match-row db-match-row-clickable" key={game.id} role="link" tabIndex={0} onClick={() => navigate("/match-centre/" + game.id, { state: { sportKey: selectedSportKey, match: game } })} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); navigate("/match-centre/" + game.id, { state: { sportKey: selectedSportKey, match: game } }); } }}>
            <div className="db-match-league"><span>{game.flag}</span><b>{game.league}</b><small>{game.date}</small></div>
            <div className="db-match-detail"><span className="db-match-time">{game.time}</span><div className="db-match-clubs"><b>{game.home}</b><b>{game.away}</b></div></div>
            <div className="db-market-buttons">{game.markets.length ? game.markets.map((market) => <button key={market[0]} title={"Best available price · " + market[2]} className={slip.find((item) => item.id === game.id)?.selection === market[0] ? "picked" : ""} onClick={(e) => { e.stopPropagation(); choose(game, market); }}><small>{market[0]}</small><b>{market[1]}</b></button>) : <span className="db-no-prices">Match details</span>}</div>
          </article>)}
          {!shown.length && <div className="db-empty">{loading ? "Loading live matches…" : error || "No live events match your filters."}</div>}
          <div className="db-section-foot"><CircleHelp size={14}/> Fixtures and decimal prices are supplied by OddsGrid. Prices may change. <a href="https://oddsgrid.dev/" target="_blank" rel="noreferrer">Source: OddsGrid</a>.</div>
          <div className="db-popular" id="competitions"><div className="db-popular-head"><div><div className="db-eyebrow">EXPLORE</div><h2>Competitions</h2></div></div><div className="db-league-cards">{competitions.slice(0, 8).map((item) => <button key={item} onClick={() => setLeague(item)}><span>{/soccer|football/i.test(selectedGroup) ? "⚽" : /basketball/i.test(selectedGroup) ? "🏀" : /baseball/i.test(selectedGroup) ? "⚾" : /hockey/i.test(selectedGroup) ? "🏒" : "🏈"}</span><b>{item}</b><small>OddsGrid football feed</small><ArrowRight size={14}/></button>)}</div></div>
        </section>
        <aside className="db-slip"><div className="db-slip-head"><span>PREVIEW SLIP</span><span className="db-slip-count">{slip.length}</span></div><div className="db-slip-tabs"><b>Selections</b></div>{slip.length ? <div className="db-slip-items">{slip.map((item) => <div className="db-slip-item" key={item.id}><button onClick={() => setSlip((old) => old.filter((entry) => entry.id !== item.id))}>×</button><b>{item.match}</b><span>{item.selection}<strong>{item.odd}</strong></span></div>)}</div> : <div className="db-slip-empty"><div>＋</div><b>Your slip is empty</b><span>Select a price to preview your selections.</span></div>}<div className="db-slip-total"><span>Combined prices</span><b>{slip.length ? slip.reduce((total, item) => total * Number(item.odd), 1).toFixed(2) : "—"}</b></div><button className="db-slip-cta" disabled>Preview only · Betting unavailable</button><p>Selections stay in this browser preview and are never submitted.</p></aside>
      </section>
      <section className="db-about-band" id="about"><div><div className="db-eyebrow">THE DERBYBET EXPERIENCE</div><h2>Designed around<br/>the matchday.</h2></div><p>Live fixture discovery and current market information, presented in a responsive sports platform concept. Regulated services will only be introduced after formal partner and compliance approval.</p><div className="db-about-points"><span><ShieldCheck/> Transparent information display</span><span><Activity/> Mobile-first match centre</span><span><Wallet/> No real-money transactions</span></div></section>
    </main>
    <footer className="db-footer"><a className="db-brand" href="#home"><span>DERBY<span className="db-brand-accent">BET</span></span></a><div className="db-footer-links"><a href="#about">About</a><a href="#matches">Matches</a></div><div className="db-footer-note">© 2026 DerbyBet · Sports information preview<br/><span>No real-money gambling or wagering services are provided.</span></div></footer>
  </div>;
}
