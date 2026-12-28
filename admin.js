import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";

const SUPABASE_URL = "https://mnhrljqoejijuiuhiwni.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_1_lPCnLZJsg6nc3g3i4iMQ_iNEEXXMi";
const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);

const $ = (id) => document.getElementById(id);
const loginPanel = $("loginPanel");
const dashboardPanel = $("dashboardPanel");
const loginForm = $("loginForm");
const loginMessage = $("loginMessage");
const adminIdentity = $("adminIdentity");
let currentRole = null;

async function logAdminActivity(action, entityType, entityId = "", details = {}) {
  try {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    const { error } = await supabase.from("admin_activity_log").insert({
      actor_id: user.id, action, entity_type: entityType,
      entity_id: String(entityId || ""), details
    });
    if (error) console.warn("Admin activity log failed:", error.message);
  } catch (error) {
    console.warn("Admin activity log skipped:", error);
  }
}

function showLogin(message = "") {
  loginPanel.classList.remove("hidden");
  dashboardPanel.classList.add("hidden");
  loginMessage.textContent = message;
}

let analyticsPeriod = "7";
const faNumber = value => Number(value || 0).toLocaleString("fa-IR");
async function loadAnalytics() {
  const message = $("analyticsMessage");
  if (!message) return;
  message.textContent = "در حال دریافت آمار…";
  const from = analyticsPeriod === "all" ? "2000-01-01T00:00:00.000Z" : new Date(Date.now() - Number(analyticsPeriod) * 86400000).toISOString();
  const { data, error } = await supabase.rpc("get_admin_analytics", { p_from: from });
  if (error || !data) {
    message.textContent = "دریافت آمار انجام نشد: " + (error?.message || "خطای نامشخص");
    return;
  }
  $("analyticsUsers").textContent = faNumber(data.total_users);
  $("analyticsMembers").textContent = faNumber(data.member_users);
  $("analyticsNewUsers").textContent = faNumber(data.new_users_period) + " ثبت‌نام در این بازه";
  $("analyticsViews").textContent = faNumber(data.page_views_period);
  $("analyticsToday").textContent = faNumber(data.today_views) + " بازدید امروز";
  $("analyticsVisitors").textContent = faNumber(data.unique_visitors_period);
  $("analyticsSessions").textContent = faNumber(data.sessions_period) + " نشست";
  $("analyticsWebViews").textContent = faNumber(data.web_views_period);
  $("analyticsAppViews").textContent = faNumber(data.app_views_period);
  const daily = Array.isArray(data.daily_views) ? data.daily_views : [];
  const max = Math.max(1, ...daily.map(x => Number(x.views || 0)));
  $("analyticsDaily").innerHTML = daily.length ? daily.slice(-14).map(x => {
    const height = Math.max(5, Math.round(Number(x.views || 0) / max * 100));
    const label = new Date(x.day + "T12:00:00").toLocaleDateString("fa-IR", { day: "numeric", month: "short" });
    return '<div class="analytics-day"><div class="analytics-bar-wrap"><span class="analytics-bar" style="height:' + height + '%" title="' + faNumber(x.views) + ' بازدید"></span></div><small>' + label + '</small><b>' + faNumber(x.views) + '</b></div>';
  }).join("") : '<span class="muted">هنوز بازدیدی در این بازه ثبت نشده است.</span>';
  const pages = Array.isArray(data.top_pages) ? data.top_pages : [];
  const pageNames = { "index.html":"خانه", "news.html":"اخبار", "videos.html":"ویدئوها", "live.html":"نتایج زنده", "competitions.html":"رقابت‌ها", "competition.html":"جدول لیگ", "match.html":"صفحه مسابقه", "article.html":"جزئیات خبر", "video.html":"پخش ویدئو", "profile.html":"پروفایل" };
  $("analyticsTopPages").innerHTML = pages.length ? pages.map(x => '<div class="analytics-page-row"><span>' + (pageNames[x.page] || escapeHtml(x.page)) + '</span><strong>' + faNumber(x.views) + '</strong></div>').join("") : '<span class="muted">هنوز داده‌ای ثبت نشده است.</span>';
  message.textContent = "آمار با موفقیت به‌روزرسانی شد.";
}

function showDashboard(email, role) {
  loginPanel.classList.add("hidden");
  dashboardPanel.classList.remove("hidden");
  adminIdentity.textContent = email + " · " + (role === "super_admin" ? "مدیر اصلی" : "مدیر");
  currentRole = role;
  applyAdminPage();
}
function applyAdminPage() {
  const params = new URLSearchParams(window.location.search);
  const requestedSection = params.get("section");
  const savedSection = (() => { try { return sessionStorage.getItem("derby_admin_section"); } catch { return null; } })();
  const allowedSections = ["home", "analytics", "users", "activity"];
  const section = allowedSections.includes(requestedSection) ? requestedSection
    : (allowedSections.includes(savedSection) ? savedSection : "home");
  try { sessionStorage.setItem("derby_admin_section", section); } catch {}
  const sections = {
    home: $("adminHome"),
    analytics: $("analyticsManager"),
    users: $("usersManager"),
    activity: $("activityManager")
  };
  Object.entries(sections).forEach(([name, element]) => {
    if (element) element.classList.toggle("hidden", name !== section);
  });
  if (section === "analytics") loadAnalytics();
  if (section === "users") loadAdminUsers();
  if (section === "activity") loadAdminActivity();
  if (!sections[section]) {
    sections.home?.classList.remove("hidden");
    ["analytics","users","activity"].forEach(name => sections[name]?.classList.add("hidden"));
  }
}
async function loadAdminActivity() {
  const message = $("adminActivityMessage");
  const list = $("adminActivityList");
  if (!message || !list) return;
  if (!["admin", "super_admin"].includes(currentRole)) {
    message.textContent = "دسترسی مدیریت معتبر نیست.";
    list.replaceChildren();
    return;
  }
  message.textContent = "در حال دریافت گزارش‌ها…";
  const { data, error } = await supabase
    .from("admin_activity_log")
    .select("id,actor_id,action,entity_type,entity_id,details,created_at")
    .order("created_at", { ascending: false })
    .limit(100);
  if (error) {
    message.textContent = "دریافت گزارش‌ها انجام نشد: " + error.message;
    list.replaceChildren();
    return;
  }
  message.textContent = data.length ? faNumber(data.length) + " رویداد اخیر" : "هنوز رویدادی ثبت نشده است.";
  list.replaceChildren();
  if (!data.length) return;
  for (const item of data) {
    const row = document.createElement("article");
    row.className = "article-row";
    const info = document.createElement("div");
    info.className = "article-info";
    const actorName = "مدیر · " + String(item.actor_id || "").slice(0, 8);
    const when = new Date(item.created_at).toLocaleString("fa-IR", { dateStyle: "medium", timeStyle: "short" });
    const details = item.details && item.details.email ? " · " + item.details.email : "";
    const title = document.createElement("strong");
    title.textContent = item.action || "فعالیت مدیریتی";
    const meta = document.createElement("span");
    meta.textContent = actorName + " · " + when + details;
    const type = document.createElement("small");
    type.textContent = "بخش: " + (item.entity_type || "—") + (item.entity_id ? " · شناسه: " + item.entity_id : "");
    info.append(title, meta, type);
    row.append(info);
    list.append(row);
  }
}
$("refreshAdminActivityButton")?.addEventListener("click", loadAdminActivity);


function escapeHtml(value = "") {
  return String(value).replace(/[&<>"']/g, (c) => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
}
$("refreshAnalyticsButton")?.addEventListener("click", loadAnalytics);
document.querySelectorAll("[data-analytics-period]").forEach(button => button.addEventListener("click", () => {
  analyticsPeriod = button.dataset.analyticsPeriod;
  document.querySelectorAll("[data-analytics-period]").forEach(item => item.classList.toggle("is-active", item === button));
  loadAnalytics();
}));

// Keep the selected admin section when the page reloads or auth state is rechecked.
document.querySelectorAll('a[href*="section="]').forEach(link => {
  link.addEventListener("click", () => {
    try {
      const next = new URL(link.href, window.location.href).searchParams.get("section");
      if (next) sessionStorage.setItem("derby_admin_section", next);
    } catch {}
  });
});

loginForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  loginMessage.textContent = "در حال بررسی حساب…";
  const { data, error } = await supabase.auth.signInWithPassword({
    email: new FormData(loginForm).get("email"),
    password: new FormData(loginForm).get("password")
  });
  if (error) {
    loginMessage.textContent = "ورود انجام نشد؛ ایمیل و رمز عبور را بررسی کن.";
    return;
  }
  await verifySession(data.session);
});
async function verifySession(session) {
  if (!session?.user) {
    currentRole = null;
    showLogin();
    return;
  }
  const { data: profile, error } = await supabase.from("profiles").select("role").eq("id", session.user.id).single();
  if (error || !profile || !["admin","super_admin"].includes(profile.role)) {
    await supabase.auth.signOut();
    showLogin("این حساب دسترسی مدیریت DERBY را ندارد.");
    return;
  }
  showDashboard(session.user.email || "حساب مدیر", profile.role);
  try {
    const key = "derby_admin_audit_session_" + session.user.id;
    if (sessionStorage.getItem(key) !== session.access_token) {
      sessionStorage.setItem(key, session.access_token);
      await supabase.from("admin_activity_log").insert({
        actor_id: session.user.id,
        action: "ورود به پنل مدیریت",
        entity_type: "admin_session",
        details: { email: session.user.email || "" }
      });
    }
  } catch (error) {
    console.warn("Admin activity log skipped:", error);
  }
}

$("logoutButton").addEventListener("click", async () => {
  await supabase.auth.signOut();
  showLogin("از حساب مدیریت خارج شدی.");
});





let adminUsersCache = [];
function formatUserDate(value) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleString("fa-IR");
}
function renderAdminUsers() {
  const list = $("usersList");
  const query = ($("usersSearch")?.value || "").trim().toLocaleLowerCase();
  const rows = adminUsersCache.filter(user => [
    user.member_number, user.first_name, user.last_name, user.email, user.phone, user.favorite_team
  ].some(value => String(value || "").toLocaleLowerCase().includes(query)));
  $("usersCount").textContent = faNumber(rows.length) + " کاربر";
  if (!rows.length) {
    list.innerHTML = '<div class="empty-state">کاربری با این مشخصات پیدا نشد.</div>';
    return;
  }
  list.innerHTML = rows.map(user => {
    const name = [user.first_name, user.last_name].filter(Boolean).join(" ") || "بدون نام";
    const roleLabel = user.role === "super_admin" ? "مدیر ارشد" : user.role === "admin" ? "مدیر" : "کاربر";
    return '<article class="admin-user-row"><div class="admin-user-number"><small>شناسه عضویت</small><strong>' + escapeHtml(faNumber(user.member_number)) + '</strong></div><div class="admin-user-info"><strong>' + escapeHtml(name) + '</strong><span>ایمیل: <b dir="ltr">' + escapeHtml(user.email || "—") + '</b></span><span>موبایل: <b dir="ltr">' + escapeHtml(user.phone || "—") + '</b></span><span>تاریخ تولد: ' + escapeHtml(user.birth_date ? new Date(user.birth_date + "T00:00:00").toLocaleDateString("en-GB") : "—") + '</span><span>تیم محبوب: ' + escapeHtml(user.favorite_team || "—") + '</span><small>عضویت: ' + escapeHtml(formatUserDate(user.created_at)) + ' · ' + roleLabel + (user.email_confirmed_at ? ' · ایمیل تأییدشده' : ' · ایمیل تأییدنشده') + '</small></div></article>';
  }).join("");
}
async function loadAdminUsers() {
  const message = $("usersMessage");
  const list = $("usersList");
  if (!message || !list) return;
  message.textContent = "در حال دریافت فهرست کاربران…";
  list.replaceChildren();
  const { data, error } = await supabase.rpc("get_admin_users");
  if (error) {
    message.textContent = "دریافت کاربران انجام نشد: " + error.message;
    return;
  }
  adminUsersCache = data || [];
  message.textContent = "اطلاعات کاربران با موفقیت دریافت شد.";
  renderAdminUsers();
}
$("refreshUsersButton")?.addEventListener("click", loadAdminUsers);
$("usersSearch")?.addEventListener("input", renderAdminUsers);

// Initialize authentication only after every admin manager has finished declaring its elements and handlers.
supabase.auth.onAuthStateChange((_event, session) => {
  queueMicrotask(() => verifySession(session));
});
const { data: initialSession } = await supabase.auth.getSession();
await verifySession(initialSession.session);
