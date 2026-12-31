import Navbar from "@/components/organisms/navigation/Navbar";
import React, { useCallback, useEffect, useState } from "react";
import { NavLink, useLocation, useNavigate } from "react-router";
import { Bell, RefreshCw, Check, X, ArrowDownToLine, ArrowUpFromLine } from "lucide-react";
import { getSupabase } from "@/services/supabaseClient";
import { formatCurrencyFromIRR } from "@/utils/currency";
import "@/css/account-pages.css";

const POSTER_BUCKET = "homepage-posters";

function PosterManager() {
  const [posters, setPosters] = useState([]);
  const [loadingPosters, setLoadingPosters] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [deletingPoster, setDeletingPoster] = useState("");
  const [posterError, setPosterError] = useState("");
  const [posterMessage, setPosterMessage] = useState("");
  const [sports, setSports] = useState([]);
  const [sportKey, setSportKey] = useState("");
  const [matches, setMatches] = useState([]);
  const [matchId, setMatchId] = useState("");
  const [loadingMatches, setLoadingMatches] = useState(false);
  const [archiveSyncing, setArchiveSyncing] = useState(false);
  const [archiveStatus, setArchiveStatus] = useState("");
  const [preflightRunning, setPreflightRunning] = useState(false);
  const [preflightStatus, setPreflightStatus] = useState(null);
  const supabase = getSupabase();
  const loadPosters = useCallback(async () => {
    setLoadingPosters(true);
    try {
      const { data, error } = await supabase.storage.from(POSTER_BUCKET).list("", { limit: 100, sortBy: { column: "created_at", order: "desc" } });
      if (error) throw error;
      setPosters((data || []).filter(file => file.name && !file.name.startsWith(".")).map(file => ({ ...file, url: supabase.storage.from(POSTER_BUCKET).getPublicUrl(file.name).data.publicUrl })));
      setPosterError("");
    } catch (e) { setPosterError(e?.message || "دریافت پوسترها ناموفق بود."); }
    finally { setLoadingPosters(false); }
  }, [supabase]);
  useEffect(() => { loadPosters(); }, [loadPosters]);
  useEffect(() => {
    setSports([
      { key: "football", title: "فوتبال" },
      { key: "basketball", title: "بسکتبال" },
      { key: "volleyball", title: "والیبال" },
      { key: "tennis", title: "تنیس" },
      { key: "table_tennis", title: "تنیس روی میز" },
      { key: "esports", title: "بازی‌های ویدیویی" }
    ]);
    setSportKey("football");
  }, []);
  useEffect(() => {
    if (!sportKey) return;
    let alive = true;
    setLoadingMatches(true); setMatchId(""); setMatches([]);
    if (sportKey !== "football") {
      setPosterError("دریافت مسابقات این رشته هنوز به منبع داده DerbyBet متصل نشده است.");
      setLoadingMatches(false);
      return () => { alive = false; };
    }
    fetch("/api/api-football?mode=matches", { headers: { Accept: "application/json" } })
      .then(r => r.json().then(data => ({ r, data })))
      .then(({ r, data }) => {
        if (!r.ok || data.error) throw new Error(data.error || "دریافت مسابقات ناموفق بود.");
        const list = (data.fixtures || []).map(item => ({
          id: String(item.fixture?.id),
          home: item.teams?.home?.name || "میزبان",
          away: item.teams?.away?.name || "میهمان",
          kickoff: item.fixture?.date,
          league: item.league?.name || "Football",
          markets: []
        }));
        if (alive) setMatches(list);
      })
      .catch(e => { if (alive) setPosterError(e.message); })
      .finally(() => { if (alive) setLoadingMatches(false); });
    return () => { alive = false; };
  }, [sportKey]);
  
    const checkFootballArchive = async () => {
    if (preflightRunning || archiveSyncing) return;
    setPreflightRunning(true);
    setPreflightStatus(null);
    try {
      const { data: { session }, error: sessionError } = await supabase.auth.getSession();
      if (sessionError) throw sessionError;
      if (!session?.access_token) throw new Error("ابتدا با حساب مدیرکل وارد شوید.");
      const response = await fetch("/api/ingest-api-football", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Authorization": "Bearer " + session.access_token, "Accept": "application/json" },
        body: JSON.stringify({ action: "preflight" })
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.error || "بررسی دسترسی ناموفق بود.");
      setPreflightStatus(payload);
      if (!payload.all_leagues_available) setArchiveStatus("هنوز آرشیو را اجرا نکن؛ دست‌کم یک لیگ یا فصل نیاز به بررسی دارد.");
    } catch (error) {
      setPreflightStatus({ error: error?.message || "بررسی ناموفق بود." });
    } finally {
      setPreflightRunning(false);
    }
  };

    const syncFootballArchive = async () => {
    if (archiveSyncing) return;
    setArchiveSyncing(true);
    setArchiveStatus("");
    try {
      const { data: { session }, error: sessionError } = await supabase.auth.getSession();
      if (sessionError) throw sessionError;
      if (!session?.access_token) throw new Error("ابتدا با حساب مدیر وارد شوید.");
      const currentYear = new Date().getUTCFullYear();
      const years = Array.from({ length: 2 }, (_, index) => currentYear - 3 + index);
      const totals = { fixtures: 0, results: 0, api_requests: 0 };
      const failures = [];
      const leagues = [
        { id: 39, name: "انگلیس" }, { id: 140, name: "اسپانیا" },
        { id: 78, name: "آلمان" }, { id: 61, name: "فرانسه" },
        { id: 135, name: "ایتالیا" }, { id: 290, name: "ایران" }
      ];
      let completed = 0;
      for (const year of years) {
        for (const league of leagues) {
          completed++;
          let page = 1;
          let totalPages = 1;
          do {
            setArchiveStatus("در حال ذخیره فصل " + year + " · لیگ " + league.name +
              " · صفحه " + page + " از " + totalPages + " (" + completed + " از ۱۲ بخش)…");
            const response = await fetch("/api/ingest-api-football", {
              method: "POST",
              headers: { "Content-Type": "application/json", "Authorization": "Bearer " + session.access_token, "Accept": "application/json" },
              body: JSON.stringify({ seasons: [year], league_id: league.id, page })
            });
            const payload = await response.json().catch(() => ({}));
            if (!response.ok && response.status !== 207) {
              throw new Error(payload?.error || "ذخیره آرشیو فصل " + year + " ناموفق بود.");
            }
            totals.fixtures += Number(payload.totals?.fixtures || 0);
            totals.results += Number(payload.totals?.results || 0);
            totals.api_requests += Number(payload.totals?.api_requests || 0);
            if (Array.isArray(payload.failures)) failures.push(...payload.failures);
            totalPages = Math.max(1, Number(payload.paging?.total_pages || 1));
            const nextPage = payload.paging?.next_page;
            if (nextPage == null) break;
            if (Number(nextPage) !== page + 1 || page >= 1000) {
              throw new Error("شماره صفحه بعدی منبع داده معتبر نیست؛ عملیات برای جلوگیری از حلقه بی‌نهایت متوقف شد.");
            }
            page = Number(nextPage);
          } while (true);
        }
      }
      setArchiveStatus(
        "پایان آرشیو: " + totals.fixtures + " مسابقه، " + totals.results +
        " نتیجه ذخیره شد؛ " + totals.api_requests + " درخواست API-Football مصرف شد." +
        (failures.length ? " خطاهای جزئی: " + failures.length : "")
      );
    } catch (error) {
      setArchiveStatus("خطا در آرشیو: " + (error?.message || "عملیات ناموفق بود."));
    } finally {
      setArchiveSyncing(false);
    }
  };

  const uploadPosters = async (event) => {
    const files = Array.from(event.target.files || []);
    event.target.value = "";
    if (!files.length) return;
    if (!matchId) { setPosterError("ابتدا مسابقه مربوط به پوستر را انتخاب کن."); return; }
    const selected = matches.find(item => item.id === matchId);
    if (!selected) { setPosterError("مسابقه انتخاب‌شده معتبر نیست؛ دوباره انتخاب کن."); return; }
    setUploading(true); setPosterError(""); setPosterMessage("");
    try {
      for (const file of files) {
        if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) throw new Error("فقط فایل‌های JPG، PNG و WEBP مجاز هستند.");
        if (file.size > 8 * 1024 * 1024) throw new Error("حجم هر پوستر باید کمتر از ۸ مگابایت باشد.");
        const cleanName = file.name.normalize("NFKD").replace(/[^a-zA-Z0-9._-]+/g, "-").replace(/-+/g, "-").replace(/^[-.]+|[-.]+$/g, "") || "poster";
        const path = "dbp__"+encodeURIComponent(sportKey)+"__"+encodeURIComponent(selected.id)+"__"+encodeURIComponent(selected.home)+"__"+encodeURIComponent(selected.away)+"__"+encodeURIComponent(selected.kickoff || "")+"__"+Date.now()+"-"+Math.random().toString(36).slice(2, 8)+"-"+cleanName;
        const { error } = await supabase.storage.from(POSTER_BUCKET).upload(path, file, { cacheControl: "3600", contentType: file.type, upsert: false });
        if (error) throw error;
      }
      setPosterMessage("پوسترها به مسابقه «"+selected.home+" – "+selected.away+"» متصل شدند و در صفحه اصلی نمایش داده می‌شوند.");
      await loadPosters();
    } catch (e) { setPosterError(e?.message || "آپلود پوستر ناموفق بود."); }
    finally { setUploading(false); }
  };
  const deletePoster = async (name) => {
    if (deletingPoster) return;
    if (!window.confirm("این پوستر برای همیشه از سایت حذف شود؟")) return;
    setDeletingPoster(name);
    setPosterError("");
    setPosterMessage("");
    let timeoutId;
    try {
      const removal = supabase.storage.from(POSTER_BUCKET).remove([name]);
      const timeout = new Promise((_, reject) => {
        timeoutId = window.setTimeout(() => reject(new Error("درخواست حذف بیش از ۱۵ ثانیه طول کشید. اتصال اینترنت یا دسترسی Storage را بررسی کن و دوباره تلاش کن.")), 15000);
      });
      const { error } = await Promise.race([removal, timeout]);
      if (error) throw error;
      setPosters(old => old.filter(item => item.name !== name));
      setPosterMessage("درخواست حذف با موفقیت انجام شد.");
      // Refresh in the background; do not keep the delete button locked while reloading the gallery.
      loadPosters().catch(() => {});
    } catch (e) {
      setPosterError(e?.message || "حذف پوستر ناموفق بود.");
    } finally {
      if (timeoutId) window.clearTimeout(timeoutId);
      setDeletingPoster("");
    }
  };
  return <section className="db-wallet-content db-poster-admin">
    <div className="db-wallet-history">
      <h2>مدیریت پوسترهای صفحه اصلی</h2>
      <div style={{margin:"14px 0",padding:14,border:"1px solid #35445c",borderRadius:10,background:"#111d31"}}>
        <strong style={{display:"block",marginBottom:6}}>آرشیو آماری فوتبال DerbyBet</strong>
        <p className="db-poster-admin-help">دریافت دو فصل اخیرِ قابل دسترسی برای لیگ‌های انگلیس، اسپانیا، آلمان، فرانسه، ایتالیا و ایران. این عملیات فقط با اقدام مدیر اجرا می‌شود و با رفرش سایت تکرار نمی‌شود.</p>
        <button type="button" disabled={preflightRunning || archiveSyncing} onClick={checkFootballArchive} style={{padding:"10px 16px",borderRadius:8,border:"1px solid #5b8bd8",background:preflightRunning?"#45536a":"#172b49",color:"#fff",fontWeight:700,cursor:preflightRunning?"wait":"pointer"}}>
          {preflightRunning ? "در حال بررسی اتصال و فصل‌ها…" : "بررسی دسترسی و فصل‌ها"}
        </button>
        {preflightStatus && <div className="db-poster-admin-help" role="status" style={{marginTop:10}}>
          {preflightStatus.error ? <p>{preflightStatus.error}</p> : <>
            <p>درخواست‌های بررسی‌شده: {Number(preflightStatus.api_calls_made || 0)} · وضعیت اشتراک: {preflightStatus.account?.subscription?.plan || preflightStatus.account?.subscription?.tier || "دریافت شد"} · مصرف روزانه: {preflightStatus.account?.requests?.current ?? "نامشخص"} از {preflightStatus.account?.requests?.limit_day ?? "نامشخص"}</p>
            {(preflightStatus.leagues || []).map(league => <p key={league.id} style={{margin:"4px 0"}}>
              {league.name || league.code}: {league.error ? "خطا: " + league.error : (league.requested_seasons || []).map(s => s.year + (s.available ? " ✓" : " ✕")).join("، ")}
            </p>)}
            <strong>{preflightStatus.all_leagues_available ? "فصل‌های موردنیاز در شش لیگ موجودند." : "برخی فصل‌ها در دسترس نیستند؛ آرشیو را اجرا نکن."}</strong>
          </>}
        </div>}
        {archiveStatus && <p className="db-poster-admin-help" role="status" style={{marginTop:10}}>{archiveStatus}</p>}
      </div>
      <p className="db-poster-admin-help">ابتدا ورزش و مسابقه را انتخاب کن، سپس پوستر همان مسابقه را بارگذاری کن. با لمس پوستر در صفحه اصلی، جزئیات همان مسابقه باز می‌شود.</p>
      <label className="db-poster-admin-help">ورزش
        <select value={sportKey} onChange={e => setSportKey(e.target.value)} style={{display:"block",width:"100%",marginTop:8,padding:12,background:"#20242b",color:"#fff",border:"1px solid #444",borderRadius:8}}>
          {sports.map(item => <option key={item.key} value={item.key}>{item.title || item.key}</option>)}
        </select>
      </label>
      <label className="db-poster-admin-help">مسابقه
        <select value={matchId} onChange={e => setMatchId(e.target.value)} disabled={loadingMatches || !matches.length} style={{display:"block",width:"100%",marginTop:8,padding:12,background:"#20242b",color:"#fff",border:"1px solid #444",borderRadius:8}}>
          <option value="">{loadingMatches ? "در حال دریافت مسابقات…" : matches.length ? "انتخاب مسابقه" : "مسابقه‌ای از منبع داده دریافت نشد"}</option>
          {matches.map(item => <option key={item.id} value={item.id}>{item.home} – {item.away} · {item.kickoff ? new Date(item.kickoff).toLocaleString("fa-IR") : item.league}</option>)}
        </select>
      </label>
      <label className={"db-poster-upload "+(uploading ? "is-uploading" : "")}>
        <input type="file" accept="image/jpeg,image/png,image/webp" multiple disabled={uploading || !matchId} onChange={uploadPosters}/>
        <span className="db-poster-upload-icon">＋</span>
        <strong>{uploading ? "در حال بارگذاری پوسترها…" : "افزودن پوستر مسابقه انتخاب‌شده"}</strong>
        <small>JPG، PNG یا WEBP · حداکثر ۸ مگابایت برای هر تصویر</small>
      </label>
      {posterMessage && <div className="db-poster-success">{posterMessage}</div>}
      {posterError && <div className="db-wallet-error">{posterError}</div>}
      <div className="db-poster-admin-head"><strong>پوسترهای بارگذاری‌شده</strong><span>{posters.length.toLocaleString("en-US")} تصویر</span></div>
      {loadingPosters ? <p className="db-wallet-empty">در حال دریافت پوسترها…</p> : posters.length === 0 ? <p className="db-wallet-empty">هنوز پوستری بارگذاری نشده است.</p> : <div className="db-poster-admin-grid">{posters.map(poster => <article className="db-poster-admin-card" key={poster.name}><img src={poster.url} alt={poster.name}/><div><span title={poster.name}>{poster.name}</span><button type="button" disabled={Boolean(deletingPoster)} onClick={() => deletePoster(poster.name)}>{deletingPoster === poster.name ? "در حال حذف…" : "حذف پوستر"}</button></div></article>)}</div>}
    </div>
  </section>;
}

const memberIdText = (value) => {
  const number = Number(value);
  return Number.isSafeInteger(number) && number >= 100000
    ? `${Math.floor(number / 1000)}.${String(number % 1000).padStart(3, "0")}`
    : "—";
};

const AdminPage = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [adminReady, setAdminReady] = useState(false);
  const [accessError, setAccessError] = useState("");
  const [processingId, setProcessingId] = useState(null);

  const loadNotifications = useCallback(async () => {
    try {
      const supabase = getSupabase();
      const { data, error: queryError } = await supabase.from("admin_wallet_notifications")
        .select("id,user_id,username,request_type,currency,amount,amount_irr,fee_irr,total_irr,crypto_symbol,wallet_address,created_at,read_at,status,processed_at")
        .order("created_at", { ascending: false }).limit(100);
      if (queryError) throw queryError;
      const ids = [...new Set((data || []).map(item => item.user_id).filter(Boolean))];
      let profileNumbers = {};
      if (ids.length) {
        const { data: profiles, error: profileError } = await supabase.from("profiles").select("id,member_number").in("id", ids);
        if (profileError) throw profileError;
        profileNumbers = Object.fromEntries((profiles || []).map(profile => [profile.id, profile.member_number]));
      }
      setNotifications((data || []).map(item => ({ ...item, member_number: profileNumbers[item.user_id] })));
      setError("");
    } catch (e) { setError(e?.message || "دریافت اعلان‌ها ناموفق بود."); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const supabase = getSupabase();
        const { data: { user }, error: userError } = await supabase.auth.getUser();
        if (userError) throw userError;
        if (!user) { navigate("/login", { replace: true }); return; }
        const { data: profile, error: profileError } = await supabase.from("profiles").select("role").eq("id", user.id).maybeSingle();
        if (profileError) throw profileError;
        if (!profile || !["admin", "super_admin"].includes(profile.role)) {
          if (alive) setAccessError("این حساب در جدول پروفایل‌ها دسترسی مدیریت ندارد. نقش حساب باید admin یا super_admin باشد.");
          return;
        }
        if (alive) { setAccessError(""); setAdminReady(true); }
      } catch (e) {
        if (alive) setAccessError("بررسی دسترسی مدیریت ناموفق بود: " + (e?.message || "خطای نامشخص"));
      }
    })();
    return () => { alive = false; };
  }, [navigate]);

  useEffect(() => {
    if (!adminReady) return;
    loadNotifications();
    const timer = setInterval(loadNotifications, 15000);
    return () => clearInterval(timer);
  }, [adminReady, loadNotifications]);

  const processRequest = async (id, action) => {
    if (processingId !== null) return;
    if (!window.confirm(action === "approve" ? "درخواست تأیید و موجودی دمو به‌روزرسانی شود؟" : "این درخواست رد شود؟")) return;
    setProcessingId(id); setError("");
    try {
      const { error: rpcError } = await getSupabase().rpc("admin_process_wallet_request", { p_request_id: id, p_action: action });
      if (rpcError) throw rpcError;
      await loadNotifications();
    } catch (e) { setError(e?.message || "پردازش درخواست ناموفق بود."); }
    finally { setProcessingId(null); }
  };

  const markRead = async (id) => {
    const { error: updateError } = await getSupabase().from("admin_wallet_notifications").update({ read_at: new Date().toISOString() }).eq("id", id);
    if (updateError) { setError(updateError.message); return; }
    setNotifications(old => old.map(item => item.id === id ? { ...item, read_at: new Date().toISOString() } : item));
  };

  if (!adminReady) return <main dir="rtl" style={{minHeight:"60vh",display:"grid",placeItems:"center",padding:24,background:"#071426",color:"#e8eef8"}}>
    <section style={{width:"min(100%,520px)",padding:22,border:"1px solid #35445c",borderRadius:14,background:"#111d31"}}>
      <h2 style={{marginTop:0}}>ورود به مرکز مدیریت</h2>
      <p role="status" style={{lineHeight:1.9}}>{accessError || "در حال بررسی سطح دسترسی حساب…"}</p>
      {accessError && <button type="button" onClick={() => window.location.reload()} style={{padding:"10px 16px",borderRadius:8,border:"1px solid #5b8bd8",background:"#172b49",color:"#fff"}}>تلاش دوباره</button>}
    </section>
  </main>;
  const unread = notifications.filter(item => !item.read_at).length;
  const pending = notifications.filter(item => item.status === "pending").length;

  return <>
    <Navbar />
    <main className="db-account-page" dir="rtl">
      <div className="db-account-page-head">
        <div><span className="db-account-eyebrow">DERBYBET / ADMINISTRATION</span><h1>مرکز مدیریت</h1><p>درخواست‌های مالی آزمایشی کاربران و اعلان‌های جدید.</p></div>
        <button className="db-account-back" type="button" onClick={loadNotifications}><RefreshCw size={15}/> به‌روزرسانی</button>
      </div>
      <div className="db-wallet-layout">
        <aside className="db-wallet-sidebar">
          <div className="db-wallet-side-title"><Bell size={18}/> منوی مدیریت</div>
          <NavLink to="/admin" className={location.pathname === "/admin" ? "active" : ""}>اعلان‌های مالی</NavLink>
          <NavLink to="/admin/posters" className={location.pathname.startsWith("/admin/posters") ? "active" : ""}>مدیریت پوسترها</NavLink>
          <NavLink to="/admin/sports">Sports</NavLink>
          <NavLink to="/admin/leagues">Leagues</NavLink>
          <NavLink to="/admin/matches">Matches</NavLink>
          <NavLink to="/admin/odds">Odds</NavLink>
        </aside>
        {location.pathname.startsWith("/admin/posters") ? <PosterManager /> : <section className="db-wallet-content">
          <div className="db-wallet-summary"><span>در انتظار بررسی: {pending.toLocaleString("en-US")}</span><strong>{unread.toLocaleString("en-US")}</strong><small>اعلان خوانده‌نشده · بروزرسانی خودکار هر ۱۵ ثانیه</small></div>
          <div className="db-wallet-history">
            <h2>درخواست‌های کاربران</h2>
            {loading ? <p className="db-wallet-empty">در حال دریافت اعلان‌ها…</p> : notifications.length === 0 ? <p className="db-wallet-empty">هنوز درخواست مالی آزمایشی ثبت نشده است.</p> :
              <div className="db-admin-notification-list">{notifications.map(item => <article key={item.id} className={"db-admin-notification "+(item.status==="pending"?"unread":"")}>
                <div className="db-admin-notification-top">
                  <span className={"db-admin-notification-kind "+(item.request_type==="deposit"?"deposit":"withdrawal")}>
                    {item.request_type==="deposit" ? <ArrowDownToLine size={15}/> : <ArrowUpFromLine size={15}/>}
                    {item.request_type==="deposit"?"درخواست واریز":"درخواست برداشت"}
                  </span>
                  <time>{new Date(item.created_at).toLocaleString("fa-IR")}</time>
                </div>
                <strong className="db-admin-notification-user">{item.username || "کاربر"}</strong>
                <div className="db-admin-notification-details">
                  <span>شناسه کاربر: <b dir="ltr">{memberIdText(item.member_number)}</b></span>
                  <span>مبلغ پایه: <b>{formatCurrencyFromIRR(Number(item.amount), item.currency || "IRR")}</b></span>
                  <span>کارمزد ۲٪: <b>{item.request_type==="deposit"?"+":"−"} {formatCurrencyFromIRR(Number(item.fee_irr||0), item.currency || "IRR")}</b></span>
                  <span>مبلغ پرداختی/برداشتی: <b>{formatCurrencyFromIRR(Number(item.total_irr||item.amount_irr||item.amount||0), item.currency || "IRR")}</b></span>
                  <span>واحد پول حساب: <b>{item.currency || "IRR"}</b></span>
                  {item.crypto_symbol && <span>ارز دیجیتال: <b>{item.crypto_symbol}</b></span>}
                  {item.wallet_address && <span className="db-admin-wallet-address">آدرس مقصد: <b dir="ltr">{item.wallet_address}</b></span>}
                  <span>وضعیت: <b>{item.status==="pending"?"در انتظار بررسی":item.status==="approved"?"تأیید شده":item.status==="rejected"?"رد شده":"درخواست قدیمی"}</b></span>
                </div>
                {item.status==="pending" && <div className="db-admin-request-actions">
                  <button type="button" className="db-admin-approve" disabled={processingId!==null} onClick={()=>processRequest(item.id,"approve")}>{processingId===item.id?"در حال انجام…":<><Check size={14}/> تأیید و اعمال در موجودی</>}</button>
                  <button type="button" className="db-admin-reject" disabled={processingId!==null} onClick={()=>processRequest(item.id,"reject")}><X size={14}/> رد درخواست</button>
                </div>}
                {!item.read_at && <button type="button" className="db-admin-mark-read" onClick={() => markRead(item.id)}><Check size={14}/> علامت‌گذاری به‌عنوان خوانده‌شده</button>}
              </article>)}</div>}
            {error && <div className="db-wallet-error">{error}</div>}
          </div>
        </section>}
      </div>
    </main>
  </>;
};

export default AdminPage;
