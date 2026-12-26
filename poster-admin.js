import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";
const supabase=createClient("https://mnhrljqoejijuiuhiwni.supabase.co","sb_publishable_1_lPCnLZJsg6nc3g3i4iMQ_iNEEXXMi");
const $=id=>document.getElementById(id);
const form=$("posterForm"); if(form){
 const mode=$("posterMode"), uploadBox=$("posterUploadBox"), file=$("posterImage"), preview=$("posterPreview"), msg=$("posterMessage"), list=$("posterList");
 let selected=null;
 mode.addEventListener("change",()=>{uploadBox.classList.toggle("hidden",mode.value!=="upload");});
 file.addEventListener("change",()=>{selected=file.files?.[0]||null;if(!selected){preview.classList.add("hidden");return;}if(!selected.type.startsWith("image/")||selected.size>5*1024*1024){msg.textContent="تصویر باید حداکثر ۵ مگابایت باشد.";selected=null;file.value="";return;}preview.src=URL.createObjectURL(selected);preview.classList.remove("hidden");});
 async function makePoster(home,away,competition,date,caption){
  const c=document.createElement("canvas");c.width=1080;c.height=1350;const x=c.getContext("2d");
  const g=x.createLinearGradient(0,0,1080,1350);g.addColorStop(0,"#101b35");g.addColorStop(.55,"#1b3970");g.addColorStop(1,"#a51f42");x.fillStyle=g;x.fillRect(0,0,1080,1350);
  x.fillStyle="rgba(255,255,255,.07)";for(let i=0;i<8;i++){x.beginPath();x.arc(100+i*160,170+i*80,110+i*8,0,Math.PI*2);x.fill();}
  x.fillStyle="#ff6578";x.font="bold 44px sans-serif";x.textAlign="center";x.fillText("DERBY  •  MATCHWEEK",540,145);
  x.fillStyle="#fff";x.font="bold 82px sans-serif";x.fillText(home,540,505);x.font="bold 64px sans-serif";x.fillStyle="#ff6476";x.fillText("VS",540,650);x.fillStyle="#fff";x.font="bold 82px sans-serif";x.fillText(away,540,800);
  x.fillStyle="rgba(5,12,28,.62)";x.fillRect(90,900,900,250);x.fillStyle="#fff";x.font="bold 42px sans-serif";x.fillText(competition||"مسابقه فوتبال",540,980);x.font="bold 48px sans-serif";x.fillStyle="#ffcfda";x.fillText(date||"به‌زودی",540,1060);if(caption){x.font="32px sans-serif";x.fillStyle="#fff";x.fillText(caption.slice(0,42),540,1120);}
  x.fillStyle="#fff";x.font="bold 34px sans-serif";x.fillText("همه فوتبال، یک‌جا",540,1270);
  return await new Promise(resolve=>c.toBlob(resolve,"image/png",.92));
 }
 async function load(){
  msg.textContent="در حال دریافت پوسترها…";
  const {data,error}=await supabase.from("match_posters").select("*").order("display_order").order("created_at",{ascending:false});
  if(error){msg.textContent="فهرست پوسترها: "+error.message+"؛ اگر جدول را نساخته‌ای، SQL راه‌اندازی پوسترها را اجرا کن.";return;}
  msg.textContent=data.length+" پوستر ثبت شده است.";
  list.innerHTML=data.length?data.map(p=>'<article class="article-row"><div class="article-info"><strong>'+String(p.home_team||"")+" - "+String(p.away_team||"")+'</strong><span>'+String(p.competition||"")+" · "+(p.status==="published"?"منتشرشده":"پیش‌نویس")+'</span></div><div class="article-actions"><button class="secondary delete-poster" data-id="'+p.id+'" type="button">حذف</button></div></article>').join(""):'<p class="muted">هنوز پوستری ثبت نشده است.</p>';
  list.querySelectorAll(".delete-poster").forEach(b=>b.addEventListener("click",async()=>{if(!confirm("این پوستر حذف شود؟"))return;const {error}=await supabase.from("match_posters").delete().eq("id",b.dataset.id);msg.textContent=error?"حذف نشد: "+error.message:"پوستر حذف شد.";load();}));
 }
 form.addEventListener("submit",async e=>{
  e.preventDefault();const home=$("posterHomeTeam").value.trim(),away=$("posterAwayTeam").value.trim();if(!home||!away){msg.textContent="نام هر دو تیم را وارد کن.";return;}
  msg.textContent="در حال آماده‌سازی پوستر…";let blob=selected;
  if(mode.value==="generate")blob=await makePoster(home,away,$("posterCompetition").value.trim(),$("posterDate").value.trim(),$("posterCaption").value.trim());
  if(!blob){msg.textContent="لطفاً تصویر پوستر را انتخاب کن.";return;}
  const path="match-posters/"+crypto.randomUUID()+(mode.value==="generate"?".png":"."+((selected.name.split(".").pop()||"jpg").toLowerCase().replace(/[^a-z0-9]/g,"")||"jpg"));
  const {error:upErr}=await supabase.storage.from("news-images").upload(path,blob,{cacheControl:"3600",upsert:false,contentType:blob.type||"image/jpeg"});
  if(upErr){msg.textContent="آپلود پوستر انجام نشد: "+upErr.message;return;}
  const image_url=supabase.storage.from("news-images").getPublicUrl(path).data.publicUrl;
  const user=(await supabase.auth.getUser()).data.user;
  const {error}=await supabase.from("match_posters").insert({home_team:home,away_team:away,competition:$("posterCompetition").value.trim(),match_date:$("posterDate").value.trim(),caption:$("posterCaption").value.trim(),image_url,display_order:Number($("posterOrder").value)||0,status:$("posterStatus").value,created_by:user?.id});
  if(error){msg.textContent="پوستر آپلود شد اما ثبت اطلاعات ناموفق بود: "+error.message;return;}
  form.reset();selected=null;preview.src="";preview.classList.add("hidden");uploadBox.classList.remove("hidden");msg.textContent="پوستر با موفقیت ذخیره شد.";await load();
 });
 $("refreshPosters").addEventListener("click",load);
 const {data:{session}}=await supabase.auth.getSession();if(session){const {data:profile}=await supabase.from("profiles").select("role").eq("id",session.user.id).single();if(profile&&["admin","super_admin"].includes(profile.role))load();}
 supabase.auth.onAuthStateChange((_event,session)=>{if(session)load();});
}