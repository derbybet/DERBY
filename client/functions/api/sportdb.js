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
async function upstream(path, key) {
  const response = await fetch(BASE + path, {
    headers: { "X-API-Key": key, "Accept": "application/json" },
    cf: { cacheTtl: 0, cacheEverything: false }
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
  if (Array.isArray(payload?.data)) return payload.data;
  return [];
}
function normalizeEvent(event, sport) {
  const live = Boolean(event.is_live || event.in_play || event.status === "live");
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
    bookmakers: Array.isArray(event.bookmakers) ? event.bookmakers : []
  };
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
  const byMarket = new Map();
  for (const book of books) {
    for (const market of (book.markets || [])) {
      const key = market.key || market.market_key || "market";
      if (!byMarket.has(key)) byMarket.set(key, []);
      byMarket.get(key).push({
        bookmaker: book.title || book.key || "Sportsbook",
        bookmakerKey: book.key || "",
        period: market.period || market.description || "Full time",
        live: Boolean(event.is_live || event.in_play || event.status === "live" || book.is_live || book.in_play || market.is_live || market.in_play),
        outcomes: (market.outcomes || []).map(o => {
          const baseName = String(o.name || o.description || o.label || "").trim();
          const point = o.point ?? null;
          const hasPoint = point !== null && baseName.includes(String(point));
          return {
            name: baseName && point !== null && !hasPoint ? baseName + " " + point : baseName,
            price: Number(o.price ?? o.odds ?? o.decimal_odds),
            point
          };
        }).filter(o => o.name && Number.isFinite(o.price) && o.price > 1)
      });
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
      const [eventsPayload, oddsPayload] = await Promise.all([
        upstream(`/sports/${encodeURIComponent(sport)}/events`, key),
        upstream(`/sports/${encodeURIComponent(sport)}/odds?regions=eu&markets=h2h,spreads,totals`, key).catch(error => ({ _odds_error: error.message, events: [] }))
      ]);
      const events = list(eventsPayload);
      const odds = list(oddsPayload);
      const oddsById = new Map(odds.map(item => [String(item.id || item.event_id || ""), item]));
      const merged = events.map(item => {
        const base = normalizeEvent(item, sport);
        const priced = oddsById.get(base.id);
        if (priced) base.bookmakers = priced.bookmakers || [];
        return base;
      });
      return json({
        events: merged,
        meta: { provider: "ParlayAPI", sport, fixtures: events.length, priced_events: merged.filter(e => e.bookmakers.length).length, odds_error: oddsPayload._odds_error || null }
      });
    }
    if (mode === "match-detail") {
      const id = url.searchParams.get("match_id");
      if (!id || !/^[a-zA-Z0-9_-]+$/.test(id)) return json({ error: "Invalid match_id" }, 400);
      // Prioritize the most useful real match markets. Unsupported markets are ignored by ParlayAPI; no odds are fabricated.
      const payload = await upstream(`/sports/${encodeURIComponent(sport)}/events/${encodeURIComponent(id)}/odds?regions=eu&markets=h2h,totals,spreads,alternate_totals,alternate_spreads,h2h_h1,totals_h1,spreads_h1,team_totals`, key);
      const item = Array.isArray(payload) ? payload[0] : payload.event || payload;
      return json({
        match: {
          id: String(item.id || id), homeTeam: item.home_team || "Home",
          awayTeam: item.away_team || "Away", leagueName: item.sport_title || sport,
          matchDate: item.commence_time || null, status: item.status || "unknown"
        },
        markets: normalizeMarkets(item, sport),
        notice: "Odds supplied by ParlayAPI. Availability and update frequency vary by sport, market and bookmaker."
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
