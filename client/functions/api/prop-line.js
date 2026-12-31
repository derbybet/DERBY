const BASE = "https://api.prop-line.com/v1";
const BOOKMAKER_KEY = "bovada";
const BOOKMAKER_TITLE = "Bovada";
const json = (body, status = 200, headers = {}) => new Response(JSON.stringify(body), {
  status,
  headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...headers }
});

const aliases = {
  football: "soccer_epl",
  soccer: "soccer_epl",
  basketball: "basketball_nba",
  tennis_atp: "tennis",
  tennis_wta: "tennis",
  hockey: "icehockey_nhl"
};

const SOCCER_MARKETS = [
  "h2h", "h2h_h1", "totals_h1", "spreads_h1", "team_totals_h1", "spreads", "totals", "both_teams_to_score", "double_chance", "draw_no_bet",
  "european_handicap", "correct_score", "first_team_to_score", "result_total_goals",
  "result_btts", "double_chance_total_goals", "double_chance_btts", "btts_total_goals",
  "total_corners", "corners_spread", "team_corners", "total_cards", "cards_1x2",
  "corners_1x2", "team_cards", "total_fouls", "total_offsides", "total_shots",
  "total_shots_on_target", "anytime_goal_scorer", "first_goal_scorer",
  "player_assists", "player_cards", "player_fouls", "player_shots_on_target_with_sub"
];
const BASKETBALL_MARKETS = [
  "h2h", "spreads", "totals", "player_points", "player_rebounds", "player_assists",
  "player_threes", "player_steals", "player_blocks", "player_turnovers",
  "player_points_rebounds_assists", "player_double_double"
];
const TENNIS_MARKETS = ["h2h", "spreads", "totals", "total_games", "total_sets", "total_tiebreaks"];
const BASIC_MARKETS = ["h2h", "spreads", "totals"];

const TITLES = {
  h2h: "نتیجه مسابقه (۱X۲)", h2h_h1: "نتیجه نیمه اول", totals_h1: "مجموع گل نیمه اول", spreads_h1: "هندیکپ نیمه اول", team_totals_h1: "گل‌های تیم در نیمه اول", spreads: "هندیکپ", totals: "مجموع گل / امتیاز",
  both_teams_to_score: "گلزنی هر دو تیم", double_chance: "شانس دوگانه",
  draw_no_bet: "مساوی بدون شرط", european_handicap: "هندیکپ اروپایی",
  correct_score: "نتیجه دقیق", first_team_to_score: "اولین تیم گلزن",
  result_total_goals: "نتیجه و مجموع گل", result_btts: "نتیجه و گلزنی دو تیم",
  double_chance_total_goals: "شانس دوگانه و مجموع گل", double_chance_btts: "شانس دوگانه و گلزنی دو تیم",
  btts_total_goals: "گلزنی دو تیم و مجموع گل", total_corners: "مجموع کرنر",
  corners_spread: "هندیکپ کرنر", team_corners: "کرنر تیم", total_cards: "مجموع کارت",
  cards_1x2: "کارت ۱X۲", corners_1x2: "کرنر ۱X۲", team_cards: "کارت تیم",
  total_fouls: "مجموع خطا", total_offsides: "مجموع آفساید", total_shots: "مجموع شوت",
  total_shots_on_target: "مجموع شوت در چارچوب", anytime_goal_scorer: "گلزن در هر زمان",
  first_goal_scorer: "اولین گلزن", player_assists: "پاس گل بازیکن", player_cards: "کارت بازیکن",
  player_fouls: "خطای بازیکن", player_shots_on_target_with_sub: "شوت در چارچوب بازیکن",
  player_points: "امتیاز بازیکن", player_rebounds: "ریباند بازیکن", player_threes: "سه‌امتیازی بازیکن",
  player_steals: "توپ‌ربایی بازیکن", player_blocks: "بلاک بازیکن", player_turnovers: "ترن‌اور بازیکن",
  player_points_rebounds_assists: "امتیاز + ریباند + پاس گل", player_double_double: "دابل‌دابل بازیکن",
  total_games: "مجموع گیم", total_sets: "مجموع ست", total_tiebreaks: "مجموع تای‌بریک"
};

function list(value) {
  if (Array.isArray(value)) return value;
  if (Array.isArray(value?.events)) return value.events;
  if (Array.isArray(value?.data)) return value.data;
  if (Array.isArray(value?.scores)) return value.scores;
  return [];
}
function groupFor(key) {
  const value = String(key || "").toLowerCase();
  if (value.startsWith("soccer_")) return "Soccer";
  if (value.startsWith("basketball_")) return "Basketball";
  if (value.startsWith("tennis")) return "Tennis";
  if (value.startsWith("volleyball")) return "Volleyball";
  if (value.startsWith("tabletennis") || value.startsWith("table_tennis")) return "Table Tennis";
  if (value.startsWith("esports")) return "Esports";
  if (value.startsWith("icehockey_")) return "Hockey";
  if (value.startsWith("americanfootball_") || value.startsWith("football_")) return "Football";
  if (value.startsWith("baseball_")) return "Baseball";
  return value.split("_")[0] || "Other";
}
function marketList(sport) {
  if (sport.startsWith("soccer_")) return SOCCER_MARKETS;
  if (sport.startsWith("basketball_")) return BASKETBALL_MARKETS;
  if (sport === "tennis") return TENNIS_MARKETS;
  return BASIC_MARKETS;
}
function decimalOdds(outcome) {
  const exact = Number(outcome?.price_decimal);
  if (Number.isFinite(exact) && exact > 1 && exact <= 1000) return exact;
  const american = Number(outcome?.price);
  if (!Number.isFinite(american) || american === 0 || Math.abs(american) > 100000) return null;
  const decimal = american > 0 ? 1 + american / 100 : 1 + 100 / Math.abs(american);
  return Number.isFinite(decimal) && decimal > 1 && decimal <= 1000 ? decimal : null;
}
function marketName(key, sport) {
  if (key === "h2h") return sport.startsWith("basketball_") || sport === "tennis" || sport.startsWith("icehockey_") ? "برنده مسابقه" : "نتیجه مسابقه (۱X۲)";
  if (key === "spreads") return sport.startsWith("basketball_") ? "هندیکپ امتیازی" : sport === "tennis" ? "هندیکپ گیم" : "هندیکپ";
  if (key === "totals") return sport.startsWith("basketball_") ? "مجموع امتیاز" : sport === "tennis" ? "مجموع گیم" : "مجموع گل";
  return TITLES[key] || String(key || "").replace(/_/g, " ");
}
function eventLive(event) {
  return event?.live === true || event?.is_live === true || event?.in_play === true ||
    /^(live|in_play|in-play)$/i.test(String(event?.status || ""));
}
function normalizeMarkets(event, sport, liveOverride = false) {
  const output = new Map();
  const liveEvent = eventLive(event) || liveOverride;
  for (const book of (Array.isArray(event.bookmakers) ? event.bookmakers : [])) {
    const bookmakerKey = String(book.key || "").trim();
    const bookmaker = String(book.title || "").trim();
    if (bookmakerKey !== BOOKMAKER_KEY || !bookmaker || book.delayed === true) continue;
    for (const market of (Array.isArray(book.markets) ? book.markets : [])) {
      const key = String(market.key || "");
      if (!marketList(sport).includes(key) || market.suspended_at) continue;
      
      const updated = Date.parse(market.last_update || "");
      if (!Number.isFinite(updated)) continue;
      const ageSeconds = Math.max(0, (Date.now() - updated) / 1000);
      if (ageSeconds > (liveEvent ? 180 : 900)) continue;
      const rawOutcomes = Array.isArray(market.outcomes) ? market.outcomes : [];
      const outcomes = rawOutcomes.map((item) => {
        const price = decimalOdds(item);
        const rawName = String(item.name || "").trim();
        if (!rawName || price === null) return null;
        const point = item.point === null || item.point === undefined ? null : Number(item.point);
        if (point !== null && !Number.isFinite(point)) return null;
        const description = String(item.description || "").trim();
        let name = rawName;
        if (description && !["home", "away", "draw", "tie", "x"].includes(rawName.toLowerCase())) {
          name = description + " · " + rawName;
        }
        if (point !== null && !String(name).includes(String(point))) name += " " + point;
        return { name, price, point, description };
      }).filter(Boolean);
      if (!outcomes.length) continue;
      const pointValues = [...new Set(outcomes.map((item) => item.point).filter((value) => value !== null))];
      const line = pointValues.length === 1 ? String(pointValues[0]) : "";
      const period = String(market.period || "کل مسابقه");
      const team = String(market.team || "");
      const descriptor = String(market.description || "");
      const marketId = [key, period, line, team, descriptor].join("|");
      const live = liveEvent || book.live === true || market.live === true || market.in_play === true;
      const offer = {
        bookmaker, bookmakerKey, period, live, ageSeconds,
        lastUpdate: market.last_update || null, delayed: false, line,
        outcomes
      };
      if (!output.has(marketId)) output.set(marketId, {
        id: String(event.id) + "-" + key + "-" + output.size,
        key, name: marketName(key, sport) + (team ? " · " + team : "") + (descriptor && !TITLES[key] ? " · " + descriptor : ""),
        prematch: [], inplay: []
      });
      output.get(marketId)[live ? "inplay" : "prematch"].push(offer);
    }
  }
  return [...output.values()];
}
function normalizeEvent(event, sport, score) {
  const live = eventLive(event) || eventLive(score);
  const completed = event.completed === true || score?.completed === true ||
    /^(finished|complete|completed|ended|ft|aet|pen|final)$/i.test(String(event.status || score?.status || ""));
  const cancelled = /^(cancelled|canceled|postponed|suspended|abandoned)$/i.test(String(event.status || score?.status || ""));
  return {
    id: String(event.id || ""),
    home_team: event.home_team || "",
    away_team: event.away_team || "",
    sport_title: event.tournament || event.sport_title || event.title || event.sport_key || sport,
    commence_time: event.commence_time || event.start_time || null,
    status: completed ? "finished" : cancelled ? String(event.status || score?.status) : live ? "live" : "NS",
    home_score: score?.home_score ?? event.home_score ?? null,
    away_score: score?.away_score ?? event.away_score ?? null,
    status_text: score?.status_text || event.status_text || (live ? "در جریان" : completed ? "پایان مسابقه" : ""),
    home_team_logo: event.home_team_logo_url || event.home_team_logo || null,
    away_team_logo: event.away_team_logo_url || event.away_team_logo || null,
    markets: normalizeMarkets(event, sport, live)
  };
}
async function upstream(path, key, cacheTtl = 0) {
  const response = await fetch(BASE + path, {
    headers: { "X-API-Key": key, "Accept": "application/json", "Accept-Encoding": "gzip" },
    cf: cacheTtl ? { cacheTtl, cacheEverything: true } : undefined
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    const detail = body?.detail || body?.message || body?.error || "PropLine request failed";
    const message = typeof detail === "string" ? detail : (detail.message || detail.error || JSON.stringify(detail));
    throw Object.assign(new Error(message), { status: response.status, provider: body });
  }
  return { body, headers: response.headers };
}
function quotaMeta(headers) {
  return {
    dailyLimit: headers.get("X-Daily-Limit"),
    dailyUsed: headers.get("X-Daily-Used"),
    dailyRemaining: headers.get("X-Daily-Remaining"),
    dailyReset: headers.get("X-Daily-Reset")
  };
}
function errorResponse(error) {
  const status = Number(error?.status) || 502;
  const detail = error?.provider?.detail;
  return json({
    error: error?.message || "PropLine request failed",
    code: status === 401 ? "invalid_api_key" : status === 403 ? "plan_not_entitled" : status === 429 ? "rate_limited" : "provider_error",
    provider_status: status,
    provider_code: detail?.error || error?.provider?.error || null,
    retry_after: error?.provider?.retry_after_seconds || null
  }, status >= 400 && status < 600 ? status : 502);
}
async function handleRequestGet({ request, env }) {
  const key = env.PROPLINE_API_KEY;
  if (!key) return json({ error: "PROPLINE_API_KEY is missing from Cloudflare Secrets.", code: "missing_api_key" }, 503);
  const url = new URL(request.url);
  const mode = url.searchParams.get("mode") || "sports";
  const requestedSport = url.searchParams.get("sport_key") || "soccer_epl";
  const sport = aliases[requestedSport] || requestedSport;
  if (!/^[a-z0-9_]+$/.test(sport)) return json({ error: "Invalid sport key." }, 400);
  try {
    if (mode === "sports") {
      const result = await upstream("/sports", key, 60);
      const sports = list(result.body).filter((item) => item?.key && item.active !== false).map((item) => ({
        key: String(item.key),
        title: String(item.title || item.key),
        group: groupFor(item.key),
        active: item.active !== false
      }));
      return json({ sports, meta: { provider: "PropLine", count: sports.length, quota: quotaMeta(result.headers) } });
    }
    if (mode === "team-logos") return json({ logos: [], source: "PropLine", supported: true });
    if (mode === "summary") {
      const reportDate = url.searchParams.get("date") || "2027-01-02";
      if (!/^\d{4}-\d{2}-\d{2}$/.test(reportDate) || !Number.isFinite(Date.parse(reportDate + "T00:00:00Z"))) {
        return json({ error: "Invalid date. Use YYYY-MM-DD.", code: "invalid_date" }, 400);
      }
      // Iran local day (UTC+03:30): from 20:30 UTC on the previous date to 20:30 UTC on reportDate.
      const start = Date.parse(reportDate + "T00:00:00+03:30");
      const end = start + 24 * 60 * 60 * 1000;
      const markets = marketList(sport).join(",");
      const oddsResult = await upstream(
        "/sports/" + encodeURIComponent(sport) + "/odds?markets=" + encodeURIComponent(markets) + "&bookmakers=" + encodeURIComponent(BOOKMAKER_KEY) + "&max_age=900",
        key,
        120
      );
      const events = list(oddsResult.body).filter((event) => {
        if (event?.is_outright || !event?.home_team || !event?.away_team) return false;
        const kickoff = Date.parse(event.commence_time || event.start_time || "");
        return Number.isFinite(kickoff) && kickoff >= start && kickoff < end;
      });
      const rows = events.map((event) => {
        const marketsForEvent = normalizeMarkets(event, sport);
        return {
          home_team: String(event.home_team || ""),
          away_team: String(event.away_team || ""),
          markets: marketsForEvent.length
        };
      });
      const priced = rows.filter((event) => event.markets > 0);
      const totalMarkets = rows.reduce((sum, event) => sum + event.markets, 0);
      const marketTypes = [...new Set(events.flatMap((event) =>
        normalizeMarkets(event, sport).map((market) => market.key)
      ))];
      return json({
        report: {
          provider: "PropLine",
          sport,
          date: reportDate,
          timezone: "Asia/Tehran",
          fixtures: rows.length,
          priced_events: priced.length,
          events_without_markets: rows.length - priced.length,
          total_markets: totalMarkets,
          average_markets_per_priced_event: priced.length ? Number((totalMarkets / priced.length).toFixed(2)) : 0,
          market_types_available: marketTypes,
          sample: rows.slice(0, 5),
          upstream_requests: 1,
          quota: quotaMeta(oddsResult.headers)
        }
      });
    }
    if (mode === "events") {
      const markets = marketList(sport).join(",");
      const [oddsResult, scoresResult] = await Promise.all([
        upstream("/sports/" + encodeURIComponent(sport) + "/odds?markets=" + encodeURIComponent(markets) + "&bookmakers=" + encodeURIComponent(BOOKMAKER_KEY) + "&max_age=900", key, 600),
        upstream("/sports/" + encodeURIComponent(sport) + "/scores", key, 600).catch(() => ({ body: [], headers: new Headers() }))
      ]);
      const events = list(oddsResult.body);
      const scores = list(scoresResult.body);
      const scoreById = new Map(scores.map((item) => [String(item.id || ""), item]));
      const normalized = events.filter((event) => !event.is_outright && event.home_team && event.away_team)
        .map((event) => normalizeEvent(event, sport, scoreById.get(String(event.id))))
        .filter((event) => event.id);
      return json({
        events: normalized,
        meta: {
          provider: "PropLine", sport, fixtures: normalized.length,
          priced_events: normalized.filter((event) => event.markets.some((market) => market.prematch.length || market.inplay.length)).length,
          live_events: normalized.filter((event) => event.status === "live").length,
          quota: quotaMeta(oddsResult.headers)
        }
      });
    }
    if (mode === "match-detail") {
      const id = url.searchParams.get("match_id");
      if (!id || !/^[a-zA-Z0-9_-]+$/.test(id)) return json({ error: "Invalid match_id" }, 400);
      const markets = marketList(sport).join(",");
      const [oddsResult, scoresResult] = await Promise.all([
        upstream("/sports/" + encodeURIComponent(sport) + "/events/" + encodeURIComponent(id) + "/odds?markets=" + encodeURIComponent(markets) + "&bookmakers=" + encodeURIComponent(BOOKMAKER_KEY) + "&max_age=900", key, 600),
        upstream("/sports/" + encodeURIComponent(sport) + "/scores", key, 600).catch(() => ({ body: [], headers: new Headers() }))
      ]);
      const item = Array.isArray(oddsResult.body) ? oddsResult.body[0] : oddsResult.body?.event || oddsResult.body;
      if (!item || String(item.id || "") !== String(id) || !item.home_team || !item.away_team) {
        return json({ error: "PropLine did not confirm this exact event; odds were blocked.", code: "event_identity_mismatch" }, 502);
      }
      const score = list(scoresResult.body).find((row) => String(row.id || "") === String(id));
      const normalized = normalizeEvent(item, sport, score);
      return json({
        match: {
          id: normalized.id, homeTeam: normalized.home_team, awayTeam: normalized.away_team,
          leagueName: normalized.sport_title, matchDate: normalized.commence_time,
          status: normalized.status, statusText: normalized.status_text,
          homeScore: normalized.home_score, awayScore: normalized.away_score,
          homeLogo: normalized.home_team_logo, awayLogo: normalized.away_team_logo
        },
        markets: normalized.markets,
        notice: "Only current, timestamped market prices supplied by PropLine are shown.",
        meta: { provider: "PropLine", bookmaker: BOOKMAKER_TITLE, bookmaker_key: BOOKMAKER_KEY, quota: quotaMeta(oddsResult.headers) }
      });
    }
    return json({ error: "Unsupported mode." }, 400);
  } catch (error) {
    return errorResponse(error);
  }
}


// Cache the normalized API response at Cloudflare's edge so page reloads,
// multiple visitors and match-detail opens reuse the same result.
const inFlightRequests = new Map();

function responseCacheTtl(request) {
  const mode = new URL(request.url).searchParams.get("mode") || "sports";
  if (mode === "sports") return 3600;
  if (mode === "events" || mode === "match-detail" || mode === "summary") return 600;
  return 0;
}

export async function onRequestGet(context) {
  const { request } = context;
  const ttl = responseCacheTtl(request);
  const edgeCache = globalThis.caches?.default;
  if (!ttl || !edgeCache || request.method !== "GET") {
    return handleRequestGet(context);
  }

  const cacheKey = new Request(request.url, { method: "GET" });
  try {
    const cached = await edgeCache.match(cacheKey);
    if (cached) {
      const headers = new Headers(cached.headers);
      headers.set("cache-control", "no-store");
      headers.set("x-derbybet-edge-cache", "HIT");
      return new Response(cached.body, {
        status: cached.status,
        statusText: cached.statusText,
        headers
      });
    }
  } catch {
    // Continue to the provider if the edge cache is temporarily unavailable.
  }

  const key = cacheKey.url;
  if (inFlightRequests.has(key)) {
    const shared = await inFlightRequests.get(key);
    return shared.clone();
  }

  const pending = (async () => {
    const response = await handleRequestGet(context);
    if (response.ok) {
      try {
        const headers = new Headers(response.headers);
        headers.set("cache-control", "public, max-age=" + ttl);
        headers.set("x-derbybet-edge-cache", "MISS");
        const stored = new Response(await response.clone().arrayBuffer(), {
          status: response.status,
          statusText: response.statusText,
          headers
        });
        await edgeCache.put(cacheKey, stored);
      } catch {
        // A cache write failure must not block valid sports data.
      }
    }
    return response;
  })();

  inFlightRequests.set(key, pending);
  try {
    const response = await pending;
    return response.clone();
  } finally {
    inFlightRequests.delete(key);
  }
}
