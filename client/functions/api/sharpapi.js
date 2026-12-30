const RAPIDAPI_BASE = "https://fieldfunded-sports-api.p.rapidapi.com/v1";
const DIRECT_BASE = "https://api.fieldfunded.com/v1";
const RAPIDAPI_HOST = "fieldfunded-sports-api.p.rapidapi.com";

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" }
  });
}

function dateOnly(date) {
  return date.toISOString().slice(0, 10);
}

function eventRange(range) {
  if (!range) return {};
  const start = new Date();
  const end = new Date(start);
  if (range === "tomorrow") {
    start.setUTCDate(start.getUTCDate() + 1);
    end.setTime(start.getTime());
  } else {
    end.setUTCDate(end.getUTCDate() + (range === "today" ? 0 : 7));
  }
  return { from: dateOnly(start), to: dateOnly(end) };
}

function statusOf(event) {
  const value = String(event?.status || "").toLowerCase();
  if (["live", "inplay", "in_play"].includes(value)) return "live";
  if (["ended", "finished", "complete", "completed", "final"].includes(value)) return "finished";
  return "upcoming";
}

function normalizeEvent(event) {
  const sport = event?.sport;
  const league = event?.league;
  const score = event?.score || {};
  const live = statusOf(event) === "live";
  const odds = event?.odds || {};
  const outcomes = [];
  if (odds.home != null) outcomes.push({ name: event.home_team || "Home", price: Number(odds.home) });
  if (odds.draw != null) outcomes.push({ name: "Draw", price: Number(odds.draw) });
  if (odds.away != null) outcomes.push({ name: event.away_team || "Away", price: Number(odds.away) });
  const bookmakers = outcomes.length ? [{
    key: "fieldfunded", title: "FieldFunded",
    markets: [{ key: "h2h", outcomes }]
  }] : [];
  return {
    id: String(event.id),
    sport_title: league?.name || sport?.name || event.sport_name || "Sports",
    league: league?.name || league?.slug || sport?.name || "Sports",
    home_team: event.home_team || "Home",
    away_team: event.away_team || "Away",
    commence_time: event.start_time || null,
    status: live ? "live" : statusOf(event),
    game_state: {
      is_live: live,
      home_score: score.home ?? null,
      away_score: score.away ?? null,
      game_period: event.period || "",
      game_clock: event.clock || ""
    },
    last_seen: null,
    result: statusOf(event) === "finished" ? {
      final_home_score: score.home ?? null,
      final_away_score: score.away ?? null
    } : null,
    home_logo: event.home_logo || null,
    away_logo: event.away_logo || null,
    bookmakers,
    updated_at: event.updated_at || null
  };
}

function normalizeMarkets(event) {
  const live = statusOf(event) === "live";
  const markets = Array.isArray(event?.markets) ? event.markets : [];
  return markets.map((market, index) => {
    const key = market.key || "market-" + index;
    const outcomes = (market.outcomes || []).map((outcome) => {
      const price = Number(outcome.odds ?? outcome.price);
      return Number.isFinite(price) && price > 1
        ? { name: outcome.label || outcome.name || outcome.selection || "Selection", price }
        : null;
    }).filter(Boolean);
    return {
      id: String(key),
      key: String(key),
      name: market.name || String(key).replaceAll("_", " "),
      prematch: live ? [] : [{ bookmakerKey: "fieldfunded", bookmaker: "FieldFunded", period: event.period || "تمام مسابقه", live: false, outcomes }],
      inplay: live ? [{ bookmakerKey: "fieldfunded", bookmaker: "FieldFunded", period: event.period || "تمام مسابقه", live: true, outcomes }] : []
    };
  }).filter((market) => market.prematch[0]?.outcomes.length || market.inplay[0]?.outcomes.length);
}

async function requestApi(path, env, ttlSeconds = 600, bypassCache = false) {
  // Keep RapidAPI as the primary route. If its gateway returns the known upstream
  // SSL error (526), retry through FieldFunded's direct API when a direct key exists.
  const rapidKey = String(env.RAPIDAPI_KEY || env.SHARPAPI_KEY || "").trim();
  const directKey = String(env.FIELDFUNDED_API_KEY || "").trim();
  const providers = [];
  if (rapidKey) providers.push({
    name: "RapidAPI",
    base: RAPIDAPI_BASE,
    headers: {
      "X-RapidAPI-Key": rapidKey,
      "X-RapidAPI-Host": RAPIDAPI_HOST,
      "Accept": "application/json"
    }
  });
  if (directKey) providers.push({
    name: "FieldFunded Direct",
    base: DIRECT_BASE,
    headers: { "X-API-Key": directKey, "Accept": "application/json" }
  });
  if (!providers.length) {
    return {
      ok: false, status: 503, payload: { error: "missing_api_key" },
      message: "کلید RapidAPI یا کلید مستقیم FieldFunded در تنظیمات Production ثبت نشده است."
    };
  }

  const cache = caches.default;
  const cacheKey = new Request("https://derbybet-edge-cache.invalid/" +
    encodeURIComponent(providers.map(p => p.name).join("+") + path));
  try {
    const cached = bypassCache ? null : await cache.match(cacheKey);
    if (cached) {
      const payload = await cached.json().catch(() => ({}));
      return { ok: true, status: 200, payload, cached: true, provider: "edge-cache" };
    }
  } catch (error) {
    console.warn("Edge cache read failed:", error);
  }

  let lastFailure = null;
  for (const provider of providers) {
    try {
      const response = await fetch(provider.base + path, {
        headers: provider.headers,
        signal: AbortSignal.timeout(25000)
      });
      const payload = await response.json().catch(() => ({}));
      if (response.ok) {
        try {
          if (!bypassCache) await cache.put(cacheKey, new Response(JSON.stringify(payload), {
            headers: {
              "content-type": "application/json; charset=utf-8",
              "cache-control": "public, max-age=" + Math.max(30, ttlSeconds)
            }
          }));
        } catch (error) {
          console.warn("Edge cache write failed:", error);
        }
        return { ok: true, status: response.status, payload, cached: false, provider: provider.name };
      }

      lastFailure = {
        ok: false, status: response.status, payload, provider: provider.name,
        message: response.status === 526
          ? "درگاه RapidAPI خطای SSL سرور مبدأ (HTTP 526) برگرداند."
          : (payload?.message || payload?.error || "FieldFunded API request failed")
      };
      // Only switch routes for the specific RapidAPI upstream certificate failure.
      if (!(provider.name === "RapidAPI" && response.status === 526 && directKey)) {
        return lastFailure;
      }
    } catch (error) {
      lastFailure = {
        ok: false, status: 502, payload: { error: "network_error" },
        provider: provider.name, message: error?.message || "ارتباط با سرویس برقرار نشد."
      };
      if (!(provider.name === "RapidAPI" && directKey)) return lastFailure;
    }
  }
  return lastFailure || {
    ok: false, status: 502, payload: { error: "provider_error" },
    message: "ارتباط با ارائه‌دهنده داده برقرار نشد."
  };
}

export async function onRequestGet({ request, env }) {
  // Existing RapidAPI secret remains supported. A separate direct FieldFunded
  // secret is optional and is used only as a fallback after RapidAPI HTTP 526.
  const rapidKey = String(env.RAPIDAPI_KEY || env.SHARPAPI_KEY || "").trim();
  const directKey = String(env.FIELDFUNDED_API_KEY || "").trim();
  if (!rapidKey && !directKey) return json({
    error: "کلید RapidAPI یا کلید مستقیم FieldFunded در تنظیمات Production ثبت نشده است.",
    code: "missing_api_key",
    expected_variables: ["RAPIDAPI_KEY", "FIELDFUNDED_API_KEY"]
  }, 503);

  const incoming = new URL(request.url);
  const mode = incoming.searchParams.get("mode") || "sports";

  try {
    if (mode === "verify-key") {
      // Bypass cache. This verifies the active route and falls back to the direct
      // endpoint only when RapidAPI reports the upstream SSL certificate error.
      const result = await requestApi("/sports", env, 30, true);
      if (!result.ok) {
        return json({
          authenticated: false,
          provider_status: result.status,
          provider: result.provider || null,
          error: result.message,
          code: result.status === 526 ? "upstream_ssl_certificate_error" : (result.payload?.error || "provider_error"),
          direct_key_configured: Boolean(directKey)
        }, result.status);
      }
      const sports = Array.isArray(result.payload.sports) ? result.payload.sports : [];
      return json({
        authenticated: true,
        provider: result.provider,
        direct_key_configured: Boolean(directKey),
        sports_count: sports.length,
        active_events: sports.reduce((sum, item) => sum + Number(item.active_events || 0), 0),
        sports: sports.slice(0, 12).map(item => item.name || item.key),
        total: result.payload.total ?? sports.length
      });
    }

    if (mode === "sports") {
      const result = await requestApi("/sports", env, 3600);
      if (!result.ok) return json({ error: result.message, code: result.payload?.error || "provider_error" }, result.status);
      const sports = (result.payload.sports || []).map((sport) => ({
        key: sport.key,
        title: sport.name || sport.key,
        group: sport.name || sport.key,
        active: Number(sport.active_events ?? 1) > 0,
        eventCount: Number(sport.active_events || 0),
        liveCount: Number(sport.live_events || 0),
        leagues: []
      }));
      return json({ sports, source: result.provider || "FieldFunded", total: result.payload.total || sports.length });
    }

    const sport = incoming.searchParams.get("sport_key") || "";
    const league = incoming.searchParams.get("league") || "";
    if (mode === "events" || mode === "odds") {
      const params = new URLSearchParams({ status: "all", limit: "200", odds_format: "decimal" });
      if (sport) params.set("sport", sport);
      if (league) params.set("league", league);
      const range = eventRange(incoming.searchParams.get("date_range"));
      if (range.from) params.set("from", range.from);
      if (range.to) params.set("to", range.to);
      const result = await requestApi("/events?" + params.toString(), env, 600);
      if (!result.ok) return json({ error: result.message, code: result.payload?.error || "provider_error" }, result.status);
      const events = (result.payload.events || []).map(normalizeEvent).filter((event) => event.id);
      return json({ events, source: result.provider || "FieldFunded", total: result.payload.total || events.length, updatedAt: new Date().toISOString() });
    }

    if (mode === "match-detail") {
      const id = incoming.searchParams.get("match_id");
      if (!id || id.length > 180 || !/^[a-zA-Z0-9_-]+$/.test(id)) {
        return json({ error: "شناسه مسابقه معتبر نیست.", code: "invalid_match_id" }, 400);
      }
      const result = await requestApi("/events/" + encodeURIComponent(id) + "?odds_format=decimal", env, 120);
      if (!result.ok) return json({ error: result.message, code: result.payload?.error || "provider_error" }, result.status);
      const event = result.payload.event || result.payload;
      const score = event.score || {};
      const status = statusOf(event);
      return json({
        match: {
          id: String(event.id || id),
          homeTeam: event.home_team || "میزبان",
          awayTeam: event.away_team || "میهمان",
          leagueName: event.league?.name || event.sport?.name || "مسابقه",
          matchDate: event.start_time || null,
          status,
          homeScore: score.home ?? null,
          awayScore: score.away ?? null,
          statusText: [event.period, event.clock].filter(Boolean).join(" · "),
          homeLogo: event.home_logo || null,
          awayLogo: event.away_logo || null
        },
        markets: normalizeMarkets(event),
        notice: "اطلاعات مسابقه، نتایج و ضرایب از FieldFunded دریافت می‌شود. ضرایب ممکن است در جریان مسابقه تغییر کنند.",
        source: result.provider || "FieldFunded",
        updatedAt: event.updated_at || new Date().toISOString()
      });
    }

    return json({ error: "حالت درخواستی پشتیبانی نمی‌شود.", code: "unsupported_mode" }, 400);
  } catch (error) {
    return json({ error: error?.message || "ارتباط با FieldFunded برقرار نشد.", code: "network_error" }, 502);
  }
}
