import React, { useState } from "react";
import { Link, useNavigate } from "react-router";
import { getSupabase } from "@/services/supabaseClient";

export default function RegisterForm() {
  const [form, setForm] = useState({ firstName:"", lastName:"", email:"", phone:"", password:"", confirmPassword:"" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const navigate = useNavigate();
  const update = (key) => (event) => setForm(old => ({ ...old, [key]: event.target.value }));

  const submit = async (event) => {
    event.preventDefault(); setError(""); setSuccess("");
    if (form.password.length < 8) return setError("رمز عبور باید حداقل ۸ کاراکتر باشد.");
    if (form.password !== form.confirmPassword) return setError("تکرار رمز عبور با رمز اصلی یکسان نیست.");
    const phoneDigits = form.phone.replace(/[^0-9]/g, "");
    if (phoneDigits.length < 10 || phoneDigits.length > 15) return setError("شماره موبایل معتبر با ۱۰ تا ۱۵ رقم وارد کنید.");
    setBusy(true);
    try {
      const { data, error: authError } = await getSupabase().auth.signUp({
        email: form.email.trim().toLowerCase(),
        password: form.password,
        options: {
          data: {
            full_name: [form.firstName.trim(), form.lastName.trim()].filter(Boolean).join(" "),
            first_name: form.firstName.trim(),
            last_name: form.lastName.trim(),
            phone: form.phone.trim()
          },
          emailRedirectTo: window.location.origin + "/login"
        }
      });
      if (authError) throw authError;
      if (data.session) navigate("/", { replace: true });
      else setSuccess("حساب ساخته شد. ایمیل خود را باز کنید و لینک تأیید را بزنید؛ سپس وارد شوید.");
    } catch (e) {
      const raw = String(e?.message || "");
      setError(/user already registered/i.test(raw) ? "این ایمیل قبلاً ثبت شده است؛ از بخش ورود استفاده کنید." :
        /password should be at least/i.test(raw) ? "رمز عبور باید حداقل ۸ کاراکتر باشد." :
        raw || "ثبت‌نام انجام نشد؛ دوباره تلاش کنید.");
    } finally { setBusy(false); }
  };

  const field = (key, label, type, placeholder, autoComplete) => <label className="block text-sm font-semibold text-slate-200">{label}
    <input dir={type==="email"||type==="tel"?"ltr":"auto"} type={type} required autoComplete={autoComplete} value={form[key]} onChange={update(key)} placeholder={placeholder} className="mt-2 w-full rounded-lg border border-slate-600 bg-slate-900 px-4 py-3 text-white outline-none focus:border-amber-400"/>
  </label>;

  return <form onSubmit={submit} className="space-y-3">
    <div className="grid grid-cols-2 gap-3">
      {field("firstName","نام","text","نام","given-name")}
      {field("lastName","نام خانوادگی","text","نام خانوادگی","family-name")}
    </div>
    {field("email","ایمیل","email","name@example.com","email")}
    {field("phone","شماره موبایل","tel","مثلاً 09121234567","tel")}
    {field("password","رمز عبور","password","حداقل ۸ کاراکتر","new-password")}
    {field("confirmPassword","تکرار رمز عبور","password","رمز را دوباره وارد کنید","new-password")}
    {error && <p role="alert" className="rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-300">{error}</p>}
    {success && <p role="status" className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm text-emerald-300">{success}</p>}
    <button disabled={busy} className="w-full rounded-lg bg-amber-400 px-4 py-3 font-extrabold text-slate-950 transition hover:bg-amber-300 disabled:opacity-60">{busy ? "در حال ساخت حساب…" : "ساخت حساب کاربری"}</button>
    <p className="text-center text-sm text-slate-400">قبلاً حساب ساخته‌اید؟ <Link to="/login" className="font-bold text-amber-300">ورود به حساب</Link></p>
  </form>;
}
