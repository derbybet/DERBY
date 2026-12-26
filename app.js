import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";
(() => {
 const supabase=createClient("https://mnhrljqoejijuiuhiwni.supabase.co","sb_publishable_1_lPCnLZJsg6nc3g3i4iMQ_iNEEXXMi");
 const languageButton=document.getElementById("languageToggle"),themeButton=document.getElementById("themeToggle"),news=document.getElementById("publicArticles");
 let language="fa",articles=[],dialog=null;
 const esc=v=>String(v||"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 function renderArticleBody(value) {
 const text=String(value||"");
 const re=/!\\[([^\\]]*)\\]\\((https:\\/\\/[^\\s)]+)\\)/g;
 let html="",last=0,match;
 while((match=re.exec(text))){
  html+=esc(text.slice(last,match.index)).replace(/\\n/g,"<br>");
  html+='<figure class="article-inline-figure"><img src="'+esc(match[2])+'" alt="'+esc(match[1])+'" loading="lazy"></figure>';
  last=re.lastIndex;
 }
 html+=esc(text.slice(last)).replace(/\\n/g,"<br>");
 return html;
}
 function showArticle(id){
  const a=articles.find(x=>x.id===id); if(!a)return;
  if(!dialog){
   dialog=document.createElement("dialog");dialog.className="article-dialog";
   dialog.innerHTML='<div class="article-dialog-head"><button class="article-dialog-close" type="button" aria-label="Close">×</button></div><div class="article-dialog-content"></div>';
   document.body.appendChild(dialog);
   dialog.querySelector(".article-dialog-close").addEventListener("click",()=>dialog.close());
   dialog.addEventListener("click",e=>{if(e.target===dialog)dialog.close();});
  }
  const title=language==="en"&&a.title_en?a.title_en:a.title_fa;
  const summary=language==="en"&&a.summary_en?a.summary_en:a.summary_fa;
  const body=language==="en"&&a.body_en?a.body_en:a.body_fa;
  const date=a.published_at?new Date(a.published_at).toLocaleDateString(language==="fa"?"fa-IR":"en-GB"):"";
  const image=a.image_url?'<img class="article-dialog-image" src="'+esc(a.image_url)+'" alt="">':"";
  dialog.querySelector(".article-dialog-content").innerHTML=image+
   '<span class="public-article-meta">'+esc(a.category)+(date?" · "+esc(date):"")+'</span>'+
   '<h2>'+esc(title)+'</h2>'+(summary?'<p class="article-dialog-summary">'+esc(summary)+'</p>':"")+
   '<div class="article-dialog-body">'+esc(body||summary||"").replace(/\n/g,"<br>")+'</div>';
  dialog.querySelector(".article-dialog-content").dir=language==="fa"?"rtl":"ltr";
  if(!dialog.open)dialog.showModal();
 }
 function render(){
  if(!news)return;
  if(!articles.length){news.innerHTML='<div class="empty-state compact"><strong>'+(language==="fa"?"هنوز خبری منتشر نشده":"No stories published yet")+'</strong></div>';return;}
  news.innerHTML=articles.map(a=>{
   const title=language==="en"&&a.title_en?a.title_en:a.title_fa;
   const summary=language==="en"&&a.summary_en?a.summary_en:a.summary_fa;
   const date=a.published_at?new Date(a.published_at).toLocaleDateString(language==="fa"?"fa-IR":"en-GB"):"";
   const image=a.image_url?'<img class="public-article-image" src="'+esc(a.image_url)+'" alt="" loading="lazy">':"";
   return '<a class="public-article-card" href="article.html?id='+encodeURIComponent(a.id)+'">'+image+
    '<div class="public-article-copy"><span class="public-article-meta">'+esc(a.category)+(date?" · "+esc(date):"")+'</span>'+
    '<h3>'+esc(title)+'</h3>'+(summary?'<p>'+esc(summary)+'</p>':"")+
    '<span class="article-read-more">'+(language==="fa"?"ادامه خبر ←":"Read full story →")+'</span></div></a>';
  }).join("");
 }
 async function load(){
  if(!news)return;
  const {data,error}=await supabase.from("articles").select("id,title_fa,summary_fa,body_fa,title_en,summary_en,body_en,category,image_url,published_at").eq("status","published").order("published_at",{ascending:false}).limit(12);
  if(error){news.innerHTML='<div class="empty-state compact">'+esc(error.message)+'</div>';return;}
  articles=data||[];render();
 }
 function setLanguage(next){
  language=next;document.documentElement.lang=language;document.documentElement.dir=language==="fa"?"rtl":"ltr";
  document.querySelectorAll("[data-fa][data-en]").forEach(el=>el.textContent=el.dataset[language]);
  if(languageButton)languageButton.textContent=language==="fa"?"EN":"FA";
  render();
 }
 languageButton?.addEventListener("click",()=>setLanguage(language==="fa"?"en":"fa"));
 themeButton?.addEventListener("click",()=>{const light=document.body.classList.toggle("light");themeButton.textContent=light?"☀":"☾";});
 load();
})();