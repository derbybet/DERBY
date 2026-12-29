import React from "react";
import LoginForm from "@/components/organisms/forms/LoginForm";
import AuthTemplate from "@/components/templates/AuthTemplate";

export default function LoginPage() {
  return <AuthTemplate title="ورود به حساب کاربری" subtitle="برای ادامه و مشاهده حساب خود، وارد شوید."><LoginForm /></AuthTemplate>;
}
