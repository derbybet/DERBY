(() => {
 const SUPABASE_URL="https://mnhrljqoejijuiuhiwni.supabase.co";
 const SUPABASE_KEY="sb_publishable_1_lPCnLZJsg6nc3g3i4iMQ_iNEEXXMi";
 async function fetchPublicRows(table,select){
  const cacheKey="derby:public:"+table+":"+select;
  try{const cached=JSON.parse(sessionStorage.getItem(cacheKey)||"null");if(cached&&cached.expires>Date.now())return cached.value;}catch(_){}
  const order=table==="articles"?"published_at":"created_at";
  const url=SUPABASE_URL+"/rest/v1/"+table+"?select="+encodeURIComponent(select)+"&status=eq.published&order="+order+".desc&limit=12";
  const response=await fetch(url,{headers:{apikey:SUPABASE_KEY,Authorization:"Bearer "+SUPABASE_KEY}});
  if(!response.ok){const detail=await response.text();throw new Error("خطای دریافت اطلاعات ("+response.status+"): "+detail.slice(0,240));}
  const data=await response.json();
  try{sessionStorage.setItem("derby:public:"+table+":"+select,JSON.stringify({expires:Date.now()+90000,value:data}));}catch(_){}
  return data;
 }
 const languageButton=document.getElementById("languageToggle"),themeButton=document.getElementById("themeToggle"),news=document.getElementById("publicArticles");
 let language="fa",articles=[],dialog=null,videos=[];
 const esc=v=>String(v||"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 function renderArticleBody(value) {
 const text=String(value||"");
 const re=/!\[([^\]]*)\]\((https:\/\/[^\s)]+)\)/g;
 let html="",last=0,match;
 while((match=re.exec(text))){
  html+=esc(text.slice(last,match.index)).replace(/\n/g,"<br>");
  html+='<figure class="article-inline-figure"><img src="'+esc(match[2])+'" alt="'+esc(match[1])+'" loading="lazy"></figure>';
  last=re.lastIndex;
 }
 html+=esc(text.slice(last)).replace(/\n/g,"<br>");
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
   '<div class="article-dialog-body">'+renderArticleBody(body||summary||"")+'</div>';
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
  initHomeNewsRail();
 }

 function initHomeNewsRail(){
  if(!news||!news.classList.contains("home-news-rail"))return;
  const cards=[...news.querySelectorAll(".public-article-card")];
  if(news._derbyRailTimer){clearInterval(news._derbyRailTimer);news._derbyRailTimer=null;}
  if(news._derbyRailObserver)news._derbyRailObserver.disconnect();
  if(!cards.length)return;
  news._derbyRailActive=0;
  const updateActive=index=>{
   if(index<0||index>=cards.length)return;
   news._derbyRailActive=index;
  };
  if("IntersectionObserver" in window){
   news._derbyRailObserver=new IntersectionObserver(entries=>{
    let best=null;
    entries.forEach(entry=>{
     if(entry.isIntersecting&&(!best||entry.intersectionRatio>best.intersectionRatio))best=entry;
    });
    if(best)updateActive(cards.indexOf(best.target));
   },{root:news,threshold:[.45,.65,.8]});
   cards.forEach(card=>news._derbyRailObserver.observe(card));
  }
  const advance=()=>{
   if(news._derbyRailPaused||document.hidden||cards.length<2)return;
   const next=(news._derbyRailActive+1)%cards.length;
   cards[next].scrollIntoView({behavior:"smooth",block:"nearest",inline:"center"});
   updateActive(next);
  };
  news._derbyRailTimer=setInterval(advance,10000);
  if(news.dataset.derbyRailBound==="1")return;
  news.dataset.derbyRailBound="1";
  const pause=()=>{
   news._derbyRailPaused=true;
   if(news._derbyRailTimer){clearInterval(news._derbyRailTimer);news._derbyRailTimer=null;}
  };
  const resume=()=>{
   if(!news._derbyRailPaused)return;
   news._derbyRailPaused=false;
   if(news._derbyRailTimer)clearInterval(news._derbyRailTimer);
   news._derbyRailTimer=setInterval(advance,10000);
  };
  news.addEventListener("pointerdown",pause,{passive:true});
  news.addEventListener("pointerup",resume,{passive:true});
  news.addEventListener("pointercancel",resume,{passive:true});
  news.addEventListener("mouseleave",resume,{passive:true});
  news.addEventListener("mouseenter",pause,{passive:true});
  document.addEventListener("visibilitychange",()=>{
   if(document.hidden)pause();
   else resume();
  });
 }
 function videoEmbed(url){
  try{
   const u=new URL(url);
   if(u.hostname==="youtu.be"){const id=u.pathname.slice(1).split("/")[0];return id?'<iframe src="https://www.youtube-nocookie.com/embed/'+esc(id)+'" title="Video" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen loading="lazy"></iframe>':"";}
   if(["youtube.com","www.youtube.com","m.youtube.com"].includes(u.hostname)){const id=u.searchParams.get("v")||u.pathname.match(/\/(?:embed|shorts)\/([^/?]+)/)?.[1];return id?'<iframe src="https://www.youtube-nocookie.com/embed/'+esc(id)+'" title="Video" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen loading="lazy"></iframe>':"";}
   if(["vimeo.com","www.vimeo.com","player.vimeo.com"].includes(u.hostname)){const id=u.pathname.split("/").filter(Boolean).pop();return /^\d+$/.test(id||"")?'<iframe src="https://player.vimeo.com/video/'+esc(id)+'" title="Video" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen loading="lazy"></iframe>':"";}
   if(u.protocol==="https:"&&/\\.(mp4|webm|mov)(?:$|\\?)/i.test(u.pathname+u.search))return '<video controls playsinline preload="metadata" src="'+esc(u.href)+'"></video>';
  }catch(e){}
  return '<a class="video-external-link" href="'+esc(url)+'" target="_blank" rel="noopener noreferrer">'+(language==="fa"?"تماشای ویدئو در سایت منبع":"Watch on source site")+'</a>';
 }
 function renderVideos(){
  const host=document.getElementById("publicVideos");if(!host)return;
  if(!videos.length){host.innerHTML='<div class="empty-state compact"><strong>'+(language==="fa"?"هنوز ویدئویی منتشر نشده":"No videos published yet")+'</strong><p>'+(language==="fa"?"ویدئوهای منتشرشده اینجا نمایش داده می‌شوند.":"Published videos will appear here.")+'</p></div>';return;}
  host.innerHTML=videos.map(v=>'<article class="public-video-card">'+(v.cover_url?'<img class="public-video-cover" src="'+esc(v.cover_url)+'" alt="" loading="lazy">':"")+'<div class="public-video-copy"><span class="public-article-meta">'+esc(v.category||"")+'</span><h3>'+esc(v.title_fa)+'</h3>'+(v.description_fa?'<p>'+esc(v.description_fa)+'</p>':"")+'<div class="public-video-player">'+videoEmbed(v.video_url)+'</div></div></article>').join("");
 }
 async function loadVideos(){
  const host=document.getElementById("publicVideos");if(!host)return;
  host.innerHTML='<div class="empty-state compact">'+(language==="fa"?"در حال دریافت ویدئوها…":"Loading videos…")+'</div>';
  try{
   videos=await fetchPublicRows("videos","id,title_fa,description_fa,category,video_url,cover_url,source_type,created_at");
   renderVideos();
  }catch(error){
   host.innerHTML='<div class="empty-state compact">'+esc(error.message||"دریافت ویدئوها ناموفق بود.")+'</div>';
  }
 }
 async function load(){
  if(!news)return;
  try{
   articles=await fetchPublicRows("articles","id,title_fa,summary_fa,body_fa,title_en,summary_en,body_en,category,image_url,published_at");
   render();
  }catch(error){news.innerHTML='<div class="empty-state compact">'+esc(error.message||"دریافت خبرها ناموفق بود.")+'</div>';}
 }

 async function loadHomeMatches(){
  const host=document.getElementById("homeMatchList");if(!host)return;
  const now=new Date();
  const date=now.getFullYear()+"-"+String(now.getMonth()+1).padStart(2,"0")+"-"+String(now.getDate()).padStart(2,"0");
  host.innerHTML='<div class="empty-state compact"><strong>در حال دریافت مسابقات واقعی…</strong></div>';
  try{
   const response=await fetch(SUPABASE_URL+"/functions/v1/football-data?date="+date,{headers:{apikey:SUPABASE_KEY,Authorization:"Bearer "+SUPABASE_KEY}});
   const payload=await response.json();
   if(!response.ok||payload.errors&&(Array.isArray(payload.errors)?payload.errors.length:Object.keys(payload.errors).length)){
    throw new Error("دریافت مسابقات با خطا روبه‌رو شد.");
   }
   const matches=Array.isArray(payload.response)?payload.response:[];
   const liveCodes=["1H","2H","HT","ET","BT","P","LIVE"];
   const doneCodes=["FT","AET","PEN"];
   const card=m=>{
    const st=m.fixture?.status||{},home=m.teams?.home||{},away=m.teams?.away||{},goals=m.goals||{};
    const short=st.short||"";
    const time=m.fixture?.date?new Date(m.fixture.date).toLocaleTimeString("fa-IR",{hour:"2-digit",minute:"2-digit"}):"";
    const state=liveCodes.includes(short)?"زنده":doneCodes.includes(short)?"پایان‌یافته":short==="NS"?"شروع نشده":st.long||"";
    const team=t=>'<div class="live-team">'+(t.logo?'<img src="'+esc(t.logo)+'" alt="" loading="lazy">':"")+'<span>'+esc(t.name||"تیم")+'</span></div>';
    return '<article class="live-match-card"><div class="live-match-meta"><span>'+esc(m.league?.name||"مسابقات")+'</span><span>'+esc(state)+'</span></div><div class="live-match-teams">'+team(home)+'<strong class="live-match-score">'+(goals.home??"—")+' : '+(goals.away??"—")+'</strong>'+team(away)+'</div><div class="live-match-time">'+(doneCodes.includes(short)?"":esc(time))+'</div></article>';
   };
   host.innerHTML=matches.length?'<div class="home-live-match-list">'+matches.slice(0,6).map(card).join("")+'</div>':'<div class="empty-state compact"><strong>برای امروز مسابقه‌ای در رقابت‌های تحت پوشش ثبت نشده است.</strong></div>';
  }catch(error){
   host.innerHTML='<div class="empty-state compact"><strong>'+esc(error.message||"دریافت مسابقات ناموفق بود.")+'</strong></div>';
  }
 }

 function setLanguage(next){
  language=next;document.documentElement.lang=language;document.documentElement.dir=language==="fa"?"rtl":"ltr";
  document.querySelectorAll("[data-fa][data-en]").forEach(el=>el.textContent=el.dataset[language]);
  if(languageButton)languageButton.textContent=language==="fa"?"EN":"FA";
  render();renderVideos();
 }
 languageButton?.addEventListener("click",()=>setLanguage(language==="fa"?"en":"fa"));
 themeButton?.addEventListener("click",()=>{const light=document.body.classList.toggle("light");themeButton.textContent=light?"☀":"☾";});
 load();loadVideos();loadHomeMatches();
 if(document.getElementById("homeMatchList")){setInterval(()=>{if(document.visibilityState==="visible")loadHomeMatches();},60000);document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="visible")loadHomeMatches();});}
})();