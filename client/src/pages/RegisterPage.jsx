import React from "react";
import RegisterForm from "@/components/organisms/forms/RegisterForm";
import AuthTemplate from "@/components/templates/AuthTemplate";

export default function RegisterPage() {
  return <AuthTemplate title="ساخت حساب کاربری" subtitle="برای ایجاد حساب DerbyBet، اطلاعات خود را وارد کنید."><RegisterForm /></AuthTemplate>;
}
