const BASE = "https://live2sport.com/api/v1";
const CACHE_SECONDS = 60;
let upstreamQueue = Promise.resolve();
let lastUpstreamRequestAt = 0;
const json = (body, status = 200) => new Response(JSON.stringify(body), {
  status,
  headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" }
});
const sportGroups = {
  soccer: "Football", "beach-soccer": "Football", futsal: "Football",
  basketball: "Basketball", tennis: "Tennis", hockey: "Hockey",
  volleyball: "Volleyball", handball: "Handball", "american-football": "American Football",
  cricket: "Cricket", baseball: "Baseball", "rugby-union": "Rugby", "rugby-league": "Rugby",
  boxing: "Combat Sports", mma: "Combat Sports", snooker: "Cue Sports", darts: "Other",
  badminton: "Racquet Sports", "table-tennis": "Racquet Sports", esports: "eSports",
  "australian-football": "Football", "canadian-football": "Football", "arena-football": "Football",
  "water-polo": "Water Sports", floorball: "Hockey", bandy: "Hockey", pesapallo: "Baseball"
};
function parseScore(value) {
  if (value === null || value === undefined) return [null, null];
  if (typeof value === "object") {
    const home = Number(value.home ?? value.home_score ?? value[0]);
    const away = Number(value.away ?? value.away_score ?? value[1]);
    return [Number.isFinite(home) ? home : null, Number.isFinite(away) ? away : null];
  }
  const match = String(value).match(/(-?\\d+)\\s*[:–-]\\s*(-?\\d+)/);
  return match ? [Number(match[1]), Number(match[2])] : [null, null];
}
function validPrice(value) {
  const n = Number(value);
  return Number.isFinite(n) && n > 1 && n <= 1000 ? n : null;
}
function normalizeMatch(raw) {
  const score = raw.score && typeof raw.score === "object" ? raw.score : {};
  const anomalousFinal = String(score.live || "").toUpperCase() === "FRO" || /final result only/i.test(String(score.live_detail || ""));
  const status = anomalousFinal && String(raw.status || "").toLowerCase() === "live" ? "finished" : String(raw.status || "prematch").toLowerCase();
  const [liveHome, liveAway] = parseScore(score.live);
  const [finalHome, finalAway] = parseScore(score.final);
  const useLive = status === "live" && liveHome !== null && liveAway !== null;
  const homeScore = useLive ? liveHome : finalHome;
  const awayScore = useLive ? liveAway : finalAway;
  const home = String(raw.home_team || "").trim();
  const away = String(raw.away_team || "").trim();
  const odds = raw.market_odds && typeof raw.market_odds === "object" ? raw.market_odds : {};
  const outcomes = [];
  const homePrice = validPrice(odds.home);
  const drawPrice = validPrice(odds.draw);
  const awayPrice = validPrice(odds.away);
  if (home && homePrice) outcomes.push({ name: home, price: homePrice, point: null, description: "" });
  if (drawPrice) outcomes.push({ name: "Draw", price: drawPrice, point: null, description: "" });
  if (away && awayPrice) outcomes.push({ name: away, price: awayPrice, point: null, description: "" });
  const market = outcomes.length >= 2 ? [{
    id: String(raw.id) + "-h2h", key: "h2h", name: "نتیجه مسابقه (قیمت تجمیعی)",
    prematch: status === "prematch" ? [{ bookmaker: "Live2Sport · Aggregated", bookmakerKey: "live2sport-aggregate", period: "کل مسابقه", live: false, ageSeconds: null, lastUpdate: null, outcomes }] : [],
    inplay: status === "live" ? [{ bookmaker: "Live2Sport · Aggregated", bookmakerKey: "live2sport-aggregate", period: "کل مسابقه", live: true, ageSeconds: null, lastUpdate: null, outcomes }] : []
  }] : [];
  return {
    id: String(raw.id), home_team: home, away_team: away,
    sport_title: String(raw.league || raw.sport_title || raw.sport || "Sports"),
    commence_time: raw.kickoff_utc || raw.commence_time || null,
    status, status_text: anomalousFinal ? "Final result only" : String(score.live_period || score.live_detail || ""),
    home_score: homeScore, away_score: awayScore,
    markets: market, score_breakdown: score.breakdown || null,
    odds_kind: "aggregated"
  };
}
async function getUpstream(url) {
  const cache = caches.default;
  const cacheKey = new Request(url, { method: "GET" });
  const cached = await cache.match(cacheKey);
  if (cached) return cached.json();
  const task = upstreamQueue.then(async () => {
    const secondCheck = await cache.match(cacheKey);
    if (secondCheck) return secondCheck.json();
    const waitMs = Math.max(0, 5000 - (Date.now() - lastUpstreamRequestAt));
    if (waitMs) await new Promise((resolve) => setTimeout(resolve, waitMs));
    lastUpstreamRequestAt = Date.now();
    const response = await fetch(url, { headers: { Accept: "application/json" }, cf: { cacheTtl: CACHE_SECONDS, cacheEverything: true } });
    if (!response.ok) throw Object.assign(new Error("Live2Sport request failed (" + response.status + ")"), { status: response.status });
    const payload = await response.json();
    const cachedResponse = new Response(JSON.stringify(payload), { headers: { "content-type": "application/json", "cache-control": "public, max-age=60" } });
    await cache.put(cacheKey, cachedResponse);
    return payload;
  });
  upstreamQueue = task.then(() => undefined, () => undefined);
  return task;
}
async function getMatches(sport, date, status) {
  const params = new URLSearchParams({ sport: sport || "soccer", limit: "250" });
  if (date) params.set("date", date);
  if (status) params.set("status", status);
  const payload = await getUpstream(BASE + "/matches?" + params.toString());
  return Array.isArray(payload?.matches) ? payload.matches : [];
}
export async function onRequestGet({ request }) {
  const url = new URL(request.url);
  const mode = url.searchParams.get("mode") || "events";
  try {
    if (mode === "sports") {
      const payload = await getUpstream(BASE + "/sports");
      const sports = (Array.isArray(payload?.sports) ? payload.sports : []).map((item) => ({
        key: String(item.slug || item.id || ""), title: String(item.name || item.slug || "Sport"),
        group: sportGroups[item.slug] || String(item.name || "Other"), active: true, eventCount: 0
      })).filter((item) => item.key);
      return json({ sports, meta: { provider: "Live2Sport", count: sports.length } });
    }
    if (mode === "events") {
      const sport = url.searchParams.get("sport_key") || "soccer";
      const date = url.searchParams.get("date") || "";
      const status = url.searchParams.get("status") || "";
      if (!/^[a-z0-9-]+$/i.test(sport) || (status && !["live","prematch","finished","postponed"].includes(status))) return json({ error: "Invalid sport or status filter." }, 400);
      const rawMatches = await getMatches(sport, date, status);
      const events = rawMatches.filter((item) => item && item.id != null && item.home_team && item.away_team).map(normalizeMatch);
      return json({ events, meta: { provider: "Live2Sport", sport, count: events.length, odds_type: "aggregated", cached_seconds: CACHE_SECONDS } });
    }
    if (mode === "match-detail") {
      const id = url.searchParams.get("match_id");
      const sport = url.searchParams.get("sport_key") || "all";
      if (!id || !/^[a-zA-Z0-9_-]+$/.test(id)) return json({ error: "Invalid match_id" }, 400);
      const date = url.searchParams.get("date") || "";
      const rawMatches = await getMatches(sport, date, "");
      const raw = rawMatches.find((item) => String(item.id) === String(id));
      if (!raw) return json({ error: "Match not found in the current Live2Sport date feed.", code: "match_not_found" }, 404);
      const match = normalizeMatch(raw);
      return json({
        match: { id: match.id, homeTeam: match.home_team, awayTeam: match.away_team, leagueName: match.sport_title, matchDate: match.commence_time, status: match.status, statusText: match.status_text, homeScore: match.home_score, awayScore: match.away_score },
        markets: match.markets,
        notice: "Live2Sport supplies aggregated market prices, not bookmaker-specific quotes. Values may be unavailable for some sports or matches."
      });
    }
    return json({ error: "Unsupported mode." }, 400);
  } catch (error) {
    return json({ error: error.message || "Live2Sport request failed", code: error.status === 429 ? "rate_limited" : "provider_error", provider_status: error.status || 502 }, error.status && error.status >= 400 && error.status < 600 ? error.status : 502);
  }
}
