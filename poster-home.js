(() => {
 const SUPABASE_URL="https://mnhrljqoejijuiuhiwni.supabase.co";
 const SUPABASE_KEY="sb_publishable_1_lPCnLZJsg6nc3g3i4iMQ_iNEEXXMi";
 const esc=v=>String(v||"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 async function load(){
  const track=document.getElementById("matchPosterTrack"),dots=document.getElementById("posterDots");
  if(!track||!dots)return;
  try{
   const cacheKey="derby:home:posters:v1";
   let data=null;
   try{const cached=JSON.parse(sessionStorage.getItem(cacheKey)||"null");if(cached&&cached.expires>Date.now())data=cached.value;}catch(_){}
   if(!data){
    const url=SUPABASE_URL+"/rest/v1/match_posters?select=id,home_team,away_team,competition,match_date,caption,image_url,display_order&status=eq.published&order=display_order.asc&limit=12";
    const response=await fetch(url,{headers:{apikey:SUPABASE_KEY,Authorization:"Bearer "+SUPABASE_KEY}});
    if(!response.ok)throw new Error("HTTP "+response.status);
    data=await response.json();
    try{sessionStorage.setItem(cacheKey,JSON.stringify({expires:Date.now()+120000,value:data}));}catch(_){}
   }
   if(!data.length){track.innerHTML="";dots.hidden=true;return;}
   track.innerHTML=data.map((p,i)=>'<article class="match-poster-slide"><img src="'+esc(p.image_url)+'" alt="'+esc(p.home_team+' مقابل '+p.away_team)+'" loading="'+(i===0?'eager':'lazy')+'"'+(i===0?' fetchpriority="high"':'')+'></article>').join("");
   dots.innerHTML=data.map((_,i)=>'<span class="poster-dot'+(i===0?" active":"")+'" aria-hidden="true"></span>').join("");
   const slides=[...track.children],indicators=[...dots.children];
   let active=0,timer=null,paused=false;
   const fitTrackToSlide=(index=active)=>{
    const slide=slides[index];
    if(!slide)return;
    const image=slide.querySelector("img");
    if(image && image.complete && image.naturalWidth){
     track.style.height=slide.getBoundingClientRect().height+"px";
    }
   };
   slides.forEach((slide,index)=>{
    const image=slide.querySelector("img");
    if(image)image.addEventListener("load",()=>fitTrackToSlide(index),{once:true});
   });
   requestAnimationFrame(()=>fitTrackToSlide(0));
   window.addEventListener("resize",()=>fitTrackToSlide(),{passive:true});
   const stop=()=>{if(timer!==null){clearTimeout(timer);timer=null;}};
   const start=()=>{stop();if(paused||slides.length<2||document.hidden)return;timer=setTimeout(()=>{const next=(active+1)%slides.length;slides[next].scrollIntoView({behavior:"smooth",block:"nearest",inline:"center"});},5000);};
   const setActive=i=>{if(i<0||i>=slides.length||i===active)return;active=i;indicators.forEach((dot,j)=>dot.classList.toggle("active",j===i));fitTrackToSlide(i);start();};
   indicators.forEach((dot,i)=>dot.classList.toggle("active",i===0));
   const observer=new IntersectionObserver(entries=>entries.forEach(entry=>{if(entry.isIntersecting){const i=slides.indexOf(entry.target);if(i!==-1)setActive(i);}}),{root:track,threshold:.65});
   slides.forEach(slide=>observer.observe(slide));
   track.addEventListener("pointerdown",()=>{paused=true;stop();},{passive:true});
   const resume=()=>{if(!paused)return;paused=false;start();};
   track.addEventListener("pointerup",resume,{passive:true});
   track.addEventListener("pointercancel",resume,{passive:true});
   track.addEventListener("mouseleave",resume,{passive:true});
   track.addEventListener("scroll",()=>{stop();if(!paused){clearTimeout(timer);timer=setTimeout(start,350); }},{passive:true});
   document.addEventListener("visibilitychange",()=>{if(document.hidden)stop();else start();});
   start();
  }catch(error){track.innerHTML=""; }
 }
 if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",load);else load();
})();