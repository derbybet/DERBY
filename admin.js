import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";

const SUPABASE_URL = "https://mnhrljqoejijuiuhiwni.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_1_lPCnLZJsg6nc3g3i4iMQ_iNEEXXMi";
const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);

const $ = (id) => document.getElementById(id);
// Convert large raster uploads to efficient WebP while preserving GIFs and unsupported formats.
async function optimizeImage(file, maxDimension = 1920, quality = 0.82) {
  if (!file || !(file.type === "image/jpeg" || file.type === "image/png" || file.type === "image/webp") || typeof createImageBitmap !== "function") return file;
  let bitmap;
  try {
    bitmap = await createImageBitmap(file);
    const scale = Math.min(1, maxDimension / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext("2d", { alpha: true });
    if (!context) return file;
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise(resolve => canvas.toBlob(resolve, "image/webp", quality));
    if (!blob || blob.type !== "image/webp" || blob.size >= file.size) return file;
    const dot = file.name.lastIndexOf(".");
    const baseName = (dot > 0 ? file.name.slice(0, dot) : file.name) || "image";
    return new File([blob], baseName + ".webp", { type: "image/webp", lastModified: Date.now() });
  } catch (error) {
    console.warn("Image optimization skipped:", error);
    return file;
  } finally {
    bitmap?.close?.();
  }
}
function imageExtension(file) {
  if (file.type === "image/webp") return "webp";
  return (file.name.split(".").pop() || "jpg").toLowerCase().replace(/[^a-z0-9]/g, "") || "jpg";
}

async function optimizeExistingImages() {
  const button = $("optimizeOldImagesButton");
  const message = $("optimizeOldImagesMessage");
  if (currentRole !== "admin" && currentRole !== "super_admin") {
    message.textContent = "برای اجرای این عملیات باید وارد حساب مدیر شوی.";
    return;
  }
  button.disabled = true;
  let converted = 0, skipped = 0, updatedRows = 0, failed = 0;
  try {
    message.textContent = "در حال بررسی تصاویر خبرها، کاورها و پوسترهای قبلی…";
    const [articlesResult, videosResult, postersResult] = await Promise.all([
      supabase.from("articles").select("id,image_url,body_fa,body_en"),
      supabase.from("videos").select("id,cover_url"),
      supabase.from("match_posters").select("id,image_url")
    ]);
    for (const result of [articlesResult, videosResult, postersResult]) {
      if (result.error) throw result.error;
    }
    const articles = articlesResult.data || [];
    const videos = videosResult.data || [];
    const posters = postersResult.data || [];
    const found = new Map();
    const addUrl = (value) => {
      if (!value || typeof value !== "string") return;
      const matches = value.match(/https:\/\/mnhrljqoejijuiuhiwni\.supabase\.co\/storage\/v1\/object\/public\/news-images\/[^\s)"'<>]+/g) || [];
      for (const raw of matches) {
        const clean = raw.replace(/[.,;]+$/, "");
        try {
          const parsed = new URL(clean);
          const prefix = "/storage/v1/object/public/news-images/";
          if (parsed.origin !== SUPABASE_URL || !parsed.pathname.startsWith(prefix)) continue;
          const path = decodeURIComponent(parsed.pathname.slice(prefix.length));
          if (!/^(articles|article-inline|video-covers|match-posters)\//.test(path)) continue;
          if (!/\.(jpe?g|png)$/i.test(path)) continue;
          found.set(clean, path);
        } catch {}
      }
    };
    for (const row of articles) { addUrl(row.image_url); addUrl(row.body_fa); addUrl(row.body_en); }
    for (const row of videos) addUrl(row.cover_url);
    for (const row of posters) addUrl(row.image_url);
    if (!found.size) {
      message.textContent = "تصویر قدیمیِ قابل تبدیل پیدا نشد؛ فایل‌های WebP و GIF دست‌نخورده باقی می‌مانند.";
      return;
    }
    const replacements = new Map();
    let index = 0;
    for (const [oldUrl, oldPath] of found) {
      index++;
      message.textContent = "در حال فشرده‌سازی تصویر " + index + " از " + found.size + "…";
      try {
        const { data, error } = await supabase.storage.from("news-images").download(oldPath);
        if (error || !data) { failed++; continue; }
        const ext = oldPath.toLowerCase().endsWith(".png") ? "png" : "jpg";
        const source = new File([data], oldPath.split("/").pop() || ("image." + ext), { type: data.type || (ext === "png" ? "image/png" : "image/jpeg") });
        const optimized = await optimizeImage(source, 1600, 0.80);
        if (optimized === source || optimized.size >= source.size || optimized.type !== "image/webp") { skipped++; continue; }
        const folder = oldPath.slice(0, oldPath.lastIndexOf("/") + 1);
        const newPath = folder + crypto.randomUUID() + ".webp";
        const { error: uploadError } = await supabase.storage.from("news-images").upload(newPath, optimized, {
          cacheControl: "31536000", upsert: false, contentType: "image/webp"
        });
        if (uploadError) { failed++; continue; }
        const newUrl = supabase.storage.from("news-images").getPublicUrl(newPath).data.publicUrl;
        replacements.set(oldUrl, newUrl);
        converted++;
      } catch (error) {
        console.error("Existing image optimization failed:", oldPath, error);
        failed++;
      }
    }
    const replaceText = (value) => {
      if (!value || !replacements.size) return value;
      let next = value;
      for (const [oldUrl, newUrl] of replacements) next = next.split(oldUrl).join(newUrl);
      return next;
    };
    for (const row of articles) {
      const patch = {};
      const image_url = replaceText(row.image_url);
      const body_fa = replaceText(row.body_fa);
      const body_en = replaceText(row.body_en);
      if (image_url !== row.image_url) patch.image_url = image_url;
      if (body_fa !== row.body_fa) patch.body_fa = body_fa;
      if (body_en !== row.body_en) patch.body_en = body_en;
      if (Object.keys(patch).length) {
        const { error } = await supabase.from("articles").update(patch).eq("id", row.id);
        if (error) failed++; else updatedRows++;
      }
    }
    for (const row of videos) {
      const cover_url = replaceText(row.cover_url);
      if (cover_url !== row.cover_url) {
        const { error } = await supabase.from("videos").update({ cover_url }).eq("id", row.id);
        if (error) failed++; else updatedRows++;
      }
    }
    for (const row of posters) {
      const image_url = replaceText(row.image_url);
      if (image_url !== row.image_url) {
        const { error } = await supabase.from("match_posters").update({ image_url }).eq("id", row.id);
        if (error) failed++; else updatedRows++;
      }
    }
    message.textContent = "پایان عملیات: " + converted + " تصویر به WebP تبدیل شد؛ " + skipped + " تصویر نیاز به تبدیل نداشت؛ " + updatedRows + " رکورد به‌روزرسانی شد؛ " + failed + " مورد ناموفق بود. فایل‌های اصلی حذف نشده‌اند.";
  } catch (error) {
    console.error("Existing image optimization error:", error);
    message.textContent = "عملیات کامل نشد: " + (error.message || "خطای نامشخص") + ". فایل‌های اصلی حفظ شده‌اند.";
  } finally {
    button.disabled = false;
  }
}

const loginPanel = $("loginPanel");
const dashboardPanel = $("dashboardPanel");
const loginForm = $("loginForm");
const loginMessage = $("loginMessage");
const adminIdentity = $("adminIdentity");
const articleForm = $("articleForm");
const articleMessage = $("articleMessage");
const articlesMessage = $("articlesMessage");
const articleList = $("articleList");
const imageFile = $("imageFile");
const imagePreview = $("imagePreview");
const imageUrlField = $("imageUrl");
let selectedImageFile = null;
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
  loadArticles();
  loadPendingComments();
  loadVideos();
  applyAdminPage();
}
function applyAdminPage() {
  const params = new URLSearchParams(window.location.search);
  const requestedSection = params.get("section");
  const savedSection = (() => { try { return sessionStorage.getItem("derby_admin_section"); } catch { return null; } })();
  const allowedSections = ["home", "news", "videos", "posters", "comments", "analytics", "matches", "users", "activity"];
  const section = allowedSections.includes(requestedSection) ? requestedSection
    : (allowedSections.includes(savedSection) ? savedSection : "home");
  try { sessionStorage.setItem("derby_admin_section", section); } catch {}
  const sections = {
    home: $("adminHome"),
    news: $("newsManager"),
    videos: $("videoManager"),
    posters: $("posterManager"),
    comments: $("commentsManager"),
    analytics: $("analyticsManager"),
    matches: $("matchesManager"),
    users: $("usersManager"),
    activity: $("activityManager")
  };
  Object.entries(sections).forEach(([name, element]) => {
    if (element) element.classList.toggle("hidden", name !== section);
  });
  if (section === "analytics") loadAnalytics();
  if (section === "matches") loadDemoMatches();
  if (section === "users") loadAdminUsers();
  if (section === "activity") loadAdminActivity();
  if (!sections[section]) {
    sections.home?.classList.remove("hidden");
    ["news","videos","posters","comments","analytics","matches","users","activity"].forEach(name => sections[name]?.classList.add("hidden"));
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

async function loadDemoMatches() {
  const message = $("demoMatchesMessage");
  const list = $("demoMatchesList");
  if (!message || !list) return;
  if (!["admin", "super_admin"].includes(currentRole)) {
    message.textContent = "برای مشاهده و ثبت نتیجه باید وارد حساب مدیریت شوی.";
    list.replaceChildren();
    return;
  }
  message.textContent = "در حال دریافت مسابقات آزمایشی…";
  list.replaceChildren();
  const { data, error } = await supabase.from("derby_preview_matches").select("id,sport,league,home,away,kickoff_label,match_status,home_score,away_score").order("created_at", { ascending: false });
  if (error) {
    message.textContent = "دریافت مسابقات انجام نشد: " + error.message;
    return;
  }
  if (!data?.length) {
    message.textContent = "مسابقه‌ای در فهرست وجود ندارد.";
    return;
  }
  message.textContent = data.length + " مسابقه آزمایشی";
  data.forEach(match => {
    const card = document.createElement("article");
    card.className = "article-row";
    const info = document.createElement("div");
    info.className = "article-info";
    const title = document.createElement("strong");
    title.textContent = match.home + " - " + match.away;
    const meta = document.createElement("span");
    meta.textContent = [match.league, match.kickoff_label, match.sport].filter(Boolean).join(" · ");
    const status = document.createElement("small");
    status.textContent = match.match_status === "finished" ? "نتیجه ثبت‌شده: " + match.home_score + " - " + match.away_score : "در انتظار ثبت نتیجه";
    info.append(title, meta, status);
    const controls = document.createElement("div");
    controls.className = "form-actions";
    controls.style.marginTop = "12px";
    const homeScore = document.createElement("input");
    homeScore.type = "number"; homeScore.min = "0"; homeScore.step = "1";
    homeScore.inputMode = "numeric"; homeScore.setAttribute("aria-label", "نتیجه " + match.home);
    homeScore.placeholder = match.home; homeScore.value = match.home_score ?? "";
    const awayScore = document.createElement("input");
    awayScore.type = "number"; awayScore.min = "0"; awayScore.step = "1";
    awayScore.inputMode = "numeric"; awayScore.setAttribute("aria-label", "نتیجه " + match.away);
    awayScore.placeholder = match.away; awayScore.value = match.away_score ?? "";
    const save = document.createElement("button");
    save.type = "button"; save.className = "primary"; save.textContent = match.match_status === "finished" ? "ویرایش نتیجه" : "ثبت نتیجه";
    save.addEventListener("click", async () => {
      if (!["admin", "super_admin"].includes(currentRole)) { message.textContent = "دسترسی مدیریت معتبر نیست."; return; }
      const hs = homeScore.value.trim(), as = awayScore.value.trim();
      if (!/^\d+$/.test(hs) || !/^\d+$/.test(as)) { message.textContent = "برای هر دو تیم نتیجه عددی صفر یا بیشتر وارد کن."; return; }
      save.disabled = true; message.textContent = "در حال ذخیره نتیجه آزمایشی…";
      const { error: updateError } = await supabase.from("derby_preview_matches").update({
        home_score: Number(hs), away_score: Number(as), match_status: "finished",
        result_updated_at: new Date().toISOString(), result_source: "manual_demo"
      }).eq("id", match.id);
      save.disabled = false;
      if (updateError) { message.textContent = "ثبت نتیجه ناموفق بود: " + updateError.message; return; }
      message.textContent = "نتیجه آزمایشی " + match.home + " - " + match.away + " ذخیره شد.";
      await loadDemoMatches();
    });
    controls.append(homeScore, awayScore, save);
    card.append(info, controls);
    list.append(card);
  });
}
$("refreshDemoMatchesButton")?.addEventListener("click", loadDemoMatches);

function escapeHtml(value = "") {
  return String(value).replace(/[&<>"']/g, (c) => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
}
function resetArticleForm() {
  articleForm.reset();
  selectedImageFile = null;
  imagePreview.src = "";
  imagePreview.classList.add("hidden");
  articleForm.elements.id.value = "";
  articleMessage.textContent = "";
  articleForm.classList.remove("hidden");
  $("titleFa").focus();
}
function closeArticleForm() {
  articleForm.reset();
  articleForm.elements.id.value = "";
  articleForm.classList.add("hidden");
  articleMessage.textContent = "";
}
function formPayload(status) {
  const f = articleForm.elements;
  return {
    title_fa: f.title_fa.value.trim(),
    summary_fa: f.summary_fa.value.trim(),
    body_fa: f.body_fa.value.trim(),
    title_en: f.title_en.value.trim(),
    summary_en: f.summary_en.value.trim(),
    body_en: f.body_en.value.trim(),
    category: f.category.value.trim() || "عمومی",
    image_url: imageUrlField.value.trim(),
    status,
    published_at: status === "published" ? new Date().toISOString() : null
  };
}
async function loadArticles() {
  articlesMessage.textContent = "در حال دریافت خبرها…";
  const { data, error } = await supabase.from("articles").select("*").order("created_at", { ascending: false });
  if (error) {
    articlesMessage.textContent = "دریافت خبرها ناموفق بود. اگر جدول اخبار را نساخته‌ای، ابتدا دستور SQL را اجرا کن. جزئیات: " + error.message;
    articleList.innerHTML = "";
    return;
  }
  articlesMessage.textContent = data.length ? data.length + " خبر ثبت شده است." : "هنوز خبری ثبت نشده است.";
  if (!data.length) {
    articleList.innerHTML = '<div class="empty-state">هنوز خبری نداری. روی «خبر جدید» بزن و اولین خبر DERBY را بنویس.</div>';
    return;
  }
  articleList.innerHTML = data.map((a) => `
    <article class="article-row">
      <div class="article-info">
        <strong>${escapeHtml(a.title_fa)}</strong>
        <span>${escapeHtml(a.category)} · ${new Date(a.created_at).toLocaleDateString("fa-IR")}</span>
        <small class="article-status ${a.status === "published" ? "published" : "draft"}">${a.status === "published" ? "منتشرشده" : "پیش‌نویس"}</small>
      </div>
      <div class="article-actions">
        <button class="secondary edit-article" data-id="${a.id}" type="button">ویرایش</button>
        ${a.status !== "published" ? '<button class="primary approve-article" data-id="' + a.id + '" type="button">تأیید و انتشار</button>' : ""}
        <button class="secondary delete-article" data-id="${a.id}" type="button">حذف</button>
      </div>
    </article>`).join("");
  articleList.querySelectorAll(".edit-article").forEach((b) => b.addEventListener("click", () => editArticle(data.find((a) => a.id === b.dataset.id))));
  articleList.querySelectorAll(".delete-article").forEach((b) => b.addEventListener("click", () => deleteArticle(b.dataset.id)));
  articleList.querySelectorAll(".approve-article").forEach((b) => b.addEventListener("click", () => approveArticle(b.dataset.id)));
}
function editArticle(a) {
  if (!a) return;
  const f = articleForm.elements;
  for (const key of ["id","title_fa","summary_fa","body_fa","title_en","summary_en","body_en","category"]) f[key].value = a[key] || "";
  imageUrlField.value = a.image_url || "";
  selectedImageFile = null;
  if (a.image_url) { imagePreview.src = a.image_url; imagePreview.classList.remove("hidden"); }
  else { imagePreview.src = ""; imagePreview.classList.add("hidden"); }
  articleMessage.textContent = a.status === "published" ? "این خبر منتشر شده است؛ با ذخیره دوباره تغییرات آن اعمال می‌شود." : "این پیش‌نویس را ویرایش کن.";
  articleForm.classList.remove("hidden");
  articleForm.scrollIntoView({ behavior: "smooth", block: "start" });
}
async function saveArticle(status) {
  if (!articleForm.reportValidity()) return;
  articleMessage.textContent = "در حال آماده‌سازی عکس و ذخیره خبر…";
  if (selectedImageFile) {
    if (selectedImageFile.size > 5 * 1024 * 1024) { articleMessage.textContent = "حجم عکس باید کمتر از ۵ مگابایت باشد."; return; }
    const optimizedImage = await optimizeImage(selectedImageFile);
    const path = `articles/${crypto.randomUUID()}.${imageExtension(optimizedImage)}`;
    const { error: uploadError } = await supabase.storage.from("news-images").upload(path, optimizedImage, { cacheControl: "31536000", upsert: false, contentType: optimizedImage.type || selectedImageFile.type });
    if (uploadError) { articleMessage.textContent = "آپلود عکس انجام نشد: " + uploadError.message + "؛ تنظیمات فضای ذخیره عکس را بررسی کن."; return; }
    imageUrlField.value = supabase.storage.from("news-images").getPublicUrl(path).data.publicUrl;
  }
  const payload = formPayload(status);
  if (!payload.title_fa) return;
  articleMessage.textContent = "در حال ذخیره…";
  const id = articleForm.elements.id.value;
  let result;
  if (id) {
    result = await supabase.from("articles").update(payload).eq("id", id).select().single();
  } else {
    result = await supabase.from("articles").insert({ ...payload, created_by: (await supabase.auth.getUser()).data.user?.id }).select().single();
  }
  if (result.error) {
    articleMessage.textContent = "ذخیره انجام نشد: " + result.error.message;
    return;
  }
  await logAdminActivity(id ? "ویرایش خبر" : (status === "published" ? "ایجاد و انتشار خبر" : "ایجاد پیش‌نویس خبر"), "article", result.data?.id || id, { status, title: payload.title_fa });
  articleMessage.textContent = status === "published" ? "خبر منتشر شد." : "پیش‌نویس ذخیره شد.";
  closeArticleForm();
  await loadArticles();
  await loadPendingComments();
}
async function approveArticle(id) {
  if (!confirm("این خبر منتشر شود و برای همه کاربران قابل مشاهده باشد؟")) return;
  const { error } = await supabase.from("articles").update({ status: "published", published_at: new Date().toISOString() }).eq("id", id);
  if (error) { articlesMessage.textContent = "انتشار انجام نشد: " + error.message; return; }
  await logAdminActivity("انتشار خبر", "article", id);
  articlesMessage.textContent = "خبر با تأیید مدیر منتشر شد.";
  await loadArticles();
}
async function deleteArticle(id) {
  if (!confirm("این خبر برای همیشه حذف شود؟")) return;
  const { error } = await supabase.from("articles").delete().eq("id", id);
  if (error) {
    articlesMessage.textContent = "حذف انجام نشد: " + error.message;
    return;
  }
  await logAdminActivity("حذف خبر", "article", id);
  await loadArticles();
  await loadPendingComments();
}

imageFile.addEventListener("change", () => {
  selectedImageFile = imageFile.files?.[0] || null;
  if (!selectedImageFile) return;
  if (!selectedImageFile.type.startsWith("image/")) {
    selectedImageFile = null;
    imageFile.value = "";
    articleMessage.textContent = "لطفاً یک فایل تصویری انتخاب کن.";
    return;
  }
  imagePreview.src = URL.createObjectURL(selectedImageFile);
  imagePreview.classList.remove("hidden");
});


const bodyImageFile = $("bodyImageFile");
let activeBodyEditor = $("bodyFa");
$("bodyFa").addEventListener("focus", () => { activeBodyEditor = $("bodyFa"); });
$("bodyEn").addEventListener("focus", () => { activeBodyEditor = $("bodyEn"); });
$("insertBodyImage").addEventListener("click", () => { activeBodyEditor = $("bodyFa"); bodyImageFile.click(); });
$("insertBodyImageEn").addEventListener("click", () => { activeBodyEditor = $("bodyEn"); bodyImageFile.click(); });
bodyImageFile.addEventListener("change", async () => {
 const file = bodyImageFile.files?.[0]; bodyImageFile.value = "";
 if (!file) return;
 if (!file.type.startsWith("image/")) { articleMessage.textContent = "لطفاً یک فایل تصویری انتخاب کن."; return; }
 if (file.size > 5 * 1024 * 1024) { articleMessage.textContent = "حجم عکس باید کمتر از ۵ مگابایت باشد."; return; }
 articleMessage.textContent = "در حال آپلود عکس داخل متن…";
 const optimizedImage = await optimizeImage(file);
 const path = "article-inline/" + crypto.randomUUID() + "." + imageExtension(optimizedImage);
 const { error } = await supabase.storage.from("news-images").upload(path, optimizedImage, { cacheControl: "31536000", upsert: false, contentType: optimizedImage.type || file.type });
 if (error) { articleMessage.textContent = "آپلود عکس انجام نشد: " + error.message; return; }
 const url = supabase.storage.from("news-images").getPublicUrl(path).data.publicUrl;
 const editor = activeBodyEditor || $("bodyFa");
 const markdown = "\n\n![عکس خبر](" + url + ")\n\n";
 const start = editor.selectionStart ?? editor.value.length;
 const end = editor.selectionEnd ?? start;
 editor.setRangeText(markdown, start, end, "end");
 editor.focus();
 articleMessage.textContent = "عکس داخل متن قرار گرفت؛ حالا می‌توانی نوشتن را ادامه بدهی.";
});


const pendingCommentsList=$("pendingCommentsList");
const commentsAdminMessage=$("commentsAdminMessage");
async function loadPendingComments(){
 if(!pendingCommentsList)return;
 commentsAdminMessage.textContent="در حال دریافت نظرات…";
 const {data,error}=await supabase.from("article_comments").select("id,body,created_at,article_id,user_id").eq("status","pending").order("created_at",{ascending:true});
 if(error){commentsAdminMessage.textContent="دریافت نظرات انجام نشد: "+error.message;return;}
 if(!data.length){commentsAdminMessage.textContent="هیچ نظر در انتظاری وجود ندارد.";pendingCommentsList.innerHTML="";return;}
 const articleIds=[...new Set(data.map(x=>x.article_id))];
 const {data:articles}=await supabase.from("articles").select("id,title_fa").in("id",articleIds);
 const titles=Object.fromEntries((articles||[]).map(x=>[x.id,x.title_fa]));
 pendingCommentsList.innerHTML=data.map(c=>'<article class="pending-comment"><div><strong>'+escapeHtml(titles[c.article_id]||"خبر حذف‌شده")+'</strong><p>'+escapeHtml(c.body).replace(/\n/g,"<br>")+'</p><small>'+new Date(c.created_at).toLocaleString("fa-IR")+'</small></div><div class="article-actions"><button class="primary approve-comment" data-id="'+c.id+'" type="button">تأیید</button><button class="secondary reject-comment" data-id="'+c.id+'" type="button">رد</button><button class="secondary delete-comment" data-id="'+c.id+'" type="button">حذف</button></div></article>').join("");
 pendingCommentsList.querySelectorAll(".approve-comment").forEach(b=>b.addEventListener("click",()=>moderateComment(b.dataset.id,"approved")));
 pendingCommentsList.querySelectorAll(".reject-comment").forEach(b=>b.addEventListener("click",()=>moderateComment(b.dataset.id,"rejected")));
 pendingCommentsList.querySelectorAll(".delete-comment").forEach(b=>b.addEventListener("click",()=>deleteComment(b.dataset.id)));
 commentsAdminMessage.textContent=data.length+" نظر در انتظار بررسی است.";
}
async function moderateComment(id,status){
 const {error}=await supabase.from("article_comments").update({status}).eq("id",id);
 if(error){commentsAdminMessage.textContent="عملیات انجام نشد: "+error.message;return;}
 await logAdminActivity(status === "approved" ? "تأیید نظر" : "رد نظر", "article_comment", id, { status });
 await loadPendingComments();
}
async function deleteComment(id){
 if(!confirm("این نظر برای همیشه حذف شود؟"))return;
 const {error}=await supabase.from("article_comments").delete().eq("id",id);
 if(error){commentsAdminMessage.textContent="حذف انجام نشد: "+error.message;return;}
 await logAdminActivity("حذف نظر", "article_comment", id);
 await loadPendingComments();
}
$("refreshCommentsButton").addEventListener("click",loadPendingComments);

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
  closeArticleForm();
  showLogin("از حساب مدیریت خارج شدی.");
});
$("newArticleButton").addEventListener("click", resetArticleForm);
$("cancelArticleButton").addEventListener("click", closeArticleForm);
$("saveDraftButton").addEventListener("click", () => saveArticle("draft"));
$("publishArticleButton").addEventListener("click", (event) => {
  event.preventDefault();
  saveArticle("published");
});
$("refreshArticlesButton").addEventListener("click", loadArticles);
$("optimizeOldImagesButton").addEventListener("click", optimizeExistingImages);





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

// Video management
const videoForm=$("videoForm");
const videoFile=$("videoFile");
const videoCover=$("videoCover");
const videoCoverPreview=$("videoCoverPreview");
const videoMessage=$("videoMessage");
const videosMessage=$("videosMessage");
const videoList=$("videoList");
let selectedVideoFile=null;
let selectedVideoCover=null;
let editingVideo=null;
const saveVideoButton=$("saveVideoButton");
const cancelVideoEditButton=$("cancelVideoEditButton");

videoFile.addEventListener("change",()=>{
 selectedVideoFile=videoFile.files?.[0]||null;
 if(!selectedVideoFile)return;
 if(editingVideo)$("videoUrl").value="";
 if(!selectedVideoFile.type.startsWith("video/")||selectedVideoFile.size>50*1024*1024){
  videoMessage.textContent="فایل باید ویدئو و حداکثر ۵۰ مگابایت باشد.";
  selectedVideoFile=null;videoFile.value="";
 }
});
videoCover.addEventListener("change",()=>{
 selectedVideoCover=videoCover.files?.[0]||null;
 if(!selectedVideoCover){videoCoverPreview.classList.add("hidden");return;}
 if(!selectedVideoCover.type.startsWith("image/")||selectedVideoCover.size>5*1024*1024){
  videoMessage.textContent="کاور باید عکس و حداکثر ۵ مگابایت باشد.";
  selectedVideoCover=null;videoCover.value="";return;
 }
 videoCoverPreview.src=URL.createObjectURL(selectedVideoCover);
 videoCoverPreview.classList.remove("hidden");
});
async function loadVideos(){
 if(!videoList)return;
 videosMessage.textContent="در حال دریافت ویدئوها…";
 const {data,error}=await supabase.from("videos").select("*").order("created_at",{ascending:false});
 if(error){videosMessage.textContent="دریافت ویدئوها انجام نشد: "+error.message;videoList.innerHTML="";return;}
 videosMessage.textContent=data.length+" ویدئو ثبت شده است.";
 if(!data.length){videoList.innerHTML='<div class="empty-state">هنوز ویدئویی ثبت نشده است.</div>';return;}
 videoList.innerHTML=data.map(v=>'<article class="video-row">'+(v.cover_url?'<img class="video-admin-thumb" src="'+escapeHtml(v.cover_url)+'" alt="کاور '+escapeHtml(v.title_fa)+'" loading="lazy">':'<div class="video-admin-thumb video-admin-no-thumb">▶</div>')+'<div><strong>'+escapeHtml(v.title_fa)+'</strong><small>'+escapeHtml(v.category||"سایر")+' · '+(v.source_type==="upload"?"فایل آپلودشده":"لینک سایت")+' · '+(v.status==="published"?"منتشرشده":"پیش‌نویس")+(v.cover_url?" · کاور ثبت شده":" · بدون کاور") +'</small></div><div class="article-actions"><button class="secondary edit-video" data-id="'+v.id+'" type="button">ویرایش ویدئو</button>'+(v.status!=="published"?'<button class="primary approve-video" data-id="'+v.id+'" type="button">تأیید و انتشار</button>':'')+'<button class="secondary delete-video" data-id="'+v.id+'" type="button">حذف</button></div></article>').join("");
 videoList.querySelectorAll(".delete-video").forEach(b=>b.addEventListener("click",()=>deleteVideo(b.dataset.id)));
 videoList.querySelectorAll(".approve-video").forEach(b=>b.addEventListener("click",()=>approveVideo(b.dataset.id)));
 videoList.querySelectorAll(".edit-video").forEach(b=>b.addEventListener("click",()=>editVideo(b.dataset.id,data)));
}
function editVideo(id,data){
 const v=data.find(x=>String(x.id)===String(id));if(!v)return;
 editingVideo=v;$("videoTitle").value=v.title_fa||"";$("videoDescription").value=v.description_fa||"";$("videoCategory").value=v.category||"سایر";$("videoUrl").value=v.video_url||"";
 videoFile.value="";videoCover.value="";selectedVideoFile=null;selectedVideoCover=null;
 if(v.cover_url){videoCoverPreview.src=v.cover_url;videoCoverPreview.classList.remove("hidden");}else{videoCoverPreview.removeAttribute("src");videoCoverPreview.classList.add("hidden");}
 saveVideoButton.textContent="انتشار ویدئو با تأیید من";cancelVideoEditButton.classList.remove("hidden");
 videoMessage.textContent="در حال ویرایش؛ برای حفظ فیلم یا کاور فعلی، فایل یا عکس جدید انتخاب نکن.";
 videoForm.scrollIntoView({behavior:"smooth",block:"start"});
}
function resetVideoEdit(){editingVideo=null;videoForm.reset();selectedVideoFile=null;selectedVideoCover=null;videoCoverPreview.removeAttribute("src");videoCoverPreview.classList.add("hidden");saveVideoButton.textContent="انتشار ویدئو با تأیید من";cancelVideoEditButton.classList.add("hidden");videoMessage.textContent="";}
cancelVideoEditButton.addEventListener("click",resetVideoEdit);
async function approveVideo(id){
 if(!confirm("این ویدئو منتشر شود و برای همه کاربران قابل مشاهده باشد؟"))return;
 const {error}=await supabase.from("videos").update({status:"published"}).eq("id",id);
 if(error){videosMessage.textContent="انتشار انجام نشد: "+error.message;return;}
 await logAdminActivity("انتشار ویدئو", "video", id);
 videosMessage.textContent="ویدئو با تأیید مدیر منتشر شد.";
 await loadVideos();
}
async function deleteVideo(id){
 if(!confirm("این ویدئو از فهرست حذف شود؟"))return;
 const {error}=await supabase.from("videos").delete().eq("id",id);
 if(error){videosMessage.textContent="حذف انجام نشد: "+error.message;return;}
 await logAdminActivity("حذف ویدئو", "video", id);
 await loadVideos();
}
videoForm.addEventListener("submit",async e=>{
 e.preventDefault();
 const desiredStatus=e.submitter?.dataset.status==="published"?"published":"draft";
 const title=$("videoTitle").value.trim(),url=$("videoUrl").value.trim();
 if(!title){videoMessage.textContent="عنوان ویدئو را وارد کن.";return;}
 if(!selectedVideoFile&&!url&&!editingVideo){videoMessage.textContent="یک فایل از گوشی انتخاب کن یا لینک ویدئو را وارد کن.";return;}
 if(selectedVideoFile&&url){videoMessage.textContent="برای هر ویدئو فقط یکی از دو روش فایل یا لینک را انتخاب کن.";return;}
 if(url&&!/^https:\/\//i.test(url)){videoMessage.textContent="لینک باید با https:// شروع شود.";return;}
 videoMessage.textContent="در حال آماده‌سازی ویدئو…";
 let videoUrl=url||(editingVideo?editingVideo.video_url:""),sourceType=editingVideo?editingVideo.source_type:"link",coverUrl=editingVideo?editingVideo.cover_url:null,uploadedPath=null;
 if(selectedVideoFile){
  const ext=(selectedVideoFile.name.split(".").pop()||"mp4").toLowerCase().replace(/[^a-z0-9]/g,"")||"mp4";
  uploadedPath="videos/"+crypto.randomUUID()+"."+ext;
  const {error}=await supabase.storage.from("videos").upload(uploadedPath,selectedVideoFile,{cacheControl:"3600",upsert:false,contentType:selectedVideoFile.type});
  if(error){videoMessage.textContent="آپلود ویدئو انجام نشد: "+error.message;return;}
  videoUrl=supabase.storage.from("videos").getPublicUrl(uploadedPath).data.publicUrl;
  sourceType="upload";
 }
 if(selectedVideoCover){
  const optimizedCover=await optimizeImage(selectedVideoCover);
  const path="video-covers/"+crypto.randomUUID()+"."+imageExtension(optimizedCover);
  const {error}=await supabase.storage.from("news-images").upload(path,optimizedCover,{cacheControl:"31536000",upsert:false,contentType:optimizedCover.type||selectedVideoCover.type});
  if(error){videoMessage.textContent="ویدئو ذخیره شد اما کاور آپلود نشد: "+error.message;return;}
  coverUrl=supabase.storage.from("news-images").getPublicUrl(path).data.publicUrl;
 }
 videoMessage.textContent="در حال ثبت ویدئو…";
 const user=(await supabase.auth.getUser()).data.user;
 const payload={title_fa:title,description_fa:$("videoDescription").value.trim(),category:$("videoCategory").value,video_url:videoUrl,cover_url:coverUrl,source_type:sourceType,status:desiredStatus};
 const result=editingVideo?await supabase.from("videos").update(payload).eq("id",editingVideo.id):await supabase.from("videos").insert({...payload,created_by:user?.id});
 const {error}=result;
 if(error){videoMessage.textContent="ثبت ویدئو انجام نشد: "+error.message;return;}
 const wasEditing=!!editingVideo;
 const savedVideoId = wasEditing ? editingVideo.id : result.data?.[0]?.id || result.data?.id || "";
 await logAdminActivity(wasEditing ? "ویرایش ویدئو" : (desiredStatus === "published" ? "ایجاد و انتشار ویدئو" : "ایجاد پیش‌نویس ویدئو"), "video", savedVideoId, { title, status: desiredStatus });
 resetVideoEdit();videoMessage.textContent=desiredStatus==="published"?"ویدئو با تأیید مدیر منتشر شد.":"پیش‌نویس ویدئو ذخیره شد؛ هنوز عمومی نیست.";
 await loadVideos();
});
$("refreshVideosButton").addEventListener("click",loadVideos);

// Initialize authentication only after every admin manager has finished declaring its elements and handlers.
supabase.auth.onAuthStateChange((_event, session) => {
  queueMicrotask(() => verifySession(session));
});
const { data: initialSession } = await supabase.auth.getSession();
await verifySession(initialSession.session);
