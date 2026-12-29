import RegisterForm from "@/components/organisms/forms/RegisterForm";
import AuthTemplate from "@/components/templates/AuthTemplate";
import React from "react";
import { Link } from "react-router";

const RegisterPage = () => (
  <div className="derby-auth-page" dir="rtl">
    <div className="w-full">
      <div className="derby-brand justify-center mb-6"><span className="derby-brand-mark">D</span><span><span className="derby-brand-name block">DERBY BET</span><span className="derby-brand-sub block">SPORTS EXPERIENCE</span></span></div>
      <div className="derby-auth-card"><AuthTemplate title="ساخت حساب کاربری"><RegisterForm /></AuthTemplate></div>
      <div className="w-full text-center mt-5 text-sm text-slate-300">قبلاً ثبت‌نام کرده‌ای؟ <Link to="/login" className="derby-auth-link">وارد شو</Link></div>
      <div className="text-center mt-5"><Link to="/" className="text-xs text-slate-400">بازگشت به صفحه اصلی</Link></div>
    </div>
  </div>
);
export default RegisterPage;
