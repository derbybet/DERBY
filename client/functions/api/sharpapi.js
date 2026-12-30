const BASE = "https://fieldfunded-sports-api.p.rapidapi.com/v1";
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

async function requestApi(path, headers, ttlSeconds = 600) {
  // Cache provider responses at the edge so browser refreshes and multiple visitors
  // share one upstream request during the provider's free-tier update window.
  const cache = caches.default;
  const cacheKey = new Request("https://derbybet-edge-cache.invalid/" + encodeURIComponent(path));
  try {
    const cached = await cache.match(cacheKey);
    if (cached) {
      const payload = await cached.json().catch(() => ({}));
      return { ok: true, status: 200, payload, cached: true };
    }
  } catch (error) {
    console.warn("Edge cache read failed:", error);
  }

  const response = await fetch(BASE + path, { headers, signal: AbortSignal.timeout(25000) });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message = response.status === 526
      ? "خطای SSL در سرور مبدأ سرویس RapidAPI (HTTP 526)؛ این خطا به‌تنهایی نامعتبر بودن کلید را ثابت نمی‌کند."
      : (payload?.message || payload?.error || "FieldFunded API request failed");
    return { ok: false, status: response.status, payload, message };
  }
  try {
    await cache.put(cacheKey, new Response(JSON.stringify(payload), {
      headers: {
        "content-type": "application/json; charset=utf-8",
        "cache-control": "public, max-age=" + Math.max(30, ttlSeconds)
      }
    }));
  } catch (error) {
    console.warn("Edge cache write failed:", error);
  }
  return { ok: true, status: response.status, payload, cached: false };
}

export async function onRequestGet({ request, env }) {
  // Accept either variable name so the existing secret can be retained during migration.
  const key = String(env.RAPIDAPI_KEY || env.SHARPAPI_KEY || "").trim();
  if (!key) return json({
    error: "کلید RapidAPI در تنظیمات Production ثبت نشده است.",
    code: "missing_api_key",
    expected_variable: "RAPIDAPI_KEY"
  }, 503);

  const incoming = new URL(request.url);
  const mode = incoming.searchParams.get("mode") || "sports";
  const headers = {
    "X-RapidAPI-Key": key,
    "X-RapidAPI-Host": RAPIDAPI_HOST,
    "Accept": "application/json"
  };

  try {
    if (mode === "verify-key") {
      // Deliberately bypass edge cache so this confirms the currently stored secret.
      const response = await fetch(BASE + "/sports", {
        headers,
        signal: AbortSignal.timeout(25000)
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        return json({
          authenticated: false,
          provider_status: response.status,
          error: response.status === 526
            ? "RapidAPI gateway could not validate the upstream server SSL certificate (HTTP 526). This is not evidence that the API key is invalid."
            : (payload?.message || payload?.error || "RapidAPI request failed"),
          code: response.status === 526 ? "upstream_ssl_certificate_error" : (payload?.error || "provider_error")
        }, response.status);
      }
      const sports = Array.isArray(payload.sports) ? payload.sports : [];
      return json({
        authenticated: true,
        provider: "FieldFunded via RapidAPI",
        sports_count: sports.length,
        active_events: sports.reduce((sum, item) => sum + Number(item.active_events || 0), 0),
        sports: sports.slice(0, 12).map(item => item.name || item.key),
        total: payload.total ?? sports.length
      });
    }

    if (mode === "sports") {
      const result = await requestApi("/sports", headers, 3600);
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
      return json({ sports, source: "FieldFunded", total: result.payload.total || sports.length });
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
      const result = await requestApi("/events?" + params.toString(), headers, 600);
      if (!result.ok) return json({ error: result.message, code: result.payload?.error || "provider_error" }, result.status);
      const events = (result.payload.events || []).map(normalizeEvent).filter((event) => event.id);
      return json({ events, source: "FieldFunded", total: result.payload.total || events.length, updatedAt: new Date().toISOString() });
    }

    if (mode === "match-detail") {
      const id = incoming.searchParams.get("match_id");
      if (!id || id.length > 180 || !/^[a-zA-Z0-9_-]+$/.test(id)) {
        return json({ error: "شناسه مسابقه معتبر نیست.", code: "invalid_match_id" }, 400);
      }
      const result = await requestApi("/events/" + encodeURIComponent(id) + "?odds_format=decimal", headers, 120);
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
        source: "FieldFunded",
        updatedAt: event.updated_at || new Date().toISOString()
      });
    }

    return json({ error: "حالت درخواستی پشتیبانی نمی‌شود.", code: "unsupported_mode" }, 400);
  } catch (error) {
    return json({ error: error?.message || "ارتباط با FieldFunded برقرار نشد.", code: "network_error" }, 502);
  }
}
