const BASE = "https://api.sharpapi.io/api/v1";

function json(body, status = 200, extra = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "public, max-age=45", ...extra }
  });
}

function marketLabel(key) {
  const labels = {
    moneyline: "برنده مسابقه", "moneyline_3-way": "نتیجه ۱X۲",
    point_spread: "هندیکپ", asian_handicap: "هندیکپ آسیایی",
    goal_spread: "هندیکپ گل", total_goals: "مجموع گل",
    total_points: "مجموع امتیاز", total_runs: "مجموع ران",
    game_spread: "گیم هندیکپ", total_games: "مجموع گیم",
    run_line: "ران لاین", puck_line: "پاک لاین"
  };
  return labels[key] || String(key || "بازار").replaceAll("_", " ");
}

export async function onRequestGet({ request, env }) {
  const key = String(env.SHARPAPI_KEY || "").trim();
  if (!key) return json({ error: "SHARPAPI_KEY در تنظیمات سرور ثبت نشده است." }, 503, { "cache-control": "no-store" });
  const incoming = new URL(request.url);
  const mode = incoming.searchParams.get("mode") || "sports";
  const headers = { "X-API-Key": key, "Accept": "application/json", "User-Agent": "DerbyBet/1.0" };

  try {
    if (mode === "sports") {
      const response = await fetch(BASE + "/sports", { headers });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) return json({ error: payload?.error?.message || "SharpAPI sports catalog request failed", code: payload?.error?.code }, response.status, { "cache-control": "no-store" });
      const sports = (payload.data || []).map((s) => ({
        key: s.id, title: s.name, group: s.name, active: s.active !== false,
        eventCount: Number(s.event_count || 0), leagues: s.leagues || []
      }));
      return json({ sports, source: "SharpAPI", updatedAt: payload.updated_at });
    }

    const upstream = new URL(BASE + "/odds");
    if (mode === "match-detail") {
      const id = incoming.searchParams.get("match_id");
      if (!id || id.length > 180) return json({ error: "شناسه مسابقه معتبر نیست." }, 400);
      upstream.searchParams.set("event_id", id);
      upstream.searchParams.set("limit", "200");
    } else {
      const sport = incoming.searchParams.get("sport_key");
      const league = incoming.searchParams.get("league");
      const market = incoming.searchParams.get("market");
      if (sport) upstream.searchParams.set("sport", sport);
      if (league) upstream.searchParams.set("league", league);
      if (market) upstream.searchParams.set("market", market);
      const range = incoming.searchParams.get("date_range");
      const date = incoming.searchParams.get("date");
      if (range && ["today", "tomorrow", "week"].includes(range)) upstream.searchParams.set("date_range", range);
      else if (date && /^\d{4}-\d{2}-\d{2}$/.test(date)) upstream.searchParams.set("date", date);
      else upstream.searchParams.set("date_range", "week");
      upstream.searchParams.set("is_live", "false");
      upstream.searchParams.set("limit", "200");
    }
    upstream.searchParams.set("view", "full");
    const response = await fetch(upstream.toString(), { headers });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) return json({ error: payload?.error?.message || "SharpAPI odds request failed", code: payload?.error?.code, details: payload?.error?.details }, response.status, { "cache-control": "no-store" });

    const rows = Array.isArray(payload.data) ? payload.data : [];
    if (mode === "match-detail") {
      const first = rows[0] || {};
      const groups = new Map();
      for (const row of rows) {
        const marketKey = row.market_type || "moneyline";
        const marketId = marketKey + "-" + (row.period || "full_game");
        if (!groups.has(marketId)) groups.set(marketId, { id: marketId, key: marketKey, name: marketLabel(marketKey), prematch: [], inplay: [] });
        const market = groups.get(marketId);
        const live = row.is_live === true;
        const list = live ? market.inplay : market.prematch;
        const bookKey = row.sportsbook || "book";
        let offer = list.find((x) => x.bookmakerKey === bookKey && x.period === (row.period || "تمام مسابقه"));
        if (!offer) {
          offer = { bookmakerKey: bookKey, bookmaker: bookKey, period: row.period || "تمام مسابقه", live, outcomes: [] };
          list.push(offer);
        }
        const price = Number(row.odds_decimal);
        if (Number.isFinite(price) && price > 1) offer.outcomes.push({ name: row.selection || row.selection_type || "انتخاب", price });
      }
      return json({
        match: first.event_id ? {
          id: first.event_id, homeTeam: first.home_team || "میزبان", awayTeam: first.away_team || "میهمان",
          leagueName: first.league || first.sport || "مسابقه", matchDate: first.event_start_time || null,
          status: first.is_live ? "live" : "upcoming"
        } : null,
        markets: [...groups.values()],
        notice: "ضرایب پیش از مسابقه در پلن رایگان با تأخیر ۶۰ ثانیه ارائه می‌شوند. منبع: SharpAPI."
      });
    }

    const events = new Map();
    for (const row of rows) {
      const id = row.event_id;
      if (!id) continue;
      if (!events.has(id)) events.set(id, {
        id, sport_title: row.league || row.sport || "Sports",
        home_team: row.home_team || "Home", away_team: row.away_team || "Away",
        commence_time: row.event_start_time, status: row.is_live ? "live" : "upcoming", bookmakers: []
      });
      const event = events.get(id);
      const bookKey = row.sportsbook || "book";
      let book = event.bookmakers.find((x) => x.key === bookKey);
      if (!book) { book = { key: bookKey, title: bookKey, markets: [] }; event.bookmakers.push(book); }
      const marketKey = row.market_type === "moneyline_3-way" ? "h2h" : row.market_type;
      let market = book.markets.find((x) => x.key === marketKey);
      if (!market) { market = { key: marketKey, outcomes: [] }; book.markets.push(market); }
      const price = Number(row.odds_decimal);
      if (Number.isFinite(price) && price > 1) market.outcomes.push({ name: row.selection || row.selection_type, price });
    }
    return json({ events: [...events.values()], source: "SharpAPI", updatedAt: payload.updated_at, pagination: payload.pagination });
  } catch (error) {
    return json({ error: error?.message || "ارتباط با SharpAPI برقرار نشد." }, 502, { "cache-control": "no-store" });
  }
}
