(() => {
  "use strict";
  const host = document.getElementById("sectionContent");
  if (!host || !window.supabase?.createClient) {
    if (host) host.innerHTML = '<div class="empty-state"><strong>سرویس ورود بارگذاری نشد.</strong><p>صفحه را تازه‌سازی کنید.</p></div>';
    return;
  }
  const client = window.supabase.createClient(
    "https://mnhrljqoejijuiuhiwni.supabase.co",
    "sb_publishable_1_lPCnLZJsg6nc3g3i4iMQ_iNEEXXMi",
    { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } }
  );
  const redirectUrl = "https://derbybet.pages.dev/profile.html";
  const esc = value => String(value ?? "").replace(/[&<>"']/g, ch => ({
    "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;"
  }[ch]));
  let mode = "login";
  let busy = false;

  // Persian (Jalali) date helpers. Store dates as ISO Gregorian in Supabase.
  const persianDateFormatter = new Intl.DateTimeFormat("en-u-ca-persian-nu-latn", {
    year: "numeric", month: "numeric", day: "numeric", timeZone: "UTC"
  });
  function jalaliPartsFromGregorian(isoDate) {
    if (!isoDate) return "";
    const date = new Date(isoDate + "T00:00:00Z");
    if (Number.isNaN(date.getTime())) return "";
    const parts = Object.fromEntries(persianDateFormatter.formatToParts(date).map(p => [p.type, p.value]));
    return String(parts.year).padStart(4, "0") + "/" +
      String(parts.month).padStart(2, "0") + "/" + String(parts.day).padStart(2, "0");
  }
  function findJalaliNewYear(jalaliYear) {
    const guess = Date.UTC(jalaliYear + 621, 2, 19);
    for (let offset = 0; offset <= 4; offset++) {
      const candidate = new Date(guess + offset * 86400000);
      const parts = Object.fromEntries(persianDateFormatter.formatToParts(candidate).map(p => [p.type, p.value]));
      if (Number(parts.year) === jalaliYear && Number(parts.month) === 1 && Number(parts.day) === 1) return candidate;
    }
    return null;
  }
  function jalaliToIso(value) {
    const normalized = String(value || "")
      .replace(/[۰-۹]/g, d => "۰۱۲۳۴۵۶۷۸۹".indexOf(d))
      .replace(/[٠-٩]/g, d => "٠١٢٣٤٥٦٧٨٩".indexOf(d))
      .replace(/-/g, "/").trim();
    const match = normalized.match(/^(\d{4})\/(\d{1,2})\/(\d{1,2})$/);
    if (!match) return null;
    const jy = Number(match[1]), jm = Number(match[2]), jd = Number(match[3]);
    if (jy < 1200 || jy > 1600 || jm < 1 || jm > 12 || jd < 1) return null;
    const start = findJalaliNewYear(jy);
    const next = findJalaliNewYear(jy + 1);
    if (!start || !next) return null;
    const yearLength = Math.round((next.getTime() - start.getTime()) / 86400000);
    const monthLength = jm <= 6 ? 31 : jm <= 11 ? 30 : yearLength - 336;
    if (jd > monthLength) return null;
    const daysBeforeMonth = jm <= 6 ? (jm - 1) * 31 : 186 + (jm - 7) * 30;
    return new Date(start.getTime() + (daysBeforeMonth + jd - 1) * 86400000).toISOString().slice(0, 10);
  }

  function message(text, type = "info") {
    const node = host.querySelector("[data-auth-message]");
    if (node) { node.textContent = text; node.dataset.type = type; node.hidden = !text; }
  }
  function shell(content) {
    host.innerHTML = '<section class="auth-card" dir="rtl">' + content + '</section>';
  }
  function renderForm() {
    const isSignup = mode === "signup";
    const isForgot = mode === "forgot";
    const title = isSignup ? "ساخت حساب کاربری" : isForgot ? "بازیابی رمز عبور" : "ورود به حساب کاربری";
    shell(
      (!isForgot ? '<div class="auth-mode-tabs" role="tablist" aria-label="انتخاب ورود یا ثبت‌نام"><button type="button" class="auth-mode-tab ' + (!isSignup ? 'is-active' : '') + '" data-mode="login" role="tab" aria-selected="' + (!isSignup) + '">ورود</button><button type="button" class="auth-mode-tab ' + (isSignup ? 'is-active' : '') + '" data-mode="signup" role="tab" aria-selected="' + isSignup + '">ثبت‌نام</button></div>' : '') +
      '<div class="auth-card-heading"><span class="auth-symbol">♙</span><p class="eyebrow">DERBY ACCOUNT</p><h2>' + title + '</h2><p>' +
      (isSignup ? "برای ساخت حساب، اطلاعات زیر را وارد کنید." : isForgot ? "لینک بازیابی به ایمیل شما ارسال می‌شود." : "برای ادامه، وارد حساب خود شوید.") +
      '</p></div>' +
      '<form id="authForm" class="auth-form" novalidate>' +
      (isSignup ? '<div class="profile-form-row"><label>نام<input name="firstName" type="text" autocomplete="given-name" maxlength="60" placeholder="نام" required></label><label>نام خانوادگی<input name="lastName" type="text" autocomplete="family-name" maxlength="60" placeholder="نام خانوادگی" required></label></div><label>تاریخ تولد (میلادی)<input name="birthDate" type="date" autocomplete="bday" required></label><label>شماره موبایل<input name="phone" type="tel" inputmode="tel" autocomplete="tel" maxlength="20" placeholder="مثلاً ۰۹۱۲۱۲۳۴۵۶۷" required></label><label>واحد پول<select name="currencyPreference"><option value="IRR" selected>🇮🇷 ریال</option><option value="USD">🇺🇸 دلار</option><option value="EUR">🇪🇺 یورو</option></select></label>' : '') +
      '<label>ایمیل<input name="email" type="email" autocomplete="email" placeholder="name@example.com" required></label>' +
      (!isForgot ? '<label>رمز عبور<input name="password" type="password" autocomplete="' + (isSignup ? 'new-password' : 'current-password') + '" minlength="8" placeholder="حداقل ۸ کاراکتر" required></label>' : '') +
      (isSignup ? '<label>تکرار رمز عبور<input name="confirmPassword" type="password" autocomplete="new-password" minlength="8" placeholder="رمز عبور را دوباره وارد کنید" required></label>' : '') +
      '<button class="auth-submit" type="submit">' + (isSignup ? "ثبت‌نام" : isForgot ? "ارسال لینک بازیابی" : "ورود") + '</button>' +
      '</form><p class="auth-message" data-auth-message hidden role="status"></p>' +
      '<div class="auth-links">' +
      (isForgot ? '<button type="button" data-mode="login">بازگشت به ورود</button>' :
        (!isSignup ? '<button type="button" data-mode="forgot">فراموشی رمز عبور؟</button>' : '')) +
      '</div>'
    );
    host.querySelectorAll("[data-mode]").forEach(button => button.addEventListener("click", () => {
      mode = button.dataset.mode; renderForm();
    }));
    host.querySelector("#authForm").addEventListener("submit", submitForm);
  }
  async function submitForm(event) {
    event.preventDefault();
    if (busy) return;
    const form = event.currentTarget;
    const values = new FormData(form);
    const email = String(values.get("email") || "").trim().toLowerCase();
    const password = String(values.get("password") || "");
    const firstName = String(values.get("firstName") || "").trim();
    const lastName = String(values.get("lastName") || "").trim();
    const birthDateInput = String(values.get("birthDate") || "").trim();
    const birthDate = birthDateInput || null;
    const phone = String(values.get("phone") || "").replace(/[۰-۹]/g, d => "۰۱۲۳۴۵۶۷۸۹".indexOf(d)).replace(/[٠-٩]/g, d => "٠١٢٣٤٥٦٧٨٩".indexOf(d)).replace(/[\s()\-]/g, "");
    const currencyPreference = ["IRR","USD","EUR"].includes(String(values.get("currencyPreference") || "")) ? String(values.get("currencyPreference")) : "IRR";
    const submit = form.querySelector("button[type=submit]");
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return message("ایمیل معتبر وارد کنید.", "error");
    if (mode === "signup" && (!firstName || !lastName)) return message("نام و نام خانوادگی را کامل وارد کنید.", "error");
    if (mode === "signup" && !birthDate) return message("تاریخ تولد میلادی را انتخاب کنید.", "error");
    if (mode === "signup" && birthDate > new Date().toISOString().slice(0, 10)) return message("تاریخ تولد نمی‌تواند در آینده باشد.", "error");
    if (mode === "signup" && !/^\+?\d{10,15}$/.test(phone)) return message("شماره موبایل معتبر با ۱۰ تا ۱۵ رقم وارد کنید.", "error");
    if (mode !== "forgot" && password.length < 8) return message("رمز عبور باید حداقل ۸ کاراکتر باشد.", "error");
    if (mode === "signup" && password !== values.get("confirmPassword")) return message("تکرار رمز عبور با رمز اصلی یکسان نیست.", "error");
    busy = true; submit.disabled = true; submit.textContent = "لطفاً صبر کنید…"; message("");
    try {
      if (mode === "signup") {
        const { data, error } = await client.auth.signUp({
          email, password,
          options: { data: { full_name: [firstName, lastName].filter(Boolean).join(" "), first_name: firstName, last_name: lastName, birth_date: birthDate, phone, currency_preference: currencyPreference }, emailRedirectTo: redirectUrl }
        });
        if (error) throw error;
        if (data.session) await renderAccount(data.session);
        else message("ثبت‌نام انجام شد. ایمیل خود را باز کنید و لینک تأیید را بزنید؛ سپس دوباره وارد شوید.", "success");
      } else if (mode === "forgot") {
        const { error } = await client.auth.resetPasswordForEmail(email, { redirectTo: redirectUrl });
        if (error) throw error;
        message("اگر این ایمیل در سامانه ثبت شده باشد، لینک بازیابی برای آن ارسال می‌شود.", "success");
      } else {
        const { data, error } = await client.auth.signInWithPassword({ email, password });
        if (error) throw error;
        await renderAccount(data.session);
      }
    } catch (error) {
      const raw = String(error?.message || "");
      let friendly = raw || "عملیات ناموفق بود. دوباره تلاش کنید.";
      if (error?.code === "23505" || /profiles_phone_unique_digits_idx|duplicate key/i.test(raw)) friendly = "این شماره موبایل قبلاً برای یک حساب ثبت شده است؛ با همان حساب وارد شوید.";
      else if (/invalid login credentials/i.test(raw)) friendly = "ایمیل یا رمز عبور صحیح نیست.";
      else if (/email not confirmed/i.test(raw)) friendly = "ابتدا ایمیل خود را تأیید کنید و سپس وارد شوید.";
      else if (/user already registered/i.test(raw)) friendly = "این ایمیل قبلاً ثبت‌نام کرده است؛ از بخش ورود استفاده کنید.";
      else if (/password should be at least/i.test(raw)) friendly = "رمز عبور باید حداقل ۸ کاراکتر باشد.";
      message(friendly, "error");
    } finally {
      busy = false;
      const button = host.querySelector("#authForm button[type=submit]");
      if (button) { button.disabled = false; button.textContent = mode === "signup" ? "ثبت‌نام" : mode === "forgot" ? "ارسال لینک بازیابی" : "ورود"; }
    }
  }

  async function loadPredictionPoints(userId) {
    const summary = host.querySelector("#pointsSummary");
    const board = host.querySelector("#pointsLeaderboard");
    if (!summary || !board) return;
    try {
      const [classicScores, sportScoreScores, ranking] = await Promise.all([
        client.from("match_prediction_scores").select("points,is_correct").eq("user_id", userId),
        client.from("sportscore_match_prediction_scores").select("points,is_correct").eq("user_id", userId),
        client.rpc("get_prediction_leaderboard")
      ]);
      if (classicScores.error) throw classicScores.error;
      if (sportScoreScores.error) throw sportScoreScores.error;
      if (ranking.error) throw ranking.error;
      const scores = [...(classicScores.data || []), ...(sportScoreScores.data || [])];
      const points = scores.reduce((sum, item) => sum + Number(item.points || 0), 0);
      const correct = scores.filter(item => item.is_correct).length;
      const incorrect = scores.length - correct;
      const fa = value => Number(value || 0).toLocaleString("fa-IR");
      summary.innerHTML =
        '<div><small>امتیاز کل</small><strong>' + fa(points) + '</strong></div>' +
        '<div><small>پیش‌بینی درست</small><strong>' + fa(correct) + '</strong></div>' +
        '<div><small>پیش‌بینی اشتباه</small><strong>' + fa(incorrect) + '</strong></div>';
      const rows = ranking.data || [];
      const top = rows.slice(0, 20);
      const mineInTop = top.some(item => item.user_id === userId);
      const visible = mineInTop ? top : top.concat(rows.filter(item => item.user_id === userId));
      if (!visible.length) {
        board.innerHTML = '<p class="points-empty">هنوز امتیازی ثبت نشده است. با پیش‌بینی مسابقات، اولین امتیاز را بگیر!</p>';
      } else {
        board.innerHTML = '<table><thead><tr><th>رتبه</th><th>کاربر</th><th>امتیاز</th><th>درست</th></tr></thead><tbody>' +
          visible.map(item => '<tr class="' + (item.user_id === userId ? 'is-current-user' : '') + '"><td>' + fa(item.rank) + '</td><td>' + esc(item.display_name) + (item.user_id === userId ? ' <small>(شما)</small>' : '') + '</td><td><strong>' + fa(item.points) + '</strong></td><td>' + fa(item.correct_predictions) + '</td></tr>').join('') +
          '</tbody></table>';
      }
    } catch (error) {
      summary.innerHTML = '<p class="points-empty">دریافت امتیازات ناموفق بود. صفحه را تازه‌سازی کنید.</p>';
      board.innerHTML = '';
    }
  }

  const predictionApi = "https://mnhrljqoejijuiuhiwni.supabase.co/functions/v1/football-data";
  const predictionApiKey = "sb_publishable_1_lPCnLZJsg6nc3g3i4iMQ_iNEEXXMi";
  const persianTeamName = name => window.DERBY_TEAM_NAMES?.toPersian(name) || String(name || "تیم");
  async function fetchPredictionMatch(item) {
    const id = item.provider === "sport" ? item.match_id : item.fixture_id;
    const cacheKey = "derby:prediction-cover:" + item.provider + ":" + id;
    try {
      const cached = sessionStorage.getItem(cacheKey);
      if (cached) return JSON.parse(cached);
    } catch (_) {}
    const endpoint = item.provider === "sport"
      ? predictionApi + "?provider=sportscore&mode=match&match_id=" + encodeURIComponent(id)
      : predictionApi + "?mode=match&fixture_id=" + encodeURIComponent(id);
    let payload = null;
    if (item.provider === "sport") {
      try {
        const direct = await fetch("https://sportscore.com/api/v1/match/?sport=football&id=" + encodeURIComponent(id), {headers:{Accept:"application/json"}});
        payload = await direct.json();
        if (!direct.ok || !payload?.match) throw new Error("SportScore unavailable");
      } catch (_) {
        const response = await fetch(endpoint, {headers:{apikey:predictionApiKey}});
        payload = await response.json();
        if (!response.ok) throw new Error("Match details unavailable");
      }
    } else {
      const response = await fetch(endpoint, {headers:{apikey:predictionApiKey}});
      payload = await response.json();
      if (!response.ok) throw new Error("Match details unavailable");
    }
    let m = payload?.response;
    if (item.provider === "sport" && payload?.match) {
      const x = payload.match;
      m = {fixture:{id:x.id,date:x.time,status:{short:String(x.status||"").toLowerCase()==="finished"?"FT":String(x.status||"").toLowerCase()==="live"?"LIVE":"NS",long:x.status_text||x.status}},
        league:{name:x.competition,country:x.country},
        teams:{home:{name:x.home,logo:x.home_logo},away:{name:x.away,logo:x.away_logo}},
        goals:{home:x.home_score,away:x.away_score}};
    }
    if (!m?.teams?.home || !m?.teams?.away) throw new Error("No match teams");
    try { sessionStorage.setItem(cacheKey, JSON.stringify(m)); } catch (_) {}
    return m;
  }

  async function loadMyPredictions(userId) {
    const box = host.querySelector("#myPredictionsList");
    if (!box) return;
    const fa = value => Number(value || 0).toLocaleString("fa-IR");
    const outcomeText = value => ({home:"برد میزبان",draw:"مساوی",away:"برد میهمان"})[value] || "نامشخص";
    const dateText = value => value ? new Date(value).toLocaleDateString("fa-IR",{year:"numeric",month:"short",day:"numeric"}) : "تاریخ نامشخص";
    try {
      const [classic,sport,classicScores,sportScores] = await Promise.all([
        client.from("match_predictions").select("fixture_id,prediction,predicted_home_goals,predicted_away_goals,created_at").eq("user_id",userId).order("created_at",{ascending:false}).limit(100),
        client.from("sportscore_match_predictions").select("match_id,prediction,predicted_home_goals,predicted_away_goals,created_at").eq("user_id",userId).order("created_at",{ascending:false}).limit(100),
        client.from("match_prediction_scores").select("fixture_id,points,actual_outcome,scored_at").eq("user_id",userId),
        client.from("sportscore_match_prediction_scores").select("match_id,points,actual_outcome,scored_at").eq("user_id",userId)
      ]);
      for (const result of [classic,sport,classicScores,sportScores]) if (result.error) throw result.error;
      const scores = new Map();
      (classicScores.data||[]).forEach(item=>scores.set("classic:"+item.fixture_id,item));
      (sportScores.data||[]).forEach(item=>scores.set("sport:"+item.match_id,item));
      const rows = [
        ...(classic.data||[]).map(item=>({...item,provider:"classic",key:"classic:"+item.fixture_id})),
        ...(sport.data||[]).map(item=>({...item,provider:"sport",key:"sport:"+item.match_id}))
      ].sort((a,b)=>new Date(b.created_at||0)-new Date(a.created_at||0));
      if (!rows.length) {
        box.innerHTML='<div class="predictions-empty"><span>⚽</span><strong>هنوز پیش‌بینی ثبت نکرده‌ای</strong><p>به صفحه مسابقات برو، نتیجه دقیق بازی‌ها را پیش‌بینی کن و امتیاز بگیر.</p><a href="competitions.html">مشاهده مسابقات</a></div>';
        return;
      }
      box.innerHTML = rows.map((item,index) => '<article class="my-prediction-card prediction-cover-card" data-prediction-key="'+esc(item.key)+'"><div class="prediction-cover-skeleton"><span>⚽</span><small>در حال دریافت کاور مسابقه…</small></div></article>').join("");
      const visibleRows = rows.slice(0,40);
      await Promise.allSettled(visibleRows.map(async (item,index) => {
        const card = box.querySelector('[data-prediction-key="'+CSS.escape(item.key)+'"]');
        if (!card) return;
        const score = scores.get(item.key);
        const exact = item.predicted_home_goals != null && item.predicted_away_goals != null;
        const prediction = exact ? fa(item.predicted_home_goals)+" : "+fa(item.predicted_away_goals) : outcomeText(item.prediction);
        const result = score
          ? '<div class="my-prediction-result"><span>نتیجه واقعی: '+outcomeText(score.actual_outcome)+'</span><strong class="my-prediction-points">+'+fa(score.points)+' امتیاز</strong></div>'
          : '<div class="my-prediction-pending">در انتظار ثبت نتیجه و محاسبه امتیاز</div>';
        try {
          const match = await fetchPredictionMatch(item);
          const home = match.teams.home, away = match.teams.away;
          const status = match.fixture?.status?.short || "";
          const statusLabel = ["FT","AET","PEN"].includes(status) ? "پایان بازی" : ["LIVE","1H","2H","HT"].includes(status) ? "زنده" : "شروع نشده";
          const goals = match.goals || {};
          const scoreLine = goals.home != null && goals.away != null ? fa(goals.home)+" : "+fa(goals.away) : "VS";
          const league = match.league?.name || "مسابقه فوتبال";
          const matchDate = match.fixture?.date ? dateText(match.fixture.date) : dateText(item.created_at);
          const provider = item.provider === "sport" ? "sportscore" : "classic";
          card.innerHTML =
            '<a class="prediction-match-cover" href="match.html?id='+encodeURIComponent(item.provider==="sport"?item.match_id:item.fixture_id)+'&provider='+provider+'" aria-label="مشاهده جزئیات مسابقه">'+
              '<div class="prediction-cover-league"><span>'+esc(league)+'</span><small>'+esc(statusLabel)+'</small></div>'+
              '<div class="prediction-cover-teams">'+
                '<div class="prediction-cover-team">'+(home.logo?'<img src="'+esc(home.logo)+'" alt="" loading="lazy" style="width:18px!important;height:18px!important;min-width:18px!important;max-width:18px!important;min-height:18px!important;max-height:18px!important;object-fit:contain!important;flex:0 0 18px!important" onerror="this.style.display=\'none\'">':'<span class="prediction-team-fallback">⚽</span>')+'<strong>'+esc(persianTeamName(home.name))+'</strong></div>'+
                '<div class="prediction-cover-center"><strong>'+scoreLine+'</strong><small>'+esc(matchDate)+'</small></div>'+
                '<div class="prediction-cover-team">'+(away.logo?'<img src="'+esc(away.logo)+'" alt="" loading="lazy" style="width:18px!important;height:18px!important;min-width:18px!important;max-width:18px!important;min-height:18px!important;max-height:18px!important;object-fit:contain!important;flex:0 0 18px!important" onerror="this.style.display=\'none\'">':'<span class="prediction-team-fallback">⚽</span>')+'<strong>'+esc(persianTeamName(away.name))+'</strong></div>'+
              '</div>'+
            '</a><div class="prediction-cover-details"><div class="prediction-cover-userpick"><small>پیش‌بینی شما</small><strong>'+prediction+'</strong></div>'+result+'<small class="prediction-created-date">ثبت پیش‌بینی: '+matchDate+'</small></div>';
        } catch (error) {
          card.innerHTML = '<div class="prediction-cover-fallback"><strong>مسابقه شماره '+fa(item.provider==="sport"?item.match_id:item.fixture_id)+'</strong><span>جزئیات و کاور مسابقه در دسترس نیست.</span><div class="prediction-cover-userpick"><small>پیش‌بینی شما</small><strong>'+prediction+'</strong></div>'+result+'</div>';
          console.warn("DERBY prediction match cover:",error);
        }
      }));
      if (rows.length > visibleRows.length) {
        box.insertAdjacentHTML("beforeend",'<p class="points-empty">برای نمایش سریع، ۴۰ پیش‌بینی اخیر نمایش داده شده‌اند.</p>');
      }
    } catch(error) {
      box.innerHTML='<p class="points-empty">دریافت پیش‌بینی‌ها ناموفق بود. لطفاً صفحه را تازه‌سازی کن.</p>';
      console.warn("DERBY prediction history:",error);
    }
  }

  async function loadPeriodLeaderboard(period, userId) {
    const board = host.querySelector("#periodLeaderboard");
    if (!board) return;
    board.innerHTML = '<p class="points-empty">در حال دریافت جدول…</p>';
    const fa = value => Number(value || 0).toLocaleString("fa-IR");
    try {
      const { data, error } = await client.rpc("get_prediction_leaderboard_period", { p_period: period });
      if (error) throw error;
      const rows = data || [];
      if (!rows.length) {
        board.innerHTML = '<p class="points-empty">در این بازه هنوز امتیازی ثبت نشده است.</p>';
        return;
      }
      board.innerHTML = '<table><thead><tr><th>رتبه</th><th>کاربر</th><th>امتیاز</th><th>پیش‌بینی درست</th></tr></thead><tbody>' +
        rows.map(item => '<tr class="' + (item.user_id === userId ? 'is-current-user' : '') + '"><td>' + fa(item.rank) + '</td><td>' + esc(item.display_name) + (item.user_id === userId ? ' <small>(شما)</small>' : '') + '</td><td><strong>' + fa(item.points) + '</strong></td><td>' + fa(item.correct_predictions) + '</td></tr>').join('') +
        '</tbody></table>';
    } catch (error) {
      board.innerHTML = '<p class="points-empty">دریافت جدول ناموفق بود. صفحه را تازه‌سازی کن.</p>';
      console.warn("DERBY period leaderboard:", error);
    }
  }

  async function renderAccount(session) {
    if (!session?.user) { renderForm(); return; }
    shell('<div class="auth-loading">در حال دریافت حساب کاربری…</div>');
    const user = session.user;
    let profile = null;
    const { data, error } = await client.from("profiles")
      .select("display_name,role,member_number,first_name,last_name,birth_date,favorite_team,phone")
      .eq("id", user.id).maybeSingle();
    if (!error) profile = data || {};
    const email = esc(user.email || "");
    const firstName = profile?.first_name || "";
    const lastName = profile?.last_name || "";
    const currencyPreference = ["IRR","USD","EUR"].includes(user.user_metadata?.currency_preference) ? user.user_metadata.currency_preference : "IRR";
    const currencyOptions = { IRR: { label:"ریال", symbol:"ریال" }, USD: { label:"دلار", symbol:"$" }, EUR: { label:"یورو", symbol:"€" } };
    const currencyInfo = currencyOptions[currencyPreference];
    const displayName = esc(profile?.display_name || user.user_metadata?.full_name || "کاربر دربی");
    const roleLabels = { user: "کاربر", admin: "مدیر", super_admin: "مدیر ارشد" };
    const role = roleLabels[profile?.role] || "کاربر";

    shell(
      '<div class="auth-account-head"><span class="auth-symbol">✓</span><p class="eyebrow">DERBY ACCOUNT</p><h2>اطلاعات حساب کاربری</h2><p>خوش آمدید، ' + displayName + '</p><div class="account-info-panel"><div><small>نام و نام خانوادگی</small><strong>' + esc([firstName,lastName].filter(Boolean).join(" ") || displayName) + '</strong><button type="button" class="profile-inline-edit" data-edit-personal>ویرایش</button></div><div><small>شناسه کاربری</small><strong dir="ltr">' + esc(profile?.member_number ? Number(profile.member_number).toLocaleString("fa-IR") : "—") + '</strong></div><div><small>ایمیل</small><strong dir="ltr">' + email + '</strong></div><div><small>شماره موبایل</small><strong dir="ltr">' + esc(profile?.phone || "ثبت نشده") + '</strong><button type="button" class="profile-inline-edit" data-edit-personal>ویرایش</button></div><div><small>تاریخ تولد</small><strong>' + esc(jalaliPartsFromGregorian(profile?.birth_date || "") || "ثبت نشده") + '</strong><button type="button" class="profile-inline-edit" data-edit-personal>ویرایش</button></div><div><small>تیم مورد علاقه</small><strong>' + esc(profile?.favorite_team || "ثبت نشده") + '</strong><button type="button" class="profile-inline-edit" data-edit-personal>ویرایش</button></div><div><small>واحد پول</small><strong>' + currencyInfo.label + '</strong><button type="button" class="profile-inline-edit" data-edit-personal>ویرایش</button></div></div></div>' +
      '<section class="profile-section" id="profilePersonal" hidden style="display:none!important">' +
        '<div class="profile-section-heading"><h3>اطلاعات کاربری من</h3><p>اطلاعاتت را تکمیل کن تا پروفایل فوتبالی‌ات ساخته شود.</p></div>' +
        '<form id="personalInfoForm" class="auth-form">' +
          '<div class="profile-form-row"><label>نام<input name="first_name" type="text" maxlength="60" autocomplete="given-name" value="' + esc(firstName) + '" placeholder="نام"></label>' +
          '<label>نام خانوادگی<input name="last_name" type="text" maxlength="60" autocomplete="family-name" value="' + esc(lastName) + '" placeholder="نام خانوادگی"></label></div>' +
          '<label>تاریخ تولد (شمسی)<input name="birth_date_jalali" type="text" inputmode="none" autocomplete="bday" placeholder="انتخاب تاریخ تولد" readonly value="' + esc(jalaliPartsFromGregorian(profile?.birth_date || "")) + '"></label>' +
          '<label>شماره موبایل<input name="phone" type="tel" inputmode="tel" autocomplete="tel" maxlength="20" value="' + esc(profile?.phone || "") + '" placeholder="مثلاً ۰۹۱۲۱۲۳۴۵۶۷" required></label>' +
          '<div class="jalali-picker" id="jalaliBirthPicker" dir="rtl" hidden><div class="jalali-picker-head"><button type="button" data-jalali-nav="-1" aria-label="ماه قبل">‹</button><button type="button" class="jalali-title-button" data-jalali-title aria-label="انتخاب سال"></button><button type="button" data-jalali-nav="1" aria-label="ماه بعد">›</button></div><div class="jalali-weekdays"><span>ش</span><span>ی</span><span>د</span><span>س</span><span>چ</span><span>پ</span><span>ج</span></div><div class="jalali-days" data-jalali-days></div><div class="jalali-picker-foot"><button type="button" data-jalali-clear>پاک کردن تاریخ</button><button type="button" data-jalali-close>بستن</button></div></div>' +
          '<small class="profile-date-hint">برای انتخاب تاریخ، روی کادر بالا بزن.</small>' +
          '<label>تیم مورد علاقه<input name="favorite_team" type="text" maxlength="80" value="' + esc(profile?.favorite_team || "") + '" placeholder="مثلاً پرسپولیس، استقلال، رئال مادرید…"></label>' +
          '<label>واحد پول<select name="currency_preference"><option value="IRR" ' + (currencyPreference==="IRR"?"selected":"") + '>🇮🇷 ریال</option><option value="USD" ' + (currencyPreference==="USD"?"selected":"") + '>🇺🇸 دلار</option><option value="EUR" ' + (currencyPreference==="EUR"?"selected":"") + '>🇪🇺 یورو</option></select></label>' +
          '<label>ایمیل حساب<input type="email" value="' + email + '" disabled></label>' +
          '<button class="auth-submit" type="submit">ذخیره اطلاعات</button>' +
        '</form><p class="auth-message" id="personalInfoMessage" hidden role="status"></p>' +
      '</section>' +
      '<div class="profile-menu-grid">' +
        '<button type="button" class="profile-menu-card" data-profile-section="personal"><span>♙</span><strong>پروفایل من · ' + esc(profile?.member_number ? Number(profile.member_number).toLocaleString("fa-IR") : "—") + ' ID</strong><small>اطلاعات شخصی و شناسه کاربری</small></button>' +
        '<button type="button" class="profile-menu-card" data-profile-section="notifications"><span>🔔</span><strong>تنظیمات اعلان</strong><small>مدیریت اعلان‌های حساب</small></button>' +
        '<button type="button" class="profile-menu-card" data-profile-section="withdrawal"><span>↗</span><strong>برداشت</strong><small>درخواست برداشت اعتبار مجازی آزمایشی</small></button>' +
        '<button type="button" class="profile-menu-card" data-profile-section="games"><span>🎮</span><strong>تاریخچه بازی ها</strong><small>بازی‌ها و پیش‌بینی‌های ثبت‌شده</small></button>' +
        '<button type="button" class="profile-menu-card" data-profile-section="sportsbets"><span>⚽</span><strong>سابقه شرط های ورزشی</strong><small>مشاهده سوابق شرط‌های مجازی</small></button>' +
        '<button type="button" class="profile-menu-card" data-profile-section="bonuses"><span>🎁</span><strong>بونوس ها</strong><small>هدایا و امتیازهای آزمایشی</small></button>' +
        '<button type="button" class="profile-menu-card" data-profile-section="transactions"><span>⇄</span><strong>تراکنش ها</strong><small>گردش اعتبار مجازی</small></button>' +
        '<button type="button" class="profile-menu-card" data-profile-section="activity"><span>◷</span><strong>فعالیت من</strong><small>فعالیت‌های اخیر حساب</small></button>' +
        '<button type="button" class="profile-menu-card" data-profile-section="settings"><span>🔒</span><strong>تغییر رمز عبور</strong><small>به‌روزرسانی رمز حساب</small></button>' +
        '<a class="profile-menu-card" href="index.html"><span>⌂</span><strong>صفحه اصلی</strong><small>بازگشت به صفحه اصلی دربی</small></a>' +
        '<button type="button" class="profile-menu-card" data-profile-action="logout"><span>⇥</span><strong>خروج</strong><small>خروج امن از حساب کاربری</small></button>' +
      '</div>' +
      '<section class="profile-section" id="profileSettings" hidden>' +
        '<div class="profile-section-heading"><h3>تنظیمات حساب</h3><p>برای امنیت حساب، رمز عبورت را از این قسمت تغییر بده.</p></div>' +
        '<form id="changePasswordForm" class="auth-form">' +
          '<label>رمز عبور جدید<input name="password" type="password" minlength="8" autocomplete="new-password" placeholder="حداقل ۸ کاراکتر" required></label>' +
          '<label>تکرار رمز عبور جدید<input name="confirmPassword" type="password" minlength="8" autocomplete="new-password" placeholder="رمز را دوباره وارد کن" required></label>' +
          '<button class="auth-submit" type="submit">تغییر رمز عبور</button>' +
        '</form><p class="auth-message" id="passwordMessage" hidden role="status"></p>' +
        '<div class="auth-user-details"><div><small>ایمیل حساب</small><strong dir="ltr">' + email + '</strong></div><div><small>سطح دسترسی</small><strong>' + role + '</strong></div></div>' +
      '</section>' +
      '<section class="predictions-hub" id="profilePredictions" hidden>' +
        '<div class="predictions-hub-head"><button type="button" class="predictions-back" data-predictions-back>← بازگشت به پروفایل</button><span class="eyebrow">DERBY PREDICTIONS</span><h2>مرکز پیش‌بینی دربی</h2><p>پیش‌بینی کن، امتیاز بگیر و در جدول رقابت کن.</p></div>' +
        '<nav class="predictions-main-tabs" aria-label="بخش‌های پیش‌بینی">' +
          '<button type="button" class="predictions-main-tab is-active" data-pred-tab="mine">⚽ پیش‌بینی‌های من</button>' +
          '<button type="button" class="predictions-main-tab" data-pred-tab="tables">🏆 جداول</button>' +
          '<button type="button" class="predictions-main-tab" data-pred-tab="prizes">🎁 جوایز</button>' +
        '</nav>' +
        '<div class="predictions-tab-panel" data-pred-panel="mine"><div class="profile-section-heading"><h3>بازی‌های پیش‌بینی‌شده</h3><p>وضعیت و امتیاز پیش‌بینی‌های ثبت‌شده‌ات را اینجا ببین.</p></div><div id="myPredictionsList" class="my-predictions-list"><p class="points-empty">در حال دریافت پیش‌بینی‌ها…</p></div></div>' +
        '<div class="predictions-tab-panel" data-pred-panel="tables" hidden><div class="profile-section-heading"><h3>جدول رده‌بندی کاربران</h3><p>رقابت کاربران در بازه‌های زمانی مختلف.</p></div><div class="predictions-period-tabs" aria-label="بازه جدول"><button type="button" class="is-active" data-period="daily">روزانه</button><button type="button" data-period="weekly">هفتگی</button><button type="button" data-period="monthly">ماهانه</button></div><div id="periodLeaderboard" class="points-leaderboard"><p class="points-empty">در حال دریافت جدول…</p></div></div>' +
        '<div class="predictions-tab-panel" data-pred-panel="prizes" hidden><div class="profile-section-heading"><h3>جوایز دربی</h3><p>برای کسب امتیاز بیشتر پیش‌بینی‌های دقیق ثبت کن.</p></div><div class="predictions-prize-card"><span>🏆</span><strong>جوایز به‌زودی</strong><p>جزئیات جوایز و زمان‌بندی رقابت‌ها پس از فعال‌شدن طرح جوایز در همین بخش اعلام می‌شود.</p></div></div>' +
      '</section>' +
      '<section class="profile-section" id="profileNotifications" hidden><div class="profile-section-heading"><h3>تنظیمات اعلان</h3><p>انتخاب کن چه اعلان‌های آزمایشی از دربی دریافت کنی.</p></div><label class="account-toggle-row"><span>اعلان‌های مسابقات و نتایج</span><input type="checkbox" id="notifyMatches"></label><label class="account-toggle-row"><span>اعلان‌های حساب و فعالیت</span><input type="checkbox" id="notifyAccount"></label><button type="button" class="auth-submit" id="saveNotifications">ذخیره تنظیمات</button><p class="auth-message" id="notificationsMessage" hidden></p></section>' +
      '<section class="profile-section" id="profileWithdrawal" hidden><div class="profile-section-heading"><h3>برداشت اعتبار مجازی</h3><p>این بخش فقط برای نمایش و آزمایش اعتبار مجازی است؛ هیچ پول واقعی واریز یا برداشت نمی‌شود.</p></div><div class="account-info-panel"><div><small>اعتبار مجازی فعلی</small><strong id="virtualBalanceValue">در حال بارگذاری…</strong></div></div><label>مقدار اعتبار مجازی<input id="virtualWithdrawAmount" type="number" min="1" step="1" placeholder="مقدار را وارد کن"></label><button type="button" class="auth-submit" id="virtualWithdrawSubmit">ثبت درخواست آزمایشی</button><p class="auth-message" id="withdrawMessage" hidden></p></section>' +
      '<section class="profile-section" id="profileGames" hidden><div class="profile-section-heading"><h3>تاریخچه بازی ها</h3><p>پیش‌بینی‌ها و بازی‌های ثبت‌شده در حساب تو.</p></div><div id="accountGamesList" class="my-predictions-list"><p class="points-empty">برای دیدن بازی‌ها و پیش‌بینی‌های ثبت‌شده، وارد بخش سوابق پیش‌بینی شو.</p><a href="profile.html?view=predictions">مشاهده تاریخچه بازی‌ها</a></div></section>' +
      '<section class="profile-section" id="profileSportsbets" hidden><div class="profile-section-heading"><h3>سابقه شرط های ورزشی</h3><p>سوابق شرط‌های مجازی ثبت‌شده.</p></div><a class="auth-submit app-download-button" href="bet-history.html">مشاهده سابقه شرط‌های ورزشی</a></section>' +
      '<section class="profile-section" id="profileBonuses" hidden><div class="profile-section-heading"><h3>بونوس ها</h3><p>هدایا و امتیازهای مجازی دربی.</p></div><div class="predictions-prize-card"><span>🎁</span><strong>بونوس‌های آزمایشی</strong><p>در حال حاضر بونوس فعالی برای این حساب ثبت نشده است.</p></div></section>' +
      '<section class="profile-section" id="profileTransactions" hidden><div class="profile-section-heading"><h3>تراکنش ها</h3><p>گردش اعتبار مجازی این حساب؛ تراکنش‌ها پول واقعی نیستند.</p></div><div id="accountTransactionsList" class="points-leaderboard"></div></section>' +
      '<section class="profile-section" id="profileActivity" hidden><div class="profile-section-heading"><h3>فعالیت من</h3><p>گزارش فعالیت‌های اخیر ذخیره‌شده روی این دستگاه.</p></div><div id="accountActivityList" class="points-leaderboard"></div></section>' +
      '<section class="profile-section" id="profilePoints" hidden>' +
        '<div class="profile-section-heading"><h3>امتیازات و جدول رده‌بندی</h3><p>پیش‌بینی دقیق ۱۰ امتیاز، تشخیص درست برد یا مساوی ۵ امتیاز و پیش‌بینی اشتباه ۲ امتیاز دارد.</p></div>' +
        '<div id="pointsSummary" class="points-summary"><span>در حال دریافت امتیازات…</span></div><h3>جدول رده‌بندی کاربران</h3>' +
        '<div id="pointsLeaderboard" class="points-leaderboard"><p>در حال دریافت جدول…</p></div>' +
      '</section>' +
      '<section class="profile-section" id="profileApp" hidden>' +
        '<div class="profile-section-heading"><h3>دانلود اپلیکیشن دربی</h3><p>نسخه اندروید دربی را نصب کن و فوتبال را همیشه همراهت داشته باش.</p></div>' +
        '<div class="app-download-card"><span class="app-download-icon">⚽</span><strong>DERBY برای اندروید</strong><p>برای دریافت آخرین فایل نصب، روی دکمه زیر بزن. در صفحه بازشده از بخش Artifacts فایل DERBY-Android-APK را دریافت کن؛ سپس فایل ZIP را باز کن و app-debug.apk را نصب کن.</p><a class="auth-submit app-download-button" href="https://github.com/hoseinsafa25/DERBY/actions/runs/52138737476" target="_blank" rel="noopener noreferrer">دریافت اپلیکیشن اندروید</a><small>نسخه فعلی: ۱.۰ · فایل نصب داخل بسته ZIP قرار دارد.</small></div>' +
      '</section>' +
      '<button class="auth-submit auth-signout" type="button">خروج از حساب</button><p class="auth-message" data-auth-message hidden role="status"></p>'
    );

    const profileMenu = host.querySelector(".profile-menu-grid");
    host.querySelectorAll("[data-edit-personal]").forEach(button => button.addEventListener("click", () => openProfileSection("personal")));
    const predictionsHub = host.querySelector("#profilePredictions");
    const openProfileSection = key => {
        const button = host.querySelector('[data-profile-section="' + key + '"]');
        if (!button) return;
        host.querySelectorAll(".profile-section").forEach(section => { section.hidden = true; section.style.setProperty("display","none","important"); });
        host.querySelectorAll(".profile-menu-card").forEach(card => card.classList.toggle("is-active", card === button));
        if (key === "personal") {
          profileMenu.hidden = false;
          predictionsHub.hidden = true;
          const target = host.querySelector("#profilePersonal");
          if (target) {
            target.hidden = false;
            target.style.removeProperty("display");
            target.scrollIntoView({ behavior: "smooth", block: "nearest" });
          }
        } else if (key === "predictions") {
          profileMenu.hidden = true;
          predictionsHub.hidden = false;
          loadMyPredictions(user.id);
          loadPeriodLeaderboard("daily", user.id);
          predictionsHub.scrollIntoView({ behavior: "smooth", block: "start" });
        } else {
          profileMenu.hidden = true;
          predictionsHub.hidden = true;
          const target = host.querySelector("#profile" + key.charAt(0).toUpperCase() + key.slice(1));
          if (target) {
            target.hidden = false;
            let back = target.querySelector("[data-account-menu-back]");
            if (!back) {
              back = document.createElement("button");
              back.type = "button";
              back.className = "predictions-back";
              back.dataset.accountMenuBack = "true";
              back.textContent = key === "personal" ? "⌂ بازگشت به صفحه اصلی" : "← بازگشت به حساب کاربری";
              back.addEventListener("click", () => {
                if (key === "personal") {
                  location.href = "index.html";
                  return;
                }
                target.hidden = true;
                profileMenu.hidden = false;
                host.querySelectorAll(".profile-menu-card").forEach(card => card.classList.remove("is-active"));
                const url = new URL(location.href); url.searchParams.delete("section"); history.replaceState({}, "", url);
                profileMenu.scrollIntoView({ behavior: "smooth", block: "start" });
              });
              target.prepend(back);
            }
            target.scrollIntoView({ behavior: "smooth", block: "start" });
          }
        }
        const url = new URL(location.href); url.searchParams.set("section", key); history.replaceState({}, "", url);
        if (key === "withdrawal") refreshVirtualBalance();
        if (key === "transactions") renderAccountRecords("transactions");
        if (key === "activity") renderAccountRecords("activity");
    };
    host.querySelectorAll("[data-profile-section]").forEach(button => {
      button.addEventListener("click", () => openProfileSection(button.dataset.profileSection));
    });
    const demoWalletKey = "derby_demo_wallet_v1";
    const readBalance = () => Math.max(0, Number(localStorage.getItem(demoWalletKey) ?? 1000) || 0);
    const refreshVirtualBalance = () => { const node=host.querySelector("#virtualBalanceValue"); if(node) node.textContent=readBalance().toLocaleString("fa-IR")+" "+currencyInfo.symbol; };
    const renderAccountRecords = type => {
      const key = type === "transactions" ? "derby_demo_transactions_v1" : "derby_demo_activity_v1";
      const node = host.querySelector(type === "transactions" ? "#accountTransactionsList" : "#accountActivityList");
      if (!node) return;
      let rows=[]; try { rows=JSON.parse(localStorage.getItem(key)||"[]"); } catch(_){}
      node.innerHTML = rows.length ? rows.slice(0,30).map(row=>'<div class="auth-user-details"><div><small>'+esc(row.label||"فعالیت")+'</small><strong>'+esc(row.amount||row.detail||"ثبت شده")+'</strong></div><small>'+esc(new Date(row.createdAt||Date.now()).toLocaleString("fa-IR"))+'</small></div>').join("") : '<p class="points-empty">هنوز موردی ثبت نشده است.</p>';
    };
    const notificationKey = "derby_account_notifications_v1";
    let notificationPrefs={matches:true,account:true}; try { notificationPrefs={...notificationPrefs,...JSON.parse(localStorage.getItem(notificationKey)||"{}")}; } catch(_){}
    host.querySelector("#notifyMatches").checked=!!notificationPrefs.matches;
    host.querySelector("#notifyAccount").checked=!!notificationPrefs.account;
    host.querySelector("#saveNotifications").addEventListener("click",()=>{
      localStorage.setItem(notificationKey,JSON.stringify({matches:host.querySelector("#notifyMatches").checked,account:host.querySelector("#notifyAccount").checked}));
      const msg=host.querySelector("#notificationsMessage");msg.textContent="تنظیمات اعلان ذخیره شد.";msg.dataset.type="success";msg.hidden=false;
    });
    host.querySelector("#virtualWithdrawSubmit").addEventListener("click",()=>{
      const amount=Number(host.querySelector("#virtualWithdrawAmount").value),msg=host.querySelector("#withdrawMessage");
      if(!Number.isInteger(amount)||amount<1||amount>readBalance()){msg.textContent="مقدار معتبر و کمتر از اعتبار مجازی فعلی وارد کن.";msg.dataset.type="error";msg.hidden=false;return;}
      const rows=JSON.parse(localStorage.getItem("derby_demo_transactions_v1")||"[]");
      rows.unshift({label:"درخواست برداشت آزمایشی",amount:amount.toLocaleString("fa-IR")+" "+currencyInfo.symbol+" اعتبار مجازی",createdAt:new Date().toISOString()});
      localStorage.setItem("derby_demo_transactions_v1",JSON.stringify(rows));
      msg.textContent="درخواست آزمایشی ثبت شد؛ هیچ وجه واقعی منتقل نمی‌شود.";msg.dataset.type="success";msg.hidden=false;
      renderAccountRecords("transactions");
    });
    host.querySelector('[data-profile-action="logout"]').addEventListener("click",()=>host.querySelector(".auth-signout").click());
    predictionsHub.querySelector("[data-predictions-back]").addEventListener("click", () => {
      predictionsHub.hidden = true;
      profileMenu.hidden = false;
      host.querySelectorAll(".profile-menu-card").forEach(card => card.classList.remove("is-active"));
      profileMenu.scrollIntoView({ behavior: "smooth", block: "start" });
    });
    predictionsHub.querySelectorAll("[data-pred-tab]").forEach(button => button.addEventListener("click", () => {
      const tab = button.dataset.predTab;
      predictionsHub.querySelectorAll("[data-pred-tab]").forEach(item => item.classList.toggle("is-active", item === button));
      predictionsHub.querySelectorAll("[data-pred-panel]").forEach(panel => panel.hidden = panel.dataset.predPanel !== tab);
      if (tab === "mine") loadMyPredictions(user.id);
      if (tab === "tables") loadPeriodLeaderboard("daily", user.id);
    }));
    predictionsHub.querySelectorAll("[data-period]").forEach(button => button.addEventListener("click", () => {
      predictionsHub.querySelectorAll("[data-period]").forEach(item => item.classList.toggle("is-active", item === button));
      loadPeriodLeaderboard(button.dataset.period, user.id);
    }));

    const personalForm = host.querySelector("#personalInfoForm");
    const birthInput = personalForm.querySelector('[name="birth_date_jalali"]');
    const jalaliPicker = host.querySelector("#jalaliBirthPicker");
    const jalaliMonths = ["فروردین","اردیبهشت","خرداد","تیر","مرداد","شهریور","مهر","آبان","آذر","دی","بهمن","اسفند"];
    const toPersianDigits = value => String(value).replace(/\d/g, d => "۰۱۲۳۴۵۶۷۸۹"[Number(d)]);
    const toLatinDigits = value => String(value).replace(/[۰-۹]/g, d => "۰۱۲۳۴۵۶۷۸۹".indexOf(d));
    const monthStartDate = (year, month) => {
      const newYear = findJalaliNewYear(year);
      if (!newYear) return null;
      const days = month <= 6 ? (month - 1) * 31 : 186 + (month - 7) * 30;
      return new Date(newYear.getTime() + days * 86400000);
    };
    let pickerYear, pickerMonth, pickerView = "days";
    const initialBirth = birthInput.value ? toLatinDigits(birthInput.value).split("/").map(Number) : null;
    const currentJalali = Object.fromEntries(persianDateFormatter.formatToParts(new Date()).map(p => [p.type, p.value]));
    pickerYear = initialBirth?.[0] || Number(currentJalali.year);
    pickerMonth = initialBirth?.[1] || Number(currentJalali.month);
    function drawJalaliPicker() {
      const start = monthStartDate(pickerYear, pickerMonth);
      if (!start) return;
      const next = pickerMonth === 12 ? findJalaliNewYear(pickerYear + 1) : monthStartDate(pickerYear, pickerMonth + 1);
      const count = Math.round((next.getTime() - start.getTime()) / 86400000);
      const offset = (start.getUTCDay() + 1) % 7;
      const selected = birthInput.value ? toLatinDigits(birthInput.value).split("/").map(Number) : [];
      const titleButton = jalaliPicker.querySelector("[data-jalali-title]");
      titleButton.textContent = pickerView === "years" ? "انتخاب سال تولد" : jalaliMonths[pickerMonth - 1] + " " + toPersianDigits(pickerYear) + " ▾";
      const daysContainer = jalaliPicker.querySelector("[data-jalali-days]");
      if (pickerView === "years") {
        const currentYear = Number(currentJalali.year);
        let yearsHtml = "";
        for (let year = currentYear; year >= 1200; year--) {
          yearsHtml += '<button type="button" class="jalali-year' + (year === pickerYear ? ' is-selected' : '') + '" data-jalali-year="' + year + '">' + toPersianDigits(year) + '</button>';
        }
        daysContainer.classList.add("jalali-year-grid");
        daysContainer.innerHTML = yearsHtml;
      } else {
        daysContainer.classList.remove("jalali-year-grid");
        let daysHtml = "";
        for (let i = 0; i < offset; i++) daysHtml += '<span class="jalali-day-empty"></span>';
        for (let day = 1; day <= count; day++) {
          const isSelected = selected[0] === pickerYear && selected[1] === pickerMonth && selected[2] === day;
          daysHtml += '<button type="button" class="jalali-day' + (isSelected ? ' is-selected' : '') + '" data-jalali-day="' + day + '">' + toPersianDigits(day) + '</button>';
        }
        daysContainer.innerHTML = daysHtml;
      }
    }
    birthInput.addEventListener("click", () => { jalaliPicker.hidden = !jalaliPicker.hidden; pickerView = "days"; drawJalaliPicker(); });
    jalaliPicker.addEventListener("click", event => {
      if (event.target.closest("[data-jalali-title]")) {
        pickerView = pickerView === "years" ? "days" : "years";
        drawJalaliPicker(); return;
      }
      const yearButton = event.target.closest("[data-jalali-year]");
      if (yearButton) {
        pickerYear = Number(yearButton.dataset.jalaliYear);
        pickerView = "days"; drawJalaliPicker(); return;
      }
      const nav = event.target.closest("[data-jalali-nav]");
      if (nav) {
        pickerMonth += Number(nav.dataset.jalaliNav);
        if (pickerMonth < 1) { pickerMonth = 12; pickerYear--; }
        if (pickerMonth > 12) { pickerMonth = 1; pickerYear++; }
        drawJalaliPicker(); return;
      }
      const dayButton = event.target.closest("[data-jalali-day]");
      if (dayButton) {
        birthInput.value = String(pickerYear).padStart(4,"0") + "/" + String(pickerMonth).padStart(2,"0") + "/" + String(Number(dayButton.dataset.jalaliDay)).padStart(2,"0");
        birthInput.value = birthInput.value.replace(/\d/g, d => "۰۱۲۳۴۵۶۷۸۹"[Number(d)]);
        jalaliPicker.hidden = true; return;
      }
      if (event.target.closest("[data-jalali-clear]")) { birthInput.value = ""; jalaliPicker.hidden = true; return; }
      if (event.target.closest("[data-jalali-close]")) jalaliPicker.hidden = true;
    });
    drawJalaliPicker();
    personalForm.addEventListener("submit", async event => {
      event.preventDefault();
      const button = personalForm.querySelector('button[type="submit"]');
      const msg = host.querySelector("#personalInfoMessage");
      const values = new FormData(personalForm);
      const first = String(values.get("first_name") || "").trim();
      const last = String(values.get("last_name") || "").trim();
      const birthInput = String(values.get("birth_date_jalali") || "").trim();
      const birth = birthInput ? jalaliToIso(birthInput) : "";
      const team = String(values.get("favorite_team") || "").trim();
      const currency = ["IRR","USD","EUR"].includes(String(values.get("currency_preference") || "")) ? String(values.get("currency_preference")) : "IRR";
      const phone = String(values.get("phone") || "").replace(/[۰-۹]/g, d => "۰۱۲۳۴۵۶۷۸۹".indexOf(d)).replace(/[٠-٩]/g, d => "٠١٢٣٤٥٦٧٨٩".indexOf(d)).replace(/[\s()\-]/g, "");
      if (!/^\+?\d{10,15}$/.test(phone)) {
        msg.textContent = "شماره موبایل معتبر با ۱۰ تا ۱۵ رقم وارد کن."; msg.dataset.type = "error"; msg.hidden = false; return;
      }
      if (birthInput && !birth) {
        msg.textContent = "تاریخ شمسی معتبر وارد کن؛ نمونه: ۱۳۷۵/۰۵/۲۱"; msg.dataset.type = "error"; msg.hidden = false; return;
      }
      if (birth && birth > new Date().toISOString().slice(0, 10)) {
        msg.textContent = "تاریخ تولد نمی‌تواند در آینده باشد."; msg.dataset.type = "error"; msg.hidden = false; return;
      }
      button.disabled = true; button.textContent = "در حال ذخیره…"; msg.hidden = true;
      const fullName = [first, last].filter(Boolean).join(" ");
      const update = {
        first_name: first || null,
        last_name: last || null,
        birth_date: birth || null,
        favorite_team: team || null,
        phone,
        display_name: fullName || profile?.display_name || user.user_metadata?.full_name || "کاربر دربی"
      };
      const { error: metadataError } = await client.auth.updateUser({ data: { currency_preference: currency } });
      const { error: saveError } = await client.from("profiles").update(update).eq("id", user.id);
      button.disabled = false; button.textContent = "ذخیره اطلاعات";
      const finalError = metadataError || saveError;
      msg.textContent = finalError ? (saveError && (saveError.code === "23505" || /profiles_phone_unique_digits_idx|duplicate key/i.test(saveError.message || "")) ? "این شماره موبایل قبلاً برای حساب دیگری ثبت شده است." : (finalError.message || "ذخیره اطلاعات ناموفق بود.")) : "اطلاعات کاربری با موفقیت ذخیره شد.";
      msg.dataset.type = finalError ? "error" : "success"; msg.hidden = false;
      if (!finalError) {
        profile = { ...profile, ...update };
        user.user_metadata = { ...(user.user_metadata || {}), currency_preference: currency };
      }
    });

    const passwordForm = host.querySelector("#changePasswordForm");
    passwordForm.addEventListener("submit", async event => {
      event.preventDefault();
      const values = new FormData(passwordForm);
      const password = String(values.get("password") || "");
      const confirm = String(values.get("confirmPassword") || "");
      const msg = host.querySelector("#passwordMessage");
      const button = passwordForm.querySelector('button[type="submit"]');
      if (password.length < 8) { msg.textContent = "رمز عبور باید حداقل ۸ کاراکتر باشد."; msg.dataset.type = "error"; msg.hidden = false; return; }
      if (password !== confirm) { msg.textContent = "تکرار رمز عبور با رمز جدید یکسان نیست."; msg.dataset.type = "error"; msg.hidden = false; return; }
      button.disabled = true; button.textContent = "در حال تغییر…"; msg.hidden = true;
      const { error: passwordError } = await client.auth.updateUser({ password });
      button.disabled = false; button.textContent = "تغییر رمز عبور";
      msg.textContent = passwordError ? (passwordError.message || "تغییر رمز عبور ناموفق بود.") : "رمز عبور با موفقیت تغییر کرد.";
      msg.dataset.type = passwordError ? "error" : "success"; msg.hidden = false;
      if (!passwordError) passwordForm.reset();
    });

    loadPredictionPoints(user.id);
    loadMyPredictions(user.id);
    const params = new URLSearchParams(window.location.search);
    const requestedSection = params.get("section");
    if (requestedSection && ["personal","notifications","withdrawal","games","sportsbets","bonuses","transactions","activity","settings","points"].includes(requestedSection)) {
      requestAnimationFrame(() => openProfileSection(requestedSection));
    } else if (params.get("view") === "predictions") {
      requestAnimationFrame(() => openProfileSection("predictions"));
    }
    host.querySelector(".auth-signout").addEventListener("click", async event => {
      const button = event.currentTarget; button.disabled = true; button.textContent = "در حال خروج…";
      const { error: signoutError } = await client.auth.signOut();
      if (signoutError) { button.disabled = false; button.textContent = "خروج از حساب"; message(signoutError.message, "error"); }
      else { mode = "login"; renderForm(); message("با موفقیت خارج شدید.", "success"); }
    });
    if (new URLSearchParams(location.search).get("logout") === "1") {
      requestAnimationFrame(() => host.querySelector(".auth-signout")?.click());
    }
  }

  client.auth.onAuthStateChange((event, session) => {
    if (event === "PASSWORD_RECOVERY") {
      shell('<div class="auth-card-heading"><p class="eyebrow">DERBY ACCOUNT</p><h2>تعیین رمز عبور جدید</h2></div><form id="newPasswordForm" class="auth-form"><label>رمز عبور جدید<input name="password" type="password" minlength="8" required autocomplete="new-password"></label><label>تکرار رمز عبور<input name="confirmPassword" type="password" minlength="8" required autocomplete="new-password"></label><button class="auth-submit" type="submit">ذخیره رمز جدید</button></form><p class="auth-message" data-auth-message hidden role="status"></p>');
      host.querySelector("#newPasswordForm").addEventListener("submit", async event => {
        event.preventDefault();
        const values = new FormData(event.currentTarget);
        const password = String(values.get("password") || "");
        if (password.length < 8) return message("رمز عبور باید حداقل ۸ کاراکتر باشد.", "error");
        if (password !== values.get("confirmPassword")) return message("تکرار رمز عبور یکسان نیست.", "error");
        const { error } = await client.auth.updateUser({ password });
        if (error) return message(error.message, "error");
        message("رمز عبور با موفقیت تغییر کرد.", "success");
        setTimeout(() => renderAccount({ user: session?.user }), 700);
      });
    }
  });
  (async () => {
    const { data, error } = await client.auth.getSession();
    if (error) { renderForm(); message("بررسی نشست کاربری ناموفق بود؛ دوباره تلاش کنید.", "error"); }
    else if (data.session) await renderAccount(data.session);
    else renderForm();
  })();
})();