const API_BASE = "https://v3.football.api-sports.io";
const SUPABASE_URL = "https://mnhrljqoejijuiuhiwni.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_1_lPCnLZJsg6nc3g3i4iMQ_iNEEXXMi";
const LEAGUES = [
  { id: 39, code: "england_premier_league" },
  { id: 140, code: "spain_laliga" },
  { id: 78, code: "germany_bundesliga" },
  { id: 61, code: "france_ligue_1" },
  { id: 135, code: "italy_serie_a" },
  { id: 290, code: "iran_persian_gulf_pro_league" }
];
const FINAL_STATUSES = new Set(["FT", "AET", "PEN", "AWD", "WO"]);
const json = (body, status = 200) => new Response(JSON.stringify(body), {
  status,
  headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" }
});

async function providerGet(path, apiKey, cacheTtl = 86400) {
  const response = await fetch(API_BASE + path, {
    headers: { "x-apisports-key": apiKey, "Accept": "application/json" },
    cf: { cacheTtl, cacheEverything: true }
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok || (payload.errors && Object.keys(payload.errors).length)) {
    const message = payload?.message || Object.values(payload?.errors || {}).join("; ") ||
      `API-Football returned HTTP ${response.status}`;
    throw new Error(String(message));
  }
  return payload;
}

async function supabaseRequest(path, serviceKey, method = "GET", body = null, upsert = false) {
  const headers = {
    "apikey": serviceKey,
    "Authorization": "Bearer " + serviceKey,
    "Accept": "application/json"
  };
  if (body !== null) headers["Content-Type"] = "application/json";
  if (upsert) headers["Prefer"] = "resolution=merge-duplicates,return=representation";
  const response = await fetch(SUPABASE_URL + "/rest/v1/" + path, {
    method,
    headers,
    body: body === null ? undefined : JSON.stringify(body)
  });
  const text = await response.text();
  let payload = [];
  try { payload = text ? JSON.parse(text) : []; } catch { payload = { message: text }; }
  if (!response.ok) {
    throw new Error(payload?.message || payload?.hint || payload?.details ||
      `Supabase request failed with HTTP ${response.status}`);
  }
  return payload;
}

function normalizeName(value) {
  return String(value || "").normalize("NFKC").trim().toLowerCase().replace(/\s+/g, " ");
}

export async function onRequestPost({ request, env }) {
  const input = await request.json().catch(() => ({}));
  const authorization = request.headers.get("authorization") || "";
  const apiKey = env.API_FOOTBALL_KEY;
  if (!apiKey) return json({ error: "API_FOOTBALL_KEY is missing from Cloudflare Secrets.", code: "missing_api_key" }, 503);

  // Read-only preflight deliberately works without the service-role secret in Preview.
  // The signed-in administrator's own profile is checked with their user token.
  if (input.action === "preflight") {
    if (!authorization.startsWith("Bearer ")) {
      return json({ error: "ابتدا با حساب مدیر وارد شوید.", code: "unauthorized" }, 401);
    }
    const authResponse = await fetch(SUPABASE_URL + "/auth/v1/user", {
      headers: { "apikey": SUPABASE_PUBLISHABLE_KEY, "Authorization": authorization, "Accept": "application/json" }
    });
    const authUser = await authResponse.json().catch(() => ({}));
    if (!authResponse.ok || !authUser?.id) return json({ error: "نشست ورود معتبر نیست؛ دوباره وارد شوید.", code: "invalid_session" }, 401);
    const profileResponse = await fetch(
      SUPABASE_URL + "/rest/v1/profiles?id=eq." + encodeURIComponent(authUser.id) + "&select=role&limit=1",
      { headers: { "apikey": SUPABASE_PUBLISHABLE_KEY, "Authorization": authorization, "Accept": "application/json" } }
    );
    const profileRows = await profileResponse.json().catch(() => []);
    if (!profileResponse.ok || profileRows?.[0]?.role !== "super_admin") {
      return json({ error: "فقط مدیرکل می‌تواند بررسی آرشیو را اجرا کند.", code: "admin_required" }, 403);
    }
    try {
      const status = await providerGet("/status", apiKey, 0);
      const account = status.response?.[0] || {};
      const leagues = [];
      const currentYear = new Date().getUTCFullYear();
      let rateLimited = false;
      for (const [index, league] of LEAGUES.entries()) {
        try {
          // Keep the preflight below common per-minute subscription limits.
          // The status request above is also counted by the provider.
          if (index > 0) await new Promise(resolve => setTimeout(resolve, 8000));
          const data = await providerGet("/leagues?id=" + league.id, apiKey, 86400);
          const item = (data.response || []).find(row => Number(row.league?.id) === league.id);
          const seasons = (item?.seasons || []).map(s => ({
            year: Number(s.year),
            start: s.start || null,
            end: s.end || null,
            current: Boolean(s.current),
            coverage: s.coverage || {}
          })).filter(s => Number.isInteger(s.year)).sort((x,y) => y.year-x.year);
          const requestedYears = [currentYear - 3, currentYear - 2];
          leagues.push({
            id: league.id,
            code: league.code,
            name: item?.league?.name || league.code,
            country: item?.country?.name || null,
            requested_seasons: requestedYears.map(year => {
              const found = seasons.find(s => s.year === year);
              return found ? { ...found, available: true } : { year, available: false };
            }),
            available: requestedYears.every(year => seasons.some(s => s.year === year))
          });
        } catch (error) {
          const message = error?.message || "League lookup failed.";
          leagues.push({ id: league.id, code: league.code, available: false, error: message });
          if (/too many requests|requests per minute|rate.?limit|\b429\b/i.test(message)) {
            rateLimited = true;
            break;
          }
        }
      }
      return json({
        read_only: true,
        rate_limited: rateLimited,
        message: rateLimited ? "محدودیت درخواست دقیقه‌ای API-Football فعال شد؛ بررسی متوقف شد تا درخواست اضافه ارسال نشود." : null,
        provider: "API-Football",
        account: {
          subscription: account.subscription || null,
          requests: account.requests || null
        },
        requested_seasons: [currentYear - 3, currentYear - 2],
        leagues,
        all_leagues_available: leagues.length === LEAGUES.length && leagues.every(l => l.available),
        api_calls_made: 1 + leagues.length,
        checked_at: new Date().toISOString()
      }, rateLimited ? 429 : 200);
    } catch (error) {
      const message = error?.message || "بررسی API-Football ناموفق بود.";
      const rateLimited = /too many requests|requests per minute|rate.?limit|\b429\b/i.test(message);
      return json({
        error: message,
        code: rateLimited ? "provider_rate_limited" : "preflight_failed",
        retry_after_seconds: rateLimited ? 60 : null
      }, rateLimited ? 429 : 502);
    }
  }

  const serviceKey = env.SUPABASE_SERVICE_ROLE_KEY;
  if (!serviceKey) return json({ error: "SUPABASE_SERVICE_ROLE_KEY is missing from Cloudflare environment secrets.", code: "missing_supabase_service_key" }, 503);
  const trustedServerCall = authorization === "Bearer " + serviceKey;
  if (!trustedServerCall) {
    if (!authorization.startsWith("Bearer ")) {
      return json({ error: "Sign in as a DerbyBet administrator to run archive ingestion.", code: "unauthorized" }, 401);
    }
    const authResponse = await fetch(SUPABASE_URL + "/auth/v1/user", {
      headers: { "apikey": SUPABASE_PUBLISHABLE_KEY, "Authorization": authorization, "Accept": "application/json" }
    });
    const authUser = await authResponse.json().catch(() => ({}));
    if (!authResponse.ok || !authUser?.id) {
      return json({ error: "Your session is invalid or has expired.", code: "invalid_session" }, 401);
    }
    const profileRows = await supabaseRequest(
      "profiles?id=eq." + encodeURIComponent(authUser.id) + "&select=role&limit=1",
      serviceKey
    );
    if (profileRows?.[0]?.role !== "super_admin") {
      return json({ error: "Only a super administrator can import the sports archive.", code: "admin_required" }, 403);
    }
  }

  try {
    const currentYear = new Date().getUTCFullYear();
    const seasons = Array.isArray(input.seasons) ? input.seasons : Array.from({ length: 2 }, (_, i) => currentYear - 3 + i);
    const requestedLeagueId = input.league_id == null ? null : Number(input.league_id);
    const targetLeagues = requestedLeagueId == null ? LEAGUES : LEAGUES.filter((league) => league.id === requestedLeagueId);
    if (!targetLeagues.length) return json({ error: "league_id is not in the approved archive scope.", code: "invalid_league" }, 400);
    if (!seasons.length || seasons.length > 2 || seasons.some((year) => !Number.isInteger(year) || year < currentYear - 3 || year > currentYear - 2)) {
      return json({ error: "seasons must contain one or two years within the latest two seasons available on the free-tier window.", code: "invalid_seasons" }, 400);
    }

    const sources = await supabaseRequest("data_sources?code=eq.api_football&select=id&limit=1", serviceKey);
    const sourceId = sources?.[0]?.id;
    if (!sourceId) return json({ error: "API-Football data source is not registered in Supabase.", code: "missing_data_source" }, 500);

    const totals = { seasons: 0, competitions: 0, teams: 0, fixtures: 0, results: 0, api_requests: 0 };
    const failures = [];
    let totalPages = 1;

    for (const league of targetLeagues) {
      const competitions = await supabaseRequest(
        "competitions?code=eq." + encodeURIComponent(league.code) + "&select=id,sport_id&limit=1",
        serviceKey
      );
      const competition = competitions?.[0];
      if (!competition) {
        failures.push({ league: league.code, error: "Competition is not seeded in Supabase." });
        continue;
      }

      for (const year of seasons) {
        try {
          const seasonRows = await supabaseRequest(
            "seasons?on_conflict=competition_id,name",
            serviceKey,
            "POST",
            [{ competition_id: competition.id, name: String(year), is_current: year === currentYear }],
            true
          );
          const seasonId = seasonRows?.[0]?.id;
          if (!seasonId) throw new Error("Supabase did not return the season ID.");
          totals.seasons++;

          const requestedPage = Number(input.page || 1);
          if (!Number.isInteger(requestedPage) || requestedPage < 1) {
            throw new Error("page must be a positive integer.");
          }
          const provider = await providerGet(
            "/fixtures?league=" + league.id + "&season=" + year + "&page=" + requestedPage,
            apiKey, year === currentYear ? 600 : 86400
          );
          totals.api_requests++;
          const allFixtures = Array.isArray(provider.response) ? provider.response : [];
          totalPages = Math.max(1, Number(provider.paging?.total || 1));
          if (requestedPage > totalPages) throw new Error("Requested page is beyond the provider's available pages.");

          const teamMap = new Map();
          for (const item of allFixtures) {
            for (const team of [item.teams?.home, item.teams?.away]) {
              if (team?.id && team?.name) teamMap.set(String(team.id), team);
            }
          }
          const teamRows = [...teamMap.values()].map((team) => ({
            source_id: sourceId,
            external_id: String(team.id),
            sport_id: competition.sport_id,
            competitor_type: "team",
            name: team.name,
            normalized_name: normalizeName(team.name),
            active: true,
            metadata: { api_football: { logo: team.logo || null } }
          }));
          const savedTeams = teamRows.length ? await supabaseRequest(
            "competitors?on_conflict=source_id,external_id",
            serviceKey, "POST", teamRows, true
          ) : [];
          const teamIds = new Map((savedTeams || []).map((team) => [String(team.external_id), team.id]));
          totals.teams += savedTeams?.length || 0;

          const fixtureRows = allFixtures.filter((item) => item.fixture?.id && item.fixture?.date &&
            teamIds.has(String(item.teams?.home?.id)) && teamIds.has(String(item.teams?.away?.id)))
            .map((item) => ({
              source_id: sourceId,
              external_id: String(item.fixture.id),
              sport_id: competition.sport_id,
              competition_id: competition.id,
              season_id: seasonId,
              home_competitor_id: teamIds.get(String(item.teams.home.id)),
              away_competitor_id: teamIds.get(String(item.teams.away.id)),
              scheduled_at: item.fixture.date,
              status: String(item.fixture.status?.short || "TBD"),
              venue: item.fixture.venue?.name || null,
              round_name: item.league?.round || null,
              metadata: {
                api_football: {
                  fixture_id: item.fixture.id,
                  league_id: item.league?.id || league.id,
                  home_logo: item.teams?.home?.logo || null,
                  away_logo: item.teams?.away?.logo || null,
                  timezone: item.fixture?.timezone || null
                }
              }
            }));
          const savedFixtures = fixtureRows.length ? await supabaseRequest(
            "fixtures?on_conflict=source_id,external_id",
            serviceKey, "POST", fixtureRows, true
          ) : [];
          totals.fixtures += savedFixtures?.length || 0;

          const fixtureIds = new Map((savedFixtures || []).map((fixture) => [String(fixture.external_id), fixture]));
          const resultRows = allFixtures.filter((item) => FINAL_STATUSES.has(String(item.fixture?.status?.short || "").toUpperCase()))
            .map((item) => {
              const fixture = fixtureIds.get(String(item.fixture?.id));
              if (!fixture) return null;
              const homeScore = item.goals?.home ?? null;
              const awayScore = item.goals?.away ?? null;
              const homeTeamId = teamIds.get(String(item.teams?.home?.id));
              const awayTeamId = teamIds.get(String(item.teams?.away?.id));
              const isPenaltyDecision = String(item.fixture?.status?.short || "").toUpperCase() === "PEN";
              const decisionHomeScore = isPenaltyDecision ? item.score?.penalty?.home : homeScore;
              const decisionAwayScore = isPenaltyDecision ? item.score?.penalty?.away : awayScore;
              const winner = Number.isFinite(decisionHomeScore) && Number.isFinite(decisionAwayScore)
                ? decisionHomeScore > decisionAwayScore ? homeTeamId
                  : decisionAwayScore > decisionHomeScore ? awayTeamId : null
                : null;
              return {
                fixture_id: fixture.id,
                home_score: homeScore,
                away_score: awayScore,
                home_period_scores: [item.score?.halftime, item.score?.fulltime, item.score?.extratime, item.score?.penalty].filter(Boolean).map((score) => score.home),
                away_period_scores: [item.score?.halftime, item.score?.fulltime, item.score?.extratime, item.score?.penalty].filter(Boolean).map((score) => score.away),
                winner_competitor_id: winner || null,
                result_status: "confirmed",
                source_id: sourceId,
                confirmed_at: new Date().toISOString()
              };
            }).filter(Boolean);
          if (resultRows.length) {
            const savedResults = await supabaseRequest(
              "fixture_results?on_conflict=fixture_id",
              serviceKey, "POST", resultRows, true
            );
            totals.results += savedResults?.length || 0;
          }
          totals.competitions++;
        } catch (error) {
          failures.push({ league: league.code, season: year, error: error?.message || "Season sync failed." });
        }
      }
    }

    return json({
      provider: "API-Football",
      destination: "Supabase",
      seasons,
      totals,
      failures,
      paging: {
        current_page: Number(input.page || 1),
        total_pages: typeof totalPages === "number" ? totalPages : null,
        next_page: Number(input.page || 1) < Number(totalPages || 1) ? Number(input.page || 1) + 1 : null,
        done: Number(input.page || 1) >= Number(totalPages || 1)
      },
      completed_at: new Date().toISOString()
    }, failures.length ? 207 : 200);
  } catch (error) {
    return json({ error: error?.message || "Football archive sync failed.", code: "sync_failed" }, 502);
  }
}
