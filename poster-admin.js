import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";
const supabase=createClient("https://mnhrljqoejijuiuhiwni.supabase.co","sb_publishable_1_lPCnLZJsg6nc3g3i4iMQ_iNEEXXMi");
const $=id=>document.getElementById(id);
// Convert large raster uploads to efficient WebP while preserving GIFs and unsupported formats.
async function optimizeImage(file, maxDimension = 1920, quality = 0.82) {
  if (!file || !(file.type === "image/jpeg" || file.type === "image/png" || file.type === "image/webp") || typeof createImageBitmap !== "function") return file;
  let bitmap;
  try {
    bitmap = await createImageBitmap(file);
    const scale = Math.min(1, maxDimension / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext("2d", { alpha: true });
    if (!context) return file;
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise(resolve => canvas.toBlob(resolve, "image/webp", quality));
    if (!blob || blob.type !== "image/webp" || blob.size >= file.size) return file;
    const dot = file.name.lastIndexOf(".");
    const baseName = (dot > 0 ? file.name.slice(0, dot) : file.name) || "image";
    return new File([blob], baseName + ".webp", { type: "image/webp", lastModified: Date.now() });
  } catch (error) {
    console.warn("Image optimization skipped:", error);
    return file;
  } finally {
    bitmap?.close?.();
  }
}
function imageExtension(file) {
  if (file.type === "image/webp") return "webp";
  return (file.name.split(".").pop() || "jpg").toLowerCase().replace(/[^a-z0-9]/g, "") || "jpg";
}

const form=$("posterForm"); if(form){
 const mode=$("posterMode"), uploadBox=$("posterUploadBox"), urlBox=$("posterUrlBox"), urlInput=$("posterImageUrl"), urlPreview=$("posterUrlPreview"), file=$("posterImage"), preview=$("posterPreview"), msg=$("posterMessage"), list=$("posterList");
 let selected=null;let editingPosterId=null;
 mode.addEventListener("change",()=>{uploadBox.classList.toggle("hidden",mode.value!=="upload");urlBox.classList.toggle("hidden",mode.value!=="url");});
 urlInput.addEventListener("input",()=>{const v=urlInput.value.trim();if(/^https:\/\//i.test(v)){urlPreview.src=v;urlPreview.classList.remove("hidden");}else{urlPreview.removeAttribute("src");urlPreview.classList.add("hidden");}});
 file.addEventListener("change",()=>{selected=file.files?.[0]||null;if(!selected){preview.classList.add("hidden");return;}if(!selected.type.startsWith("image/")||selected.size>5*1024*1024){msg.textContent="تصویر باید حداکثر ۵ مگابایت باشد.";selected=null;file.value="";return;}preview.src=URL.createObjectURL(selected);preview.classList.remove("hidden");});
 async function makePoster(home,away,competition,date,caption){
  const c=document.createElement("canvas");c.width=1600;c.height=900;const x=c.getContext("2d");
  const g=x.createLinearGradient(0,0,1600,900);g.addColorStop(0,"#0b1530");g.addColorStop(.52,"#183c78");g.addColorStop(1,"#a51f42");x.fillStyle=g;x.fillRect(0,0,1600,900);
  x.fillStyle="rgba(255,255,255,.07)";for(let i=0;i<10;i++){x.beginPath();x.arc(120+i*170,120+(i%3)*95,95+(i%2)*30,0,Math.PI*2);x.fill();}
  x.textAlign="center";x.fillStyle="#ff9aaa";x.font="bold 34px sans-serif";x.fillText("DERBY  •  BIG MATCH",800,105);
  x.fillStyle="#fff";x.font="bold 76px sans-serif";x.fillText(home,480,390);
  x.fillStyle="#ff6578";x.font="bold 52px sans-serif";x.fillText("VS",800,390);
  x.fillStyle="#fff";x.font="bold 76px sans-serif";x.fillText(away,1120,390);
  x.fillStyle="rgba(5,12,28,.62)";x.fillRect(250,510,1100,210);
  x.fillStyle="#fff";x.font="bold 38px sans-serif";x.fillText(competition||"مسابقه فوتبال",800,580);
  x.fillStyle="#ffcfda";x.font="bold 34px sans-serif";x.fillText(date||"به‌زودی",800,635);
  if(caption){x.fillStyle="#fff";x.font="28px sans-serif";x.fillText(caption.slice(0,65),800,685);}
  x.fillStyle="rgba(255,255,255,.9)";x.font="bold 25px sans-serif";x.fillText("فوتبال، فراتر از ۹۰ دقیقه",800,830);
  return await new Promise(resolve=>c.toBlob(resolve,"image/webp",.84));
 }
 async function load(){
  msg.textContent="در حال دریافت پوسترها…";
  const {data,error}=await supabase.from("match_posters").select("*").order("display_order").order("created_at",{ascending:false});
  if(error){msg.textContent="فهرست پوسترها: "+error.message+"؛ اگر جدول را نساخته‌ای، SQL راه‌اندازی پوسترها را اجرا کن.";return;}
  msg.textContent=data.length+" پوستر ثبت شده است.";
  list.innerHTML=data.length?data.map(p=>'<article class="article-row">'+(p.image_url?'<img class="video-admin-thumb" src="'+p.image_url+'" alt="پوستر" loading="lazy">':"")+'<div class="article-info"><strong>پوستر</strong><span>'+String(p.competition||"")+" · "+(p.status==="published"?"منتشرشده":"پیش‌نویس")+'</span></div><div class="article-actions"><button class="secondary edit-poster" data-id="'+p.id+'" type="button">ویرایش</button><button class="secondary delete-poster" data-id="'+p.id+'" type="button">حذف</button></div></article>').join(""):'<p class="muted">هنوز پوستری ثبت نشده است.</p>';
  list.querySelectorAll(".edit-poster").forEach(b=>b.addEventListener("click",()=>{const item=data.find(x=>String(x.id)===b.dataset.id);if(!item)return;editingPosterId=item.id;mode.value="url";mode.dispatchEvent(new Event("change"));urlInput.value=item.image_url||"";urlInput.dispatchEvent(new Event("input"));selected=null;file.value="";msg.textContent="پوستر برای ویرایش بارگذاری شد؛ آدرس عکس را تغییر بده یا عکس تازه‌ای انتخاب کن.";}));
  list.querySelectorAll(".delete-poster").forEach(b=>b.addEventListener("click",async()=>{if(!confirm("این پوستر حذف شود؟"))return;const {error}=await supabase.from("match_posters").delete().eq("id",b.dataset.id);msg.textContent=error?"حذف نشد: "+error.message:"پوستر حذف شد.";load();}));
 }
 form.addEventListener("submit",async e=>{
  e.preventDefault();msg.textContent="در حال آماده‌سازی پوستر…";let image_url="";
  if(mode.value==="url"){image_url=urlInput.value.trim();if(!/^https:\/\//i.test(image_url)){msg.textContent="آدرس عکس باید با https:// شروع شود.";return;}}
  else {if(!selected){msg.textContent="لطفاً یک عکس از گالری انتخاب کن.";return;}const optimizedPoster=await optimizeImage(selected,1920,.84);const path="match-posters/"+crypto.randomUUID()+"."+imageExtension(optimizedPoster);const {error:upErr}=await supabase.storage.from("news-images").upload(path,optimizedPoster,{cacheControl:"31536000",upsert:false,contentType:optimizedPoster.type||selected.type||"image/jpeg"});if(upErr){msg.textContent="آپلود پوستر انجام نشد: "+upErr.message;return;}image_url=supabase.storage.from("news-images").getPublicUrl(path).data.publicUrl;}
  const user=(await supabase.auth.getUser()).data.user;
  const payload={image_url,status:"published"};
  const result=editingPosterId?await supabase.from("match_posters").update(payload).eq("id",editingPosterId):await supabase.from("match_posters").insert({home_team:"",away_team:"",...payload,display_order:0,created_by:user?.id});
  const {error}=result;
  if(error){msg.textContent="پوستر آپلود شد اما ثبت اطلاعات ناموفق بود: "+error.message;return;}
  const wasEditing=!!editingPosterId;editingPosterId=null;form.reset();selected=null;preview.removeAttribute("src");preview.classList.add("hidden");urlPreview.removeAttribute("src");urlPreview.classList.add("hidden");uploadBox.classList.remove("hidden");urlBox.classList.add("hidden");msg.textContent=wasEditing?"پوستر با موفقیت ویرایش شد.":"پوستر با موفقیت ذخیره شد.";await load();
 });
 $("refreshPosters").addEventListener("click",load);
 const {data:{session}}=await supabase.auth.getSession();if(session){const {data:profile}=await supabase.from("profiles").select("role").eq("id",session.user.id).single();if(profile&&["admin","super_admin"].includes(profile.role))load();}
 supabase.auth.onAuthStateChange((_event,session)=>{if(session)load();});
}