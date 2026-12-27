import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";
const supabase=createClient("https://mnhrljqoejijuiuhiwni.supabase.co","sb_publishable_1_lPCnLZJsg6nc3g3i4iMQ_iNEEXXMi");
const content=document.getElementById("videoPageContent");
const esc=v=>String(v||"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function player(url){
 try{
  const u=new URL(url);
  if(u.protocol!=="https:")throw new Error("invalid");
  if(u.hostname==="youtu.be"){const id=u.pathname.slice(1).split("/")[0];if(id)return '<iframe src="https://www.youtube-nocookie.com/embed/'+esc(id)+'" title="پخش ویدئو" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen loading="eager"></iframe>';}
  if(["youtube.com","www.youtube.com","m.youtube.com"].includes(u.hostname)){const id=u.searchParams.get("v")||u.pathname.match(/\/(?:embed|shorts)\/([^/?]+)/)?.[1];if(id)return '<iframe src="https://www.youtube-nocookie.com/embed/'+esc(id)+'" title="پخش ویدئو" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen loading="eager"></iframe>';}
  if(["vimeo.com","www.vimeo.com","player.vimeo.com"].includes(u.hostname)){const id=u.pathname.split("/").filter(Boolean).pop();if(/^\d+$/.test(id||""))return '<iframe src="https://player.vimeo.com/video/'+esc(id)+'" title="پخش ویدئو" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen loading="eager"></iframe>';}
  if(/\.(mp4|webm|mov|m4v)$/i.test(u.pathname))return '<video controls playsinline preload="metadata" poster="" src="'+esc(u.href)+'"></video>';
  return '<a class="video-external-link" href="'+esc(u.href)+'" target="_blank" rel="noopener">تماشای ویدئو در منبع</a>';
 }catch(e){return '<div class="empty-state">نشانی ویدئو معتبر نیست.</div>';}
}
async function load(){
 const id=new URLSearchParams(location.search).get("id");
 if(!id){content.innerHTML='<div class="empty-state"><strong>آدرس ویدئو معتبر نیست.</strong><a class="primary-button" href="videos.html">بازگشت به فهرست ویدئوها</a></div>';return;}
 const {data,error}=await supabase.from("videos").select("id,title_fa,description_fa,category,video_url,cover_url,created_at,status").eq("id",id).eq("status","published").maybeSingle();
 if(error||!data){content.innerHTML='<div class="empty-state"><strong>ویدئو پیدا نشد.</strong><p>ممکن است حذف شده یا هنوز منتشر نشده باشد.</p><a class="primary-button" href="videos.html">بازگشت به ویدئوها</a></div>';return;}
 const date=data.created_at?new Date(data.created_at).toLocaleDateString("fa-IR"):"";
 const cover=data.cover_url?' poster="'+esc(data.cover_url)+'"':"";
 let media=player(data.video_url);
 if(data.video_url&&/\.(mp4|webm|mov|m4v)(\?|$)/i.test(data.video_url)&&cover)media=media.replace('poster=""',cover.trim());
 content.innerHTML='<div class="video-detail-copy"><div class="video-detail-player">'+media+'</div><div class="article-page-meta"><span>'+esc(data.category||"ویدئو")+'</span>'+(date?'<span>'+esc(date)+'</span>':"")+'</div><h1>'+esc(data.title_fa||"ویدئو")+'</h1>'+(data.description_fa?'<p>'+esc(data.description_fa)+'</p>':"")+'<div class="article-page-end">DERBY · فوتبال، فراتر از ۹۰ دقیقه.</div></div>';
 document.title=(data.title_fa||"تماشای ویدئو")+" | DERBY";
}
load();