const BASE = "https://sportdb.io/v1";
const SPORTS = ["football", "basketball", "tennis", "hockey"];
const json = (body, status = 200) => new Response(JSON.stringify(body), {
  status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" }
});
function rows(payload) {
  if (Array.isArray(payload?.data)) return payload.data;
  if (Array.isArray(payload?.response)) return payload.response;
  return [];
}
async function upstream(path, key) {
  const response = await fetch(BASE + path, {
    headers: { "X-API-Key": key, "Accept": "application/json" },
    cf: { cacheTtl: 0, cacheEverything: false }
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok || (Array.isArray(body.errors) && body.errors.length) || body.error) {
    const items = Array.isArray(body.errors) ? body.errors : [body.error || body.message || "SportDB request failed"];
    const detail = items.map(item => {
      if (typeof item === "string") return item;
      if (item && typeof item === "object") return item.message || item.detail || item.description || item.code || JSON.stringify(item);
      return String(item);
    }).filter(Boolean).join("; ");
    throw Object.assign(new Error(detail || "SportDB request failed"), { status: response.status || 502, provider: body });
  }
  return body;
}
const lower = value => String(value || "").trim().toLowerCase();
function eventKey(home, away) { return lower(home) + "|" + lower(away); }
function normalizeFixture(item, sport) {
  const f = item.fixture || item;
  const teams = item.teams || {};
  const goals = item.goals || item.score || {};
  const home = teams.home?.name || item.home || item.home_team || "Home";
  const away = teams.away?.name || item.away || item.away_team || "Away";
  const status = f.status?.short || f.status?.long || item.status || "NS";
  const isLive = /1H|2H|HT|ET|P|Q[1-4]|OT|inprogress|live/i.test(String(status));
  return {
    id: String(f.id || item.id || item.fixture_id || item.event_id || ""),
    home_team: home, away_team: away,
    sport_title: item.league?.name || item.league || item.tournament || sport,
    commence_time: f.date || item.kickoff || item.start_time || null,
    status: isLive ? "live" : status,
    home_score: goals.home ?? item.score?.home ?? null,
    away_score: goals.away ?? item.score?.away ?? null,
    status_text: f.status?.long || item.status_detail || "",
    bookmakers: []
  };
}
function attachOdds(event, odds) {
  const best = odds.best || {};
  const outcomes = [];
  const home = best.home?.odd ?? best.home;
  const draw = best.draw?.odd ?? best.draw;
  const away = best.away?.odd ?? best.away;
  if (Number(home) > 1) outcomes.push({ name: event.home_team, price: Number(home) });
  if (Number(draw) > 1) outcomes.push({ name: "Draw", price: Number(draw) });
  if (Number(away) > 1) outcomes.push({ name: event.away_team, price: Number(away) });
  if (outcomes.length) event.bookmakers = [{ key: "best", title: "Best available", markets: [{ key: "h2h", outcomes }] }];
  return event;
}
export async function onRequestGet({ request, env }) {
  const key = env.SPORTDB_API_KEY;
  if (!key) return json({ error: "SPORTDB_API_KEY is missing from Cloudflare Secrets.", code: "missing_api_key" }, 503);
  const url = new URL(request.url);
  const mode = url.searchParams.get("mode") || "sports";
  const sport = url.searchParams.get("sport_key") || "football";
  if (!SPORTS.includes(sport)) return json({ error: "Unsupported sport key." }, 400);
  try {
    if (mode === "sports") {
      const payload = await upstream("/sports", key);
      const sports = rows(payload).map(item => ({
        key: item.key, title: item.title || item.key,
        group: item.title || item.key, active: true,
        eventCount: Number(item.event_count || item.events_count || 0)
      }));
      return json({ sports, meta: payload.meta || {} });
    }
    if (mode === "events") {
      const [fixturesPayload, oddsPayload, livePayload] = await Promise.all([
        upstream(`/${sport}/fixtures?hours=168&per_page=100&format=flat&timezone=Europe/Berlin`, key),
        upstream(`/${sport}/odds?hours=168&limit=100`, key),
        upstream(`/${sport}/scores/live`, key).catch(() => ({ data: [] }))
      ]);
      const events = rows(fixturesPayload).map(item => normalizeFixture(item, sport));
      const odds = rows(oddsPayload);
      const live = rows(livePayload);
      const oddsById = new Map(odds.map(item => [String(item.fixture_id || item.id || ""), item]));
      const oddsByTeams = new Map(odds.map(item => [eventKey(item.home, item.away), item]));
      const liveByTeams = new Map(live.map(item => [eventKey(item.home, item.away), item]));
      const merged = events.map(event => {
        const price = oddsById.get(event.id) || oddsByTeams.get(eventKey(event.home_team, event.away_team));
        const score = liveByTeams.get(eventKey(event.home_team, event.away_team));
        if (price) attachOdds(event, price);
        if (score) {
          event.status = "live";
          event.home_score = score.score?.home ?? score.home_score ?? event.home_score;
          event.away_score = score.score?.away ?? score.away_score ?? event.away_score;
          event.status_text = score.status_detail || "";
        }
        return event;
      });
      return json({ events: merged, meta: { sport, fixtures: events.length, odds: odds.length, live: live.length } });
    }
    if (mode === "match-detail") {
      const id = url.searchParams.get("match_id");
      if (!id || !/^[a-zA-Z0-9_-]+$/.test(id)) return json({ error: "Invalid match_id" }, 400);
      const payload = await upstream(`/${sport}/odds/${encodeURIComponent(id)}`, key);
      const item = payload.response && !Array.isArray(payload.response) ? payload.response : payload.data || payload;
      const best = item.best || {};
      const outcomes = Object.entries(best).filter(([, value]) => Number(value?.odd ?? value) > 1).map(([name, value]) => ({
        name, price: Number(value?.odd ?? value)
      }));
      const market = outcomes.length ? [{ id: String(id) + "-1x2", key: "1x2", name: "Match winner", prematch: [{
        bookmaker: "Best available", bookmakerKey: "best", period: "Full time", outcomes
      }], inplay: [] }] : [];
      return json({ match: { id: String(id), homeTeam: item.home || "Home", awayTeam: item.away || "Away", leagueName: item.league || sport, matchDate: item.kickoff || null, status: "unknown" }, markets: market, notice: "Odds supplied by SportDB. Availability and freshness depend on your API plan." });
    }
    if (mode === "account") return json(await upstream("/me", key));
    return json({ error: "Unsupported mode." }, 400);
  } catch (error) {
    return json({
      error: error.message || "SportDB request failed",
      code: error.status === 401 ? "invalid_api_key" : error.status === 403 ? "plan_not_entitled" : error.status === 429 ? "rate_limited" : "provider_error",
      provider_status: error.status || 502,
      provider_code: error.provider?.error?.code || error.provider?.code || error.provider?.errors?.[0]?.code || null,
      provider_message: error.provider?.error?.message || error.provider?.errors?.[0]?.message || error.provider?.message || null
    }, error.status && error.status >= 400 && error.status < 600 ? error.status : 502);
  }
}
