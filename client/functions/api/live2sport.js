const BASE = "https://live2sport.com/api/v1";
const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "public, max-age=30" } });
const aliases = { football: "soccer", soccer: "soccer", basketball: "basketball", tennis: "tennis", hockey: "hockey", icehockey: "hockey" };
async function get(path) {
  const r = await fetch(BASE + path, { headers: { Accept: "application/json" }, cf: { cacheTtl: 60, cacheEverything: true } });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(data.error || data.message || "Live2Sport request failed"), { status: r.status });
  return data;
}
const rows = data => Array.isArray(data) ? data : Array.isArray(data.matches) ? data.matches : Array.isArray(data.sports) ? data.sports : Array.isArray(data.data) ? data.data : [];
function normalizeSport(s) {
  const key = String(s.slug || s.key || s.sport || s.name || s.id || "").toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");
  const title = s.name || s.title || s.label || key;
  return { key, title, group: s.group || title, active: true, eventCount: Number(s.event_count || s.count || 0) };
}
function normalizeMatch(m, sport) {
  const odds = m.market_odds || m.odds || {};
  const home = String(m.home_team || m.home || "").trim();
  const away = String(m.away_team || m.away || "").trim();
  const id = String(m.id || m.match_id || m.event_id || "");
  const status = String(m.status || "prematch").toLowerCase();
  const live = status === "live";
  const values = [
    { name: home, price: Number(odds.home) },
    ...(odds.draw == null ? [] : [{ name: "Draw", price: Number(odds.draw) }]),
    { name: away, price: Number(odds.away) }
  ].filter(x => x.name && Number.isFinite(x.price) && x.price > 1 && x.price <= 1000);
  const valid = values.length >= (odds.draw == null ? 2 : 3);
  const offer = valid ? [{ bookmaker: "Live2Sport (aggregated)", bookmakerKey: "live2sport", period: "کل مسابقه", live, ageSeconds: 60, lastUpdate: m.updated_at || null, delayed: false, line: "", outcomes: values }] : [];
  return {
    id, home_team: home, away_team: away, sport_title: m.league || m.competition || m.sport || sport,
    commence_time: m.kickoff_utc || m.start_time || m.date || null,
    status: status === "upcoming" ? "prematch" : status,
    home_score: m.score?.live?.home ?? m.score?.final?.home ?? m.home_score ?? null,
    away_score: m.score?.live?.away ?? m.score?.final?.away ?? m.away_score ?? null,
    status_text: m.score?.live_period || m.score?.live_detail || "",
    markets: offer.length ? [{ id: id + "-h2h", key: "h2h", name: "نتیجه مسابقه", prematch: live ? [] : offer, inplay: live ? offer : [] }] : []
  };
}
export async function onRequestGet({ request }) {
  const u = new URL(request.url);
  const mode = u.searchParams.get("mode") || "events";
  const requested = u.searchParams.get("sport_key") || "football";
  const sport = aliases[requested] || requested;
  if (!/^[a-z0-9_-]+$/i.test(sport)) return json({ error: "Invalid sport." }, 400);
  try {
    if (mode === "sports") {
      const data = await get("/sports");
      const sports = rows(data).map(normalizeSport).filter(s => s.key);
      return json({ sports, meta: { provider: "Live2Sport", count: sports.length } });
    }
    const limit = mode === "match-detail" ? 250 : 250;
    const params = new URLSearchParams({ sport, limit: String(limit) });
    const status = u.searchParams.get("status");
    if (status) params.set("status", status);
    const date = u.searchParams.get("date");
    if (date) params.set("date", date);
    const data = await get("/matches?" + params.toString());
    const matches = rows(data).map(m => normalizeMatch(m, sport)).filter(m => m.id && m.home_team && m.away_team);
    if (mode === "match-detail") {
      const id = u.searchParams.get("match_id");
      const match = matches.find(m => m.id === id);
      if (!match) return json({ error: "Match not found in Live2Sport current date window.", code: "match_not_found" }, 404);
      return json({ match: { id: match.id, homeTeam: match.home_team, awayTeam: match.away_team, leagueName: match.sport_title, matchDate: match.commence_time, status: match.status, statusText: match.status_text, homeScore: match.home_score, awayScore: match.away_score }, markets: match.markets, notice: "Aggregated Live2Sport odds only; unavailable markets are not generated." });
    }
    return json({ events: matches, meta: { provider: "Live2Sport", sport, fixtures: matches.length, priced_events: matches.filter(m => m.markets.length).length, live_score_events: matches.filter(m => m.status === "live" && m.home_score != null && m.away_score != null).length } });
  } catch (e) {
    return json({ error: e.message || "Live2Sport request failed", code: e.status === 429 ? "rate_limited" : "provider_error", provider_status: e.status || 502 }, e.status || 502);
  }
}