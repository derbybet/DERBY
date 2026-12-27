(() => {
  const root = document.getElementById("leaguePageContent");
  if (!root) return;
  const params = new URLSearchParams(location.search);
  const code = (params.get("code") || "PL").toUpperCase();
  const season = params.get("season") || "";
  const API = "https://mnhrljqoejijuiuhiwni.supabase.co/functions/v1/football-data";
  const KEY = "sb_publishable_1_lPCnLZJsg6nc3g3i4iMQ_iNEEXXMi";
  const esc = value => String(value ?? "").replace(/[&<>"']/g, ch => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));
  const cacheRead = key => { try { const item = JSON.parse(sessionStorage.getItem(key) || "null"); return item && item.expires > Date.now() ? item.value : null; } catch (_) { return null; } };
  const cacheWrite = (key, value) => { try { sessionStorage.setItem(key, JSON.stringify({value, expires:Date.now()+(key.includes("standings")?600000:key.includes(":competition:")?3600000:120000)})); } catch (_) {} };
  async function request(mode) {
    const key = "derby-league:v2:" + code + ":" + season + ":" + mode;
    const cached = cacheRead(key);
    if (cached) return cached;
    const query = new URLSearchParams({mode,code});
    if (season) query.set("season",season);
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 60000);
    let response;
    try {
      response = await fetch(API + "?" + query.toString(), {headers:{apikey:KEY},signal:controller.signal});
    } catch (error) {
      if (error?.name === "AbortError") throw new Error("زمان دریافت اطلاعات لیگ تمام شد. لطفاً دوباره تلاش کن.");
      throw new Error("ارتباط با سرویس اطلاعات لیگ برقرار نشد.");
    } finally {
      clearTimeout(timeout);
    }
    const payload = await response.json();
    if (!response.ok || (payload.errors && Object.keys(payload.errors).length)) {
      const detail = payload.errors?.provider || payload.errors?.function || payload.errors?.config || "خطا در دریافت اطلاعات.";
      throw new Error(detail);
    }
    cacheWrite(key,payload);
    return payload;
  }
  const dateFa = value => value ? new Date(value).toLocaleDateString("fa-IR",{day:"numeric",month:"short",year:"numeric"}) : "—";
  const teamName = team => window.DERBY_TEAM_NAMES?.toPersian(team?.shortName || team?.name || "—") || team?.shortName || team?.name || "—";
  const leagueTitleFa = {"PL":"لیگ برتر انگلیس","PD":"لالیگا اسپانیا","BL1":"بوندسلیگا آلمان","SA":"سری آ ایتالیا","FL1":"لیگ یک فرانسه","CL":"لیگ قهرمانان اروپا","EL":"لیگ اروپا","ECL":"لیگ کنفرانس اروپا","EC":"جام ملت‌های اروپا","WC":"جام جهانی"};
  const countryTitleFa = {"England":"انگلیس","Spain":"اسپانیا","Germany":"آلمان","Italy":"ایتالیا","France":"فرانسه","Brazil":"برزیل","Portugal":"پرتغال","Netherlands":"هلند","Europe":"اروپا","World":"جهان","Iran":"ایران"};

  async function loadGoalApi() {
    const leagueId = params.get("league_id") || "";
    if (leagueId !== "cmr77dwp200mrrx06bg1xzttm") {
      root.innerHTML = '<div class="empty-state">شناسه لیگ معتبر نیست.</div>';
      return;
    }
    root.innerHTML = '<div class="empty-state"><strong>در حال دریافت جدول لیگ برتر ایران…</strong></div>';
    try {
      const cacheKey = "derby-goalapi-iran-standings:v3";
      let payload = cacheRead(cacheKey);
      if (!payload) {
        const response = await fetch(API + "?provider=goalapi&mode=standings&league_id=" + encodeURIComponent(leagueId), {
          headers: { apikey: KEY },
          signal: AbortSignal.timeout(15000)
        });
        payload = await response.json();
        if (!response.ok || (payload.errors && Object.keys(payload.errors).length)) {
          const detail = payload.errors?.provider || payload.errors?.config || payload.errors?.function || "دریافت جدول ناموفق بود.";
          throw new Error(detail);
        }
        cacheWrite(cacheKey, payload);
      }
      const table = renderStandings(payload);
      root.innerHTML =
        '<section class="league-hero"><span class="league-hero-fallback">🏆</span><div class="league-hero-copy"><span class="eyebrow">DERBY · LEAGUE CENTER</span><h1>لیگ برتر خلیج فارس</h1><p>ایران · جدول رده‌بندی فصل جاری</p></div></section>' +
        '<section class="league-data-panel"><div class="league-panel-heading"><h2>جدول رده‌بندی</h2></div><div class="league-panel-body">' +
        (table || '<p class="league-empty-note">جدول فعلاً از سرویس دریافت نشد.</p>') +
        '</div></section><p class="match-data-note">منبع اطلاعات: <a href="https://goal-api.com/" target="_blank" rel="noopener">GOAL API</a></p>';
      bindFullTableButtons(root);
    } catch (error) {
      root.innerHTML = '<div class="empty-state"><strong>دریافت جدول لیگ ایران ناموفق بود.</strong><p>' + esc(error?.message || "خطای ارتباط با سرویس") + '</p><button class="primary-button" id="retryGoalApi" type="button">تلاش دوباره</button></div>';
      document.getElementById("retryGoalApi")?.addEventListener("click", loadGoalApi);
    }
  }
  if (params.get("provider") === "goalapi") { loadGoalApi(); return; }

  function renderForm(value) {
    const forms = String(value || "").split(/[,s]+/).filter(Boolean).slice(0,5);
    if (!forms.length) return '<span class="league-form-empty">—</span>';
    return '<span class="league-form">' + forms.map(item => {
      const result = item.toUpperCase();
      const label = result === "W" ? "ب" : result === "D" ? "م" : result === "L" ? "ش" : result;
      const cls = result === "W" ? "win" : result === "D" ? "draw" : result === "L" ? "loss" : "other";
      return '<i class="' + cls + '" title="' + (result==="W"?"برد":result==="D"?"مساوی":result==="L"?"باخت":esc(result)) + '">' + label + '</i>';
    }).join("") + '</span>';
  }
  function renderStandings(payload) {
    const allTables = Array.isArray(payload?.response) ? payload.response : [];
    const isFlatRows = allTables.length > 0 && allTables.some(item =>
      item && (item.team || item.teamName) && !Array.isArray(item.table)
    );
    const normalizedTables = isFlatRows ? [{ type: "TOTAL", table: allTables }] : allTables;
    const overall = normalizedTables.filter(group => String(group.type || "").toUpperCase() === "TOTAL");
    const tables = overall.length ? overall : normalizedTables.filter(group => !["HOME","AWAY"].includes(String(group.type || "").toUpperCase()));
    if (!tables.length) return '<div class="league-empty-note">جدول رده‌بندی برای این رقابت یا فصل در دسترس نیست.</div>';
    return tables.map((group,index) => {
      const rows = Array.isArray(group.table) ? [...group.table] : [];
      rows.sort((x,y) => Number(x.position || 999) - Number(y.position || 999));
      const heading = group.group ? '<h3 class="league-subheading">' + esc(group.group) + '</h3>' : (tables.length > 1 ? '<h3 class="league-subheading">' + esc(group.type || ("جدول " + (index+1))) + '</h3>' : '');
      const compactRows = rows.map(row => {
        const pos = Number(row.position || 0);
        const rowClass = pos === 1 ? "league-rank-first" : pos > 0 && pos <= 4 ? "league-rank-top" : "";
        return '<tr class="' + rowClass + '"><td><span class="league-rank">' + esc(row.position ?? "—") + '</span></td><td><span class="league-team-cell">' + (row.team?.crest ? '<img src="' + esc(row.team.crest) + '" alt="" loading="lazy">' : '') + '<strong>' + esc(teamName(row.team || {name:row.teamName})) + '</strong></span></td><td>' + esc(row.playedGames ?? "—") + '</td><td>' + esc(row.goalDifference ?? "—") + '</td><td><strong class="league-points">' + esc(row.points ?? "—") + '</strong></td></tr>';
      }).join("");
      const fullRows = rows.map(row => {
        const pos = Number(row.position || 0);
        const rowClass = pos === 1 ? "league-rank-first" : pos > 0 && pos <= 4 ? "league-rank-top" : "";
        return '<tr class="' + rowClass + '"><td><span class="league-rank">' + esc(row.position ?? "—") + '</span></td><td><span class="league-team-cell">' + (row.team?.crest ? '<img src="' + esc(row.team.crest) + '" alt="" loading="lazy">' : '') + '<strong>' + esc(teamName(row.team || {name:row.teamName})) + '</strong></span></td><td>' + esc(row.playedGames ?? "—") + '</td><td>' + esc(row.won ?? "—") + '</td><td>' + esc(row.draw ?? "—") + '</td><td>' + esc(row.lost ?? "—") + '</td><td>' + esc(row.goalsFor ?? "—") + '</td><td>' + esc(row.goalsAgainst ?? "—") + '</td><td>' + esc(row.goalDifference ?? "—") + '</td><td><strong class="league-points">' + esc(row.points ?? "—") + '</strong></td><td>' + renderForm(row.form) + '</td></tr>';
      }).join("");
      return heading +
        '<div class="league-table-wrap league-compact-wrap"><table class="league-standings league-standings-compact"><thead><tr><th>رتبه</th><th>تیم</th><th>بازی</th><th>تفاضل</th><th>امتیاز</th></tr></thead><tbody>' + (compactRows || '<tr><td colspan="5">اطلاعات جدول موجود نیست.</td></tr>') + '</tbody></table></div>' +
        '<button class="league-full-toggle" type="button" aria-expanded="false">نمایش جدول کامل <span>＋</span></button>' +
        '<div class="league-full-table" hidden><div class="league-table-wrap"><table class="league-standings"><thead><tr><th>رتبه</th><th>تیم</th><th>بازی</th><th>برد</th><th>مساوی</th><th>باخت</th><th>گل زده</th><th>گل خورده</th><th>تفاضل</th><th>امتیاز</th><th>فرم</th></tr></thead><tbody>' + (fullRows || '<tr><td colspan="11">اطلاعات جدول موجود نیست.</td></tr>') + '</tbody></table></div></div>';
    }).join("");
  }
  function bindFullTableButtons(scope) {
    scope.querySelectorAll(".league-full-toggle").forEach(button => {
      button.addEventListener("click", () => {
        const full = button.nextElementSibling;
        const expanded = button.getAttribute("aria-expanded") === "true";
        button.setAttribute("aria-expanded", String(!expanded));
        full.hidden = expanded;
        button.innerHTML = expanded ? 'نمایش جدول کامل <span>＋</span>' : 'بستن جدول کامل <span>－</span>';
      });
    });
  }
  const statusFa = status => ({FINISHED:"پایان‌یافته",FT:"پایان‌یافته",IN_PLAY:"در جریان",LIVE:"زنده",PAUSED:"بین دو نیمه",HT:"بین دو نیمه",SCHEDULED:"برگزارنشده",NS:"برگزارنشده",TIMED:"زمان‌بندی‌شده",POSTPONED:"به تعویق افتاده",PST:"به تعویق افتاده",CANCELLED:"لغوشده",CANC:"لغوشده",SUSPENDED:"معلق",SUSP:"معلق",AWARDED:"رأی انضباطی"}[status] || status || "—");
  function renderMatches(payload) {
    const matches = Array.isArray(payload?.response) ? [...payload.response] : [];
    if (!matches.length) return '<div class="league-empty-note">مسابقه‌ای برای نمایش در این فصل پیدا نشد.</div>';
    const now = Date.now();
    matches.sort((a,b) => Math.abs(new Date(a.fixture?.date || 0).getTime()-now) - Math.abs(new Date(b.fixture?.date || 0).getTime()-now));
    const visible = matches.slice(0,60).sort((a,b) => new Date(a.fixture?.date || 0) - new Date(b.fixture?.date || 0));
    return '<div class="league-matches-list">' + visible.map(match => {
      const fixture = match.fixture || {}, status = fixture.status || {}, home = match.teams?.home || {}, away = match.teams?.away || {};
      const played = ["FT","AET","PEN"].includes(status.short) || status.long === "FINISHED";
      const hasScore = match.goals?.home !== null && match.goals?.home !== undefined;
      const kickoff = fixture.date ? new Date(fixture.date) : null;
      const dateLabel = kickoff && !Number.isNaN(kickoff.getTime())
        ? (kickoff.toLocaleDateString("fa-IR",{year:"numeric",month:"long",day:"numeric",timeZone:"Asia/Tehran"}) + "، " + kickoff.toLocaleDateString("fa-IR",{weekday:"long",timeZone:"Asia/Tehran"}))
        : "زمان مسابقه نامشخص";
      const centerValue = hasScore
        ? '<strong class="league-match-score">' + esc(match.goals.home) + ' - ' + esc(match.goals.away) + '</strong>'
        : '<strong class="league-match-time" style="color:#e0b84f !important;-webkit-text-fill-color:#e0b84f !important;font-weight:900">' + esc(kickoff ? kickoff.toLocaleTimeString("fa-IR",{hour:"2-digit",minute:"2-digit",timeZone:"Asia/Tehran"}) : "—") + '</strong>';
      return '<article class="league-match-row"><span class="league-match-team home">' + (home.logo ? '<img src="' + esc(home.logo) + '" alt="" loading="lazy">' : '') + '<strong>' + esc(teamName(home)) + '</strong></span><span class="league-match-center"><time class="league-match-date" style="color:#e0b84f !important;-webkit-text-fill-color:#e0b84f !important;font-weight:900">' + esc(dateLabel) + '</time>' + centerValue + '</span><span class="league-match-team away">' + (away.logo ? '<img src="' + esc(away.logo) + '" alt="" loading="lazy">' : '') + '<strong>' + esc(teamName(away)) + '</strong></span><small class="league-match-status">' + (played ? 'تمام' : esc(statusFa(status.long))) + '</small></article>';
    }).join("") + '</div>';
  }
  function renderScorers(payload) {
    const scorers = Array.isArray(payload?.response) ? payload.response : [];
    if (!scorers.length) return '<div class="league-empty-note">آمار گلزنان برای این فصل در دسترس نیست.</div>';
    return '<div class="league-table-wrap"><table class="league-scorers"><thead><tr><th>#</th><th>بازیکن</th><th>تیم</th><th>گل</th><th>پاس گل</th></tr></thead><tbody>' +
      scorers.slice(0,20).map(item => '<tr><td>' + esc(item.rank) + '</td><td><strong>' + esc(item.player?.name || "—") + '</strong></td><td>' + esc(teamName(item.team)) + '</td><td><strong>' + esc(item.goals) + '</strong></td><td>' + esc(item.assists ?? "—") + '</td></tr>').join("") +
      '</tbody></table></div>';
  }
  function panel(title,content,id) { return '<section class="league-data-panel" id="' + id + '"><div class="league-panel-heading"><h2>' + title + '</h2></div><div class="league-panel-body">' + content + '</div></section>'; }
  async function load() {
    if (!/^[A-Z0-9]{2,8}$/.test(code)) { root.innerHTML = '<div class="empty-state"><strong>کد لیگ معتبر نیست.</strong></div>'; return; }
    root.innerHTML = '<div class="empty-state"><strong>در حال دریافت اطلاعات لیگ…</strong></div>';
    let competition;
    try {
      const payload = await request("competition");
      competition = payload.response || {};
    } catch (error) {
      root.innerHTML = '<div class="empty-state"><strong>اطلاعات لیگ دریافت نشد.</strong><p>' + esc(error?.message || "خطای ارتباط با سرویس") + '</p><button class="primary-button" id="retryLeague" type="button">تلاش دوباره</button></div>';
      document.getElementById("retryLeague")?.addEventListener("click",load);
      return;
    }
    const currentSeason = competition.currentSeason || {};
    const selectedSeason = season || String(currentSeason.startDate || "").slice(0,4);
    const seasonOptions = (competition.seasons || []).map(item => '<option value="' + esc(String(item.startDate || "").slice(0,4)) + '"' + (String(item.startDate || "").slice(0,4) === selectedSeason ? " selected" : "") + '>' + esc(String(item.startDate || "").slice(0,4)) + (item.endDate ? " / " + esc(String(item.endDate).slice(0,4)) : "") + '</option>').join("");
    const crest = competition.emblem ? '<img class="league-hero-emblem" src="' + esc(competition.emblem) + '" alt="" loading="lazy">' : '<span class="league-hero-fallback">🏆</span>';
    root.innerHTML =
      '<section class="league-hero">' + crest + '<div class="league-hero-copy"><span class="eyebrow">مرکز لیگ دربی</span><h1>' + esc(leagueTitleFa[code] || competition.name || code) + '</h1><p>' + esc(countryTitleFa[competition.area?.name] || competition.area?.name || "") + ' · ' + esc(selectedSeason || "فصل جاری") + '</p></div><label class="league-season-select">انتخاب فصل<select id="leagueSeason">' + (seasonOptions || '<option value="' + esc(selectedSeason) + '">' + esc(selectedSeason || "فصل جاری") + '</option>') + '</select></label></section>' +
      '<nav class="league-section-nav league-tabs" role="tablist"><button class="active" type="button" data-league-tab="leagueStandings">جدول</button><button type="button" data-league-tab="leagueMatches">مسابقات</button><button type="button" data-league-tab="leagueScorers">گلزنان</button></nav>' +
      panel("جدول رده‌بندی",'<div class="league-empty-note">در حال دریافت جدول…</div>',"leagueStandings") +
      panel("مسابقات و نتایج",'<div class="league-empty-note" hidden>برای مشاهده مسابقات، تب مسابقات را انتخاب کن.</div>',"leagueMatches") +
      panel("بهترین گلزنان",'<div class="league-empty-note" hidden>برای مشاهده گلزنان، تب گلزنان را انتخاب کن.</div>',"leagueScorers");
    document.getElementById("leagueSeason")?.addEventListener("change",event => {
      const next = new URL(location.href);
      if (event.target.value) next.searchParams.set("season",event.target.value); else next.searchParams.delete("season");
      location.href = next.toString();
    });
    const sections = [
      {mode:"standings",id:"leagueStandings",render:renderStandings,label:"جدول"},
      {mode:"competition-matches",id:"leagueMatches",render:renderMatches,label:"مسابقات"},
      {mode:"scorers",id:"leagueScorers",render:renderScorers,label:"گلزنان"}
    ];
    const loaded = new Set();
    async function showSection(id) {
      sections.forEach(section => {
        const panelElement = document.getElementById(section.id);
        if (panelElement) panelElement.hidden = section.id !== id;
      });
      document.querySelectorAll("[data-league-tab]").forEach(button => {
        const active = button.dataset.leagueTab === id;
        button.classList.toggle("active", active);
        button.setAttribute("aria-selected", String(active));
      });
      const section = sections.find(item => item.id === id);
      if (!section || loaded.has(id)) return;
      const body = document.querySelector("#" + id + " .league-panel-body");
      if (!body) return;
      body.innerHTML = '<div class="league-empty-note">در حال دریافت ' + esc(section.label) + '…</div>';
      try {
        const payload = await request(section.mode);
        body.innerHTML = section.render(payload);
        if (id === "leagueStandings") bindFullTableButtons(body);
        loaded.add(id);
      } catch (error) {
        body.innerHTML = '<div class="league-empty-note">' + esc(section.label + ": " + (error?.message || "دریافت اطلاعات ناموفق بود.")) + '</div><button class="primary-button league-retry-section" type="button">تلاش دوباره</button>';
        body.querySelector("button")?.addEventListener("click", () => {
          loaded.delete(id);
          showSection(id);
        });
      }
    }
    document.querySelectorAll("[data-league-tab]").forEach(button => {
      button.addEventListener("click", () => showSection(button.dataset.leagueTab));
    });
    showSection("leagueStandings");
  }
  load();
})();