(function(){
const aliases={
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
Object.assign(aliases,{"real betis":"رئال بتیس","osasuna":"اوساسونا","getafe":"ختافه","alaves":"آلاوس","celta vigo":"سلتاویگو","rayo vallecano":"رایو وایکانو","las palmas":"لاس پالماس","espanyol":"اسپانیول","mallorca":"مایورکا","eintracht frankfurt":"آینتراخت فرانکفورت","stuttgart":"اشتوتگارت","hoffenheim":"هوفنهایم","wolfsburg":"وولفسبورگ","borussia monchengladbach":"مونشن‌گلادباخ","freiburg":"فرایبورگ","mainz":"ماینتس","union berlin":"یونیون برلین","werder bremen":"وردربرمن","schalke":"شالکه","hamburger sv":"هامبورگ","koln":"کلن","olympique marseille":"مارسی","olympique lyon":"لیون","as monaco":"موناکو","stade rennais":"رن","rennes":"رن","lens":"لانس","strasbourg":"استراسبورگ","toulouse":"تولوز","nantes":"نانت","montpellier":"مون‌پلیه","reims":"رنس","psv eindhoven":"پی‌اس‌وی آیندهوون","az alkmaar":"آلکمار","twente":"توئنته","braga":"براگا","trabzonspor":"ترابزون‌اسپور","al shabab":"الشباب","dynamo kyiv":"دیناموکیف","panathinaikos":"پاناتینایکوس","palmeiras":"پالمیراس","santos":"سانتوس","corinthians":"کورینتیانس"});
const normalize=name=>String(name||"").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/&/g," and ").replace(/[^a-z0-9 ]/g," ").replace(/\s+/g," ").trim();
const toPersian=name=>{const raw=String(name||"تیم").trim(),key=normalize(raw);if(aliases[key])return aliases[key];const short=key.replace(/\b(fc|cf|afc|sc|ac|football club|hotspur|wanderers|rovers)\b/g,"").replace(/\s+/g," ").trim();if(aliases[short])return aliases[short];return raw.replace(/\b(FC|CF|AFC|SC|AC|Football Club|Hotspur|Wanderers|Rovers)\b/gi,"").replace(/\s+/g," ").trim()||raw;};
window.DERBY_TEAM_NAMES={toPersian,normalize,aliases};})();