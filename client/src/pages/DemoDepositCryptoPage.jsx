import React, { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { ArrowLeft, ShieldCheck, Copy, RefreshCw } from "lucide-react";
import "@/css/account-pages.css";
import { getSupabase } from "@/services/supabaseClient";
import { formatCurrencyFromIRR, isDemoDepositAmountInRange, demoFeeIRR, demoNetAfterFeeIRR } from "@/utils/currency";

const coins = [
  { name:"تتر", symbol:"USDT", id:"tether", network:"TRC20", address:"TQivgYm9C2pSabWULjaanMBVmsM7UL8qhe", image:"https://assets.coingecko.com/coins/images/325/large/Tether.png" },
  { name:"ترون", symbol:"TRX", id:"tron", network:"TRON", address:"TQivgYm9C2pSabWULjaanMBVmsM7UL8qhe", image:"https://assets.coingecko.com/coins/images/1094/large/tron-logo.png" },
  { name:"پپه", symbol:"PEPE", id:"pepe", network:"ERC20", address:"0xe353a3a036cb63a660c0ec616d775b9926b77777", image:"https://assets.coingecko.com/coins/images/29850/large/pepe-token.jpeg" },
  { name:"بایننس کوین", symbol:"BNB", id:"binancecoin", network:"BNB Smart Chain (BEP20)", address:"0xd7dabb7f82fcdfc4fa808f20d45a33d5da7f8ff6", image:"https://assets.coingecko.com/coins/images/825/large/bnb-icon2_2x.png" },
  { name:"سولانا", symbol:"SOL", id:"solana", network:"Solana", address:"3H1khHW8xxX7ZTW5vxroW6RxRytx7HpbdVHv8eRc9wCP", image:"https://assets.coingecko.com/coins/images/4128/large/solana.png" },
  { name:"ریپل", symbol:"XRP", id:"ripple", network:"XRP Ledger", address:"rBWpYJhuJWBPAkzJ4kYQqHShSkkF3rgeD", memo:"3963403103", image:"https://assets.coingecko.com/coins/images/44/large/xrp-symbol-white-128.png" }
];
const fmt=(n,digits=6)=>Number(n).toLocaleString("en-US",{maximumFractionDigits:digits}).replace(/,/g,"/");

export default function DemoDepositCryptoPage(){
  const [params]=useSearchParams();
  const amount=Number(params.get("amount"));
  const valid=Number.isSafeInteger(amount)&&isDemoDepositAmountInRange(amount,"IRR");
  const [selected,setSelected]=useState("");
  const [prices,setPrices]=useState(null);
  const [lastUpdated,setLastUpdated]=useState(null);
  const [priceError,setPriceError]=useState("");
  const [copied,setCopied]=useState("");
  const [loading,setLoading]=useState(false);
  const [currency,setCurrency]=useState("EUR");
  const [submitting,setSubmitting]=useState(false);
  const [submitMessage,setSubmitMessage]=useState("");
  const [submitError,setSubmitError]=useState("");
  const [submitted,setSubmitted]=useState(false);

  const refreshPrices=async()=>{
    setLoading(true);setPriceError("");
    try{
      const response=await fetch("/api/crypto-prices");
      if(!response.ok)throw new Error("rate fetch failed");
      const data=await response.json();
      const next=data?.prices;
      if(!next||!Object.values(next).some(value=>Number.isFinite(Number(value))&&Number(value)>0))throw new Error("no market prices");
      setPrices(next);setLastUpdated(data.updatedAt?new Date(data.updatedAt):new Date());
      if(data.unavailable?.length)setPriceError("قیمت زندهٔ "+data.unavailable.join("، ")+" فعلاً از بازار دریافت نشد.");
    }catch(e){setPriceError("نرخ بازار ریالی فعلاً در دسترس نیست؛ لطفاً دوباره تلاش کنید.");}
    finally{setLoading(false);}
  };
  useEffect(()=>{let alive=true;(async()=>{try{const supabase=getSupabase();const {data:{user}}=await supabase.auth.getUser();if(!user)return;const {data}=await supabase.from("profiles").select("currency").eq("id",user.id).maybeSingle();if(alive)setCurrency(data?.currency||user.user_metadata?.currency||"EUR");}catch{}})();refreshPrices();const timer=setInterval(refreshPrices,60000);return()=>{alive=false;clearInterval(timer);};},[]);
  const chosen=coins.find(c=>c.symbol===selected);
  const feeIRR=demoFeeIRR(amount);
  const netIRR=demoNetAfterFeeIRR(amount);
  const totalWithFeeIRR=amount+feeIRR;
  const cryptoAmount=useMemo(()=>!chosen||!prices?.[chosen.symbol]?null:totalWithFeeIRR/prices[chosen.symbol],[chosen,prices,totalWithFeeIRR]);
  const copyValue=async(label,value)=>{try{await navigator.clipboard.writeText(value);setCopied(label);setTimeout(()=>setCopied(""),1800);}catch{setCopied("error");}};
  const submitDepositRequest=async()=>{
    if(!chosen||!valid||submitting||submitted)return;
    setSubmitting(true);setSubmitError("");setSubmitMessage("");
    try{
      const supabase=getSupabase();
      const {data:{user},error:userError}=await supabase.auth.getUser();
      if(userError)throw userError;
      if(!user)throw new Error("برای ثبت درخواست ابتدا وارد حساب شوید.");
      const {data:profile}=await supabase.from("profiles").select("display_name,first_name,last_name,currency").eq("id",user.id).maybeSingle();
      const username=profile?.display_name||[profile?.first_name,profile?.last_name].filter(Boolean).join(" ")||user.email?.split("@")[0]||"کاربر";
      const {error:insertError}=await supabase.from("admin_wallet_notifications").insert({
        user_id:user.id,username,request_type:"deposit",currency:profile?.currency||currency,
        amount:amount,amount_irr:totalWithFeeIRR,fee_irr:feeIRR,total_irr:totalWithFeeIRR,crypto_symbol:chosen.symbol,wallet_address:chosen.address
      });
      if(insertError)throw insertError;
      setSubmitted(true);
      setSubmitMessage("درخواست واریز آزمایشی شما ثبت شد و اعلان آن به پنل مدیریت ارسال شد.");
    }catch(e){setSubmitError(e?.message||"ثبت درخواست ناموفق بود.");}
    finally{setSubmitting(false);}
  };

  return <main className="db-account-page" dir="rtl">
    <div className="db-account-page-head"><div><span className="db-account-eyebrow">DERBYBET / DEMO DEPOSIT</span><h1>انتخاب ارز دیجیتال</h1><p>ارز و شبکهٔ موردنظر را با دقت انتخاب کنید.</p></div><Link to="/balance" className="db-account-back"><ArrowLeft size={14}/> بازگشت</Link></div>
    {!valid?<div className="db-wallet-error">مبلغ معتبر نیست. مبلغ واریز باید معادل ۲ تا ۵۰۰ دلار و متناسب با واحد پول حساب باشد.</div>:<>
      <div className="db-crypto-amount"><span>مبلغ واریز آزمایشی</span><strong>{formatCurrencyFromIRR(amount,currency)}</strong></div><div className="db-fee-breakdown"><div><span>مبلغ واردشده</span><strong>{formatCurrencyFromIRR(amount,currency)}</strong></div><div><span>کارمزد واریز ۲٪ (اضافه می‌شود)</span><strong>+ {formatCurrencyFromIRR(feeIRR,currency)}</strong></div><div className="db-fee-net"><span>مبلغ نهایی قابل پرداخت</span><strong>{formatCurrencyFromIRR(totalWithFeeIRR,currency)}</strong></div></div>
      <div className="db-crypto-grid">{coins.map(coin=><button type="button" key={coin.symbol} onClick={()=>setSelected(coin.symbol)} className={"db-crypto-card "+(selected===coin.symbol?"selected":"")}><img src={coin.image} alt={coin.name} onError={e=>{e.currentTarget.style.visibility="hidden";}}/><span><b>{coin.name}</b><small>{coin.symbol}</small></span><i>{selected===coin.symbol?"انتخاب شد":"انتخاب"}</i></button>)}</div>
      {chosen&&<section className="db-crypto-wallet">
        <div className="db-crypto-wallet-head"><div><span>کیف پول مقصد</span><h2>{chosen.name} ({chosen.symbol})</h2></div><span className="db-crypto-network">{chosen.network}</span></div>
        <div className="db-crypto-estimate"><small>مقدار تقریبی رمزارز با احتساب کارمزد ۲٪</small><strong>{cryptoAmount===null?"قیمت این ارز فعلاً در دسترس نیست":fmt(cryptoAmount,chosen.symbol==="PEPE"?2:8)+" "+chosen.symbol}</strong></div>
        <label className="db-crypto-field"><span>آدرس کیف پول</span><div className="db-crypto-copyrow" dir="ltr"><code>{chosen.address}</code><button type="button" onClick={()=>copyValue(chosen.symbol+"-address",chosen.address)} aria-label="کپی آدرس"><Copy size={16}/></button></div></label>
        {chosen.memo&&<label className="db-crypto-field"><span>Memo / Destination Tag (الزامی برای این آدرس)</span><div className="db-crypto-copyrow" dir="ltr"><code>{chosen.memo}</code><button type="button" onClick={()=>copyValue("XRP-memo",chosen.memo)} aria-label="کپی ممو"><Copy size={16}/></button></div></label>}
        <p className="db-crypto-copy-status" aria-live="polite">{copied==="error"?"کپی خودکار ممکن نیست؛ متن را دستی کپی کنید.":copied?"کپی شد":""}</p>
        <button type="button" className="db-admin-submit-request" disabled={submitting||submitted} onClick={submitDepositRequest}>{submitting?"در حال ثبت درخواست…":submitted?"درخواست ثبت شد":"ثبت درخواست واریز آزمایشی"}</button>
        {submitMessage&&<div className="db-wallet-success">{submitMessage}</div>}
        {submitError&&<div className="db-wallet-error">{submitError}</div>}
        <p className="db-deposit-deadline">لطفاً حداکثر تا ۵ دقیقهٔ دیگر، مبلغ نهایی را به آدرس کیف پول بالا واریز کنید.</p>
        <p className="db-crypto-warning">فقط {chosen.symbol} را از طریق شبکهٔ {chosen.network} ارسال کنید. انتخاب شبکهٔ اشتباه ممکن است باعث از دست رفتن دارایی شود. مقدار نمایش‌داده‌شده تخمینی است و پیش از هر انتقال باید دوباره بررسی شود.</p>
      </section>}
      <div className="db-crypto-ratebar"><span>{lastUpdated?"آخرین به‌روزرسانی: "+lastUpdated.toLocaleTimeString("fa-IR"):"در حال دریافت قیمت‌ها…"}</span><button type="button" onClick={refreshPrices} disabled={loading}><RefreshCw size={14}/> {loading?"در حال دریافت":"به‌روزرسانی نرخ"}</button></div>
      {priceError&&<div className="db-wallet-error">{priceError}</div>}
      <div className="db-crypto-note"><ShieldCheck size={17}/> این بخش نمایشی و آزمایشی است؛ کارمزد واریز ۲٪ به مبلغ انتخابی اضافه می‌شود و در مبلغ نهایی لحاظ شده است. انتقال واقعی، تأیید تراکنش یا افزایش موجودی با ارسال رمزارز انجام نمی‌شود.</div>
    </>}
  </main>;
}
