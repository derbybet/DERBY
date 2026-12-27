(() => {
 const SUPABASE_URL="https://mnhrljqoejijuiuhiwni.supabase.co";
 const SUPABASE_KEY="sb_publishable_1_lPCnLZJsg6nc3g3i4iMQ_iNEEXXMi";
 const esc=v=>String(v||"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 const host=document.getElementById("sectionContent");
 if(!host)return;
 async function rows(table,fields,order){
  const cacheKey="derby:section:v2:"+table;
  // Video listings must always be fresh: old session cache can show deleted videos.
  if(table!=="videos"){
   try{const cached=JSON.parse(sessionStorage.getItem(cacheKey)||"null");if(cached&&cached.expires>Date.now())return cached.value;}catch(_){}
  }
  const u=SUPABASE_URL+"/rest/v1/"+table+"?select="+encodeURIComponent(fields)+"&status=eq.published&order="+order+".desc&limit=50";
  const r=await fetch(u,{cache:table==="videos"?"no-store":"default",headers:{apikey:SUPABASE_KEY,Authorization:"Bearer "+SUPABASE_KEY}});
  if(!r.ok)throw new Error("خطای دریافت اطلاعات ("+r.status+")");
  const data=await r.json();
  if(table!=="videos"){
   try{sessionStorage.setItem(cacheKey,JSON.stringify({expires:Date.now()+90000,value:data}));}catch(_){}
  }
  return data;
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
    host.innerHTML='<div class="live-filter-bar"><span class="live-filter-caption"><i class="live-filter-dot"></i> زنده</span><button type="button" class="live-filter-toggle" id="liveOnlyToggle" role="switch" aria-checked="false" aria-label="زنده"><span></span></button></div><nav class="match-day-tabs live-day-tabs" aria-label="انتخاب روز مسابقات"><button class="match-day-tab" type="button" data-offset="-1"><span class="tab-label">دیروز</span><small class="tab-date"></small></button><button class="match-day-tab active" type="button" data-offset="0" aria-pressed="true"><span class="tab-label">امروز</span><small class="tab-date"></small></button><button class="match-day-tab" type="button" data-offset="1"><span class="tab-label">فردا</span><small class="tab-date"></small></button><button class="match-day-tab" type="button" data-offset="2"><span class="tab-label">پس‌فردا</span><small class="tab-date"></small></button></nav><section class="live-panel" id="dayMatches"><div class="live-panel-heading"><div><span class="eyebrow">MATCH CENTER</span><h2>مسابقات فوتبال</h2></div><div class="live-date-tools"><span class="live-date-label" id="fixturesDate">امروز</span><small class="live-updated" id="liveUpdated">در انتظار دریافت</small></div></div><div id="dayMatchList" class="live-match-list"><div class="live-empty"><strong>در حال دریافت مسابقات واقعی…</strong></div></div></section><p class="match-data-note">Powered by <a href="https://sportscore.com/" target="_blank" rel="noopener">SportScore</a></p>';
    let selectedOffset=0,requestSerial=0,liveOnly=false,cachedMatches=[];
    try{liveOnly=localStorage.getItem('derby:liveOnly')==='true';}catch(_){}
    const dateFor=offset=>{const d=new Date();d.setDate(d.getDate()+offset);return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");};
    const liveCodes=["1H","2H","HT","ET","BT","P","LIVE"],doneCodes=["FT","AET","PEN"];

    // Exact, curated Persian names only. Never invent spellings by letter transliteration.
    const teamAliases={
     "manchester united":"منچستریونایتد","manchester utd":"منچستریونایتد","man united":"منچستریونایتد","manchester city":"منچسترسیتی","man city":"منچسترسیتی",
     "tottenham":"تاتنهام","ipswich":"ایپسویچ","hull city":"هال سیتی","coventry":"کاونتری","southampton":"ساوتهمپتون","leicester city":"لسترسیتی","norwich":"نوریچ","swansea":"سوانسی","birmingham":"بیرمنگام","blackburn":"بلکبرن","middlesbrough":"میدلزبورو","sheffield united":"شفیلد یونایتد","sheffield wednesday":"شفیلد ونزدی","watford":"واتفورد","portsmouth":"پورتموث","preston":"پرستون","derby county":"دربی کانتی","millwall":"میلوال","bristol city":"بریستول سیتی","stoke city":"استوک سیتی","wrexham":"رکسهام","west brom":"وست برومویچ","west bromwich albion":"وست برومویچ","cardiff":"کاردیف","charlton":"چارلتون","charlton athletic":"چارلتون اتلتیک","blackpool":"بلکپول","oxford united":"آکسفورد یونایتد","plymouth":"پلیموث","reading":"ردینگ","barnsley":"بارنزلی","cambridge united":"کمبریج یونایتد","luton":"لوتون","bristol rovers":"بریستول راورز","portsmouth":"پورتموث","bologna":"بولونیا","fiorentina":"فیورنتینا","atalanta":"آتالانتا","torino":"تورینو","udinese":"اودینزه","genoa":"جنوا","lecce":"لچه","cagliari":"کالیاری","parma":"پارما","como":"کومو","pisa":"پیزا","sampdoria":"سمپدوریا","verona":"هلاس ورونا","frosinone":"فروزینونه","spezia":"اسپتزیا","sassuolo":"ساسولو","empoli":"امپولی","modena":"مودنا","palermo":"پالرمو","spezia":"اسپتزیا","feyenoord":"فاینورد","club brugge":"کلوب بروژ","anderlecht":"اندرلخت","genk":"خنک","gent":"خنت","antwerp":"آنتورپ","standard liege":"استاندارد لیژ","charleroi":"شارلروا","copenhagen":"کپنهاگ","famalicao":"فامالیکائو","santa clara":"سانتا کلارا","estrelа":"استرلا","tottenham hotspur":"تاتنهام","arsenal":"آرسنال","chelsea":"چلسی","liverpool":"لیورپول","newcastle":"نیوکاسل",
     "wolverhampton":"ولورهمپتون","wolverhampton wanderers":"ولورهمپتون","wolves":"ولورهمپتون","west ham":"وستهم","west ham united":"وستهم",
     "aston villa":"استون ویلا","brighton":"برایتون","brighton and hove albion":"برایتون","crystal palace":"کریستال پالاس","nottingham forest":"ناتینگهام فارست",
     "everton":"اورتون","fulham":"فولام","brentford":"برنتفورد","bournemouth":"بورنموث","burnley":"برنلی","sunderland":"ساندرلند","leeds":"لیدز","leeds united":"لیدز",
     "real madrid":"رئال مادرید","barcelona":"بارسلونا","atletico madrid":"اتلتیکو مادرید","athletic bilbao":"اتلتیک بیلبائو","athletic club":"اتلتیک بیلبائو",
     "bayern munich":"بایرن مونیخ","bayern":"بایرن مونیخ","borussia dortmund":"دورتموند","dortmund":"دورتموند","bayer leverkusen":"بایر لورکوزن","rb leipzig":"لایپزیگ",
     "inter":"اینتر","internazionale":"اینتر","inter milan":"اینتر","ac milan":"میلان","milan":"میلان","juventus":"یوونتوس","napoli":"ناپولی","roma":"رم","lazio":"لاتزیو",
     "paris saint germain":"پاری سن ژرمن","paris saint-germain":"پاری سن ژرمن","psg":"پاری سن ژرمن","marseille":"مارسی","ajax":"آژاکس","psv":"پی‌اس‌وی",
     "benfica":"بنفیکا","porto":"پورتو","sporting cp":"اسپورتینگ","sporting lisbon":"اسپورتینگ",
     "al nassr":"النصر","al hilal":"الهلال","al ittihad":"الاتحاد","al ahli":"الاهلی",
     "persepolis":"پرسپولیس","esteghlal":"استقلال","sepahan":"سپاهان","tractor":"تراکتور","foolad":"فولاد",
     "girona":"ژیرونا","villarreal":"ویارئال","valencia":"والنسیا","real sociedad":"رئال سوسیداد","sevilla":"سویا",
     "monaco":"موناکو","lyon":"لیون","lille":"لیل","nice":"نیس","fenerbahce":"فنرباغچه","galatasaray":"گالاتاسرای","besiktas":"بشیکتاش",
     "celtic":"سلتیک","rangers":"رنجرز","shakhtar donetsk":"شاختار دونتسک","olympiacos":"المپیاکوس",
     "flamengo":"فلامنگو","boca juniors":"بوکاجونیورز","river plate":"ریورپلاته","iran":"ایران"
    };
    const normalizeTeamName=name=>String(name||"").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"")
     .replace(/&/g," and ").replace(/[^a-z0-9 ]/g," ").replace(/\s+/g," ").trim();
    const toPersianTeam=name=>{
     const raw=String(name||"تیم").trim();
     const normalized=normalizeTeamName(raw);
     if(teamAliases[normalized]) return teamAliases[normalized];
     // Remove only generic competition/provider suffixes; retain meaningful words.
     const shortened=normalized.replace(/\b(fc|cf|afc|sc|ac|football club|hotspur|wanderers|rovers)\b/g,"").replace(/\s+/g," ").trim();
     if(teamAliases[shortened]) return teamAliases[shortened];
     // Unknown names stay intact rather than being rendered with incorrect Persian spelling.
     return raw.replace(/\b(FC|CF|AFC|SC|AC|Football Club|Hotspur|Wanderers|Rovers)\b/gi,"").replace(/\s+/g," ").trim()||raw;
    };
    const leagueFa={"premier league":"لیگ برتر انگلیس","championship":"چمپیونشیپ انگلیس","league one":"لیگ یک انگلیس","league two":"لیگ دو انگلیس","scottish premiership":"پریمیرشیپ اسکاتلند","jupiler pro league":"ژوپیر لیگ بلژیک","qatar stars league":"لیگ ستارگان قطر","saudi pro league":"لیگ حرفه‌ای عربستان","uefa europa league":"لیگ اروپا","uefa conference league":"لیگ کنفرانس اروپا","afc champions league":"لیگ قهرمانان آسیا","afc champions league elite":"لیگ نخبگان آسیا","la liga":"لالیگا","serie a":"سری آ ایتالیا","serie b":"سری بی ایتالیا","bundesliga":"بوندسلیگا","ligue 1":"لیگ یک فرانسه","eredivisie":"اردویژه هلند","primeira liga":"لیگ برتر پرتغال","champions league":"لیگ قهرمانان اروپا","europa league":"لیگ اروپا","fa cup":"جام حذفی انگلیس","persian gulf pro league":"لیگ برتر ایران"};
    const toPersianLeague=name=>leagueFa[String(name||"").toLowerCase()]||String(name||"مسابقات فوتبال");
    const countryFa={"england":"انگلیس","spain":"اسپانیا","italy":"ایتالیا","germany":"آلمان","france":"فرانسه","portugal":"پرتغال","netherlands":"هلند","turkey":"ترکیه","saudi arabia":"عربستان","iran":"ایران","belgium":"بلژیک","scotland":"اسکاتلند","qatar":"قطر","iraq":"عراق","australia":"استرالیا","europe":"اروپا","world":"جهانی"};
    const toPersianCountry=name=>countryFa[String(name||"").toLowerCase()]||String(name||"");
    const renderCard=m=>{
     const fixture=m.fixture||{},st=fixture.status||{},home=m.teams?.home||{},away=m.teams?.away||{},goals=m.goals||{},short=st.short||"";
     const live=liveCodes.includes(short),done=doneCodes.includes(short),started=live||done||["HT","AET","PEN"].includes(short);
     const time=fixture.date?new Date(fixture.date).toLocaleTimeString("fa-IR",{hour:"2-digit",minute:"2-digit"}):"";
     const statusMap={HT:"بین دو نیمه",BT:"استراحت وقت اضافه",ET:"وقت اضافه",AET:"پایان وقت اضافه",PEN:"ضربات پنالتی",PST:"به تعویق افتاد",CANC:"لغو شد",ABD:"متوقف شد",SUSP:"معلق",INT:"متوقف موقت",WO:"برد انضباطی",AWD:"نتیجه انضباطی",TBD:"زمان نامشخص"};
     const elapsed=st.elapsed!=null?Number(st.elapsed).toLocaleString("fa-IR"):"";
     const extra=st.extra!=null?Number(st.extra).toLocaleString("fa-IR"):"";
     const minute=elapsed?(extra?elapsed+"+"+extra+"′":elapsed+"′"):"زنده";
     const status=live?minute:done?"پایان بازی":statusMap[short]||"شروع نشده";
     const score=started?Number(goals.home??0).toLocaleString("fa-IR")+' <i>:</i> '+Number(goals.away??0).toLocaleString("fa-IR"):'<span class="live-kickoff">'+esc(time||"—")+'</span>';
     const penalty=m.score?.penalty;
     const penaltyLine=short==="PEN"&&penalty&&penalty.home!=null&&penalty.away!=null?'<small class="live-penalty-score">پنالتی '+Number(penalty.home).toLocaleString("fa-IR")+' - '+Number(penalty.away).toLocaleString("fa-IR")+'</small>':"";
     const venue=fixture.venue||{},venueText=[venue.name,venue.city].filter(Boolean).join("، ");
     const meta=venueText?'<div class="live-match-extra"><span class="live-venue-icon">⌖</span><span>'+esc(venueText)+'</span></div>':"";
     const team=(t,side)=>'<div class="live-team live-team-'+side+'">'+(t.logo?'<img src="'+esc(t.logo)+'" alt="" loading="lazy" onerror="this.style.display=\'none\'">':'<span class="live-team-fallback">'+esc(String(t.name||"?").slice(0,1).toUpperCase())+'</span>')+'<span class="live-team-name">'+esc(toPersianTeam(t.name||"تیم"))+'</span></div>';
     const matchId=fixture.id;
     return '<a class="live-match-link" href="match.html?id='+encodeURIComponent(matchId||"")+'&provider=sportscore&date='+encodeURIComponent((fixture.date||"").slice(0,10))+'" data-match-id="'+esc(matchId||"")+'" aria-label="جزئیات بازی '+esc(toPersianTeam(home.name||"تیم"))+' و '+esc(toPersianTeam(away.name||"تیم"))+'"><article class="live-match-card'+(live?' is-live':'')+(done?' is-finished':'')+(short==="PST"||short==="CANC"?' is-delayed':'')+'"><div class="live-match-status '+(live?'status-live':done?'status-finished':'')+'">'+(live?'<span class="live-status-dot"></span>':"")+'<span>'+esc(status)+'</span>'+penaltyLine+'</div><div class="live-match-main"><div class="live-match-teams">'+team(home,"home")+'<strong class="live-match-score">'+score+'</strong>'+team(away,"away")+'</div>'+meta+'</div></article></a>';
    };
        const renderLeagueGroup=matches=>{
     const league=matches[0].league||{};
     return '<section class="live-league-group"><header class="live-league-heading"><div class="live-league-title"><div class="live-league-heading-text"><strong>'+esc(toPersianLeague(league.name))+'</strong></div></div></header><div class="live-league-matches">'+matches.map(renderCard).join("")+'</div></section>';
    };
    const renderMatches=matches=>{
     const visible=liveOnly?matches.filter(match=>liveCodes.includes(match.fixture?.status?.short||"")):matches;
     const list=document.getElementById("dayMatchList");
     if(!list)return;
     if(!visible.length){
      list.innerHTML=liveOnly?'<div class="live-empty"><strong>در حال حاضر بازی زنده‌ای برای این روز وجود ندارد.</strong></div>':'<div class="live-empty"><strong>برای این روز مسابقه‌ای در رقابت‌های تحت پوشش ثبت نشده است.</strong></div>';
      return;
     }
     const groups=new Map();
     visible.sort((x,y)=>new Date(x.fixture?.date||0)-new Date(y.fixture?.date||0)).forEach(match=>{
      const key=String(match.league?.id||match.league?.name||"other");
      if(!groups.has(key))groups.set(key,[]);
      groups.get(key).push(match);
     });
     const leagueRank=league=>{
      const name=String(league?.name||"").toLowerCase().trim();
      const slug=String(league?.id||"").toLowerCase().trim();
      const country=String(league?.country||"").toLowerCase().trim();
      // Country-aware matching prevents Congo's domestic Premier League
      // from being mistaken for the English Premier League.
      if(slug==="english-premier-league"||(country==="england"&&name==="premier league"))return 0;
      if(/uefa champions league|champions league/.test(name)&&(!country||country==="europe"))return 1;
      if(name==="la liga"||slug==="la-liga")return 2;
      if(name==="serie a"||slug==="serie-a")return 3;
      if(name==="bundesliga"||slug==="bundesliga")return 4;
      if(name==="ligue 1"||slug==="ligue-1")return 5;
      if(/persian gulf pro league|iran pro league/.test(name+" "+slug))return 6;
      if(/uefa europa league|europa league/.test(name))return 7;
      if(/uefa conference league|conference league/.test(name))return 8;
      if(name==="eredivisie"||slug==="eredivisie")return 9;
      if(/primeira liga|liga portugal/.test(name))return 10;
      if(/saudi pro league/.test(name))return 11;
      if(country==="england"&&name==="championship")return 12;
      if(country==="england"&&name==="fa cup")return 13;
      return 100;
     };
     const orderedGroups=[...groups.values()].sort((a,b)=>{
      const rank=leagueRank(a[0].league)-leagueRank(b[0].league);
      return rank||String(a[0].league?.name||"").localeCompare(String(b[0].league?.name||""));
     });
     list.innerHTML=orderedGroups.map(renderLeagueGroup).join("");
    };
    async function loadDayMatches(){
     const serial=++requestSerial,date=dateFor(selectedOffset),list=document.getElementById("dayMatchList");
     if(!list)return;
     const cacheKey="derby:live:"+date;
     let hasCached=false;
     try{const cached=JSON.parse(sessionStorage.getItem(cacheKey)||"null");if(cached&&cached.expires>Date.now()&&Array.isArray(cached.value)){cachedMatches=cached.value;hasCached=true;}}catch(_){}
     if(hasCached)renderMatches(cachedMatches);
     else{cachedMatches=[];list.innerHTML='<div class="live-empty"><strong>در حال دریافت مسابقات واقعی…</strong></div>';}
     const dateObj=new Date(date+"T12:00:00");
     const label=document.getElementById("fixturesDate");if(label)label.textContent=dateObj.toLocaleDateString("fa-IR",{weekday:"long",day:"numeric",month:"long"});
     try{
      let response=null,payload=null,directNote="";
      // Fetch each selected date directly in the browser; never reuse today's response for other tabs.
      try{
       const base="https://sportscore.com/api/v1/fixtures/?sport=football&date="+encodeURIComponent(date);
       // The all-competitions endpoint is capped; fetch the English Premier League separately
       // so its fixtures cannot be pushed out by the global 100-match limit.
       const [allResponse,premierResponse]=await Promise.all([
        fetch(base),
        fetch(base+"&competition=english-premier-league").catch(()=>null)
       ]);
       if(!allResponse.ok)throw new Error("HTTP "+allResponse.status);
       const allPayload=await allResponse.json();
       if(!Array.isArray(allPayload.matches))throw new Error("پاسخ مستقیم ساختار مسابقات ندارد");
       let combined=allPayload.matches;
       if(premierResponse?.ok){
        const premierPayload=await premierResponse.json().catch(()=>null);
        if(Array.isArray(premierPayload?.matches))combined=combined.concat(premierPayload.matches);
       }
       const unique=new Map();
       combined.forEach(item=>{
        const key=String(item.url||item.id||[item.time,item.home,item.away].join("|"));
        if(!unique.has(key))unique.set(key,item);
       });
       payload={matches:[...unique.values()]};
      }catch(directError){
       directNote=" | تست مستقیم مرورگر ناموفق: "+(directError.message||"خطای شبکه/CORS");
      }
      if(!payload){
       response=await fetch(SUPABASE_URL+"/functions/v1/football-data?provider=sportscore&mode=fixtures&date="+encodeURIComponent(date),{headers:{apikey:SUPABASE_KEY}});
       payload=await response.json();
      }
      if(serial!==requestSerial)return;
      if((response&&!response.ok)||payload.errors)throw new Error((payload.errors?.provider||payload.errors?.function||payload.errors?.auth||"دریافت مسابقات SportScore با خطا روبه‌رو شد.")+directNote);
      const rawMatches=Array.isArray(payload.matches)?payload.matches:[];
      const matches=rawMatches.map(item=>{
       const matchId=String(item.url||"").split("/").filter(Boolean).pop()||"";
       const rawStatus=String(item.status||"").toLowerCase(),label=String(item.status_text||"").toLowerCase();
       const short=rawStatus==="live"?(label.includes("half time")?"HT":label.includes("1st")?"1H":"2H"):rawStatus==="finished"?"FT":rawStatus==="postponed"?"PST":"NS";
       const minute=String(item.live_minute||"").replace("+","");
       return {fixture:{id:matchId,date:item.time,status:{short,long:item.status_text||item.status,elapsed:/^\d+$/.test(minute)?Number(minute):null,extra:String(item.live_minute||"").endsWith("+")?1:null}},league:{id:item.competition_slug,name:item.competition||"Football",country:item.country,emblem:item.competition_logo},teams:{home:{name:item.home,logo:item.home_logo},away:{name:item.away,logo:item.away_logo}},goals:{home:item.home_score==null?null:Number(item.home_score),away:item.away_score==null?null:Number(item.away_score)},score:{},sportscore:true};
      }).filter(item=>item.fixture.id);
      const updated=document.getElementById("liveUpdated");if(updated)updated.textContent="آخرین بروزرسانی: "+new Date().toLocaleTimeString("fa-IR",{hour:"2-digit",minute:"2-digit"});
      cachedMatches=matches;
      try{sessionStorage.setItem(cacheKey,JSON.stringify({expires:Date.now()+50000,value:matches}));}catch(_){}
      renderMatches(cachedMatches);
     }catch(error){if(serial===requestSerial)list.innerHTML='<div class="live-empty"><strong>'+esc(error.message||"دریافت مسابقات ناموفق بود.")+'</strong></div>';}
    }
    const matchList=document.getElementById("dayMatchList");
    if(matchList)matchList.addEventListener("click",event=>{
     const link=event.target.closest(".live-match-link");
     if(!link)return;
     const match=cachedMatches.find(item=>String(item.fixture?.id)===String(link.dataset.matchId));
     if(match){try{sessionStorage.setItem("derby:match:"+link.dataset.matchId,JSON.stringify(match));}catch(_){}}
    });
    const liveToggle=document.getElementById("liveOnlyToggle");
    if(liveToggle){
     liveToggle.classList.toggle("active",liveOnly);
     liveToggle.setAttribute("aria-checked",liveOnly?"true":"false");
     liveToggle.addEventListener("click",()=>{
      liveOnly=!liveOnly;
      try{localStorage.setItem("derby:liveOnly",liveOnly?"true":"false");}catch(_){}
      liveToggle.classList.toggle("active",liveOnly);
      liveToggle.setAttribute("aria-checked",liveOnly?"true":"false");
      renderMatches(cachedMatches);
     });
    }
    const dayTabs=[...host.querySelectorAll(".match-day-tab")];
    dayTabs.forEach(button=>{const d=new Date(dateFor(Number(button.dataset.offset))+"T12:00:00");const small=button.querySelector(".tab-date");if(small)small.textContent=d.toLocaleDateString("fa-IR",{day:"numeric",month:"short"});});
    dayTabs.forEach(button=>button.addEventListener("click",()=>{
     selectedOffset=Number(button.dataset.offset);
     host.querySelectorAll(".match-day-tab").forEach(tab=>{const active=tab===button;tab.classList.toggle("active",active);tab.setAttribute("aria-pressed",active?"true":"false");});
     loadDayMatches();
    }));
    loadDayMatches();
    setInterval(()=>{if(document.visibilityState==="visible"&&selectedOffset===0)loadDayMatches();},60000);
    document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="visible"&&selectedOffset===0)loadDayMatches();});
   }else if(page==="competitions"){
    host.innerHTML='<div class="competition-grid"><article class="competition-card"><span>🌍</span><h2>فوتبال جهان</h2><p>لیگ‌ها و تورنمنت‌های بین‌المللی</p></article><article class="competition-card"><span>🇮🇷</span><h2>دربی ایران</h2><p>لیگ‌ها، جام‌ها و تیم‌های ملی ایران</p></article><article class="competition-card"><span>🏆</span><h2>مسابقات ملی</h2><p>جام جهانی و رقابت‌های قاره‌ای</p></article></div>';
   }else if(page==="profile"){
    // Authentication UI is initialized by auth.js on profile.html.
   }
  }catch(e){host.innerHTML='<div class="empty-state"><strong>'+esc(e.message||"دریافت اطلاعات ناموفق بود.")+'</strong></div>';}
 }
 if(document.body.dataset.page==="news")loadPosters();
 load();
 // Live results refresh themselves without rebuilding the page or duplicating timers.
})();