import React, { useState } from "react";
import { Link, useNavigate } from "react-router";
import { getSupabase } from "@/services/supabaseClient";

const countries = [
  ["AF","افغانستان","+93"],["AL","آلبانی","+355"],["DZ","الجزایر","+213"],["AD","آندورا","+376"],["AO","آنگولا","+244"],["AR","آرژانتین","+54"],["AM","ارمنستان","+374"],["AU","استرالیا","+61"],["AT","اتریش","+43"],["AZ","آذربایجان","+994"],
  ["BH","بحرین","+973"],["BD","بنگلادش","+880"],["BY","بلاروس","+375"],["BE","بلژیک","+32"],["BR","برزیل","+55"],["BG","بلغارستان","+359"],["CA","کانادا","+1"],["CN","چین","+86"],["CO","کلمبیا","+57"],["HR","کرواسی","+385"],["CY","قبرس","+357"],["CZ","چک","+420"],["DK","دانمارک","+45"],["EG","مصر","+20"],["EE","استونی","+372"],["ET","اتیوپی","+251"],
  ["FI","فنلاند","+358"],["FR","فرانسه","+33"],["GE","گرجستان","+995"],["DE","آلمان","+49"],["GH","غنا","+233"],["GR","یونان","+30"],["HK","هنگ‌کنگ","+852"],["HU","مجارستان","+36"],["IS","ایسلند","+354"],["IN","هند","+91"],["ID","اندونزی","+62"],["IQ","عراق","+964"],["IR","ایران","+98"],["IE","ایرلند","+353"],["IL","اسرائیل","+972"],["IT","ایتالیا","+39"],["JP","ژاپن","+81"],["JO","اردن","+962"],["KZ","قزاقستان","+7"],["KE","کنیا","+254"],["KW","کویت","+965"],["LB","لبنان","+961"],["LY","لیبی","+218"],["MY","مالزی","+60"],["MX","مکزیک","+52"],["MA","مراکش","+212"],["NP","نپال","+977"],["NL","هلند","+31"],["NZ","نیوزیلند","+64"],["NG","نیجریه","+234"],["NO","نروژ","+47"],["OM","عمان","+968"],["PK","پاکستان","+92"],["PS","فلسطین","+970"],["PH","فیلیپین","+63"],["PL","لهستان","+48"],["PT","پرتغال","+351"],["QA","قطر","+974"],["RO","رومانی","+40"],["RU","روسیه","+7"],["SA","عربستان","+966"],["RS","صربستان","+381"],["SG","سنگاپور","+65"],["ZA","آفریقای جنوبی","+27"],["KR","کره جنوبی","+82"],["ES","اسپانیا","+34"],["LK","سری‌لانکا","+94"],["SE","سوئد","+46"],["CH","سوئیس","+41"],["SY","سوریه","+963"],["TW","تایوان","+886"],["TJ","تاجیکستان","+992"],["TH","تایلند","+66"],["TN","تونس","+216"],["TR","ترکیه","+90"],["UA","اوکراین","+380"],["AE","امارات","+971"],["GB","بریتانیا","+44"],["US","آمریکا","+1"],["UZ","ازبکستان","+998"],["VN","ویتنام","+84"],["YE","یمن","+967"],["ZW","زیمبابوه","+263"]
].sort((a,b) => a[1].localeCompare(b[1], "fa"));

const currencies = [
  ["EUR","یورو (EUR)"],["USD","دلار آمریکا (USD)"],["GBP","پوند بریتانیا (GBP)"],
  ["TRY","لیر ترکیه (TRY)"],["AED","درهم امارات (AED)"],["IRR","ریال ایران (IRR)"]
];

export default function RegisterForm() {
  const [form, setForm] = useState({ firstName:"", lastName:"", email:"", countryCode:"+49", phone:"", currency:"EUR", password:"", confirmPassword:"" });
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
    if (phoneDigits.length < 5 || phoneDigits.length > 14) return setError("شماره موبایل را بدون کد کشور و با رقم‌های معتبر وارد کنید.");
    const fullPhone = form.countryCode + phoneDigits.replace(/^0+/, "");
    setBusy(true);
    try {
      const { data, error: authError } = await getSupabase().auth.signUp({
        email: form.email.trim().toLowerCase(),
        password: form.password,
        options: {
          data: {
            full_name: [form.firstName.trim(), form.lastName.trim()].join(" "),
            first_name: form.firstName.trim(),
            last_name: form.lastName.trim(),
            phone: fullPhone,
            currency: form.currency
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

  const selectClass = "mt-2 w-full rounded-lg border border-slate-600 bg-slate-900 px-3 py-3 text-white outline-none focus:border-amber-400";
  return <form onSubmit={submit} className="space-y-3">
    <div className="grid grid-cols-2 gap-3">
      {field("firstName","نام","text","نام","given-name")}
      {field("lastName","نام خانوادگی","text","نام خانوادگی","family-name")}
    </div>
    {field("email","ایمیل","email","name@example.com","email")}
    <label className="block text-sm font-semibold text-slate-200">شماره موبایل
      <div className="mt-2 grid grid-cols-[minmax(116px,0.8fr)_minmax(0,1.4fr)] gap-2">
        <select aria-label="کد کشور" value={form.countryCode} onChange={update("countryCode")} className={selectClass}>
          {countries.map(([code,name,dial]) => <option key={code} value={dial}>{name} ({dial})</option>)}
        </select>
        <input dir="ltr" type="tel" required autoComplete="tel-national" value={form.phone} onChange={update("phone")} placeholder="شماره بدون کد کشور" className={selectClass}/>
      </div>
    </label>
    <label className="block text-sm font-semibold text-slate-200">واحد پول
      <select value={form.currency} onChange={update("currency")} className={selectClass}>
        {currencies.map(([value,label]) => <option key={value} value={value}>{label}</option>)}
      </select>
    </label>
    {field("password","رمز عبور","password","حداقل ۸ کاراکتر","new-password")}
    {field("confirmPassword","تکرار رمز عبور","password","رمز را دوباره وارد کنید","new-password")}
    {error && <p role="alert" className="rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-300">{error}</p>}
    {success && <p role="status" className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm text-emerald-300">{success}</p>}
    <button disabled={busy} className="w-full rounded-lg bg-amber-400 px-4 py-3 font-extrabold text-slate-950 transition hover:bg-amber-300 disabled:opacity-60">{busy ? "در حال ساخت حساب…" : "ساخت حساب کاربری"}</button>
    <p className="text-center text-sm text-slate-400">قبلاً حساب ساخته‌اید؟ <Link to="/login" className="font-bold text-amber-300">ورود به حساب</Link></p>
  </form>;
}
