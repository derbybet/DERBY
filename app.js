import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";

(() => {
  const SUPABASE_URL = "https://mnhrljqoejijuiuhiwni.supabase.co";
  const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_1_lPCnLZJsg6nc3g3i4iMQ_iNEEXXMi";
  const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);
  const languageButton = document.getElementById("languageToggle");
  const themeButton = document.getElementById("themeToggle");
  const newsContainer = document.getElementById("publicArticles");
  let language = "fa";
  let articles = [];

  function escapeHtml(value = "") {
    return String(value).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  }
  function renderArticles() {
    if (!newsContainer) return;
    if (!articles.length) {
      newsContainer.innerHTML = '<div class="empty-state compact"><strong>' +
        (language === "fa" ? "هنوز خبری منتشر نشده" : "No stories published yet") +
        '</strong><p>' + (language === "fa" ? "خبرهای منتشرشده در این بخش نمایش داده می‌شوند." : "Published stories will appear here.") + '</p></div>';
      return;
    }
    newsContainer.innerHTML = articles.map(a => {
      const title = language === "en" && a.title_en ? a.title_en : a.title_fa;
      const summary = language === "en" && a.summary_en ? a.summary_en : a.summary_fa;
      const category = a.category || (language === "fa" ? "عمومی" : "General");
      const date = a.published_at ? new Date(a.published_at).toLocaleDateString(language === "fa" ? "fa-IR" : "en-GB") : "";
      const image = a.image_url ? '<img class="public-article-image" src="' + escapeHtml(a.image_url) + '" alt="" loading="lazy" referrerpolicy="no-referrer">' : "";
      return '<article class="public-article-card">' + image +
        '<div class="public-article-copy"><span class="public-article-meta">' + escapeHtml(category) + (date ? " · " + escapeHtml(date) : "") + '</span>' +
        '<h3>' + escapeHtml(title) + '</h3>' +
        (summary ? '<p>' + escapeHtml(summary) + '</p>' : '') +
        '</div></article>';
    }).join("");
  }
  async function loadPublishedArticles() {
    if (!newsContainer) return;
    const { data, error } = await supabase.from("articles")
      .select("id,title_fa,summary_fa,title_en,summary_en,category,image_url,published_at")
      .eq("status", "published")
      .order("published_at", { ascending: false })
      .limit(12);
    if (error) {
      newsContainer.innerHTML = '<div class="empty-state compact"><strong>' +
        (language === "fa" ? "دریافت خبرها فعلاً ممکن نیست" : "News could not be loaded") +
        '</strong><p>' + escapeHtml(error.message) + '</p></div>';
      return;
    }
    articles = data || [];
    renderArticles();
  }
  function setLanguage(nextLanguage) {
    language = nextLanguage;
    document.documentElement.lang = language;
    document.documentElement.dir = language === "fa" ? "rtl" : "ltr";
    document.querySelectorAll("[data-fa][data-en]").forEach(element => {
      element.textContent = element.dataset[language];
    });
    if (languageButton) languageButton.textContent = language === "fa" ? "EN" : "FA";
    renderArticles();
  }
  languageButton?.addEventListener("click", () => setLanguage(language === "fa" ? "en" : "fa"));
  themeButton?.addEventListener("click", () => {
    const light = document.body.classList.toggle("light");
    themeButton.textContent = light ? "☀" : "☾";
  });
  loadPublishedArticles();
})();