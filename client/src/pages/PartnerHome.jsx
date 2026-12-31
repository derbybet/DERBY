import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router";
import "../css/partner-home.css";
import { getSupabase } from "@/services/supabaseClient";
import { useLanguage } from "@/context/languageContext";
import { ArrowLeft, ArrowRight, CircleHelp, Search, ShieldCheck } from "lucide-react";

const FUNCTIONS_URL = "/api";
const dateKey = (value) => new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Tehran", year: "numeric", month: "2-digit", day: "2-digit"
}).format(value);
const tomorrowKey = () => {
  const d = new Date(dateKey(new Date()) + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() + 1);
  return dateKey(d);
};
const formatTime = (value) => new Date(value).toLocaleTimeString("en-GB", {
  timeZone: "Asia/Tehran", hour: "2-digit", minute: "2-digit"
});
const formatDay = (value) => dateKey(new Date(value)) === dateKey(new Date()) ? "TODAY" :
  dateKey(new Date(value)) === tomorrowKey() ? "TOMORROW" : dateKey(new Date(value));
async function apiRequest(path) {
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 50000);
  try {
    const response = await fetch(FUNCTIONS_URL + path, {
      headers: { Accept: "application/json" },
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

function mapEvents(events, leagueName, liveEvents = [], translateTeam = (name) => name) {
  const liveById = new Map((Array.isArray(liveEvents) ? liveEvents : []).map((event) => [String(event.id), event]));
  const source = new Map((Array.isArray(events) ? events : []).map((event) => [String(event.id), event]));
  for (const event of liveById.values()) {
    if (String(event.status || "").toLowerCase() === "live" && !source.has(String(event.id))) {
      source.set(String(event.id), { id: event.id, home_team: event.home_team, away_team: event.away_team, sport_title: event.league || event.sport, commence_time: event.start_time || event.commence_time || event.event_start_time, bookmakers: [] });
    }
  }
  return [...source.values()].filter((event) => {
    const live = liveById.get(String(event.id));
    const status = String(live?.status || (live?.game_state?.is_live === true ? "live" : "") || event.status || "").toLowerCase();
    return !["finished","complete","completed","ended","ft","aet","pen","final","cancelled","canceled","postponed","abandoned"].includes(status);
  }).map((event) => {
    const live = liveById.get(String(event.id));
    const isLive = live?.status === "live" || live?.game_state?.is_live === true || event.status === "live";
    const best = {};
    // Live fixtures show only quotes explicitly marked in-play by the bookmaker feed.
    (event.markets || []).filter((market) => market.key === "h2h").forEach((market) => {
      (isLive ? (market.inplay || []) : [...(market.prematch || []), ...(market.inplay || [])]).forEach((offer) => {
        (offer.outcomes || []).forEach((outcome) => {
          const price = Number(outcome.price);
          const name = String(outcome.name || "").trim();
          if (name && Number.isFinite(price) && price > 1 && price <= 1000 && (!best[name] || price > best[name].price)) {
            best[name] = { price, bookmaker: offer.bookmaker || "Odds provider" };
          }
        });
      });
    });
    const home = event.home_team || live?.home_team || "Home";
    const away = event.away_team || live?.away_team || "Away";
    // Collect every current, validated market quote, not just 1X2.
    // Live fixtures are restricted to bookmaker quotes explicitly marked in-play.
    const quoteMap = new Map();
    (event.markets || []).forEach((market) => {
      const quotes = isLive ? (market.inplay || []) : [...(market.prematch || []), ...(market.inplay || [])];
      quotes.forEach((quote) => {
        (quote.outcomes || []).forEach((outcome) => {
          const price = Number(outcome.price);
          if (!Number.isFinite(price) || price <= 1 || price > 1000) return;
          const line = quote.line ? " " + quote.line : "";
          const rawOutcomeName = String(outcome.name || "").trim();
          if (!rawOutcomeName) return;
          const normalizedOutcome = rawOutcomeName.toLowerCase().replace(/[_-]+/g, " ").trim();
          const actualOutcomeName = market.key === "h2h"
            ? (["home", "home team", "1", "team 1"].includes(normalizedOutcome) ? home
              : ["away", "away team", "2", "team 2"].includes(normalizedOutcome) ? away
              : rawOutcomeName)
            : rawOutcomeName;
          const outcomeName = market.key === "h2h" ? translateTeam(actualOutcomeName) : actualOutcomeName;
          const isDraw = market.key === "h2h" && /^(draw|tie|x|مساوی)$/i.test(rawOutcomeName);
          const selection = market.key === "h2h"
            ? (isDraw ? "مساوی" : "برد " + outcomeName)
            : market.name + line + " · " + outcomeName;
          const key = [market.key, line, outcomeName].join("|");
          const previous = quoteMap.get(key);
          if (!previous || price > previous.price) quoteMap.set(key, {
            selection, price, bookmaker: quote.bookmaker || "PropLine",
            marketName: market.key === "h2h" ? "" : market.name,
            outcomeName: market.key === "h2h" ? selection : outcomeName,
            marketKey: market.key, outcomeOrder: market.key === "h2h" ? (isDraw ? 1 : (outcomeName === translateTeam(home) ? 0 : 2)) : 99
          });
        });
      });
    });
    const offers = [...quoteMap.values()]
      .sort((a, b) => a.marketKey === "h2h" && b.marketKey === "h2h" ? a.outcomeOrder - b.outcomeOrder : 0)
      .map((quote) => [quote.selection, quote.price.toFixed(2), quote.bookmaker, quote.marketName, quote.outcomeName, quote.marketKey, quote.outcomeOrder]);
    const gameState = live?.game_state || {};
    const lastSeen = live?.last_seen || {};
    const state = gameState.game_score || gameState || lastSeen;
    const result = live?.result || {};
    const homeScore = state.home_score ?? state.home ?? live?.home_score ?? result.final_home_score ?? null;
    const awayScore = state.away_score ?? state.away ?? live?.away_score ?? result.final_away_score ?? null;
    const kickoff = event.commence_time || event.event_start_time || live?.start_time || live?.commence_time || null;
    return {
      id: String(event.id),
      league: event.sport_title || event.league || live?.league || leagueName || "Sports",
      flag: "🌐",
      time: isLive ? "LIVE" : (kickoff ? formatTime(kickoff) : "—"),
      kickoff,
      home, away,
      date: kickoff ? formatDay(kickoff) : "TODAY",
      status: isLive ? "live" : "upcoming",
      homeScore, awayScore,
      statusText: [gameState.game_period || lastSeen.game_period, gameState.game_clock || lastSeen.game_clock].filter(Boolean).join(" · ") || live?.status_text || event.status_text || (isLive ? "در جریان" : ""),
      homeLogo: event.home_team_logo || event.home_logo || live?.home_team_logo || null,
      awayLogo: event.away_team_logo || event.away_logo || live?.away_team_logo || null,
      markets: offers.map(([label, price, bookmaker, marketName, outcomeName, marketKey, outcomeOrder]) => [label, price, bookmaker, marketName, outcomeName, marketKey, outcomeOrder]),
      source: "PropLine"
    };
  });
}

function sportGroupForKey(sportKey, sports) {
  const item = (sports || []).find((sport) => sport.key === sportKey);
  const raw = [item?.group, item?.title, item?.key, sportKey].filter(Boolean).join(" ").toLowerCase();
  if (/table.?tennis|ping.?pong/.test(raw)) return "TABLE_TENNIS";
  if (/soccer|football/.test(raw)) return "FOOTBALL";
  if (/basketball/.test(raw)) return "BASKETBALL";
  if (/volleyball/.test(raw)) return "VOLLEYBALL";
  if (/tennis/.test(raw)) return "TENNIS";
  if (/esports|e-sports|video.?games|gaming/.test(raw)) return "ESPORTS";
  return "OTHER";
}

export default function PartnerHome() {
  const navigate = useNavigate();
  const { language, t } = useLanguage();
  const teamName = (name) => {
    const raw = String(name || "—");
    if (language !== "fa") return raw;
    const shared = window.DERBY_TEAM_NAMES?.toPersian(raw);
    if (shared && shared !== raw) return shared;
    const names = {
      "Coventry City":"کاونتری سیتی","Brentford":"برنتفورد","Manchester City":"منچسترسیتی",
      "Manchester United":"منچستریونایتد","Liverpool":"لیورپول","Arsenal":"آرسنال",
      "Chelsea":"چلسی","Tottenham":"تاتنهام","Newcastle United":"نیوکاسل یونایتد",
      "Aston Villa":"استون ویلا","Brighton":"برایتون","West Ham United":"وستهم یونایتد",
      "Everton":"اورتون","Real Madrid":"رئال مادرید","Barcelona":"بارسلونا",
      "Atletico Madrid":"اتلتیکو مادرید","Bayern Munich":"بایرن مونیخ",
      "Borussia Dortmund":"بوروسیا دورتموند","Juventus":"یوونتوس","Inter":"اینتر",
      "AC Milan":"آث میلان","Paris Saint-Germain":"پاری سن ژرمن","PSG":"پاری سن ژرمن",
      "Home":"میزبان","Away":"میهمان"
    };
    return names[raw] || raw;
  };
  const logoForTeam = (name, directLogo) => {
    if (directLogo) return directLogo;
    const key = String(name || "").trim().toLowerCase();
    return teamLogos[key] || teamLogos[key.replace(/\s+(fc|afc|cf|sc)$/i, "")] || "";
  };
  const sportName = (name) => {
    const raw = String(name || "");
    const fa = { Soccer:"فوتبال", Football:"فوتبال", Basketball:"بسکتبال", Tennis:"تنیس", Volleyball:"والیبال", Cricket:"کریکت", "All matches":"همه مسابقات", Other:"سایر ورزش‌ها" };
    return language === "fa" ? (fa[raw] || raw) : (t(raw) || raw);
  };
  const leagueName = (name) => {
    const raw = String(name || "");
    const fa = { EPL:"لیگ برتر انگلیس", "English Premier League":"لیگ برتر انگلیس", "Premier League":"لیگ برتر انگلیس", NBA:"لیگ بسکتبال NBA", "La Liga":"لالیگا اسپانیا", LaLiga:"لالیگا اسپانیا", Bundesliga:"بوندسلیگا آلمان", "Serie A":"سری آ ایتالیا", "Ligue 1":"لیگ یک فرانسه", "UEFA Champions League":"لیگ قهرمانان اروپا", "Champions League":"لیگ قهرمانان اروپا" };
    return language === "fa" ? (fa[raw] || raw) : (t(raw) || raw);
  };
  const dateName = (value) => value === "TODAY" ? t("Today") : value === "TOMORROW" ? t("Tomorrow") : value;
  const [league, setLeague] = useState("All matches");
  const [sports, setSports] = useState([]);
  const [teamLogos, setTeamLogos] = useState({});
  const [selectedGroup, setSelectedGroup] = useState("Soccer");
  const [selectedSportKey, setSelectedSportKey] = useState("ALL");
  const [slip, setSlip] = useState(() => { try { const saved = JSON.parse(localStorage.getItem("derbybet-slip-v1") || "[]"); return Array.isArray(saved) ? saved.map((item) => ({ ...item, id: item.matchId || item.id, odd: Number(item.odd ?? item.price), match: item.match || [item.home, item.away].filter(Boolean).join(" – ") })) : []; } catch { return []; } });
  const [slipOpen, setSlipOpen] = useState(false);
  const [slipStake, setSlipStake] = useState("");
  const [slipConfirmed, setSlipConfirmed] = useState(false);
  const [slipSubmitting, setSlipSubmitting] = useState(false);
  const [search, setSearch] = useState("");
  const [activeDate, setActiveDate] = useState("ALL");
  const [activeCategory, setActiveCategory] = useState("LIVE");
  const [activeSportFilter, setActiveSportFilter] = useState("FEATURED");
  const [games, setGames] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);
  const [posterIndex, setPosterIndex] = useState(0);
  const [posters, setPosters] = useState([]);

  useEffect(() => {
    try { localStorage.setItem("derbybet-slip-v1", JSON.stringify(slip)); } catch (error) { console.warn("Could not persist bet slip:", error); }
  }, [slip]);

  useEffect(() => {
    let alive = true;
    const loadPosters = async () => {
      try {
        const { data, error } = await getSupabase().storage.from("homepage-posters").list("", { limit: 100, sortBy: { column: "created_at", order: "desc" } });
        if (error) throw error;
        const items = (data || []).filter(file => file.name && !file.name.startsWith(".")).map(file => {
          const parts = file.name.split("__");
          const linked = parts[0] === "dbp" && parts.length >= 7;
          return { url:getSupabase().storage.from("homepage-posters").getPublicUrl(file.name).data.publicUrl, name:file.name,
            sportKey:linked ? decodeURIComponent(parts[1]) : "", matchId:linked ? decodeURIComponent(parts[2]) : "",
            home:linked ? decodeURIComponent(parts[3]) : "", away:linked ? decodeURIComponent(parts[4]) : "",
            kickoff:linked ? decodeURIComponent(parts[5]) : "" };
        });
        if (alive) { setPosters(items); setPosterIndex(0); }
      } catch (error) { console.warn("Could not load homepage posters:", error); }
    };
    loadPosters();
    const refresh = window.setInterval(loadPosters, 60000);
    return () => { alive = false; window.clearInterval(refresh); };
  }, []);

  const posterSlides = useMemo(() => posters.length ? posters : [null], [posters]);
  const activePoster = posterSlides[posterIndex] || null;
  useEffect(() => {
    const timer = window.setInterval(() => setPosterIndex((index) => (index + 1) % posterSlides.length), 5000);
    return () => window.clearInterval(timer);
  }, [posterSlides.length]);

  useEffect(() => {
    let alive = true;
    apiRequest("/prop-line?mode=sports").then((catalog) => {
      if (!alive) return;
      const available = (catalog.sports || []).filter((item) => item.active !== false && item.key);
      setSports(available);
      // Always open the homepage on the aggregate "All matches" view.
      setSelectedSportKey("ALL");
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
    if (!selectedSportKey || selectedSportKey === "ALL") { setTeamLogos({}); return; }
    let alive = true;
    apiRequest("/sportdb?mode=team-logos&sport_key=" + encodeURIComponent(selectedSportKey))
      .then((payload) => {
        if (!alive) return;
        const map = {};
        (payload.logos || []).forEach((team) => {
          const logo = team.logo;
          [team.name, team.shortName, team.abbreviation].filter(Boolean).forEach((name) => { map[String(name).trim().toLowerCase()] = logo; });
        });
        setTeamLogos(map);
      })
      .catch(() => { if (alive) setTeamLogos({}); });
    return () => { alive = false; };
  }, [selectedSportKey]);

  useEffect(() => {
    if (!selectedSportKey || !sports.length) return;
    let alive = true;
    const load = async () => {
      setLoading(true);
      setError("");
      try {
        const selectedSports = selectedSportKey === "ALL"
          ? sports
          : sports.filter((item) => item.key === selectedSportKey);
        if (!selectedSports.length) throw new Error("Selected competition is unavailable.");
        const collected = [];
        const failures = [];
        // Fetch a small batch concurrently and publish each completed batch immediately.
        const concurrency = selectedSportKey === "ALL" ? 4 : 1;
        let nextIndex = 0;
        const workers = Array.from({ length: Math.min(concurrency, selectedSports.length) }, async () => {
          while (nextIndex < selectedSports.length) {
            const selected = selectedSports[nextIndex++];
            try {
              const isBasketball = /basketball/i.test((selected.group || "") + " " + (selected.title || "") + " " + selected.key);
              const leagueFilter = isBasketball ? "&league=nba" : "";
              const query = "&sport_key=" + encodeURIComponent(selected.key) + leagueFilter + "&date_range=week";
              const eventData = await apiRequest("/prop-line?mode=events" + query);
              const mapped = mapEvents(eventData.events, selected.title || selected.key, eventData.events, teamName)
                .map((game) => ({ ...game, sportKey: selected.key }));
              collected.push(...mapped);
              if (!alive) return;
              const partial = [...new Map(collected.map((game) => [String(game.sportKey) + ":" + String(game.id), game])).values()]
                .sort((a, b) => (a.status === "live" ? -1 : b.status === "live" ? 1 : 0) || new Date(a.kickoff || 0) - new Date(b.kickoff || 0));
              setGames(partial);
            } catch (e) {
              failures.push(e?.message || "Could not load " + selected.key);
            }
          }
        });
        await Promise.all(workers);
        if (!alive) return;
        const unique = [...new Map(collected.map((game) => [String(game.sportKey) + ":" + String(game.id), game])).values()]
          .sort((a, b) => (a.status === "live" ? -1 : b.status === "live" ? 1 : 0) || new Date(a.kickoff || 0) - new Date(b.kickoff || 0));
        setGames(unique);
        if (!unique.length) setError(failures[0] || "The provider has no upcoming events with available prices right now.");
        else if (failures.length) setError("Some competitions could not be loaded. Available matches are shown.");
      } catch (e) {
        if (alive) setError(e?.message || "Could not load live sports data.");
      } finally {
        if (alive) setLoading(false);
      }
    };
    load();
    const timer = window.setInterval(load, 10 * 60 * 1000);
    return () => { alive = false; window.clearInterval(timer); };
  }, [selectedSportKey, sports, refreshKey]);

  const shown = useMemo(() => games.filter((game) => {
    const kickoff = game.kickoff ? new Date(game.kickoff).getTime() : 0;
    const remaining = kickoff - Date.now();
    const major = /premier league|epl|la liga|laliga|serie a|bundesliga|ligue 1|champions league|uefa|nba|euroleague|world cup|iran/i.test(String(game.league || ""));
    const categoryMatch = activeCategory === "LIVE"
      ? game.status === "live"
      : activeCategory === "IMPORTANT"
        ? major
        : game.status !== "live" && remaining >= 0 && remaining <= 2 * 60 * 60 * 1000;
    const sportMatch = activeSportFilter === "FEATURED"
      ? major
      : sportGroupForKey(game.sportKey, sports) === activeSportFilter;
    return categoryMatch && sportMatch &&
      (league === "All matches" || game.league === league) &&
      (!search || [game.home, game.away, game.league].join(" ").toLowerCase().includes(search.toLowerCase()));
  }), [games, league, activeCategory, activeSportFilter, sports, search]);

  const choose = (game, market) => {
    setSlip((old) =>
      old.some((item) => (item.matchId || item.id) === game.id)
        ? old.map((item) => (item.matchId || item.id) === game.id ? { id: game.id, matchId: game.id, match: game.home + " – " + game.away, home: game.home, away: game.away, kickoff: game.kickoff, selection: market[0], odd: market[1] } : item)
        : [...old, { id: game.id, matchId: game.id, match: game.home + " – " + game.away, home: game.home, away: game.away, kickoff: game.kickoff, selection: market[0], odd: market[1] }]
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

  return <div className="db-site db-book">
    <nav className="db-competitions-rail" aria-label="انتخاب رقابت">
      <div className="db-competitions-rail-title">رقابت‌ها</div>
      <div className="db-competitions-rail-list">
        <button key="ALL" className={selectedSportKey === "ALL" ? "active" : ""} onClick={() => { setSelectedSportKey("ALL"); setLeague("All matches"); setGames([]); setActiveDate("ALL"); setSearch(""); }}>
          <span aria-hidden="true">🌐</span><b>همه مسابقات</b>
        </button>
        {sports.map((item) => <button key={item.key} className={selectedSportKey === item.key ? "active" : ""} onClick={() => { setSelectedSportKey(item.key); setLeague("All matches"); setGames([]); }}>
          <span aria-hidden="true">{/soccer|football/i.test((item.group || "") + " " + item.title) ? "⚽" : /basketball/i.test((item.group || "") + " " + item.title) ? "🏀" : /tennis/i.test((item.group || "") + " " + item.title) ? "🎾" : /hockey/i.test((item.group || "") + " " + item.title) ? "🏒" : "🏆"}</span>
          <b>{leagueName(item.title || item.key)}</b>
        </button>)}
      </div>
    </nav>
    <main id="home">
      <section className="db-poster-slider" aria-label="Featured posters">
        <div className="db-poster-track">
          {posterSlides.map((poster, index) => <div className={"db-poster-slide db-poster-slide-" + ((index % 3) + 1)} style={{ display: index === posterIndex ? "block" : "none" }} key={poster || index}>
            {poster ? <button type="button" className="db-poster-open" onClick={() => poster.matchId && navigate("/match-centre/"+encodeURIComponent(poster.matchId)+"?sport="+encodeURIComponent(poster.sportKey), { state: { provider:"oddsgrid", sportKey:poster.sportKey, match:{ id:poster.matchId, homeTeam:poster.home, awayTeam:poster.away, leagueName:poster.sportKey, matchDate:poster.kickoff || null } } })} aria-label={poster.matchId ? "مشاهده جزئیات "+poster.home+" و "+poster.away : "پوستر مسابقه"}><img className="db-poster-image" src={poster.url} alt={"پوستر شماره " + (index + 1)} loading="eager" /></button> : <div className="db-poster-placeholder"><div className="db-poster-fallback-copy"><span className="db-poster-eyebrow">DERBYBET · SPORTS HUB</span><b>همه مسابقات،<br/><em>یک‌جا و زنده</em></b><small>مسابقات و ضرایب به‌روز را دنبال کنید و جزئیات هر بازی را ببینید.</small><a href="#matches" onClick={(event) => { event.preventDefault(); document.getElementById("matches")?.scrollIntoView({behavior:"smooth"}); }}>مشاهده مسابقات <ArrowLeft size={16}/></a></div><div className="db-poster-fallback-art" aria-hidden="true"><span>DB</span><i/><b>01</b></div></div>}
          </div>)}
        </div>
        {posters.length > 1 && <><button className="db-poster-arrow db-poster-prev" aria-label="Previous poster" onClick={() => setPosterIndex((index) => (index + posterSlides.length - 1) % posterSlides.length)}><ArrowLeft size={19}/></button>
        <button className="db-poster-arrow db-poster-next" aria-label="Next poster" onClick={() => setPosterIndex((index) => (index + 1) % posterSlides.length)}><ArrowRight size={19}/></button>
        <div className="db-poster-dots">{posterSlides.map((_, index) => <button key={index} aria-label={"Show poster " + (index + 1)} className={posterIndex === index ? "active" : ""} onClick={() => setPosterIndex(index)}/>)}</div></>}
      </section>
      {activePoster?.matchId && <div className="db-poster-match-info">
        <div className="db-poster-match-teams"><b>{activePoster.home}</b><span>VS</span><b>{activePoster.away}</b></div>
        <small>{activePoster.kickoff ? new Date(activePoster.kickoff).toLocaleString("fa-IR", { timeZone:"Asia/Tehran", dateStyle:"medium", timeStyle:"short" }) : activePoster.sportKey}</small>
      </div>}
      <div className="db-demo-strip"><ShieldCheck size={17}/><div><b>{t("INFORMATION ONLY")}</b><span>{t("Live sports information, fixtures and scores. No deposits, real-money bets or payouts are available on this preview.")}</span></div><span className="db-demo-strip-tag">DEMO</span></div>
      <section className="db-book-layout" id="matches">

        <section className="db-fixtures-main">
          <div className="db-fixtures-heading"><div><span className="db-section-kicker">DERBYBET MATCH CENTRE</span><h1>مسابقات ورزشی</h1><p>برنامه بازی‌ها و ضرایب موجود را در یک نگاه دنبال کنید.</p></div><div className="db-auto-refresh" role="status"><i className={loading ? "is-loading" : ""}/><span>{loading ? "در حال دریافت مسابقات" : "بروزرسانی خودکار فعال"}</span><small>هر ۱۰ دقیقه</small></div></div>
          <label className="db-match-search"><Search size={16}/><input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder={t("Search teams or leagues")} aria-label={t("Search teams or leagues")}/></label>
          {error && <div className="db-feed-error"><span>{error}</span><button type="button" className="db-feed-retry" onClick={() => setRefreshKey((value) => value + 1)}>تلاش دوباره</button></div>}
          <div className="db-fixtures-tools"><div className="db-date-tabs db-category-tabs">
            <button className={activeCategory === "LIVE" ? "active" : ""} onClick={() => setActiveCategory("LIVE")}><b>در حال برگزاری</b><small>مسابقات زنده</small></button>
            <button className={activeCategory === "IMPORTANT" ? "active" : ""} onClick={() => setActiveCategory("IMPORTANT")}><b>مسابقات مهم</b><small>لیگ‌ها و رقابت‌های برتر</small></button>
            <button className={activeCategory === "LAST_MINUTE" ? "active" : ""} onClick={() => setActiveCategory("LAST_MINUTE")}><b>پیش‌بینی لحظه آخری</b><small>شروع تا ۲ ساعت آینده</small></button>
          </div></div>
          <div className="db-sport-sticker-rail" role="group" aria-label="فیلتر رشته ورزشی">
            {[{ key:"FEATURED", icon:"🔥", label:"منتخب" },{ key:"FOOTBALL", icon:"⚽", label:"فوتبال" },{ key:"BASKETBALL", icon:"🏀", label:"بسکتبال" },{ key:"VOLLEYBALL", icon:"🏐", label:"والیبال" },{ key:"TENNIS", icon:"🎾", label:"تنیس" },{ key:"TABLE_TENNIS", icon:"🏓", label:"تنیس روی میز" },{ key:"ESPORTS", icon:"🎮", label:"بازی‌های ویدیویی" }].map((sport) => <button key={sport.key} type="button" className={activeSportFilter === sport.key ? "active" : ""} title={sport.label} aria-label={sport.label} aria-pressed={activeSportFilter === sport.key} onClick={() => { setActiveSportFilter(sport.key); if (selectedSportKey !== "ALL") { setSelectedSportKey("ALL"); setLeague("All matches"); setGames([]); } }}><span aria-hidden="true">{sport.icon}</span></button>)}
          </div>
          <div className="db-market-head"><span>مسابقه و رقابت</span><div><span>۱ · میزبان</span><span>X · مساوی</span><span>۲ · مهمان</span></div></div>
          {shown.map((game) => <article className={"db-match-row db-match-row-clickable db-concept-one-card " + (game.status === "live" ? "is-live" : "is-prematch")} key={game.id} role="link" tabIndex={0} onClick={() => navigate("/match-centre/" + encodeURIComponent(game.id) + "?sport=" + encodeURIComponent(game.sportKey || selectedSportKey), { state: { sportKey: game.sportKey || selectedSportKey, match: game } })} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); navigate("/match-centre/" + encodeURIComponent(game.id) + "?sport=" + encodeURIComponent(selectedSportKey), { state: { sportKey: selectedSportKey, match: game } }); } }}>
            <div className="db-concept-one-top"><span className="db-concept-one-league">{leagueName(game.league)}</span><span className={"db-concept-one-status " + (game.status === "live" ? "live" : "")}>{game.status === "live" ? "● زنده" : dateName(game.date) + " · " + game.time}</span></div>
            <div className="db-concept-four-teams">
              <div className="db-concept-four-team"><span className="db-concept-one-crest">{logoForTeam(game.home, game.homeLogo) ? <img src={logoForTeam(game.home, game.homeLogo)} alt="" loading="lazy" onError={(e) => { e.currentTarget.style.display = "none"; }} /> : teamName(game.home).slice(0,1)}</span><b>{teamName(game.home)}</b>{game.status === "live" && game.homeScore != null ? <strong>{game.homeScore}</strong> : null}</div>
              <div className="db-concept-four-team"><span className="db-concept-one-crest">{logoForTeam(game.away, game.awayLogo) ? <img src={logoForTeam(game.away, game.awayLogo)} alt="" loading="lazy" onError={(e) => { e.currentTarget.style.display = "none"; }} /> : teamName(game.away).slice(0,1)}</span><b>{teamName(game.away)}</b>{game.status === "live" && game.awayScore != null ? <strong>{game.awayScore}</strong> : null}</div>
              {game.status === "live" && game.statusText ? <small className="db-concept-four-clock">{game.statusText}</small> : null}
            </div>
            <div className="db-concept-four-markets">{game.markets.filter((market) => market[5] === "h2h").length ? game.markets.filter((market) => market[5] === "h2h").slice().sort((a, b) => Number(a[6] ?? 99) - Number(b[6] ?? 99)).map((market) => <button key={market[0]} title={market[0]} className={slip.find((item) => (item.matchId || item.id) === game.id)?.selection === market[0] ? "picked" : ""} onClick={(e) => { e.stopPropagation(); choose(game, market); }}><small>{market[4]}</small><b>{market[1]}</b></button>) : <span className="db-no-prices">{game.status === "live" ? "ضرایب زنده برد/مساوی/باخت فعلاً در دسترس نیست" : "ضرایب نتیجه مسابقه در دسترس نیست"}</span>}</div><div className="db-match-open-hint">مشاهده همه بازارها و جزئیات مسابقه <span>←</span></div>
          </article>)}
          {!shown.length && <div className={"db-empty db-empty-state " + (loading ? "is-loading" : error ? "has-error" : "is-filter-empty")}>{loading ? <><b>در حال دریافت مسابقات…</b><small>لطفاً چند لحظه صبر کنید.</small></> : error ? <><b>دریافت مسابقات با مشکل روبه‌رو شد</b><small>{error}</small><button type="button" className="db-feed-retry" onClick={() => setRefreshKey((value) => value + 1)}>تلاش دوباره</button></> : <><b>مسابقه‌ای با این فیلتر پیدا نشد</b><small>تاریخ یا رقابت دیگری را انتخاب کنید.</small><button type="button" className="db-empty-reset" onClick={() => { setActiveDate("ALL"); setSearch(""); setLeague("All matches"); }}>نمایش همه بازی‌های این رقابت</button></>}</div>}
          <div className="db-section-foot"><CircleHelp size={14}/> {t("Match fixtures and available odds are supplied by PropLine; coverage and refresh timing depend on the sport, market and provider.")} <a href="https://parlay-api.com/" target="_blank" rel="noreferrer">{t("Source: PropLine")}</a>.</div>

        </section>
        <aside className="db-betslip-panel" aria-label="برگه انتخاب‌ها">
          <div className="db-betslip-panel-head"><div><span>DERBYBET · BET SLIP</span><h2>برگه انتخاب‌ها</h2></div><b>{slip.length}</b></div>
          {!slip.length ? <div className="db-betslip-empty"><span>＋</span><b>هنوز انتخابی ندارید</b><small>برای افزودن گزینه، یکی از ضرایب مسابقه را انتخاب کنید.</small></div> : <>
            <div className="db-betslip-panel-items">{slip.map((item) => <div className="db-betslip-panel-item" key={item.id}><div><b>{item.match}</b><span>{item.selection}</span><strong>{Number(item.odd).toFixed(2)}</strong></div><button type="button" aria-label="حذف انتخاب" onClick={() => { setSlipConfirmed(false); setSlip((old) => old.filter((x) => x.id !== item.id)); }}>×</button></div>)}</div>
            <div className="db-betslip-panel-total"><span>ضریب ترکیبی</span><b>{slip.reduce((total, item) => total * Number(item.odd), 1).toFixed(2)}</b></div>
            <label className="db-betslip-panel-label" htmlFor="db-demo-stake-desktop">مبلغ موردنظر (ریال)</label>
            <input id="db-demo-stake-desktop" className="db-betslip-panel-input" type="text" inputMode="numeric" placeholder="مبلغ را وارد کنید" value={slipStake ? Number(slipStake).toLocaleString("en-US") : ""} disabled={slipConfirmed} onChange={(e) => { setSlipStake(e.target.value.replace(/[^0-9]/g, "")); setSlipConfirmed(false); }} />
            {Number(slipStake) > 0 && <div className="db-betslip-panel-calc"><div><span>سود احتمالی</span><b>{Math.round(Number(slipStake) * (slip.reduce((total, item) => total * Number(item.odd), 1) - 1)).toLocaleString("en-US")} ریال</b></div><div><span>بازگشت احتمالی</span><b>{Math.round(Number(slipStake) * slip.reduce((total, item) => total * Number(item.odd), 1)).toLocaleString("en-US")} ریال</b></div></div>}
            {slipConfirmed ? <div className="db-betslip-panel-success"><b>✓ ثبت آزمایشی انجام شد</b><button type="button" onClick={() => navigate("/user/bets")}>مشاهده سابقه</button></div> : <button className="db-betslip-panel-submit" type="button" disabled={!(Number(slipStake)>=1000) || slipSubmitting} onClick={confirmSlip}>{slipSubmitting ? "در حال ثبت…" : "تأیید و ثبت آزمایشی"}</button>}
          </>}
          <small className="db-betslip-panel-note">فقط اعتبار آزمایشی؛ بدون پول واقعی یا پرداخت.</small>
        </aside>
      </section>
      <section className="db-about-band" id="about"><div className="db-about-copy"><span className="db-section-kicker">ABOUT DERBYBET</span><h2>تجربه‌ای ساده‌تر برای دنبال‌کردن ورزش</h2><p>در DerbyBet می‌توانید مسابقات، زمان شروع بازی‌ها و ضرایب ارائه‌شده را در محیطی یکپارچه دنبال کنید. اطلاعات مسابقات و قیمت‌ها توسط ارائه‌دهنده داده ورزشی تأمین می‌شود و ممکن است تغییر کند.</p></div><div className="db-about-feature"><span className="db-about-feature-mark">DB</span><div><b>اطلاعات ورزشی در یک نگاه</b><small>مسابقات، نتایج زنده و بازارهای در دسترس</small></div></div><div className="db-about-points"><span>نمایش مسابقات و برنامه بازی‌ها</span><span>بروزرسانی خودکار اطلاعات</span><span>دسترسی به جزئیات بازارهای هر مسابقه</span></div></section>
    </main>

      {slipOpen && <div className="db-slip-modal-backdrop" role="presentation" onClick={() => setSlipOpen(false)}><section className="db-slip-modal" role="dialog" aria-modal="true" aria-label="برگه ثبت آزمایشی" onClick={(e) => e.stopPropagation()}>
      <div className="db-slip-modal-head"><div><small>DERBYBET · برگه آزمایشی</small><h2>{slipConfirmed ? "رسید ثبت آزمایشی" : "برگه انتخاب‌ها"}</h2></div><button onClick={() => setSlipOpen(false)} aria-label="بستن">×</button></div>
      {slip.map((item) => <div className="db-slip-modal-item" key={item.id}><div><b>{item.match}</b><span>انتخاب: {item.selection} · ضریب: {Number(item.odd).toFixed(2)}</span></div><button onClick={() => { setSlipConfirmed(false); setSlip((old) => old.filter((x) => x.id !== item.id)); }}>حذف</button></div>)}
      <div className="db-slip-modal-total"><span>ضریب ترکیبی</span><b>{slip.reduce((total, item) => total * Number(item.odd), 1).toFixed(2)}</b></div>
      <label className="db-slip-stake-label" htmlFor="db-demo-stake">مبلغ موردنظر (ریال)</label>
      <input id="db-demo-stake" className="db-slip-stake-input" type="text" inputMode="numeric" placeholder="مبلغ را وارد کنید" value={slipStake ? Number(slipStake).toLocaleString("en-US") : ""} disabled={slipConfirmed} onChange={(e) => { setSlipStake(e.target.value.replace(/[^0-9]/g, "")); setSlipConfirmed(false); }} />
      {Number(slipStake) > 0 && <div className="db-slip-calculation"><div><span>مبلغ انتخاب‌شده</span><b>{(Math.max(0, Number(slipStake)||0)).toLocaleString("en-US")} ریال</b></div><div><span>سود احتمالی</span><b>{(Math.max(0, Number(slipStake)||0) * ( slip.reduce((total, item) => total * Number(item.odd), 1) - 1)).toLocaleString("en-US", {maximumFractionDigits:0})} ریال</b></div><div className="db-slip-return"><span>مبلغ برگشت احتمالی</span><b>{(Math.max(0, Number(slipStake)||0) * slip.reduce((total, item) => total * Number(item.odd), 1)).toLocaleString("en-US", {maximumFractionDigits:0})} ریال</b></div></div>}
      {slipConfirmed ? <div className="db-slip-confirmed"><b>✓ ثبت آزمایشی انجام شد</b><span>مبلغ شرط از اعتبار آزمایشی کیف پول کسر و در سابقه تراکنش‌ها ثبت شد.</span><button className="db-slip-history-link" onClick={() => navigate("/user/bets")}>مشاهده سابقه</button></div> : <button className="db-slip-modal-close" disabled={!slip.length || !(Number(slipStake)>=1000) || slipSubmitting} onClick={confirmSlip}>{slipSubmitting ? "در حال ثبت…" : "تأیید و ثبت آزمایشی"}</button>}
      <p>این عملیات فقط با اعتبار آزمایشی انجام می‌شود و ارزش پول واقعی ندارد.</p>
    </section></div>}
    <nav className="db-mobile-dock" aria-label="ناوبری اصلی">
      <a href="#matches" onClick={(event) => { event.preventDefault(); document.getElementById("matches")?.scrollIntoView({behavior:"smooth"}); }}><span>⚽</span><b>مسابقات</b></a>
      <a href="#matches" onClick={(event) => { event.preventDefault(); setActiveDate("LIVE"); document.getElementById("matches")?.scrollIntoView({behavior:"smooth"}); }}><span>🔴</span><b>زنده</b></a>
      <a href="/casino" onClick={(event) => { event.preventDefault(); navigate("/casino"); }}><span>♛</span><b>کازینو</b></a>
      <a href="/user/bets" onClick={(event) => { event.preventDefault(); navigate("/user/bets"); }}><span>▤</span><b>سابقه شرط</b></a>
      <a href="#about" onClick={(event) => { event.preventDefault(); document.getElementById("about")?.scrollIntoView({behavior:"smooth"}); }}><span>ⓘ</span><b>درباره ما</b></a>
    </nav>
    <footer className="db-footer"><a className="db-footer-brand" href="#home"><span className="db-site-brand-mark">D</span><b>DERBY<span>BET</span></b><small>SPORTS INFORMATION</small></a><div className="db-footer-links"><a href="#matches">مسابقات</a><a href="#about">درباره DerbyBet</a><a href="/user/bets" onClick={(event) => { event.preventDefault(); navigate("/user/bets"); }}>سابقه شرط‌های آزمایشی</a></div><div className="db-footer-note"><b>DERBYBET</b><span>© 2026 · تمامی حقوق محفوظ است.</span><small>این نسخه صرفاً نمایشی است و هیچ شرط‌بندی یا پرداخت واقعی انجام نمی‌شود.</small></div></footer>
  </div>;
}
