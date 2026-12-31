const API_BASE = "https://v3.football.api-sports.io";
const json = (body, status = 200, extraHeaders = {}) => new Response(JSON.stringify(body), {
  status,
  headers: {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
    ...extraHeaders
  }
});

function positiveInteger(value, name, min = 1, max = 1000000) {
  const number = Number(value);
  if (!Number.isInteger(number) || number < min || number > max) {
    throw Object.assign(new Error(`Invalid ${name}. Expected an integer from ${min} to ${max}.`), { status: 400 });
  }
  return number;
}

async function apiFootball(path, key, ttl) {
  const response = await fetch(API_BASE + path, {
    method: "GET",
    headers: {
      "x-apisports-key": key,
      "Accept": "application/json"
    },
    cf: { cacheTtl: ttl, cacheEverything: true }
  });

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message = payload?.message || payload?.errors?.token || payload?.errors?.requests ||
      payload?.errors?.[0] || `API-Football returned HTTP ${response.status}`;
    throw Object.assign(new Error(String(message)), { status: response.status, providerErrors: payload?.errors || null });
  }
  if (payload?.errors && Object.keys(payload.errors).length) {
    const details = Object.entries(payload.errors).map(([field, value]) => `${field}: ${String(value)}`).join("; ");
    throw Object.assign(new Error(details || "API-Football returned an API error."), { status: 502, providerErrors: payload.errors });
  }
  return payload;
}

export async function onRequestGet({ request, env }) {
  const key = env.API_FOOTBALL_KEY;
  if (!key) return json({ error: "API_FOOTBALL_KEY is missing from Cloudflare Secrets.", code: "missing_api_key" }, 503);

  const url = new URL(request.url);
  const mode = url.searchParams.get("mode") || "status";

  try {
    if (mode === "status") {
      const payload = await apiFootball("/status", key, 60);
      return json({
        provider: "API-Football",
        mode,
        account: payload.response?.account || null,
        subscription: payload.response?.subscription || null,
        requests: payload.response?.requests || null,
        tested_at: new Date().toISOString()
      });
    }

    if (mode === "leagues") {
      const country = url.searchParams.get("country");
      const season = url.searchParams.get("season");
      const search = url.searchParams.get("search");
      const params = new URLSearchParams();
      if (country) params.set("country", country.slice(0, 80));
      if (season) params.set("season", String(positiveInteger(season, "season", 2000, 2100)));
      if (search) params.set("search", search.slice(0, 80));
      const payload = await apiFootball("/leagues?" + params.toString(), key, 86400);
      return json({
        provider: "API-Football",
        mode,
        count: Array.isArray(payload.response) ? payload.response.length : 0,
        results: (payload.response || []).map((item) => ({
          league: item.league,
          country: item.country,
          seasons: (item.seasons || []).map((entry) => ({
            year: entry.year,
            start: entry.start,
            end: entry.end,
            current: entry.current,
            coverage: entry.coverage
          }))
        }))
      });
    }

    if (mode === "fixtures") {
      const league = positiveInteger(url.searchParams.get("league"), "league");
      const season = positiveInteger(url.searchParams.get("season"), "season", 2000, 2100);
      const page = positiveInteger(url.searchParams.get("page") || "1", "page", 1, 1000);
      const params = new URLSearchParams({ league: String(league), season: String(season), page: String(page) });
      const payload = await apiFootball("/fixtures?" + params.toString(), key, 86400);
      return json({
        provider: "API-Football",
        mode,
        league,
        season,
        paging: payload.paging || null,
        count: Array.isArray(payload.response) ? payload.response.length : 0,
        fixtures: (payload.response || []).map((item) => ({
          fixture: {
            id: item.fixture?.id,
            date: item.fixture?.date,
            timestamp: item.fixture?.timestamp,
            status: item.fixture?.status?.short,
            venue: item.fixture?.venue?.name
          },
          league: {
            id: item.league?.id,
            name: item.league?.name,
            season: item.league?.season,
            round: item.league?.round
          },
          teams: {
            home: { id: item.teams?.home?.id, name: item.teams?.home?.name },
            away: { id: item.teams?.away?.id, name: item.teams?.away?.name }
          },
          goals: item.goals || null,
          score: item.score || null
        }))
      });
    }

    return json({
      error: "Unsupported mode. Use status, leagues, or fixtures.",
      code: "unsupported_mode"
    }, 400);
  } catch (error) {
    const status = Number(error?.status) || 502;
    return json({
      provider: "API-Football",
      error: error?.message || "API-Football request failed.",
      code: status === 401 || status === 403 ? "authentication_or_plan_error" :
        status === 429 ? "rate_limited" : status === 400 ? "invalid_request" : "provider_error",
      provider_errors: error?.providerErrors || null
    }, status >= 400 && status < 600 ? status : 502);
  }
}
