(() => {
 const SUPABASE_URL="https://mnhrljqoejijuiuhiwni.supabase.co";
 const SUPABASE_KEY="sb_publishable_1_lPCnLZJsg6nc3g3i4iMQ_iNEEXXMi";
 const esc=v=>String(v||"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 async function load(){
  const track=document.getElementById("matchPosterTrack"),dots=document.getElementById("posterDots");
  if(!track||!dots)return;
  try{
   const url=SUPABASE_URL+"/rest/v1/match_posters?select=id,home_team,away_team,competition,match_date,caption,image_url,display_order&status=eq.published&order=display_order.asc&limit=12";
   const response=await fetch(url,{headers:{apikey:SUPABASE_KEY,Authorization:"Bearer "+SUPABASE_KEY}});
   if(!response.ok)throw new Error("HTTP "+response.status);
   const data=await response.json();
   if(!data.length){track.innerHTML='<div class="poster-loading">هنوز پوستری برای نمایش منتشر نشده است.</div>';return;}
   track.innerHTML=data.map(p=>'<article class="match-poster-slide"><img src="'+esc(p.image_url)+'" alt="'+esc(p.home_team+' مقابل '+p.away_team)+'" loading="lazy"><div class="match-poster-overlay"><span>'+esc(p.competition||"مسابقات فوتبال")+'</span><h2>'+esc(p.home_team)+' <i>VS</i> '+esc(p.away_team)+'</h2><strong>'+esc(p.match_date||"")+'</strong>'+(p.caption?'<p>'+esc(p.caption)+'</p>':"")+'</div></article>').join("");
   dots.innerHTML=data.map((_,i)=>'<button type="button" aria-label="پوستر '+(i+1)+'" class="'+(i===0?"active":"")+'"></button>').join("");
   const slides=[...track.children],buttons=[...dots.children];
   buttons.forEach((b,i)=>b.addEventListener("click",()=>slides[i].scrollIntoView({behavior:"smooth",block:"nearest",inline:"center"})));
   const observer=new IntersectionObserver(entries=>entries.forEach(entry=>{if(entry.isIntersecting){const i=slides.indexOf(entry.target);buttons.forEach((b,j)=>b.classList.toggle("active",i===j));}}),{root:track,threshold:.65});
   slides.forEach(slide=>observer.observe(slide));
  }catch(error){track.innerHTML='<div class="poster-loading">بارگذاری پوسترها انجام نشد. لطفاً کمی بعد دوباره تلاش کن.</div>'; }
 }
 if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",load);else load();
})();