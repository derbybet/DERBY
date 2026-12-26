(() => {
 const SUPABASE_URL="https://mnhrljqoejijuiuhiwni.supabase.co";
 const SUPABASE_KEY="sb_publishable_1_lPCnLZJsg6nc3g3i4iMQ_iNEEXXMi";
 const esc=v=>String(v||"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 const host=document.getElementById("sectionContent");
 if(!host)return;
 async function rows(table,fields,order){
  const u=SUPABASE_URL+"/rest/v1/"+table+"?select="+encodeURIComponent(fields)+"&status=eq.published&order="+order+".desc&limit=50";
  const r=await fetch(u,{headers:{apikey:SUPABASE_KEY,Authorization:"Bearer "+SUPABASE_KEY}});
  if(!r.ok)throw new Error("خطای دریافت اطلاعات ("+r.status+")");
  return r.json();
 }
 function newsCard(a){
  const title=a.title_fa||"بدون عنوان", summary=a.summary_fa||"";
  return '<a class="public-article-card" href="article.html?id='+encodeURIComponent(a.id)+'">'+(a.image_url?'<img class="public-article-image" src="'+esc(a.image_url)+'" alt="" loading="lazy">':"")+'<div class="public-article-copy"><span class="public-article-meta">'+esc(a.category||"فوتبال")+'</span><h3>'+esc(title)+'</h3>'+(summary?'<p>'+esc(summary)+'</p>':"")+'<span class="article-read-more">ادامه خبر ←</span></div></a>';
 }
 function embed(url){
  try{const u=new URL(url);
   if(u.hostname==="youtu.be"){const id=u.pathname.slice(1).split("/")[0];return '<iframe src="https://www.youtube-nocookie.com/embed/'+esc(id)+'" title="Video" allowfullscreen loading="lazy"></iframe>';}
   if(["youtube.com","www.youtube.com","m.youtube.com"].includes(u.hostname)){const id=u.searchParams.get("v")||u.pathname.match(/\/(?:embed|shorts)\/([^/?]+)/)?.[1];if(id)return '<iframe src="https://www.youtube-nocookie.com/embed/'+esc(id)+'" title="Video" allowfullscreen loading="lazy"></iframe>';}
   if(["vimeo.com","www.vimeo.com","player.vimeo.com"].includes(u.hostname)){const id=u.pathname.split("/").filter(Boolean).pop();if(/^\d+$/.test(id||""))return '<iframe src="https://player.vimeo.com/video/'+esc(id)+'" title="Video" allowfullscreen loading="lazy"></iframe>';}
   if(u.protocol==="https:"&&/\.(mp4|webm|mov)$/i.test(u.pathname))return '<video controls playsinline preload="metadata" src="'+esc(u.href)+'"></video>';
  }catch(e){}
  return '<a class="video-external-link" href="'+esc(url)+'" target="_blank" rel="noopener">تماشای ویدئو در منبع</a>';
 }
 async function load(){
  const page=document.body.dataset.page;
  try{
   if(page==="news"){
    const data=await rows("articles","id,title_fa,summary_fa,category,image_url,published_at","published_at");
    host.innerHTML=data.length?data.map(newsCard).join(""):'<div class="empty-state"><strong>هنوز خبری منتشر نشده است.</strong></div>';
   }else if(page==="videos"){
    const data=await rows("videos","id,title_fa,description_fa,category,video_url,cover_url,created_at","created_at");
    host.innerHTML=data.length?data.map(v=>'<article class="public-video-card">'+(v.cover_url?'<img class="public-video-cover" src="'+esc(v.cover_url)+'" alt="" loading="lazy">':"")+'<div class="public-video-copy"><span class="public-article-meta">'+esc(v.category||"")+'</span><h2>'+esc(v.title_fa)+'</h2>'+(v.description_fa?'<p>'+esc(v.description_fa)+'</p>':"")+'<div class="public-video-player">'+embed(v.video_url)+'</div></div></article>').join(""):'<div class="empty-state"><strong>هنوز ویدئویی منتشر نشده است.</strong></div>';
   }else if(page==="live"){
    host.innerHTML='<div class="empty-state"><span class="empty-icon">⚽</span><strong>داده مسابقات هنوز متصل نشده است.</strong><p>پس از اتصال منبع معتبر، مسابقات زنده و نتایج اینجا نمایش داده می‌شوند.</p></div>';
   }else if(page==="competitions"){
    host.innerHTML='<div class="competition-grid"><article class="competition-card"><span>🌍</span><h2>فوتبال جهان</h2><p>لیگ‌ها و تورنمنت‌های بین‌المللی</p></article><article class="competition-card"><span>🇮🇷</span><h2>دربی ایران</h2><p>لیگ‌ها، جام‌ها و تیم‌های ملی ایران</p></article><article class="competition-card"><span>🏆</span><h2>مسابقات ملی</h2><p>جام جهانی و رقابت‌های قاره‌ای</p></article></div>';
   }else if(page==="profile"){
    host.innerHTML='<div class="empty-state"><span class="empty-icon">♙</span><strong>پروفایل کاربری در حال آماده‌سازی است.</strong><p>در این بخش حساب کاربری، تیم‌های محبوب، پیش‌بینی‌ها و تنظیمات شخصی قرار می‌گیرند.</p></div>';
   }
  }catch(e){host.innerHTML='<div class="empty-state"><strong>'+esc(e.message||"دریافت اطلاعات ناموفق بود.")+'</strong></div>';}
 }
 load();
})();