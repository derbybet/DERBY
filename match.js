(()=>{
 const API="https://mnhrljqoejijuiuhiwni.supabase.co/functions/v1/football-data";
 const KEY="sb_publishable_1_lPCnLZJsg6nc3g3i4iMQ_iNEEXXMi";
 const host=document.getElementById("matchDetail");
 const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 const id=new URLSearchParams(location.search).get("id");
 const faDate=value=>value?new Date(value).toLocaleString("fa-IR",{weekday:"long",year:"numeric",month:"long",day:"numeric",hour:"2-digit",minute:"2-digit"}):"زمان نامشخص";
 const faNumber=value=>value==null?"—":Number(value).toLocaleString("fa-IR");
 const statusText=(s)=>{const code=s?.short||"";if(["1H","2H","HT","ET","BT","P","LIVE"].includes(code))return s.elapsed!=null?faNumber(s.elapsed)+" دقیقه":"در جریان";if(["FT","AET","PEN"].includes(code))return "پایان مسابقه";return ({NS:"شروع نشده",PST:"به تعویق افتاده",CANC:"لغو شده",ABD:"متوقف شده",SUSP:"معلق",HT:"بین دو نیمه",TBD:"زمان نامشخص"})[code]||s?.long||"وضعیت نامشخص";};
 const team=(t)=>'<div class="match-detail-team">'+(t?.logo?'<img src="'+esc(t.logo)+'" alt="" onerror="this.style.display=\'none\'">':'<span class="match-team-placeholder">⚽</span>')+'<strong>'+esc(t?.name||"تیم")+'</strong></div>';
 const render=m=>{
  if(!m){host.innerHTML='<div class="live-empty"><strong>اطلاعات این مسابقه پیدا نشد.</strong><p>از صفحه نتایج زنده دوباره بازی را انتخاب کنید.</p></div>';return;}
  const f=m.fixture||{},h=m.teams?.home||{},a=m.teams?.away||{},s=f.status||{},g=m.goals||{},started=s.elapsed!=null||["HT","FT","AET","PEN","2H","1H","ET"].includes(s.short);
  const score=started?'<strong class="match-detail-score">'+faNumber(g.home??0)+' <i>:</i> '+faNumber(g.away??0)+'</strong>':'<strong class="match-detail-score match-detail-time">'+faDate(f.date).split("، ").slice(-1)[0]+'</strong>';
  const league=m.league||{},venue=f.venue||{};
  const info=[["رقابت",league.name],["کشور",league.country],["مرحله",league.round],["ورزشگاه",[venue.name,venue.city].filter(Boolean).join("، ")],["داور",f.referee]].filter(x=>x[1]);
  const events=Array.isArray(m.events)?m.events:[];
  const eventHtml=events.length?events.map(e=>'<div class="match-event"><span class="match-event-time">'+faNumber(e.time?.elapsed)+(e.time?.extra?'+'+faNumber(e.time.extra):'')+'′</span><div><strong>'+esc(e.player?.name||e.type||"رویداد")+'</strong><small>'+esc([e.type,e.detail,e.team?.name,e.assist?.name].filter(Boolean).join(" · "))+'</small></div></div>').join(""):'<p class="match-detail-muted">رویدادی برای این مسابقه ثبت نشده است.</p>';
  const lineups=Array.isArray(m.lineups)?m.lineups:[];
  const lineupHtml=lineups.length?lineups.map(l=>'<section class="match-lineup-team"><h3>'+(l.team?.logo?'<img src="'+esc(l.team.logo)+'" alt="">':"") +esc(l.team?.name||"تیم")+' <small>'+esc(l.formation||"")+'</small></h3><div class="match-lineup-players">'+(l.startXI||[]).map(p=>'<span>'+esc(p.player?.number??"")+' · '+esc(p.player?.name||"")+'</span>').join("")+'</div></section>').join(""):'<p class="match-detail-muted">ترکیب تیم‌ها هنوز منتشر نشده است.</p>';
  host.innerHTML='<section class="match-scoreboard"><div class="match-scoreboard-league">'+esc(league.name||"مسابقات فوتبال")+(league.country?' · '+esc(league.country):"")+'</div><div class="match-scoreboard-teams">'+team(h)+score+team(a)+'</div><div class="match-scoreboard-status">'+esc(statusText(s))+(s.elapsed!=null&&["1H","2H","ET"].includes(s.short)?' · '+faNumber(s.elapsed)+'′':"")+'</div><div class="match-scoreboard-date">'+esc(faDate(f.date))+'</div></section><section class="match-info-grid">'+info.map(x=>'<div class="match-info-item"><small>'+esc(x[0])+'</small><strong>'+esc(x[1])+'</strong></div>').join("")+'</section><section class="match-detail-section"><h2>رویدادهای مسابقه</h2><div class="match-events-list">'+eventHtml+'</div></section><section class="match-detail-section"><h2>ترکیب تیم‌ها</h2>'+lineupHtml+'</section><p class="match-data-note">اطلاعات مسابقه با داده‌های دریافتی به‌روزرسانی می‌شود.</p>';
 };
 async function init(){
  if(!id){render(null);return;}
  let cached=null;
  try{cached=JSON.parse(sessionStorage.getItem("derby:match:"+id)||"null");}catch(_){}
  if(cached)render(cached);
  try{
   const date=(cached?.fixture?.date||new URLSearchParams(location.search).get("date")||"").slice(0,10);
   if(!date){if(!cached)render(null);return;}
   const response=await fetch(API+"?date="+encodeURIComponent(date),{headers:{apikey:KEY}});
   if(!response.ok)throw new Error("دریافت اطلاعات مسابقه ناموفق بود.");
   const payload=await response.json();
   const match=(payload.response||[]).find(item=>String(item.fixture?.id)===String(id));
   if(match){render(match);try{sessionStorage.setItem("derby:match:"+id,JSON.stringify(match));}catch(_){}}
   else if(!cached)render(null);
  }catch(error){if(!cached)host.innerHTML='<div class="live-empty"><strong>'+esc(error.message)+'</strong></div>';}
 }
 init();
})();