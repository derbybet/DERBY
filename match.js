(()=>{
 const API="https://mnhrljqoejijuiuhiwni.supabase.co/functions/v1/football-data";
 const KEY="sb_publishable_1_lPCnLZJsg6nc3g3i4iMQ_iNEEXXMi";
 const host=document.getElementById("matchDetail");
 const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 const id=new URLSearchParams(location.search).get("id");
 const faDate=value=>value?new Date(value).toLocaleString("fa-IR",{weekday:"long",year:"numeric",month:"long",day:"numeric",hour:"2-digit",minute:"2-digit"}):"زمان نامشخص";
 const faNumber=value=>value==null?"—":Number(value).toLocaleString("fa-IR");
 const statusText=(s)=>{const code=s?.short||"";if(["1H","2H","HT","ET","BT","P","LIVE"].includes(code))return s.elapsed!=null?faNumber(s.elapsed)+" دقیقه":"در جریان";if(["FT","AET","PEN"].includes(code))return "پایان مسابقه";return ({NS:"شروع نشده",PST:"به تعویق افتاده",CANC:"لغو شده",ABD:"متوقف شده",SUSP:"معلق",HT:"بین دو نیمه",TBD:"زمان نامشخص"})[code]||s?.long||"وضعیت نامشخص";};

 let predictionClient=null,predictionRun=0;
 function getPredictionClient(){
  if(!predictionClient&&window.supabase?.createClient)predictionClient=window.supabase.createClient("https://mnhrljqoejijuiuhiwni.supabase.co",KEY,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
  return predictionClient;
 }
 async function setupPrediction(match){
  const run=++predictionRun,section=host.querySelector("#matchPrediction");
  if(!section)return;
  const fixtureId=Number(match.fixture?.id),home=match.teams?.home?.name||"میزبان",away=match.teams?.away?.name||"میهمان";
  const status=match.fixture?.status?.short||"";
  const closed=match.fixture?.status?.elapsed!=null||["1H","2H","HT","ET","BT","P","LIVE","FT","AET","PEN"].includes(status);
  const choices=[["home","برد "+home],["draw","مساوی"],["away","برد "+away]];
  section.innerHTML='<div class="prediction-heading"><div><span class="eyebrow">YOUR MATCH PICK</span><h2>پیش‌بینی نتیجه</h2></div><span class="prediction-lock">'+(closed?"پیش‌بینی بسته است":"قبل از شروع بازی رأی بده")+'</span></div><p class="prediction-hint">نتیجه این مسابقه را پیش‌بینی کن و نظر کاربران را ببین.</p><div class="prediction-options" id="predictionOptions">'+choices.map(([value,label])=>'<button type="button" class="prediction-option" data-prediction="'+value+'" '+(closed?"disabled":"")+'>'+esc(label)+'</button>').join("")+'</div><div class="prediction-results" id="predictionResults"><span class="prediction-loading">در حال دریافت آمار پیش‌بینی‌ها…</span></div><p class="prediction-message" id="predictionMessage" role="status"></p>';
  const client=getPredictionClient();
  if(!client){section.querySelector("#predictionMessage").textContent="سرویس پیش‌بینی بارگذاری نشد.";return;}
  let session=null;
  try{
   const auth=await client.auth.getSession();session=auth.data?.session||null;
   if(session?.access_token&&["FT","AET","PEN"].includes(status)){
    fetch(API+"?mode=score&fixture_id="+encodeURIComponent(fixtureId),{
     headers:{apikey:KEY,Authorization:"Bearer "+session.access_token}
    }).catch(()=>{});
   }
   if(run!==predictionRun||!host.querySelector("#matchPrediction"))return;
   let selected=null;
   if(session?.user){
    const own=await client.from("match_predictions").select("prediction").eq("fixture_id",fixtureId).maybeSingle();
    if(own.error)throw own.error;
    selected=own.data?.prediction||null;
   }
   const statsResult=await client.rpc("get_match_prediction_stats",{p_fixture_id:fixtureId});
   if(statsResult.error)throw statsResult.error;
   if(run!==predictionRun||!host.querySelector("#matchPrediction"))return;
   const stats=Array.isArray(statsResult.data)?statsResult.data[0]:statsResult.data||{};
   const total=Number(stats.total_count||0);
   const counts={home:Number(stats.home_count||0),draw:Number(stats.draw_count||0),away:Number(stats.away_count||0)};
   const optionButtons=[...section.querySelectorAll("[data-prediction]")];
   optionButtons.forEach(button=>{
    button.classList.toggle("selected",button.dataset.prediction===selected);
    button.addEventListener("click",async()=>{
     if(!session?.user){section.querySelector("#predictionMessage").innerHTML='برای ثبت پیش‌بینی ابتدا <a href="profile.html">وارد حساب کاربری</a> شو.';return;}
     if(closed)return;
     optionButtons.forEach(b=>b.disabled=true);
     section.querySelector("#predictionMessage").textContent="در حال ثبت پیش‌بینی…";
     const {error}=await client.from("match_predictions").upsert({fixture_id:fixtureId,user_id:session.user.id,prediction:button.dataset.prediction},{onConflict:"fixture_id,user_id"});
     if(error){section.querySelector("#predictionMessage").textContent="ثبت پیش‌بینی انجام نشد: "+error.message;optionButtons.forEach(b=>b.disabled=false);return;}
     selected=button.dataset.prediction;
     optionButtons.forEach(b=>{b.disabled=closed;b.classList.toggle("selected",b.dataset.prediction===selected);});
     section.querySelector("#predictionMessage").textContent="پیش‌بینی شما ثبت شد.";
     await refreshStats();
    });
   });
   if(!session?.user)section.querySelector("#predictionMessage").innerHTML='برای ثبت رأی، <a href="profile.html">وارد حساب کاربری</a> شو.';
   function renderStats(data){
    const sum=Number(data.total_count||0),c={home:Number(data.home_count||0),draw:Number(data.draw_count||0),away:Number(data.away_count||0)};
    const names={home:"برد میزبان",draw:"مساوی",away:"برد میهمان"};
    section.querySelector("#predictionResults").innerHTML='<div class="prediction-results-head"><strong>نظر کاربران</strong><span>'+faNumber(sum)+' رأی</span></div>'+["home","draw","away"].map(key=>{const pct=sum?Math.round(c[key]*100/sum):0;return '<div class="prediction-result-row"><div><span>'+names[key]+'</span><strong>'+faNumber(pct)+'٪</strong></div><div class="prediction-bar"><i style="width:'+pct+'%"></i></div></div>';}).join("");
   }
   async function refreshStats(){
    const result=await client.rpc("get_match_prediction_stats",{p_fixture_id:fixtureId});
    if(!result.error&&run===predictionRun){const data=Array.isArray(result.data)?result.data[0]:result.data||{};renderStats(data);}
   }
   renderStats(stats);
  }catch(error){
   if(run===predictionRun){const message=section.querySelector("#predictionMessage");if(message)message.textContent="دریافت اطلاعات پیش‌بینی ناموفق بود. صفحه را تازه‌سازی کن.";}
  }
 }
 const team=(t)=>'<div class="match-detail-team">'+(t?.logo?'<img src="'+esc(t.logo)+'" alt="" onerror="this.style.display=\'none\'">':'<span class="match-team-placeholder">⚽</span>')+'<strong>'+esc(t?.name||"تیم")+'</strong></div>';
 const render=m=>{
  if(!m){host.innerHTML='<div class="live-empty"><strong>اطلاعات این مسابقه پیدا نشد.</strong><p>از صفحه نتایج زنده دوباره بازی را انتخاب کنید.</p></div>';return;}
  const f=m.fixture||{},h=m.teams?.home||{},a=m.teams?.away||{},s=f.status||{},g=m.goals||{},started=s.elapsed!=null||["HT","FT","AET","PEN","2H","1H","ET"].includes(s.short);
  const score=started?'<strong class="match-detail-score">'+faNumber(g.home??0)+' <i>:</i> '+faNumber(g.away??0)+'</strong>':'<strong class="match-detail-score match-detail-time">'+faDate(f.date).split("، ").slice(-1)[0]+'</strong>';
  const league=m.league||{},venue=f.venue||{};
  const info=[["رقابت",league.name],["کشور",league.country],["مرحله",league.round],["ورزشگاه",[venue.name,venue.city].filter(Boolean).join("، ")],["داور",f.referee]].filter(x=>x[1]);
  const statsHtml=Array.isArray(m.sportscoreStats)&&m.sportscoreStats.length?m.sportscoreStats.map(stat=>'<div class="match-info-item"><small>'+esc(stat.label)+'</small><strong>'+esc(stat.home)+(stat.suffix||"")+' – '+esc(stat.away)+(stat.suffix||"")+'</strong></div>').join(""):'<p class="match-detail-muted">آمار این مسابقه در دسترس نیست.</p>';
  const events=Array.isArray(m.events)?m.events:[];
  const eventHtml=events.length?events.map(e=>'<div class="match-event"><span class="match-event-time">'+faNumber(e.time?.elapsed)+(e.time?.extra?'+'+faNumber(e.time.extra):'')+'′</span><div><strong>'+esc(e.player?.name||e.type||"رویداد")+'</strong><small>'+esc([e.type,e.detail,e.team?.name,e.assist?.name].filter(Boolean).join(" · "))+'</small></div></div>').join(""):'<p class="match-detail-muted">رویدادی برای این مسابقه ثبت نشده است.</p>';
  const lineups=Array.isArray(m.lineups)?m.lineups:[];
  const playerPosition=(p)=>{const v=String(p.position||"").toUpperCase();if(v==="G"||v==="GK")return 0;if(v==="D"||v==="DF")return 1;if(v==="M"||v==="MF")return 2;if(v==="F"||v==="FW"||v==="A")return 3;return -1;};
  const pitchTeam=(l)=>{
    const players=(l.startXI||[]).slice();
    const keeper=players.filter(p=>playerPosition(p)===0);
    const defenders=players.filter(p=>playerPosition(p)===1);
    const midfielders=players.filter(p=>playerPosition(p)===2);
    const forwards=players.filter(p=>playerPosition(p)===3);
    const unknown=players.filter(p=>playerPosition(p)<0);
    const formation=String(l.formation||"").match(/\\d+/g)?.map(Number)||[];
    const groups=[keeper,defenders,midfielders,forwards];
    let remaining=unknown.slice();
    groups.forEach((group,index)=>{const expected=index===0?1:(formation[index-1]||0);while(group.length<expected&&remaining.length)group.push(remaining.shift());});
    if(!keeper.length&&remaining.length)keeper.push(remaining.shift());
    remaining.forEach((p)=>{const target=[defenders,midfielders,forwards].sort((a,b)=>a.length-b.length)[0];target.push(p);});
    const renderRow=(group)=>group.length?'<div class="derby-pitch-row">'+group.map(p=>'<div class="derby-pitch-player">'+(p.player?.photo?'<img class="derby-player-photo" src="'+esc(p.player.photo)+'" alt="" loading="lazy" onerror="this.style.display=\'none\'">':'<span class="derby-player-shirt">●</span>')+'<span class="derby-player-number">'+esc(p.player?.number??"")+'</span><span class="derby-player-name">'+esc(p.player?.name||"بازیکن")+'</span>'+(p.player?.captain?'<i class="derby-captain">C</i>':"")+'</div>').join("")+'</div>':"";
    return '<section class="match-lineup-team"><h3>'+(l.team?.logo?'<img src="'+esc(l.team.logo)+'" alt="">':"")+esc(l.team?.name||"تیم")+' <small>آرایش '+esc(l.formation||"نامشخص")+'</small></h3><div class="derby-pitch" role="img" aria-label="چیدمان بازیکنان '+esc(l.team?.name||"تیم")+' روی زمین فوتبال">'+renderRow(forwards)+renderRow(midfielders)+renderRow(defenders)+renderRow(keeper)+'<span class="derby-pitch-goal derby-pitch-goal-top"></span><span class="derby-pitch-goal derby-pitch-goal-bottom"></span><span class="derby-pitch-center"></span></div>'+(l.substitutes?.length?'<h4>نیمکت ذخیره ('+faNumber(l.substitutes.length)+')</h4><div class="derby-subs-grid">'+l.substitutes.map(p=>'<div class="derby-sub-player">'+(p.player?.photo?'<img src="'+esc(p.player.photo)+'" alt="" loading="lazy" onerror="this.style.display=\'none\'">':'<span class="derby-sub-number">#</span>')+'<span><b>'+esc(p.player?.name||"بازیکن")+'</b><small>'+esc(p.player?.number??"")+(p.position?' · '+esc(p.position):"")+'</small></span></div>').join("")+'</div>':"")+(l.coach?'<p class="match-detail-muted">سرمربی: '+esc(l.coach)+'</p>':"")+'</section>';
  };
  const lineupHtml=lineups.length?lineups.map(pitchTeam).join(""):'<p class="match-detail-muted">اطلاعات ترکیب رسمی از منبع فعلی برای این مسابقه در دسترس نیست.</p>';
  host.innerHTML='<section class="match-scoreboard"><div class="match-scoreboard-league">'+esc(league.name||"مسابقات فوتبال")+(league.country?' · '+esc(league.country):"")+'</div><div class="match-scoreboard-teams">'+team(h)+score+team(a)+'</div><div class="match-scoreboard-status">'+esc(statusText(s))+(s.elapsed!=null&&["1H","2H","ET"].includes(s.short)?' · '+faNumber(s.elapsed)+'′':"")+'</div><div class="match-scoreboard-date">'+esc(faDate(f.date))+'</div></section><nav class="match-detail-tabs" aria-label="بخش‌های مسابقه"><button type="button" class="active" data-match-tab="lineups">ترکیب</button><button type="button" data-match-tab="events">رویدادها</button><button type="button" data-match-tab="stats">آمار</button><button type="button" data-match-tab="info">اطلاعات</button><button type="button" data-match-tab="prediction">پیش‌بینی</button></nav><section class="match-info-grid match-tab-panel" data-match-panel="stats">'+statsHtml+'</section><section class="match-info-grid match-tab-panel" data-match-panel="info">'+info.map(x=>'<div class="match-info-item"><small>'+esc(x[0])+'</small><strong>'+esc(x[1])+'</strong></div>').join("")+'</section><section class="match-detail-section match-tab-panel" data-match-panel="events"><h2>رویدادهای مسابقه</h2><div class="match-events-list">'+eventHtml+'</div></section><section class="match-detail-section match-tab-panel" data-match-panel="lineups"><h2>ترکیب تیم‌ها</h2>'+lineupHtml+'</section><section class="match-prediction-card match-tab-panel" data-match-panel="prediction" id="matchPrediction" aria-live="polite"><div class="prediction-loading">در حال آماده‌سازی بخش پیش‌بینی…</div></section><p class="match-data-note">اطلاعات مسابقه با داده‌های دریافتی به‌روزرسانی می‌شود. · Powered by <a href="https://sportscore.com/" target="_blank" rel="noopener">SportScore</a></p>';
  const tabButtons=[...host.querySelectorAll("[data-match-tab]")];
  const tabPanels=[...host.querySelectorAll("[data-match-panel]")];
  const activateTab=(name)=>{tabButtons.forEach(button=>{const active=button.dataset.matchTab===name;button.classList.toggle("active",active);button.setAttribute("aria-selected",String(active));});tabPanels.forEach(panel=>{panel.hidden=panel.dataset.matchPanel!==name;});};
  tabButtons.forEach(button=>button.addEventListener("click",()=>activateTab(button.dataset.matchTab)));
  activateTab("lineups");
  if(m.sportscore){const prediction=host.querySelector("#matchPrediction");if(prediction)prediction.innerHTML='<div class="prediction-heading"><div><span class="eyebrow">MATCH PICK</span><h2>پیش‌بینی نتیجه</h2></div></div><p class="prediction-hint">ثبت امتیاز پیش‌بینی برای شناسه‌های SportScore هنوز به سیستم امتیازدهی متصل نشده است.</p>';}else setupPrediction(m);
 };
 async function init(){
  if(!id){render(null);return;}
  let cached=null;
  try{cached=JSON.parse(sessionStorage.getItem("derby:match:"+id)||"null");}catch(_){}
  if(cached)render(cached);
  try{
    const sportScore=new URLSearchParams(location.search).get("provider")==="sportscore";
    const endpoint=sportScore
      ? API+"?provider=sportscore&mode=match&match_id="+encodeURIComponent(id)
      : API+"?mode=match&fixture_id="+encodeURIComponent(id);
    let payload;
    if(sportScore){
      let directError=null;
      try{
        const directResponse=await fetch("https://sportscore.com/api/v1/match/?sport=football&id="+encodeURIComponent(id),{
          headers:{"Accept":"application/json"}
        });
        const directText=await directResponse.text();
        try{payload=JSON.parse(directText);}catch(_){throw new Error("پاسخ جزئیات مسابقه از SportScore معتبر نیست.");}
        if(!directResponse.ok)throw new Error(payload?.error||payload?.errors?.provider||("خطای SportScore: "+directResponse.status));
      }catch(error){
        directError=error;
        const fallbackResponse=await fetch(endpoint,{headers:{apikey:KEY}});
        const fallbackPayload=await fallbackResponse.json().catch(()=>({}));
        if(!fallbackResponse.ok||fallbackPayload.errors?.provider||fallbackPayload.error){
          throw new Error(fallbackPayload.errors?.provider||fallbackPayload.error||directError.message);
        }
        payload=fallbackPayload;
      }
    }else{
      const response=await fetch(endpoint,{headers:{apikey:KEY}});
      if(!response.ok)throw new Error("دریافت اطلاعات مسابقه ناموفق بود.");
      payload=await response.json();
    }
    if(payload.errors?.provider)throw new Error(payload.errors.provider);
    if(payload.error)throw new Error(payload.error);
    let match=payload.response;
    if(sportScore&&payload.match){
      const x=payload.match, status=String(x.status||"").toLowerCase(),label=String(x.status_text||"").toLowerCase();
      const short=status==="live"?(label.includes("half time")?"HT":label.includes("1st")?"1H":"2H"):status==="finished"?"FT":"NS";
      const lineup=(side)=>({team:{name:side==="home"?x.home:x.away,logo:side==="home"?x.home_logo:x.away_logo},formation:x.lineups?.[side+"_formation"]||"",startXI:(x.lineups?.[side+"_xi"]||[]).map(p=>({player:{name:p.name,number:p.number,photo:p.logo||"",captain:!!p.captain,rating:p.rating},position:p.position})),substitutes:(x.lineups?.[side+"_subs"]||[]).map(p=>({player:{name:p.name,number:p.number,photo:p.logo||"",captain:!!p.captain,rating:p.rating},position:p.position}))});
      const events=(x.incidents||[]).map(e=>({time:{elapsed:e.time},player:{name:e.player||e.player_in||""},type:e.type,detail:e.is_sub?("ورود: "+(e.player_in||"")+" · خروج: "+(e.player_out||"")):e.type,team:{name:e.side==="home"?x.home:x.away}}));
      match={fixture:{id:x.id,date:x.time,status:{short,long:x.status_text||x.status,elapsed:/^\\d+$/.test(String(x.live_minute||""))?Number(x.live_minute):null},venue:null,referee:x.referee},league:{name:x.competition,country:x.country,round:x.round},teams:{home:{name:x.home,logo:x.home_logo},away:{name:x.away,logo:x.away_logo}},goals:{home:x.home_score==null?null:Number(x.home_score),away:x.away_score==null?null:Number(x.away_score)},events,lineups:[lineup("home"),lineup("away")],sportscoreStats:Array.isArray(x.stats)?x.stats:[],sportscore:true};
    }
    if(match&&String(match.fixture?.id)===String(id)){render(match);try{sessionStorage.setItem("derby:match:"+id,JSON.stringify(match));}catch(_){}}
    else if(!cached)render(null);
  }catch(error){if(!cached)host.innerHTML='<div class="live-empty"><strong>'+esc(error.message)+'</strong></div>';}
 }
 init();
})();