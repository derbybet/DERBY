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

 async function loadPosters(){
  const track=document.getElementById("matchPosterTrack"),dots=document.getElementById("posterDots");if(!track)return;
  try{
   const url=SUPABASE_URL+"/rest/v1/match_posters?select=id,home_team,away_team,competition,match_date,caption,image_url,display_order&status=eq.published&order=display_order.asc&limit=12";
   const r=await fetch(url,{headers:{apikey:SUPABASE_KEY,Authorization:"Bearer "+SUPABASE_KEY}});
   if(!r.ok)throw new Error("تعذر دریافت پوسترها");
   const data=await r.json();
   if(!data.length){track.innerHTML='<div class="poster-loading">پوستر بازی‌های هفته به‌زودی اینجا قرار می‌گیرد.</div>';dots.innerHTML="";return;}
   track.innerHTML=data.map(p=>'<article class="match-poster-slide"><img src="'+esc(p.image_url)+'" alt="'+esc(p.home_team+' مقابل '+p.away_team)+'" loading="lazy"><div class="match-poster-overlay"><span>'+esc(p.competition||"مسابقات فوتبال")+'</span><h2>'+esc(p.home_team)+' <i>VS</i> '+esc(p.away_team)+'</h2><strong>'+esc(p.match_date||"")+'</strong>'+(p.caption?'<p>'+esc(p.caption)+'</p>':"")+'</div></article>').join("");
   dots.innerHTML=data.map((_,i)=>'<button type="button" aria-label="پوستر '+(i+1)+'" class="'+(i===0?"active":"")+'"></button>').join("");
   const slides=[...track.children],buttons=[...dots.children];
   buttons.forEach((b,i)=>b.addEventListener("click",()=>slides[i].scrollIntoView({behavior:"smooth",block:"nearest",inline:"center"})));
   let ticking=false;track.addEventListener("scroll",()=>{if(ticking)return;ticking=true;requestAnimationFrame(()=>{const center=track.scrollLeft+track.clientWidth/2;let best=0,dist=Infinity;slides.forEach((el,i)=>{const d=Math.abs(el.offsetLeft+el.offsetWidth/2-center);if(d<dist){dist=d;best=i;}});buttons.forEach((b,i)=>b.classList.toggle("active",i===best));ticking=false;});},{passive:true});
  }catch(e){track.innerHTML='<div class="poster-loading">پوسترها فعلاً بارگذاری نشدند.</div>';}
 }
 async function load(){
  const page=document.body.dataset.page;
  try{
   if(page==="news"){
    const data=await rows("articles","id,title_fa,summary_fa,category,image_url,published_at","published_at");
    host.innerHTML=data.length?data.map(newsCard).join(""):'<div class="empty-state"><strong>هنوز خبری منتشر نشده است.</strong></div>';
   }else if(page==="videos"){
    const data=await rows("videos","id,title_fa,description_fa,category,video_url,cover_url,created_at","created_at");
    host.innerHTML=data.length?data.map(v=>'<a class="public-video-card" href="video.html?id='+encodeURIComponent(v.id)+'">' +(v.cover_url?'<img class="public-video-cover" src="'+esc(v.cover_url)+'" alt="" loading="lazy">':'<div class="public-video-cover video-cover-placeholder" aria-hidden="true">▶</div>')+'<div class="public-video-copy"><span class="public-article-meta">'+esc(v.category||"ویدئو") +'</span><h2>'+esc(v.title_fa||"ویدئو") +'</h2>'+(v.description_fa?'<p>'+esc(v.description_fa)+'</p>':"")+'<span class="article-read-more">تماشای ویدئو ←</span></div></a>').join(""):'<div class="empty-state"><strong>هنوز ویدئویی منتشر نشده است.</strong></div>';
   }else if(page==="live"){
    host.classList.add("live-center");
    host.innerHTML='<nav class="live-tabs" aria-label="بخش مسابقات"><a class="live-tab active" href="#todayMatches">امروز</a><a class="live-tab" href="#liveMatches">در حال بازی</a><a class="live-tab" href="#recentResults">نتایج امروز</a><a class="live-tab" href="competitions.html">جدول لیگ‌ها</a></nav>'+
     '<section class="live-panel" id="todayMatches"><div class="live-panel-heading"><div><span class="eyebrow">MATCH CENTER</span><h2>بازی‌های امروز</h2></div><span class="live-date-label" id="fixturesDate">امروز</span></div><div class="live-empty"><strong>در حال دریافت مسابقات واقعی…</strong></div></section>'+
     '<section class="live-panel" id="liveMatches"><div class="live-panel-heading"><div><span class="eyebrow">LIVE NOW</span><h2>مسابقات در حال برگزاری</h2></div><span class="live-status"><i></i> زنده</span></div><div class="live-empty compact-live"><strong>در حال بررسی مسابقات زنده…</strong></div></section>'+
     '<section class="live-panel" id="recentResults"><div class="live-panel-heading"><div><span class="eyebrow">LATEST SCORES</span><h2>نتایج امروز</h2></div></div><div class="live-empty compact-live"><strong>در حال دریافت نتایج…</strong></div></section>';
    const now=new Date();
    const date=now.getFullYear()+"-"+String(now.getMonth()+1).padStart(2,"0")+"-"+String(now.getDate()).padStart(2,"0");
    const liveCodes=["1H","2H","HT","ET","BT","P","LIVE"];
    const doneCodes=["FT","AET","PEN"];
    const empty='<div class="live-empty compact-live"><strong>برای این بخش مسابقه‌ای ثبت نشده است.</strong></div>';
    const card=m=>{
     const st=m.fixture?.status||{},home=m.teams?.home||{},away=m.teams?.away||{},goals=m.goals||{},league=m.league||{};
     const short=st.short||"";
     const time=m.fixture?.date?new Date(m.fixture.date).toLocaleTimeString("fa-IR",{hour:"2-digit",minute:"2-digit"}):"";
     const state=liveCodes.includes(short)?(st.elapsed!=null?st.elapsed+"′":"زنده"):doneCodes.includes(short)?"پایان‌یافته":short==="NS"?"شروع نشده":st.long||"";
     const team=t=>'<div class="live-team">'+(t.logo?'<img src="'+esc(t.logo)+'" alt="" loading="lazy">':"")+'<span>'+esc(t.name||"تیم")+'</span></div>';
     return '<article class="live-match-card"><div class="live-match-meta"><span>'+esc(league.name||"مسابقات")+'</span><span>'+esc(state||time)+'</span></div><div class="live-match-teams">'+team(home)+'<strong class="live-match-score">'+(goals.home??"-")+' : '+(goals.away??"-")+'</strong>'+team(away)+'</div><div class="live-match-time">'+(doneCodes.includes(short)?"":esc(time))+'</div></article>';
    };
    try{
     const response=await fetch(SUPABASE_URL+"/functions/v1/football-data?date="+date,{headers:{apikey:SUPABASE_KEY,Authorization:"Bearer "+SUPABASE_KEY}});
     const payload=await response.json();
     if(!response.ok||payload.errors&&(Array.isArray(payload.errors)?payload.errors.length:Object.keys(payload.errors).length)){
      let detail="";
      try{
       const raw=typeof payload.errors==="string"?payload.errors:JSON.stringify(payload.errors);
       detail=String(raw||"").replace(/(?:Bearer\\s+)?(?:sb_secret_|sb_publishable_|eyJ)[A-Za-z0-9._-]{12,}/g,"[محرمانه]").slice(0,420);
      }catch(e){detail="جزئیات خطا قابل خواندن نیست.";}
      throw new Error("سرویس مسابقات پاسخ خطا داد (HTTP "+response.status+"). "+(detail||"علت از طرف سرویس مشخص نشده است."));
     }
     const matches=Array.isArray(payload.response)?payload.response:[];
     const live=matches.filter(m=>liveCodes.includes(m.fixture?.status?.short));
     const finished=matches.filter(m=>doneCodes.includes(m.fixture?.status?.short));
     const today=document.querySelector("#todayMatches .live-empty");
     const liveHost=document.querySelector("#liveMatches .live-empty");
     const resultsHost=document.querySelector("#recentResults .live-empty");
     if(today)today.outerHTML=matches.length?'<div class="live-match-list">'+matches.map(card).join("")+'</div>':empty;
     if(liveHost)liveHost.outerHTML=live.length?'<div class="live-match-list">'+live.map(card).join("")+'</div>':empty;
     if(resultsHost)resultsHost.outerHTML=finished.length?'<div class="live-match-list">'+finished.map(card).join("")+'</div>':empty;
     const dateLabel=document.getElementById("fixturesDate");if(dateLabel)dateLabel.textContent=now.toLocaleDateString("fa-IR",{weekday:"long",day:"numeric",month:"long"});
    }catch(error){
     ["todayMatches","liveMatches","recentResults"].forEach(id=>{const el=document.querySelector("#"+id+" .live-empty");if(el)el.innerHTML='<strong>'+esc(error.message||"اتصال به سرویس مسابقات برقرار نشد.")+'</strong><p>لطفاً کمی بعد دوباره صفحه را باز کن.</p>';});
    }
   }else if(page==="competitions"){
    host.innerHTML='<div class="competition-grid"><article class="competition-card"><span>🌍</span><h2>فوتبال جهان</h2><p>لیگ‌ها و تورنمنت‌های بین‌المللی</p></article><article class="competition-card"><span>🇮🇷</span><h2>دربی ایران</h2><p>لیگ‌ها، جام‌ها و تیم‌های ملی ایران</p></article><article class="competition-card"><span>🏆</span><h2>مسابقات ملی</h2><p>جام جهانی و رقابت‌های قاره‌ای</p></article></div>';
   }else if(page==="profile"){
    host.innerHTML='<div class="empty-state"><span class="empty-icon">♙</span><strong>پروفایل کاربری در حال آماده‌سازی است.</strong><p>در این بخش حساب کاربری، تیم‌های محبوب، پیش‌بینی‌ها و تنظیمات شخصی قرار می‌گیرند.</p></div>';
   }
  }catch(e){host.innerHTML='<div class="empty-state"><strong>'+esc(e.message||"دریافت اطلاعات ناموفق بود.")+'</strong></div>';}
 }
 if(document.body.dataset.page==="news")loadPosters();
 load();
 if(document.body.dataset.page==="live")setInterval(load,60000);
})();