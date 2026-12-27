(() => {
  const root = document.getElementById("sectionContent");
  if (!root) return;
  const API = "https://mnhrljqoejijuiuhiwni.supabase.co/functions/v1/football-data";
  const KEY = "sb_publishable_1_lPCnLZJsg6nc3g3i4iMQ_iNEEXXMi";
  const esc = value => String(value ?? "").replace(/[&<>"']/g, ch => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));
  const cacheRead = key => { try { const item = JSON.parse(sessionStorage.getItem(key) || "null"); return item && item.expires > Date.now() ? item.value : null; } catch (_) { return null; } };
  const cacheWrite = (key, value) => { try { sessionStorage.setItem(key, JSON.stringify({value, expires:Date.now()+120000})); } catch (_) {} };
  async function request(mode) {
    const key = "derby-football-data:" + mode;
    const cached = cacheRead(key);
    if (cached) return cached;
    const response = await fetch(API + "?mode=" + encodeURIComponent(mode), {headers:{apikey:KEY}});
    const payload = await response.json();
    if (!response.ok || (payload.errors && Object.keys(payload.errors).length)) {
      const detail = payload.errors?.provider || payload.errors?.function || payload.errors?.config || "پاسخ سرویس معتبر نیست.";
      throw new Error(detail);
    }
    cacheWrite(key, payload);
    return payload;
  }
  function card(item) {
    const season = item.currentSeason?.currentMatchday ? "هفته " + item.currentSeason.currentMatchday : (item.currentSeason?.startDate ? item.currentSeason.startDate.slice(0,4) : "فصل جاری");
    const logo = item.emblem ? '<img src="' + esc(item.emblem) + '" alt="" loading="lazy">' : '<span class="league-card-fallback">🏆</span>';
    return '<a class="league-link-card" href="competition.html?' + (item.provider==="sportscore" ? "provider=sportscore&slug="+encodeURIComponent(item.slug) : "code="+encodeURIComponent(item.code)) + '"><span class="league-card-logo">' + logo + '</span><span class="league-card-copy"><strong>' + esc(item.name) + '</strong><small>' + esc(item.area || "رقابت بین‌المللی") + ' · ' + esc(season) + '</small></span><span class="league-card-arrow" aria-hidden="true">←</span></a>';
  }
  async function load() {
    root.classList.add("league-directory");
    root.innerHTML = '<div class="empty-state"><strong>در حال دریافت فهرست لیگ‌ها…</strong></div>';
    try {
      const payload = await request("competitions");
      const apiItems = (Array.isArray(payload.response) ? payload.response : []).filter(item => item.code);
      // The provider's free tier includes these 12 competitions. Keep them visible
      // even if its catalogue response omits an item temporarily.
      const featured = [
        {code:"PL",name:"Premier League",area:"England"},
        {code:"CL",name:"UEFA Champions League",area:"Europe"},
        {code:"BL1",name:"Bundesliga",area:"Germany"},
        {code:"SA",name:"Serie A",area:"Italy"},
        {code:"PD",name:"La Liga",area:"Spain"},
        {code:"FL1",name:"Ligue 1",area:"France"},
        {code:"DED",name:"Eredivisie",area:"Netherlands"},
        {code:"PPL",name:"Primeira Liga",area:"Portugal"},
        {code:"ELC",name:"Championship",area:"England"},
        {code:"BSA",name:"Campeonato Brasileiro Série A",area:"Brazil"},
        {code:"WC",name:"FIFA World Cup",area:"World"},
        {code:"EC",name:"UEFA European Championship",area:"Europe"}
      ];
      const byCode = new Map(apiItems.map(item => [item.code,item]));
      byCode.set("SPORTSCORE_IRAN",{provider:"sportscore",slug:"iran-pro-league",name:"Iran Pro League",area:"ایران",emblem:"https://img.thesports.com/football/competition/613992f25f20f204d13e4b690e25d840.png"});
      for (const item of featured) if (!byCode.has(item.code)) byCode.set(item.code,item);
      const items = [...byCode.values()];
      if (!items.length) throw new Error("در حال حاضر رقابتی از سرویس دریافت نشد.");
      items.sort((a,b) => (a.area || "").localeCompare(b.area || "") || (a.name || "").localeCompare(b.name || ""));
      root.innerHTML = '<div class="league-directory-tools"><label for="leagueSearch">جست‌وجوی لیگ یا کشور</label><input id="leagueSearch" type="search" placeholder="مثلاً Premier League یا England" autocomplete="off"><span id="leagueCount"></span></div><div class="league-directory-grid" id="leagueGrid"></div>';
      const input = document.getElementById("leagueSearch");
      const grid = document.getElementById("leagueGrid");
      const count = document.getElementById("leagueCount");
      const draw = () => {
        const q = input.value.trim().toLocaleLowerCase();
        const filtered = items.filter(item => (item.name + " " + (item.area || "") + " " + item.code).toLocaleLowerCase().includes(q));
        grid.innerHTML = filtered.length ? filtered.map(card).join("") : '<div class="empty-state"><strong>لیگی با این عبارت پیدا نشد.</strong></div>';
        count.textContent = filtered.length + " رقابت";
      };
      input.addEventListener("input", draw);
      draw();
    } catch (error) {
      root.innerHTML = '<div class="empty-state"><strong>دریافت لیگ‌ها ممکن نشد.</strong><p>' + esc(error.message) + '</p><button class="primary-button" id="retryLeagues" type="button">تلاش دوباره</button></div>';
      document.getElementById("retryLeagues")?.addEventListener("click", load);
    }
  }
  load();
})();