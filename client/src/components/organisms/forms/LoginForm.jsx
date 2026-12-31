import React, { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router";
import { getSupabase } from "@/services/supabaseClient";

export default function LoginForm() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const navigate = useNavigate();
  const location = useLocation();

  const submit = async (event) => {
    event.preventDefault();
    setError(""); setSuccess("");
    if (!email.trim() || !password) return setError("ایمیل و رمز عبور را وارد کنید.");
    setBusy(true);
    try {
      const supabase = getSupabase();
      const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
        email: email.trim().toLowerCase(), password
      });
      if (authError) throw authError;
      // Send administrator accounts to the admin panel after a normal login too.
      const { data: profile, error: profileError } = await supabase
        .from("profiles").select("role").eq("id", authData.user.id).maybeSingle();
      if (profileError) throw profileError;
      const defaultDestination = profile && ["admin", "super_admin"].includes(profile.role) ? "/admin" : "/";
      navigate(location.state?.from?.pathname || defaultDestination, { replace: true });
    } catch (e) {
      const raw = String(e?.message || "");
      setError(/invalid login credentials/i.test(raw) ? "ایمیل یا رمز عبور صحیح نیست." :
        /email not confirmed/i.test(raw) ? "ابتدا ایمیل خود را تأیید کنید و سپس وارد شوید." :
        raw || "ورود انجام نشد؛ دوباره تلاش کنید.");
    } finally { setBusy(false); }
  };

  const recover = async () => {
    setError(""); setSuccess("");
    if (!email.trim()) return setError("ابتدا ایمیل خود را وارد کنید.");
    setBusy(true);
    try {
      const { error: resetError } = await getSupabase().auth.resetPasswordForEmail(email.trim().toLowerCase(), {
        redirectTo: window.location.origin + "/login"
      });
      if (resetError) throw resetError;
      setSuccess("اگر این ایمیل ثبت شده باشد، لینک بازیابی برای آن ارسال می‌شود.");
    } catch (e) { setError(e?.message || "ارسال لینک بازیابی ناموفق بود."); }
    finally { setBusy(false); }
  };

  return <form onSubmit={submit} className="space-y-4">
    <label className="block text-sm font-semibold text-slate-200">ایمیل
      <input dir="ltr" type="email" autoComplete="email" required value={email} onChange={e=>setEmail(e.target.value)} placeholder="name@example.com" className="mt-2 w-full rounded-lg border border-slate-600 bg-slate-900 px-4 py-3 text-left text-white outline-none focus:border-amber-400"/>
    </label>
    <label className="block text-sm font-semibold text-slate-200">رمز عبور
      <input dir="ltr" type="password" autoComplete="current-password" required value={password} onChange={e=>setPassword(e.target.value)} placeholder="رمز عبور" className="mt-2 w-full rounded-lg border border-slate-600 bg-slate-900 px-4 py-3 text-left text-white outline-none focus:border-amber-400"/>
    </label>
    {error && <p role="alert" className="rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-300">{error}</p>}
    {success && <p role="status" className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm text-emerald-300">{success}</p>}
    <button disabled={busy} className="w-full rounded-lg bg-amber-400 px-4 py-3 font-extrabold text-slate-950 transition hover:bg-amber-300 disabled:opacity-60">{busy ? "لطفاً صبر کنید…" : "ورود به حساب"}</button>
    <button type="button" disabled={busy} onClick={recover} className="w-full text-sm text-amber-300 hover:text-amber-200">فراموشی رمز عبور؟</button>
    <p className="text-center text-sm text-slate-400">حساب ندارید؟ <Link to="/register" className="font-bold text-amber-300">ساخت حساب جدید</Link></p>
  </form>;
}
