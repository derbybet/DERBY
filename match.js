(()=>{
 const API="https://mnhrljqoejijuiuhiwni.supabase.co/functions/v1/football-data";
 const KEY="sb_publishable_1_lPCnLZJsg6nc3g3i4iMQ_iNEEXXMi";
 const host=document.getElementById("matchDetail");
 const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 const id=new URLSearchParams(location.search).get("id");
 const faDate=value=>{if(!value)return "زمان نامشخص";const d=new Date(value);if(Number.isNaN(d.getTime()))return "زمان نامشخص";const date=d.toLocaleDateString("fa-IR",{year:"numeric",month:"long",day:"numeric",timeZone:"Asia/Tehran"});return date;};
 const faNumber=value=>value==null?"—":Number(value).toLocaleString("fa-IR");
 const toPersianTeam=name=>window.DERBY_TEAM_NAMES?.toPersian(name)||String(name||"تیم");
 const leagueCodes=[
  [/premier league/i,"PL"],[/la liga|primera division/i,"PD"],[/bundesliga/i,"BL1"],[/serie a/i,"SA"],[/ligue 1/i,"FL1"],
  [/champions league/i,"CL"],[/europa league/i,"EL"],[/conference league/i,"ECL"],[/european championship|euro 20/i,"EC"],[/world cup/i,"WC"]
 ];
 const countryFa={"England":"انگلیس","Spain":"اسپانیا","Germany":"آلمان","Italy":"ایتالیا","France":"فرانسه","Iran":"ایران","Europe":"اروپا","Saudi Arabia":"عربستان"};
 const detectLeague=league=>{
  const name=String(league?.name||"").toLowerCase(),country=String(league?.country||"");
  if(/iran|persian gulf|khalij fars/.test(name+" "+String(league?.slug||"")))return {provider:"goalapi",leagueId:"cmr77dwp200mrrx06bg1xzttm"};
  if(/english-premier-league/.test(String(league?.slug||""))||(/premier league/.test(name)&&(!country||country==="England")))return {code:"PL"};
  for(const [pattern,code] of leagueCodes)if(pattern.test(name))return {code};
  return null;
 };

 const statusText=(s)=>{const code=s?.short||"";if(["1H","2H","HT","ET","BT","P","LIVE"].includes(code))return s.elapsed!=null?faNumber(s.elapsed)+" دقیقه":"در جریان";if(["FT","AET","PEN"].includes(code))return "پایان مسابقه";return ({NS:"شروع نشده",PST:"به تعویق افتاده",CANC:"لغو شده",ABD:"متوقف شده",SUSP:"معلق",HT:"بین دو نیمه",TBD:"زمان نامشخص"})[code]||s?.long||"وضعیت نامشخص";};

 let predictionClient=null,predictionRun=0;
 function getPredictionClient(){
  if(!predictionClient&&window.supabase?.createClient)predictionClient=window.supabase.createClient("https://mnhrljqoejijuiuhiwni.supabase.co",KEY,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
  return predictionClient;
 }
 async function setupPrediction(match){
  const run=++predictionRun,section=host.querySelector("#matchPrediction");
  if(!section)return;
  const isSportScore=!!match.sportscore,matchId=String(match.fixture?.id||""),fixtureId=Number(match.fixture?.id),home=match.teams?.home?.name||"میزبان",away=match.teams?.away?.name||"میهمان";
  const predictionTable=isSportScore?"sportscore_match_predictions":"match_predictions";
  const matchField=isSportScore?"match_id":"fixture_id";
  const matchValue=isSportScore?matchId:fixtureId;
  const status=match.fixture?.status?.short||"";
  const closed=["FT","AET","PEN"].includes(status);
  const goalOptions=Array.from({length:11},(_,n)=>'<option value="'+n+'">'+faNumber(n)+'</option>').join("");
  section.innerHTML='<div class="prediction-heading"><div><span class="eyebrow">EXACT SCORE</span><h2>پیش‌بینی دقیق نتیجه</h2></div><span class="prediction-lock">'+(closed?"پیش‌بینی بسته است":(match.fixture?.status?.elapsed!=null?"تا پایان مسابقه فرصت پیش‌بینی داری":"قبل از شروع بازی پیش‌بینی کن"))+'</span></div><p class="prediction-hint">تعداد گل هر دو تیم را انتخاب کن. پیش‌بینی دقیق ۱۰، تشخیص درست برد یا مساوی ۵ و پیش‌بینی اشتباه ۲ امتیاز دارد.</p><div class="exact-score-picker" dir="rtl"><label><span>'+esc(toPersianTeam(home))+'</span><select id="predictHomeGoals" aria-label="گل میزبان" '+(closed?"disabled":"")+'>'+goalOptions+'</select></label><b class="exact-score-separator">:</b><label><span>'+esc(toPersianTeam(away))+'</span><select id="predictAwayGoals" aria-label="گل میهمان" '+(closed?"disabled":"")+'>'+goalOptions+'</select></label></div><button type="button" class="prediction-submit" id="saveExactPrediction" '+(closed?"disabled":"")+'>ثبت پیش‌بینی</button><div class="prediction-results" id="predictionResults"><span class="prediction-loading">در حال دریافت آمار پیش‌بینی‌ها…</span></div><p class="prediction-message" id="predictionMessage" role="status"></p>';
  const client=getPredictionClient();
  if(!client){section.querySelector("#predictionMessage").textContent="سرویس پیش‌بینی بارگذاری نشد.";return;}
  let session=null;
  try{
   const auth=await client.auth.getSession();session=auth.data?.session||null;
   if(session?.access_token&&closed){
    const scoreQuery=isSportScore?"?mode=score&provider=sportscore&match_id="+encodeURIComponent(matchId):"?mode=score&fixture_id="+encodeURIComponent(fixtureId);
    fetch(API+scoreQuery,{headers:{apikey:KEY,Authorization:"Bearer "+session.access_token}}).catch(()=>{});
   }
   if(session?.user&&closed&&match.goals?.home!=null&&match.goals?.away!=null){
    try{
     const profileResult=await client.from("profiles").select("role").eq("id",session.user.id).maybeSingle();
     if(!profileResult.error&&["admin","super_admin"].includes(profileResult.data?.role)){
      const {error:scoreError}=await client.rpc("record_prediction_match_result",{
       p_provider:isSportScore?"sportscore":"classic",
       p_match_id:isSportScore?matchId:null,
       p_fixture_id:isSportScore?null:fixtureId,
       p_home_goals:Number(match.goals.home),
       p_away_goals:Number(match.goals.away)
      });
      if(scoreError)console.warn("DERBY prediction scoring:",scoreError.message);
     }
    }catch(scoreError){console.warn("DERBY prediction scoring:",scoreError);}
   }
   if(run!==predictionRun||!host.querySelector("#matchPrediction"))return;
   let ownPrediction=null;
   if(session?.user){
    const own=await client.from(predictionTable).select("prediction,predicted_home_goals,predicted_away_goals").eq(matchField,matchValue).maybeSingle();
    if(own.error)throw own.error;
    ownPrediction=own.data||null;
    if(ownPrediction?.predicted_home_goals!=null)section.querySelector("#predictHomeGoals").value=String(ownPrediction.predicted_home_goals);
    if(ownPrediction?.predicted_away_goals!=null)section.querySelector("#predictAwayGoals").value=String(ownPrediction.predicted_away_goals);
   }
   const statsRpc=isSportScore?"get_sportscore_match_prediction_stats":"get_match_prediction_stats";
   const statsArgs=isSportScore?{p_match_id:matchId}:{p_fixture_id:fixtureId};
   const statsResult=await client.rpc(statsRpc,statsArgs);
   if(statsResult.error)throw statsResult.error;
   if(run!==predictionRun||!host.querySelector("#matchPrediction"))return;
   const stats=Array.isArray(statsResult.data)?statsResult.data[0]:statsResult.data||{};
   const saveButton=section.querySelector("#saveExactPrediction");
   saveButton.addEventListener("click",async()=>{
    const message=section.querySelector("#predictionMessage");
    if(!session?.user){message.innerHTML='برای ثبت پیش‌بینی ابتدا <a href="profile.html">وارد حساب کاربری</a> شو.';return;}
    if(closed)return;
    const homeGoals=Number(section.querySelector("#predictHomeGoals").value);
    const awayGoals=Number(section.querySelector("#predictAwayGoals").value);
    const outcome=homeGoals>awayGoals?"home":homeGoals<awayGoals?"away":"draw";
    saveButton.disabled=true;message.textContent="در حال ثبت پیش‌بینی…";
    const predictionRow=isSportScore
     ?{match_id:matchId,user_id:session.user.id,prediction:outcome,predicted_home_goals:homeGoals,predicted_away_goals:awayGoals}
     :{fixture_id:fixtureId,user_id:session.user.id,prediction:outcome,predicted_home_goals:homeGoals,predicted_away_goals:awayGoals};
    const {error}=await client.from(predictionTable).upsert(predictionRow,{onConflict:isSportScore?"match_id,user_id":"fixture_id,user_id"});
    if(error){message.textContent="ثبت پیش‌بینی انجام نشد: "+error.message;saveButton.disabled=false;return;}
    ownPrediction={...predictionRow};
    message.textContent="پیش‌بینی "+faNumber(homeGoals)+" - "+faNumber(awayGoals)+" ثبت شد.";
    saveButton.textContent="ویرایش پیش‌بینی";
    await refreshStats();
   });
   if(!session?.user)section.querySelector("#predictionMessage").innerHTML='برای ثبت پیش‌بینی، <a href="profile.html">وارد حساب کاربری</a> شو.';
   function renderStats(data){
    const sum=Number(data.total_count||0),c={home:Number(data.home_count||0),draw:Number(data.draw_count||0),away:Number(data.away_count||0)};
    const names={home:"برد میزبان",draw:"مساوی",away:"برد میهمان"};
    section.querySelector("#predictionResults").innerHTML='<div class="prediction-results-head"><strong>نظر کاربران</strong><span>'+faNumber(sum)+' رأی</span></div>'+["home","draw","away"].map(key=>{const pct=sum?Math.round(c[key]*100/sum):0;return '<div class="prediction-result-row"><div><span>'+names[key]+'</span><strong>'+faNumber(pct)+'٪</strong></div><div class="prediction-bar"><i style="width:'+pct+'%"></i></div></div>';}).join("");
   }
   async function refreshStats(){
    const result=await client.rpc(statsRpc,statsArgs);
    if(!result.error&&run===predictionRun){const data=Array.isArray(result.data)?result.data[0]:result.data||{};renderStats(data);}
   }
   renderStats(stats);
  }catch(error){
   if(run===predictionRun){const message=section.querySelector("#predictionMessage");if(message)message.textContent="دریافت اطلاعات پیش‌بینی ناموفق بود. صفحه را تازه‌سازی کن.";}
  }
 }
 const team=(t)=>'<div class="match-detail-team">'+(t?.logo?'<img src="'+esc(t.logo)+'" alt="" onerror="this.style.display=\'none\'">':'<span class="match-team-placeholder">⚽</span>')+'<strong>'+esc(toPersianTeam(t?.name||"تیم"))+'</strong></div>';
 const render=m=>{
  if(!m){host.innerHTML='<div class="live-empty"><strong>اطلاعات این مسابقه پیدا نشد.</strong><p>از صفحه نتایج زنده دوباره بازی را انتخاب کنید.</p></div>';return;}
  const f=m.fixture||{},h=m.teams?.home||{},a=m.teams?.away||{},s=f.status||{},g=m.goals||{},started=s.elapsed!=null||["HT","FT","AET","PEN","2H","1H","ET"].includes(s.short);
  const score='<div class="match-score-center"><time class="match-score-date">'+esc(faDate(f.date))+'</time>'+(started?'<strong class="match-detail-score">'+faNumber(g.home??0)+' <i>:</i> '+faNumber(g.away??0)+'</strong>':'<strong class="match-detail-score match-detail-time">'+esc(f.date?"ساعت "+new Date(f.date).toLocaleTimeString("fa-IR",{hour:"2-digit",minute:"2-digit",timeZone:"Asia/Tehran"}):"—")+'</strong>')+'</div>';
  const league=m.league||{},venue=f.venue||{};
  const info=[["رقابت",league.name],["کشور",countryFa[league.country]||league.country],["مرحله",league.round],["ورزشگاه",[venue.name,venue.city].filter(Boolean).join("، ")],["داور",f.referee]].filter(x=>x[1]);
  const stats=Array.isArray(m.sportscoreStats)?m.sportscoreStats:[];
  const statOrder=["مالکیت توپ","امید گل","شانس گلزنی","مجموع شوت ها","شوت در چارچوب","شوت خارج از چارچوب","شوت بلوکه‌ شده","مهار توپ","ضربه آزاد","پاس","کارت زرد","کارت قرمز","خطا","آفساید","کرنر"];
  const statKey=value=>String(value||"").toLocaleLowerCase("fa").replace(/[يى]/g,"ی").replace(/\s+/g," ").trim();
  const statAliases=[
    ["مالکیت توپ",["ball possession","possession","مالکیت توپ"]],
    ["امید گل",["expected goals","xg","امید گل"]],
    ["شانس گلزنی",["big chances","goal chances","شانس گلزنی","موقعیت‌های بزرگ"]],
    ["مجموع شوت ها",["total shots","shots total","مجموع شوت ها","کل شوت"]],
    ["شوت در چارچوب",["shots on target","شوت در چارچوب"]],
    ["شوت خارج از چارچوب",["shots off target","شوت خارج از چارچوب"]],
    ["شوت بلوکه‌ شده",["blocked shots","شوت بلوکه شده","شوت بلوکه‌ شده"]],
    ["مهار توپ",["goalkeeper saves","saves","مهار توپ"]],
    ["ضربه آزاد",["free kicks","ضربه آزاد"]],
    ["پاس",["passes","پاس"]],
    ["کارت زرد",["yellow cards","کارت زرد"]],
    ["کارت قرمز",["red cards","کارت قرمز"]],
    ["خطا",["fouls","خطا"]],
    ["آفساید",["offsides","offside","آفساید"]],
    ["کرنر",["corner kicks","corners","کرنر"]]
  ];
  const orderedStats=statAliases.map(([label,aliases])=>{const found=stats.find(s=>aliases.some(a=>statKey(s.label||s.type||s.name).includes(statKey(a))));return found?{...found,displayLabel:label}:null;}).filter(Boolean);
  const known=new Set(orderedStats);
  const statsHtml=orderedStats.length?'<div class="derby-match-stats">'+orderedStats.map(stat=>'<div class="derby-match-stat"><strong class="derby-stat-value home-value">'+esc(stat.home??"—")+(stat.suffix||"")+'</strong><span class="derby-stat-label">'+esc(stat.displayLabel)+'</span><strong class="derby-stat-value away-value">'+esc(stat.away??"—")+(stat.suffix||"")+'</strong></div>').join("")+'</div>':'<p class="match-detail-muted">آمار این مسابقه هنوز از منبع داده دریافت نشده است.</p>';
  const events=Array.isArray(m.events)?m.events:[];
  const eventKind=e=>{const raw=[e.type,e.detail,e.comments,e.kind].filter(Boolean).join(" ").toLocaleLowerCase();if(/var|video assistant|مراجعه به ویدئو|بازبینی/.test(raw))return {icon:"📺",label:"VAR",cls:"var"};if(/red.?card|کارت قرمز/.test(raw))return {icon:"🟥",label:"کارت قرمز",cls:"red"};if(/yellow.?card|کارت زرد/.test(raw))return {icon:"🟨",label:"کارت زرد",cls:"yellow"};if(/subst|تعویض/.test(raw)||e.is_sub)return {icon:"🔄",label:"تعویض",cls:"sub"};if(/goal|گل/.test(raw))return {icon:"⚽",label:"گل",cls:"goal"};return {icon:"•",label:e.type||"اتفاق",cls:"other"};};
  const eventSide=e=>{const side=String(e.side||"").toLowerCase(),team=e.team||{};if(["home","h","1"].includes(side))return "home";if(["away","a","2"].includes(side))return "away";const id=team.id??e.team_id;if(id!=null&&h.id!=null&&String(id)===String(h.id))return "home";if(id!=null&&a.id!=null&&String(id)===String(a.id))return "away";const name=String(team.name||e.team_name||"");if(name&&h.name&&name===h.name)return "home";if(name&&a.name&&name===a.name)return "away";return "neutral";};
  const eventCard=e=>{const kind=eventKind(e),player=e.player?.name||e.player||e.player_in||"",detail=e.is_sub?("ورود: "+(e.player_in||"")+" · خروج: "+(e.player_out||"")):(e.detail&&e.detail!==e.type?e.detail:"");return '<article class="derby-event-card '+kind.cls+'"><span class="derby-event-icon" aria-label="'+esc(kind.label)+'">'+kind.icon+'</span><span class="derby-event-copy"><b>'+esc(player||kind.label)+'</b>'+(detail?'<small>'+esc(detail)+'</small>':(!player?'<small>'+esc(kind.label)+'</small>':''))+'</span></article>';};
  const eventHtml=events.length?'<div class="derby-event-timeline">'+events.slice().sort((x,y)=>Number(x.time?.elapsed??x.time??x.minute??0)-Number(y.time?.elapsed??y.time??y.minute??0)).map(e=>{const side=eventSide(e),time=e.time?.elapsed??e.time??e.minute??"—",extra=e.time?.extra??e.extra;return '<div class="derby-event-row '+side+'"><div class="derby-event-home">'+(side==="home"?eventCard(e):"")+'</div><time class="derby-event-minute">'+esc(time==="—"?time:faNumber(time))+(extra?'+'+faNumber(extra):'')+(time==="—"?"":"′")+'</time><div class="derby-event-away">'+(side==="away"?eventCard(e):"")+'</div></div>';}).join("")+'</div>':'<p class="match-detail-muted">هنوز اتفاقی برای این مسابقه ثبت نشده است.</p>';
  const lineups=Array.isArray(m.lineups)?m.lineups:[];
  const playerPosition=p=>{const v=String(p.position||"").toUpperCase();if(v==="G"||v==="GK")return 0;if(v==="D"||v==="DF")return 1;if(v==="M"||v==="MF")return 2;if(v==="F"||v==="FW"||v==="A")return 3;return -1;};
  const pitchRows=(l,reverse)=>{
    const players=(l?.startXI||[]).slice(),groups=[[],[],[],[]],unknown=[];
    players.forEach(p=>{const pos=playerPosition(p);if(pos<0)unknown.push(p);else groups[pos].push(p);});
    const formation=String(l?.formation||"").match(/\d+/g)?.map(Number)||[];
    [1,2,3].forEach((groupIndex,i)=>{const expected=formation[i]||0;while(groups[groupIndex].length<expected&&unknown.length)groups[groupIndex].push(unknown.shift());});
    while(unknown.length){const target=[groups[1],groups[2],groups[3]].sort((x,y)=>x.length-y.length)[0];target.push(unknown.shift());}
    if(!groups[0].length&&players.length)groups[0].push(players[0]);
    const order=reverse?[3,2,1,0]:[0,1,2,3];
    return order.map(index=>groups[index].length?'<div class="derby-pitch-row">'+groups[index].map(p=>'<div class="derby-pitch-player">'+(p.player?.photo?'<img class="derby-player-photo" src="'+esc(p.player.photo)+'" alt="" loading="lazy" onerror="this.style.display=\'none\'">':'<span class="derby-player-shirt">●</span>')+'<span class="derby-player-number">'+esc(p.player?.number??"")+'</span><span class="derby-player-name">'+esc(p.player?.name||"بازیکن")+'</span>'+(p.player?.captain?'<i class="derby-captain">C</i>':"")+'</div>').join("")+'</div>':"").join("");
  };
  const homeLineup=lineups[0],awayLineup=lineups[1];
  const half=(l,side)=>'<div class="derby-pitch-half '+(side==="home"?"home-half":"away-half")+'"><div class="derby-pitch-team-label">'+(l?.team?.logo?'<img src="'+esc(l.team.logo)+'" alt="">':"")+'<b>'+esc(toPersianTeam(l?.team?.name||(side==="home"?h.name:a.name)||"تیم"))+'</b><small>'+esc(l?.formation||"آرایش نامشخص")+'</small></div>'+pitchRows(l,side==="away")+'</div>';
  const pitchHtml=(homeLineup||awayLineup)?'<div class="derby-pitch derby-pitch-combined">'+half(homeLineup,"home")+'<div class="derby-pitch-midline"><span>نیمه اول</span><i></i><span>نیمه دوم</span></div>'+half(awayLineup,"away")+'</div>':'<p class="match-detail-muted">ترکیب رسمی این مسابقه هنوز منتشر نشده است.</p>';
  const subCards=(l,side)=>'<section class="derby-bench-team '+side+'"><h4>'+(l?.team?.logo?'<img src="'+esc(l.team.logo)+'" alt="">':"")+'ذخیره‌های '+esc(toPersianTeam(l?.team?.name||(side==="home"?h.name:a.name)||"تیم"))+'</h4>'+((l?.substitutes||[]).length?'<div class="derby-bench-list">'+l.substitutes.map(p=>'<div class="derby-sub-player">'+(p.player?.photo?'<img src="'+esc(p.player.photo)+'" alt="" loading="lazy" onerror="this.style.display=\'none\'">':'<span class="derby-sub-number">#</span>')+'<span><b>'+esc(p.player?.name||"بازیکن")+'</b><small>'+esc(p.player?.number??"")+(p.position?' · '+esc(p.position):"")+'</small></span></div>').join("")+'</div>':'<p class="match-detail-muted">فهرست ذخیره‌ها در دسترس نیست.</p>')+'</section>';
  const lineupHtml='<section class="match-detail-section match-tab-panel" data-match-panel="lineups"><h2>ترکیب دو تیم</h2>'+pitchHtml+'<div class="derby-bench-grid">'+subCards(homeLineup,"home")+subCards(awayLineup,"away")+'</div>'+[homeLineup,awayLineup].filter(l=>l?.coach).map(l=>'<p class="match-detail-muted">سرمربی '+esc(toPersianTeam(l.team?.name||""))+' : '+esc(l.coach)+'</p>').join("")+'</section>';
  host.innerHTML='<section class="match-scoreboard"><div class="match-scoreboard-league">'+esc((detectLeague(league)?.code==="PL"?"لیگ برتر انگلیس":league.name)||"مسابقات فوتبال")+(league.country?' · '+esc(countryFa[league.country]||league.country):"")+'</div><div class="match-scoreboard-teams">'+team(h)+score+team(a)+'</div><div class="match-scoreboard-status">'+esc(statusText(s))+(s.elapsed!=null&&["1H","2H","ET"].includes(s.short)?' · '+faNumber(s.elapsed)+'′':"")+'</div></section><nav class="match-detail-tabs" aria-label="بخش‌های مسابقه"><button type="button" class="active" data-match-tab="events">اتفاقات بازی</button><button type="button" data-match-tab="standings">جدول زنده</button><button type="button" data-match-tab="lineups">ترکیب</button><button type="button" data-match-tab="stats">آمار بازی</button><button type="button" data-match-tab="related">اخبار و ویدیو</button></nav><section class="match-detail-section match-tab-panel" data-match-panel="events"><h2>اتفاقات بازی</h2><div class="match-events-list">'+eventHtml+'</div></section><section class="match-detail-section match-tab-panel" data-match-panel="standings"><h2>جدول زنده لیگ</h2><div id="matchStandings" class="match-standings-content"><p class="match-detail-muted">در حال دریافت جدول لیگ…</p></div></section>'+lineupHtml+'<section class="match-detail-section match-tab-panel" data-match-panel="stats"><h2>آمار بازی</h2><div class="match-info-grid">'+statsHtml+'</div></section><section class="match-detail-section match-tab-panel" data-match-panel="related"><h2>اخبار و ویدیوهای مرتبط با این مسابقه</h2><div class="match-related-block"><h3>اخبار مرتبط</h3><div id="matchRelatedNews"><p class="match-detail-muted">در حال بررسی خبرهای مرتبط…</p></div></div><div class="match-related-block"><h3>ویدیوهای مرتبط</h3><div id="matchRelatedVideos"><p class="match-detail-muted">در حال بررسی ویدیوهای مرتبط…</p></div></div></section><section class="match-info-grid match-detail-meta">'+info.map(x=>'<div class="match-info-item"><small>'+esc(x[0])+'</small><strong>'+esc(x[1])+'</strong></div>').join("")+'</section><section class="match-prediction-card" id="matchPrediction" aria-live="polite"><div class="prediction-loading">در حال آماده‌سازی بخش پیش‌بینی…</div></section><p class="match-data-note">اطلاعات مسابقه با داده‌های دریافتی به‌روزرسانی می‌شود. · Powered by <a href="https://sportscore.com/" target="_blank" rel="noopener">SportScore</a></p>';
  const tabButtons=[...host.querySelectorAll("[data-match-tab]")],tabPanels=[...host.querySelectorAll("[data-match-panel]")];
  const activateTab=name=>{tabButtons.forEach(button=>{const active=button.dataset.matchTab===name;button.classList.toggle("active",active);button.setAttribute("aria-selected",String(active));});tabPanels.forEach(panel=>{panel.hidden=panel.dataset.matchPanel!==name;});};
  tabButtons.forEach(button=>button.addEventListener("click",()=>activateTab(button.dataset.matchTab)));
  activateTab("events");
  const standingsBox=host.querySelector("#matchStandings");
  const leagueLookup=detectLeague(league);
  const loadMatchStandings=async()=>{
   if(!standingsBox)return;
   if(!leagueLookup){standingsBox.innerHTML='<p class="match-detail-muted">جدول این رقابت در سرویس فعلی پوشش داده نمی‌شود.</p>';return;}
   const cacheKey="derby:match-standings:"+(leagueLookup.code||leagueLookup.leagueId);
   let cached=null;
   try{const item=JSON.parse(sessionStorage.getItem(cacheKey)||"null");if(item&&item.expires>Date.now())cached=item.value;}catch(_){}
   const renderRows=payload=>{
    const groups=Array.isArray(payload?.response)?payload.response:[];
    let rows=groups.flatMap(group=>Array.isArray(group?.table)?group.table:(group?.team||group?.teamName?[group]:[]));
    const total=groups.filter(group=>String(group?.type||"").toUpperCase()==="TOTAL");
    if(total.length)rows=total.flatMap(group=>group.table||[]);
    rows.sort((x,y)=>Number(x.position||999)-Number(y.position||999));
    if(!rows.length){standingsBox.innerHTML='<p class="match-detail-muted">جدول رده‌بندی این لیگ هنوز در دسترس نیست.</p>';return;}
    const matchNames=[window.DERBY_TEAM_NAMES?.normalize(h.name),window.DERBY_TEAM_NAMES?.normalize(a.name)].filter(Boolean);
    standingsBox.innerHTML='<div class="match-standings-table-wrap"><table class="match-standings-table"><thead><tr><th>رتبه</th><th>تیم</th><th>بازی</th><th>تفاضل</th><th>امتیاز</th></tr></thead><tbody>'+rows.map((row,i)=>{
     const team=row.team||{},name=team.name||row.teamName||row.team_name||row.name||"تیم";
     const ours=matchNames.includes(window.DERBY_TEAM_NAMES?.normalize(name));
     return '<tr class="'+(ours?'is-match-team':'')+'"><td>'+esc(row.position??row.rank??i+1)+'</td><td>'+(team.crest||team.logo||row.logo?'<img src="'+esc(team.crest||team.logo||row.logo)+'" alt="" loading="lazy">':"")+esc(toPersianTeam(name))+'</td><td>'+esc(row.playedGames??row.all?.played??row.played??row.matches??"—")+'</td><td>'+esc(row.goalDifference??row.goalsDiff??row.goal_difference??"—")+'</td><td><b>'+esc(row.points??"—")+'</b></td></tr>';
    }).join("")+'</tbody></table></div>';
   };
   if(cached)renderRows(cached);
   else standingsBox.innerHTML='<p class="match-detail-muted">در حال دریافت جدول لیگ…</p>';
   try{
    const query=leagueLookup.provider==="goalapi"?"?provider=goalapi&mode=standings&league_id="+encodeURIComponent(leagueLookup.leagueId):"?mode=standings&code="+encodeURIComponent(leagueLookup.code);
    const response=await fetch(API+query,{headers:{apikey:KEY},signal:AbortSignal.timeout(18000)});
    const payload=await response.json();
    if(!response.ok||payload.errors&&Object.keys(payload.errors).length)throw new Error(payload.errors?.provider||"دریافت جدول ناموفق بود.");
    try{sessionStorage.setItem(cacheKey,JSON.stringify({expires:Date.now()+600000,value:payload}));}catch(_){}
    renderRows(payload);
   }catch(error){if(!cached)standingsBox.innerHTML='<p class="match-detail-muted">'+esc(error.message||"دریافت جدول ناموفق بود.")+'</p>';}
  };
  loadMatchStandings();
  const teamNames=[h.name,a.name].filter(Boolean).map(x=>String(x).toLocaleLowerCase());
  const related=(table,fields,container,kind)=>{
   const box=host.querySelector(container);if(!box)return;
   const url="https://mnhrljqoejijuiuhiwni.supabase.co/rest/v1/"+table+"?select="+encodeURIComponent(fields)+"&status=eq.published&order=created_at.desc&limit=100";
   fetch(url,{headers:{apikey:KEY,Authorization:"Bearer "+KEY}}).then(r=>{if(!r.ok)throw new Error("load");return r.json();}).then(items=>{
    const relevant=(items||[]).filter(item=>{const hay=[item.title_fa,item.summary_fa,item.description_fa,item.category,item.content_fa].filter(Boolean).join(" ").toLocaleLowerCase();return teamNames.some(name=>name.length>2&&hay.includes(name))||(league.name&&hay.includes(String(league.name).toLocaleLowerCase()));}).slice(0,6);
    if(!relevant.length){box.innerHTML='<p class="match-detail-muted">مطلب منتشرشده‌ای که به‌طور مشخص به این دو تیم یا این مسابقه مرتبط باشد پیدا نشد.</p>';return;}
    box.innerHTML=relevant.map(item=>kind==="news"?'<a class="match-related-card" href="article.html?id='+encodeURIComponent(item.id)+'">'+(item.image_url?'<img src="'+esc(item.image_url)+'" alt="" loading="lazy">':"")+'<span><b>'+esc(item.title_fa||"خبر فوتبال")+'</b><small>'+esc(item.summary_fa||item.category||"خبر مرتبط")+'</small></span></a>':'<a class="match-related-card" href="video.html?id='+encodeURIComponent(item.id)+'">'+(item.cover_url?'<img src="'+esc(item.cover_url)+'" alt="" loading="lazy">':'<span class="match-related-play">▶</span>')+'<span><b>'+esc(item.title_fa||"ویدیو")+'</b><small>'+esc(item.description_fa||item.category||"ویدیوی مرتبط")+'</small></span></a>').join("");
   }).catch(()=>{if(box)box.innerHTML='<p class="match-detail-muted">دریافت محتوای مرتبط فعلاً ناموفق بود.</p>';});
  };
  related("articles","id,title_fa,summary_fa,category,image_url,content_fa,published_at"," #matchRelatedNews".trim(),"news");
  related("videos","id,title_fa,description_fa,category,cover_url,created_at"," #matchRelatedVideos".trim(),"video");
  setupPrediction(m);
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
      match={fixture:{id:x.id,date:x.time,status:{short,long:x.status_text||x.status,elapsed:/^\\d+$/.test(String(x.live_minute||""))?Number(x.live_minute):null},venue:null,referee:x.referee},league:{name:x.competition,country:x.country,round:x.round,slug:x.competition_slug||x.slug||x.competition?.slug||""},teams:{home:{name:x.home,logo:x.home_logo},away:{name:x.away,logo:x.away_logo}},goals:{home:x.home_score==null?null:Number(x.home_score),away:x.away_score==null?null:Number(x.away_score)},events,lineups:[lineup("home"),lineup("away")],sportscoreStats:Array.isArray(x.stats)?x.stats:[],sportscore:true};
    }
    if(match&&String(match.fixture?.id)===String(id)){render(match);try{sessionStorage.setItem("derby:match:"+id,JSON.stringify(match));}catch(_){}}
    else if(!cached)render(null);
  }catch(error){if(!cached)host.innerHTML='<div class="live-empty"><strong>'+esc(error.message)+'</strong></div>';}
 }
 init();
})();