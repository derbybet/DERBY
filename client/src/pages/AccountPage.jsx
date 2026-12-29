import React, { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router";
import { getSupabase } from "@/services/supabaseClient";
import { Save, UserRound, ArrowLeft } from "lucide-react";
import "@/css/account-pages.css";

export default function AccountPage() {
  const navigate = useNavigate();
  const [form,setForm] = useState({first_name:"",last_name:"",phone:"",currency:"EUR"});
  const [email,setEmail] = useState("");
  const [busy,setBusy] = useState(true);
  const [saving,setSaving] = useState(false);
  const [message,setMessage] = useState("");
  const [error,setError] = useState("");
  useEffect(()=>{
    let alive=true;
    (async()=>{
      const supabase=getSupabase();
      const {data:{user}}=await supabase.auth.getUser();
      if(!user){navigate("/login");return;}
      const {data,error:loadError}=await supabase.from("profiles").select("first_name,last_name,phone,currency").eq("id",user.id).maybeSingle();
      if(!alive)return;
      if(loadError)setError(loadError.message);
      setEmail(user.email||"");
      if(data)setForm({first_name:data.first_name||"",last_name:data.last_name||"",phone:data.phone||"",currency:data.currency||user.user_metadata?.currency||"EUR"});
      setBusy(false);
    })();
    return()=>{alive=false;};
  },[navigate]);
  const change=(key,value)=>setForm(old=>({...old,[key]:value}));
  const save=async(e)=>{
    e.preventDefault();setSaving(true);setError("");setMessage("");
    try{
      const {data:{user}}=await getSupabase().auth.getUser();
      const {error:saveError}=await getSupabase().from("profiles").update({
        first_name:form.first_name.trim(),last_name:form.last_name.trim(),phone:form.phone.trim(),currency:form.currency,
        display_name:(form.first_name.trim()+" "+form.last_name.trim()).trim()
      }).eq("id",user.id);
      if(saveError)throw saveError;
      setMessage("اطلاعات حساب ذخیره شد.");
      window.dispatchEvent(new Event("demo-wallet-updated"));
    }catch(e){setError(e.message||"ذخیره اطلاعات ناموفق بود.");}
    finally{setSaving(false);}
  };
  return <main className="db-account-page" dir="rtl">
    <div className="db-account-page-head"><div><span className="db-account-eyebrow">DERBYBET / PROFILE</span><h1>اطلاعات کاربری</h1><p>مشخصات و واحد پول نمایشی حساب خود را مدیریت کنید.</p></div><Link to="/" className="db-account-back"><ArrowLeft size={15}/> بازگشت به مسابقات</Link></div>
    {busy?<div className="db-account-form">در حال دریافت اطلاعات…</div>:<form className="db-account-form" onSubmit={save}>
      <div className="db-profile-heading"><UserRound size={20}/> مشخصات حساب</div>
      <label>ایمیل حساب<input value={email} readOnly/></label>
      <div className="db-profile-grid"><label>نام<input value={form.first_name} onChange={e=>change("first_name",e.target.value)} required/></label><label>نام خانوادگی<input value={form.last_name} onChange={e=>change("last_name",e.target.value)} required/></label></div>
      <label>شماره موبایل<input value={form.phone} onChange={e=>change("phone",e.target.value)} required/></label>
      <label>واحد پول نمایشی<select value={form.currency} onChange={e=>change("currency",e.target.value)}><option value="EUR">یورو (EUR)</option><option value="USD">دلار آمریکا (USD)</option><option value="GBP">پوند (GBP)</option><option value="TRY">لیر ترکیه (TRY)</option><option value="AED">درهم (AED)</option><option value="IRR">ریال (IRR)</option></select></label>
      <button disabled={saving}><Save size={16}/>{saving?"در حال ذخیره…":"ذخیره تغییرات"}</button>
      {message&&<div className="db-wallet-success">{message}</div>}{error&&<div className="db-wallet-error">{error}</div>}
    </form>}
  </main>;
}
