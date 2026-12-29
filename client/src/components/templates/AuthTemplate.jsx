import React from "react";
import { Link } from "react-router";
import { ArrowLeft, ShieldCheck } from "lucide-react";

const AuthTemplate = ({ title = "ورود به حساب", subtitle = "به فضای ورزشی DerbyBet خوش آمدید.", children }) => (
  <main dir="rtl" className="min-h-screen bg-[#071426] px-4 py-8 text-white">
    <div className="mx-auto flex min-h-[85vh] w-full max-w-md flex-col justify-center">
      <Link to="/" className="mb-7 inline-flex items-center gap-2 self-start text-sm text-slate-400 transition hover:text-amber-300"><ArrowLeft size={16}/> بازگشت به سایت</Link>
      <div className="mb-6 text-center">
        <Link to="/" className="inline-flex items-center gap-1 text-2xl font-black tracking-wide">DERBY<span className="text-amber-400">BET</span></Link>
        <p className="mt-2 text-[10px] font-bold tracking-[.28em] text-slate-500">SPORTS INFORMATION PLATFORM</p>
      </div>
      <section className="rounded-2xl border border-slate-700 bg-[#0d2035] p-5 shadow-2xl shadow-black/30 sm:p-7">
        <div className="mb-6 text-center">
          <span className="mx-auto mb-3 grid h-11 w-11 place-items-center rounded-xl border border-amber-400/30 bg-amber-400/10 text-amber-300"><ShieldCheck size={22}/></span>
          <h1 className="text-2xl font-extrabold">{title}</h1>
          <p className="mt-2 text-sm leading-6 text-slate-400">{subtitle}</p>
        </div>
        {children}
      </section>
      <p className="mt-5 text-center text-xs leading-6 text-slate-500">حساب کاربری DerbyBet برای امکانات اطلاعاتی سایت است. خدمات شرط‌بندی با پول واقعی ارائه نمی‌شود.</p>
    </div>
  </main>
);

export default AuthTemplate;
