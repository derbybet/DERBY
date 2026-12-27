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

function showLogin(message = "") {
  loginPanel.classList.remove("hidden");
  dashboardPanel.classList.add("hidden");
  loginMessage.textContent = message;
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
  const section = new URLSearchParams(window.location.search).get("section") || "home";
  const sections = {
    home: $("adminHome"),
    news: $("newsManager"),
    videos: $("videoManager"),
    posters: $("posterManager"),
    comments: $("commentsManager")
  };
  Object.entries(sections).forEach(([name, element]) => {
    if (element) element.classList.toggle("hidden", name !== section);
  });
  if (!sections[section]) {
    sections.home?.classList.remove("hidden");
    ["news","videos","posters","comments"].forEach(name => sections[name]?.classList.add("hidden"));
  }
}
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
        <button class="secondary delete-article" data-id="${a.id}" type="button">حذف</button>
      </div>
    </article>`).join("");
  articleList.querySelectorAll(".edit-article").forEach((b) => b.addEventListener("click", () => editArticle(data.find((a) => a.id === b.dataset.id))));
  articleList.querySelectorAll(".delete-article").forEach((b) => b.addEventListener("click", () => deleteArticle(b.dataset.id)));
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
  articleMessage.textContent = status === "published" ? "خبر منتشر شد." : "پیش‌نویس ذخیره شد.";
  closeArticleForm();
  await loadArticles();
  await loadPendingComments();
}
async function deleteArticle(id) {
  if (!confirm("این خبر برای همیشه حذف شود؟")) return;
  const { error } = await supabase.from("articles").delete().eq("id", id);
  if (error) {
    articlesMessage.textContent = "حذف انجام نشد: " + error.message;
    return;
  }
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
 await loadPendingComments();
}
async function deleteComment(id){
 if(!confirm("این نظر برای همیشه حذف شود؟"))return;
 const {error}=await supabase.from("article_comments").delete().eq("id",id);
 if(error){commentsAdminMessage.textContent="حذف انجام نشد: "+error.message;return;}
 await loadPendingComments();
}
$("refreshCommentsButton").addEventListener("click",loadPendingComments);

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
}
supabase.auth.onAuthStateChange((_event, session) => {
  queueMicrotask(() => verifySession(session));
});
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
const { data: initialSession } = await supabase.auth.getSession();
await verifySession(initialSession.session);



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
 videoList.innerHTML=data.map(v=>'<article class="video-row">'+(v.cover_url?'<img class="video-admin-thumb" src="'+escapeHtml(v.cover_url)+'" alt="کاور '+escapeHtml(v.title_fa)+'" loading="lazy">':'<div class="video-admin-thumb video-admin-no-thumb">▶</div>')+'<div><strong>'+escapeHtml(v.title_fa)+'</strong><small>'+escapeHtml(v.category||"سایر")+' · '+(v.source_type==="upload"?"فایل آپلودشده":"لینک سایت")+' · '+(v.status==="published"?"منتشرشده":"پیش‌نویس")+(v.cover_url?" · کاور ثبت شده":" · بدون کاور") +'</small></div><div class="article-actions"><button class="secondary edit-video" data-id="'+v.id+'" type="button">ویرایش ویدئو</button><button class="secondary delete-video" data-id="'+v.id+'" type="button">حذف</button></div></article>').join("");
 videoList.querySelectorAll(".delete-video").forEach(b=>b.addEventListener("click",()=>deleteVideo(b.dataset.id)));
 videoList.querySelectorAll(".edit-video").forEach(b=>b.addEventListener("click",()=>editVideo(b.dataset.id,data)));
}
function editVideo(id,data){
 const v=data.find(x=>String(x.id)===String(id));if(!v)return;
 editingVideo=v;$("videoTitle").value=v.title_fa||"";$("videoDescription").value=v.description_fa||"";$("videoCategory").value=v.category||"سایر";$("videoUrl").value=v.video_url||"";
 videoFile.value="";videoCover.value="";selectedVideoFile=null;selectedVideoCover=null;
 if(v.cover_url){videoCoverPreview.src=v.cover_url;videoCoverPreview.classList.remove("hidden");}else{videoCoverPreview.removeAttribute("src");videoCoverPreview.classList.add("hidden");}
 saveVideoButton.textContent="ذخیره تغییرات ویدئو";cancelVideoEditButton.classList.remove("hidden");
 videoMessage.textContent="در حال ویرایش؛ برای حفظ فیلم یا کاور فعلی، فایل یا عکس جدید انتخاب نکن.";
 videoForm.scrollIntoView({behavior:"smooth",block:"start"});
}
function resetVideoEdit(){editingVideo=null;videoForm.reset();selectedVideoFile=null;selectedVideoCover=null;videoCoverPreview.removeAttribute("src");videoCoverPreview.classList.add("hidden");saveVideoButton.textContent="ثبت و انتشار ویدئو";cancelVideoEditButton.classList.add("hidden");videoMessage.textContent="";}
cancelVideoEditButton.addEventListener("click",resetVideoEdit);
async function deleteVideo(id){
 if(!confirm("این ویدئو از فهرست حذف شود؟"))return;
 const {error}=await supabase.from("videos").delete().eq("id",id);
 if(error){videosMessage.textContent="حذف انجام نشد: "+error.message;return;}
 await loadVideos();
}
videoForm.addEventListener("submit",async e=>{
 e.preventDefault();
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
 const payload={title_fa:title,description_fa:$("videoDescription").value.trim(),category:$("videoCategory").value,video_url:videoUrl,cover_url:coverUrl,source_type:sourceType,status:"published"};
 const result=editingVideo?await supabase.from("videos").update(payload).eq("id",editingVideo.id):await supabase.from("videos").insert({...payload,created_by:user?.id});
 const {error}=result;
 if(error){videoMessage.textContent="ثبت ویدئو انجام نشد: "+error.message;return;}
 const wasEditing=!!editingVideo;resetVideoEdit();videoMessage.textContent="ویدئو با موفقیت "+(wasEditing?"ویرایش":"ثبت")+" شد.";
 await loadVideos();
});
$("refreshVideosButton").addEventListener("click",loadVideos);
