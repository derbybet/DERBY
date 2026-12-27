(() => {
  const root = document.getElementById("sectionContent");
  if (!root) return;
  const API = "https://mnhrljqoejijuiuhiwni.supabase.co/functions/v1/football-data";
  const KEY = "sb_publishable_1_lPCnLZJsg6nc3g3i4iMQ_iNEEXXMi";
  const esc = value => String(value ?? "").replace(/[&<>"']/g, ch => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));
  const cacheRead = key => { try { const item = JSON.parse(sessionStorage.getItem(key) || "null"); return item && item.expires > Date.now() ? item.value : null; } catch (_) { return null; } };
  const cacheWrite = (key, value) => { try { sessionStorage.setItem(key, JSON.stringify({value, expires:Date.now()+120000})); } catch (_) {} };
  async function request(mode) {
    const key = "derby-football-data:v2:" + mode;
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
  const countryFa = {"Iran":"ایران","England":"انگلیس","Spain":"اسپانیا","Germany":"آلمان","Italy":"ایتالیا","France":"فرانسه","Europe":"اروپا","Brazil":"برزیل","Portugal":"پرتغال","Netherlands":"هلند","Turkey":"ترکیه","Saudi Arabia":"عربستان","Belgium":"بلژیک","Scotland":"اسکاتلند","World":"جهان"};
  const leagueFa = {"PL":"لیگ برتر انگلیس","PD":"لالیگا اسپانیا","BL1":"بوندسلیگا آلمان","SA":"سری آ ایتالیا","FL1":"لیگ یک فرانسه","CL":"لیگ قهرمانان اروپا","EL":"لیگ اروپا","ECL":"لیگ کنفرانس اروپا","EC":"جام ملت‌های اروپا","WC":"جام جهانی"};
  const nameFa = name => {
    const raw = String(name || "");
    const exact = {"Premier League":"لیگ برتر","La Liga":"لالیگا","Bundesliga":"بوندسلیگا","Serie A":"سری آ","Ligue 1":"لیگ یک","Championship":"چمپیونشیپ","UEFA Champions League":"لیگ قهرمانان اروپا","UEFA Europa League":"لیگ اروپا","UEFA Conference League":"لیگ کنفرانس اروپا","FIFA World Cup":"جام جهانی","European Championship":"جام ملت‌های اروپا","Persian Gulf Pro League":"لیگ برتر خلیج فارس"};
    return exact[raw] || raw.replace(/Premier League/g,"لیگ برتر").replace(/Championship/g,"چمپیونشیپ").replace(/League/g,"لیگ").replace(/Cup/g,"جام").replace(/Women/g,"زنان");
  };
  function card(item) {
    const season = item.currentSeason?.currentMatchday ? "هفته " + item.currentSeason.currentMatchday : (item.currentSeason?.startDate ? item.currentSeason.startDate.slice(0,4) : "فصل جاری");
    const logo = item.emblem ? '<img src="' + esc(item.emblem) + '" alt="" loading="lazy">' : '<span class="league-card-fallback">🏆</span>';
    const title = leagueFa[item.code] || nameFa(item.name);
    const country = countryFa[item.area] || item.area || "رقابت بین‌المللی";
    return '<a class="league-link-card" href="competition.html?' + (item.provider==="goalapi" ? "provider=goalapi&league_id="+encodeURIComponent(item.league_id) : "code="+encodeURIComponent(item.code)) + '"><span class="league-card-logo">' + logo + '</span><span class="league-card-copy"><strong>' + esc(title) + '</strong><small>' + esc(country) + ' · ' + esc(season) + '</small></span><span class="league-card-arrow" aria-hidden="true">←</span></a>';
  }
  async function load() {
    root.classList.add("league-directory");
    root.innerHTML = '<div class="empty-state"><strong>در حال دریافت فهرست لیگ‌ها…</strong></div>';
    try {
      const payload = await request("competitions");
      const apiItems = (Array.isArray(payload.response) ? payload.response : []).filter(item => item.code);
      // Only show competitions actually returned by Football-Data.
      // Keep Iran as a separate GOAL API competition because it is not in Football-Data's catalogue.
      const byCode = new Map(apiItems.map(item => [item.code,item]));
      byCode.set("GOALAPI_IRAN",{provider:"goalapi",league_id:"cmr77dwp200mrrx06bg1xzttm",name:"لیگ برتر خلیج فارس",area:"ایران",emblem:"https://img.thesports.com/football/competition/613992f25f20f204d13e4b690e25d840.png"});
      const items = [...byCode.values()];
      if (!items.length) throw new Error("در حال حاضر رقابتی از سرویس دریافت نشد.");
      const priority = {"GOALAPI_IRAN":0,"PL":1,"PD":2,"BL1":3,"SA":4,"FL1":5};
      items.sort((a,b) => {
        const ap = priority[a.code] ?? 100, bp = priority[b.code] ?? 100;
        if (ap !== bp) return ap - bp;
        return (countryFa[a.area] || a.area || "").localeCompare(countryFa[b.area] || b.area || "", "fa") || nameFa(a.name).localeCompare(nameFa(b.name), "fa");
      });
      root.innerHTML = '<div class="league-directory-tools"><label for="leagueSearch">جست‌وجوی لیگ یا کشور</label><input id="leagueSearch" type="search" placeholder="مثلاً لیگ برتر انگلیس یا ایران" autocomplete="off"><span id="leagueCount"></span></div><div class="league-directory-grid" id="leagueGrid"></div>';
      const input = document.getElementById("leagueSearch");
      const grid = document.getElementById("leagueGrid");
      const count = document.getElementById("leagueCount");
      const draw = () => {
        const q = input.value.trim().toLocaleLowerCase();
        const filtered = items.filter(item => (item.name + " " + nameFa(item.name) + " " + (item.area || "") + " " + (countryFa[item.area] || "") + " " + item.code).toLocaleLowerCase().includes(q));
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