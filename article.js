import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";
const supabase=createClient("https://mnhrljqoejijuiuhiwni.supabase.co","sb_publishable_1_lPCnLZJsg6nc3g3i4iMQ_iNEEXXMi");
const content=document.getElementById("articlePageContent");
const languageButton=document.getElementById("articleLanguageToggle");
const esc=v=>String(v||"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
let article=null,language="fa";
function renderArticleBody(value) {
 const text=String(value||"");
 const re=/!\[([^\]]*)\]\((https:\/\/[^\s)]+)\)/g;
 let html="",last=0,match;
 while((match=re.exec(text))){
  html+=esc(text.slice(last,match.index)).replace(/\n/g,"<br>");
  html+='<figure class="article-inline-figure"><img src="'+esc(match[2])+'" alt="'+esc(match[1])+'" loading="lazy"></figure>';
  last=re.lastIndex;
 }
 html+=esc(text.slice(last)).replace(/\n/g,"<br>");
 return html;
}
function render(){
 if(!article||!content)return;
 const title=language==="en"&&article.title_en?article.title_en:article.title_fa;
 const summary=language==="en"&&article.summary_en?article.summary_en:article.summary_fa;
 const body=language==="en"&&article.body_en?article.body_en:article.body_fa;
 const date=article.published_at?new Date(article.published_at).toLocaleDateString(language==="fa"?"fa-IR":"en-GB"):"";
 const image=article.image_url?'<img class="article-page-image" src="'+esc(article.image_url)+'" alt="'+esc(title)+'">':"";
 content.dir=language==="fa"?"rtl":"ltr";
 content.innerHTML=image+
  '<div class="article-page-copy"><div class="article-page-meta"><span>'+esc(article.category||"فوتبال")+'</span>'+(date?'<span>'+esc(date)+'</span>':"")+'</div>'+
  '<h1>'+esc(title)+'</h1>'+(summary?'<p class="article-page-summary">'+esc(summary)+'</p>':"")+
  '<div class="article-page-body">'+renderArticleBody(body||summary||"متن کامل این خبر ثبت نشده است.")+'</div>'+
  '<div class="article-page-end">DERBY · '+(language==="fa"?"همه فوتبال، یک‌جا":"ALL FOOTBALL. ONE PLACE.")+'</div></div>';
 document.title=title+" | DERBY";
}
async function load(){
 const id=new URLSearchParams(location.search).get("id");
 if(!id){content.innerHTML='<div class="empty-state"><strong>آدرس خبر معتبر نیست.</strong><p>از صفحه اصلی یک خبر را انتخاب کن.</p></div>';return;}
 const {data,error}=await supabase.from("articles").select("id,title_fa,summary_fa,body_fa,title_en,summary_en,body_en,category,image_url,published_at").eq("id",id).eq("status","published").maybeSingle();
 if(error||!data){content.innerHTML='<div class="empty-state"><strong>خبر پیدا نشد.</strong><p>ممکن است خبر حذف شده یا هنوز منتشر نشده باشد.</p><a class="primary-button" href="index.html">بازگشت به صفحه اصلی</a></div>';return;}
 article=data;render();await loadComments();await refreshCommentAccess();
}
languageButton?.addEventListener("click",()=>{language=language==="fa"?"en":"fa";document.documentElement.lang=language;document.documentElement.dir=language==="fa"?"rtl":"ltr";languageButton.textContent=language==="fa"?"EN":"FA";document.querySelector(".article-back-link").textContent=language==="fa"?"← بازگشت به صفحه اصلی":"← Back to home";render();loadComments();refreshCommentAccess();});

const commentsList=document.getElementById("commentsList");
const commentForm=document.getElementById("commentForm");
const commentMessage=document.getElementById("commentMessage");
const commentBody=document.getElementById("commentBody");
let signedInUser=null;
async function loadComments(){
 if(!article||!commentsList)return;
 const {data,error}=await supabase.from("article_comments").select("id,body,created_at").eq("article_id",article.id).eq("status","approved").order("created_at",{ascending:true});
 if(error){commentsList.innerHTML='<p class="comments-empty">دریافت نظرات ممکن نشد.</p>';return;}
 if(!data.length){commentsList.innerHTML='<p class="comments-empty">'+(language==="fa"?"هنوز نظری ثبت نشده است. اولین نفر باش.":"No comments yet. Be the first.")+'</p>';return;}
 commentsList.innerHTML=data.map(c=>'<article class="comment-item"><p>'+esc(c.body).replace(/\n/g,"<br>")+'</p><time>'+new Date(c.created_at).toLocaleDateString(language==="fa"?"fa-IR":"en-GB")+'</time></article>').join("");
}
async function refreshCommentAccess(){
 const {data}=await supabase.auth.getSession(); signedInUser=data.session?.user||null;
 const note=document.getElementById("commentsNote");
 if(!signedInUser){note.textContent=language==="fa"?"برای ثبت نظر ابتدا از بخش ورود در صفحه اصلی وارد حساب کاربری شو. نظرها پس از تأیید مدیر نمایش داده می‌شوند.":"Sign in from the home page to comment. Comments appear after moderator approval.";commentForm.classList.add("comment-locked");}
 else {note.textContent=language==="fa"?"نظر شما پس از بررسی مدیر نمایش داده می‌شود.":"Your comment will appear after moderator review.";commentForm.classList.remove("comment-locked");}
}
commentForm?.addEventListener("submit",async e=>{
 e.preventDefault();
 if(!signedInUser){commentMessage.textContent=language==="fa"?"برای ارسال نظر باید وارد حساب شوی.":"Please sign in first.";return;}
 const body=commentBody.value.trim();if(body.length<2)return;
 const {error}=await supabase.from("article_comments").insert({article_id:article.id,user_id:signedInUser.id,body,status:"pending"});
 if(error){commentMessage.textContent=language==="fa"?"ارسال نظر انجام نشد: "+error.message:"Could not submit comment: "+error.message;return;}
 commentBody.value="";commentMessage.textContent=language==="fa"?"نظر ثبت شد و پس از تأیید مدیر نمایش داده می‌شود.":"Comment submitted for moderator approval.";
});

load();