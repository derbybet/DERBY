const BASE = "https://parlay-api.com/v1";
const json = (body, status = 200) => new Response(JSON.stringify(body), {
  status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" }
});
const aliases = {
  football: "soccer_epl",
  basketball: "basketball_nba",
  tennis: "tennis_atp",
  hockey: "icehockey_nhl"
};
const espnLogoLeagues = {
  soccer_epl: ["soccer", "eng.1"],
  soccer_spain_la_liga: ["soccer", "esp.1"],
  soccer_germany_bundesliga: ["soccer", "ger.1"],
  soccer_italy_serie_a: ["soccer", "ita.1"],
  soccer_france_ligue_one: ["soccer", "fra.1"],
  soccer_uefa_champs_league: ["soccer", "uefa.champions"],
  soccer_usa_mls: ["soccer", "usa.1"],
  basketball_nba: ["basketball", "nba"],
  icehockey_nhl: ["hockey", "nhl"],
  americanfootball_nfl: ["football", "nfl"],
  baseball_mlb: ["baseball", "mlb"]
};
async function upstream(path, key, cacheTtl = 0) {
  const response = await fetch(BASE + path, {
    headers: { "X-API-Key": key, "Accept": "application/json" },
    cf: { cacheTtl, cacheEverything: cacheTtl > 0 }
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    const detail = body.detail || body.message || body.error || body.errors?.[0]?.message || "ParlayAPI request failed";
    throw Object.assign(new Error(typeof detail === "string" ? detail : JSON.stringify(detail)), {
      status: response.status, provider: body
    });
  }
  return body;
}
function list(payload) {
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.events)) return payload.events;
  if (Array.isArray(payload?.scores)) return payload.scores;
  if (Array.isArray(payload?.data)) return payload.data;
  return [];
}
function normalizeEvent(event, sport) {
  const status = String(event.status || "").toLowerCase();
  const live = Boolean(event.is_live || event.in_play) || /^(live|in_play|in-play)$/.test(status);
  return {
    id: String(event.id || event.event_id || ""),
    home_team: event.home_team || event.home || "Home",
    away_team: event.away_team || event.away || "Away",
    sport_title: event.sport_title || event.sport_key || sport,
    commence_time: event.commence_time || event.start_time || null,
    status: live ? "live" : (event.status || "NS"),
    home_score: event.home_score ?? event.scores?.home ?? null,
    away_score: event.away_score ?? event.scores?.away ?? null,
    status_text: event.status_text || "",
    status_text: event.status_text || "",
    home_team_logo: event.home_team_logo || event.home_logo || event.homeTeamLogo || null,
    away_team_logo: event.away_team_logo || event.away_logo || event.awayTeamLogo || null,
    bookmakers: Array.isArray(event.bookmakers) ? event.bookmakers : []
  };
}
function mergeScore(event, score) {
  if (!score) return event;
  const byName = new Map((Array.isArray(score.scores) ? score.scores : []).map(row => [
    String(row.name || "").trim().toLowerCase(), row.score
  ]));
  const homeName = String(event.home_team || "").trim().toLowerCase();
  const awayName = String(event.away_team || "").trim().toLowerCase();
  const homeScore = byName.get(homeName) ?? score.home_score ?? null;
  const awayScore = byName.get(awayName) ?? score.away_score ?? null;
  const hasScore = homeScore !== null && homeScore !== undefined && awayScore !== null && awayScore !== undefined;
  const completed = score.completed === true;
  const cancelled = /^(canceled|cancelled|postponed|suspended|abandoned)$/i.test(String(score.status || ""));
  return {
    ...event,
    home_score: hasScore ? homeScore : event.home_score,
    away_score: hasScore ? awayScore : event.away_score,
    status: completed ? "finished" : cancelled ? score.status : (hasScore ? "live" : event.status),
    status_text: completed ? "پایان مسابقه" : cancelled ? score.status : (hasScore ? "در جریان" : event.status_text),
    score_updated_at: score.last_update || null
  };
}
function findScore(scores, event) {
  const id = String(event.id || "");
  return (Array.isArray(scores) ? scores : []).find(row =>
    String(row.canonical_event_id || "") === id || String(row.id || "") === id
  ) || null;
}
function marketTitle(key, sport) {
  const basketball = sport.startsWith("basketball");
  const tennis = sport.startsWith("tennis");
  const hockey = sport.startsWith("icehockey");
  const titles = {
    h2h: basketball || tennis || hockey ? "برنده مسابقه" : "نتیجه مسابقه (۱X۲)",
    totals: basketball ? "مجموع امتیاز" : tennis ? "مجموع گیم" : "مجموع گل",
    spreads: basketball ? "هندیکپ امتیازی" : tennis ? "هندیکپ گیم" : hockey ? "هندیکپ گل" : "هندیکپ",
    alternate_spreads: "هندیکپ جایگزین",
    alternate_totals: basketball ? "مجموع امتیاز جایگزین" : tennis ? "مجموع گیم جایگزین" : "مجموع گل جایگزین",
    spreads_h1: "هندیکپ نیمه اول",
    totals_h1: "مجموع گل نیمه اول",
    h2h_h1: "نتیجه نیمه اول",
    team_totals: basketball ? "مجموع امتیاز تیم" : tennis ? "مجموع گیم بازیکن" : "مجموع گل تیم"
  };
  return titles[key] || key;
}
function normalizeMarkets(event, sport) {
  const books = Array.isArray(event.bookmakers) ? event.bookmakers : [];
  const allowed = new Set(["h2h","totals","spreads","alternate_totals","alternate_spreads","h2h_h1","totals_h1","spreads_h1","team_totals"]);
  const byMarket = new Map();
  const eventLive = Boolean(event.is_live || event.in_play || /^(live|in_play|in-play)$/i.test(String(event.status || "")));
  const home = String(event.home_team || "").trim();
  const away = String(event.away_team || "").trim();
  if (!home || !away) return [];
  const same = (a,b) => String(a || "").trim().toLocaleLowerCase() === String(b || "").trim().toLocaleLowerCase();
  const ageOf = (market) => {
    const age = Number(market.age_seconds);
    if (market.age_seconds !== undefined && market.age_seconds !== null && Number.isFinite(age) && age >= 0) return age;
    const oldest = Number(market.oldest_price_ms);
    if (Number.isFinite(oldest) && oldest > 0) return Math.max(0, (Date.now() - oldest) / 1000);
    const stamp = Date.parse(market.last_update || "");
    if (Number.isFinite(stamp)) return Math.max(0, (Date.now() - stamp) / 1000);
    return null;
  };
  for (const book of books) {
    const bookmakerKey = String(book.key || "").trim();
    const bookmaker = String(book.title || "").trim();
    if (!bookmakerKey || !bookmaker || book.topped_up === true || book.delayed === true) continue;
    for (const market of (Array.isArray(book.markets) ? book.markets : [])) {
      const key = String(market.key || market.market_key || "");
      if (!allowed.has(key)) continue;
      const live = Boolean(book.is_live || book.in_play || market.is_live || market.in_play);
      const ageSeconds = ageOf(market);
      const maxAge = live ? 120 : 600;
      // Do not substitute the bookmaker timestamp: it can be newer than this market's prices.
      if (ageSeconds === null || ageSeconds > maxAge || market.topped_up === true) continue;
      const rawOutcomes = Array.isArray(market.outcomes) ? market.outcomes : [];
      const outcomes = rawOutcomes.map(o => {
        const baseName = String(o.name || "").trim();
        const price = Number(o.price);
        const point = o.point === null || o.point === undefined ? null : Number(o.point);
        if (!baseName || !Number.isFinite(price) || price <= 1 || price > 1000) return null;
        if (point !== null && !Number.isFinite(point)) return null;
        const name = point !== null && !baseName.includes(String(point)) ? baseName + " " + point : baseName;
        return { name, baseName, price, point, description: String(o.description || "").trim() };
      }).filter(Boolean);
      if (!outcomes.length) continue;
      // Keep each alternate total or handicap line separate.
      const lineGroups = new Map();
      for (const outcome of outcomes) {
        const line = key === "h2h" || key === "h2h_h1"
          ? "main"
          : key.startsWith("team_totals")
            ? String(outcome.point ?? "no-line") + "|" + outcome.description
            : outcome.point === null ? "no-line" : String(Math.abs(outcome.point));
        if (!lineGroups.has(line)) lineGroups.set(line, []);
        lineGroups.get(line).push(outcome);
      }
      for (const [line, lineOutcomes] of lineGroups) {
        const names = lineOutcomes.map(o => o.baseName.toLowerCase());
        const uniqueNames = new Set(names);
        if (uniqueNames.size !== names.length) continue;
        if (key === "h2h" || key === "h2h_h1") {
          const hasHome = lineOutcomes.some(o => same(o.baseName, home) || /^home$/i.test(o.baseName));
          const hasAway = lineOutcomes.some(o => same(o.baseName, away) || /^away$/i.test(o.baseName));
          const hasDraw = lineOutcomes.some(o => /^(draw|tie|x)$/i.test(o.baseName));
          const twoWaySport = sport.startsWith("basketball") || sport.startsWith("tennis") || sport.startsWith("icehockey");
          if (!hasHome || !hasAway || (!twoWaySport && !hasDraw)) continue;
        } else if (key.includes("totals")) {
          if (!lineOutcomes.some(o => /^over$/i.test(o.baseName)) || !lineOutcomes.some(o => /^under$/i.test(o.baseName))) continue;
        } else if (key.includes("spreads")) {
          const hasHome = lineOutcomes.some(o => same(o.baseName, home) || /^home$/i.test(o.baseName));
          const hasAway = lineOutcomes.some(o => same(o.baseName, away) || /^away$/i.test(o.baseName));
          if (!hasHome || !hasAway) continue;
        }
        const period = String(market.period || "کل مسابقه");
        const lineLabel = line === "main" || line === "no-line" ? "" : line.split("|")[0];
        const offer = {
          bookmaker, bookmakerKey, period, live, ageSeconds,
          lastUpdate: market.last_update || null,
          delayed: false,
          outcomes: lineOutcomes.map(o => ({
            name: o.point !== null && !o.baseName.includes(String(o.point)) ? o.baseName + " " + o.point : o.name,
            price: o.price, point: o.point, description: o.description
          })),
          line: lineLabel
        };
        if (!byMarket.has(key)) byMarket.set(key, []);
        byMarket.get(key).push(offer);
      }
    }
  }
  const priority = ["h2h","totals","spreads","h2h_h1","totals_h1","spreads_h1","team_totals","alternate_totals","alternate_spreads"];
  return [...byMarket.entries()].map(([key, quotes]) => ({
    id: String(event.id) + "-" + key,
    key,
    name: marketTitle(key, sport),
    prematch: quotes.filter(quote => !quote.live),
    inplay: quotes.filter(quote => quote.live)
  })).sort((a,b) => {
    const ai = priority.indexOf(a.key), bi = priority.indexOf(b.key);
    return (ai < 0 ? 999 : ai) - (bi < 0 ? 999 : bi);
  });
}
export async function onRequestGet({ request, env }) {
  const key = env.PARLAY_API_KEY;
  if (!key) return json({ error: "PARLAY_API_KEY is missing from Cloudflare Secrets.", code: "missing_api_key" }, 503);
  const url = new URL(request.url);
  const mode = url.searchParams.get("mode") || "sports";
  const requestedSport = url.searchParams.get("sport_key") || "football";
  const sport = aliases[requestedSport] || requestedSport;
  if (!/^[a-z0-9_]+$/.test(sport)) return json({ error: "Invalid sport key." }, 400);
  try {
    if (mode === "team-logos") {
      const league = espnLogoLeagues[sport];
      if (!league) return json({ logos: [], source: "ESPN", supported: false });
      const response = await fetch(`https://site.api.espn.com/apis/site/v2/sports/${league[0]}/${league[1]}/teams?limit=1000`, {
        headers: { Accept: "application/json" },
        cf: { cacheTtl: 86400, cacheEverything: true }
      });
      if (!response.ok) return json({ logos: [], source: "ESPN", supported: true, unavailable: true });
      const payload = await response.json().catch(() => ({}));
      const teams = (payload.sports || []).flatMap(s => s.leagues || []).flatMap(l => l.teams || []).map(entry => entry.team || entry);
      const logos = teams.filter(team => team.displayName && Array.isArray(team.logos) && team.logos[0]?.href).map(team => ({
        name: team.displayName, shortName: team.shortDisplayName || team.name || "",
        abbreviation: team.abbreviation || "", logo: team.logos[0].href
      }));
      return json({ logos, source: "ESPN", supported: true });
    }
    if (mode === "sports") {
      const payload = await upstream("/sports", key);
      const sports = list(payload).map(item => ({
        key: item.key, title: item.title || item.key,
        group: item.group || item.title || item.key,
        active: item.active !== false, eventCount: Number(item.event_count || 0)
      }));
      return json({ sports, meta: { provider: "ParlayAPI", count: sports.length } });
    }
    if (mode === "events") {
      const [eventsPayload, oddsPayload, scoresPayload] = await Promise.all([
        upstream(`/sports/${encodeURIComponent(sport)}/events`, key),
        upstream(`/sports/${encodeURIComponent(sport)}/odds?regions=eu&markets=h2h,spreads,totals`, key).catch(error => ({ _odds_error: error.message, events: [] })),
        upstream(`/sports/${encodeURIComponent(sport)}/scores`, key, 60).catch(error => ({ _scores_error: error.message, events: [] }))
      ]);
      const events = list(eventsPayload);
      const odds = list(oddsPayload);
      const scores = list(scoresPayload);
      const oddsById = new Map(odds.map(item => [String(item.id || item.event_id || ""), item]));
      const merged = events.map(item => {
        const base = mergeScore(normalizeEvent(item, sport), findScore(scores, item));
        const priced = oddsById.get(base.id);
        if (priced) {
          const quoteEvent = {
            ...base,
            is_live: Boolean(priced.is_live || priced.in_play),
            in_play: Boolean(priced.in_play),
            bookmakers: Array.isArray(priced.bookmakers) ? priced.bookmakers : []
          };
          // Apply the same strict market-level freshness and outcome validation used by match details.
          base.markets = normalizeMarkets(quoteEvent, sport);
        } else {
          base.markets = [];
        }
        delete base.bookmakers;
        return base;
      });
      return json({
        events: merged,
        meta: { provider: "ParlayAPI", sport, fixtures: events.length, priced_events: merged.filter(e => (e.markets || []).some(market => (market.prematch || []).length || (market.inplay || []).length)).length, live_score_events: merged.filter(e => e.status === "live" && e.home_score != null && e.away_score != null).length, odds_error: oddsPayload._odds_error || null, scores_error: scoresPayload._scores_error || null }
      });
    }
    if (mode === "match-detail") {
      const id = url.searchParams.get("match_id");
      if (!id || !/^[a-zA-Z0-9_-]+$/.test(id)) return json({ error: "Invalid match_id" }, 400);
      // Prioritize the most useful real match markets. Unsupported markets are ignored by ParlayAPI; no odds are fabricated.
      const [payload, scoresPayload] = await Promise.all([
        upstream(`/sports/${encodeURIComponent(sport)}/events/${encodeURIComponent(id)}/odds?regions=eu&markets=h2h,totals,spreads,alternate_totals,alternate_spreads,h2h_h1,totals_h1,spreads_h1,team_totals`, key),
        upstream(`/sports/${encodeURIComponent(sport)}/scores`, key, 60).catch(() => [])
      ]);
      const item = Array.isArray(payload) ? payload[0] : payload.event || payload;
      if (!item || typeof item !== "object" || String(item.id || "") !== String(id)) {
        return json({ error: "ParlayAPI returned a different or unidentified event; odds were blocked.", code: "event_identity_mismatch" }, 502);
      }
      if (item.sport_key && String(item.sport_key) !== sport) {
        return json({ error: "ParlayAPI returned an event from a different sport; odds were blocked.", code: "sport_identity_mismatch" }, 502);
      }
      if (!String(item.home_team || "").trim() || !String(item.away_team || "").trim()) {
        return json({ error: "ParlayAPI did not confirm both teams; odds were blocked.", code: "missing_event_teams" }, 502);
      }
      const scored = mergeScore(normalizeEvent(item, sport), findScore(list(scoresPayload), item));
      return json({
        match: {
          id: String(item.id), homeTeam: item.home_team,
          awayTeam: item.away_team, leagueName: item.sport_title || sport,
          matchDate: item.commence_time || null, status: scored.status || "unknown",
          statusText: scored.status_text || "", homeScore: scored.home_score ?? null,
          awayScore: scored.away_score ?? null,
          homeLogo: scored.home_team_logo || null, awayLogo: scored.away_team_logo || null,
          scoreUpdatedAt: scored.score_updated_at || null
        },
        markets: normalizeMarkets({ ...item, status: scored.status, is_live: scored.status === "live" }, sport),
        notice: "Only source quotes with a market-level timestamp inside the freshness limit are shown. Re-served and delayed quotes are hidden."
      });
    }
    if (mode === "account") {
      const payload = await upstream("/usage", key);
      return json({ provider: "ParlayAPI", usage: payload });
    }
    return json({ error: "Unsupported mode." }, 400);
  } catch (error) {
    return json({
      error: error.message || "ParlayAPI request failed",
      code: error.status === 401 ? "invalid_api_key" : error.status === 403 ? "plan_not_entitled" : error.status === 429 ? "rate_limited" : "provider_error",
      provider_status: error.status || 502,
      provider_code: error.provider?.code || error.provider?.detail?.code || null
    }, error.status && error.status >= 400 && error.status < 600 ? error.status : 502);
  }
}
