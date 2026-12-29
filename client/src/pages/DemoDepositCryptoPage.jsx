import React, { useState } from "react";
import { Link, useSearchParams } from "react-router";
import { ArrowRight, ShieldCheck } from "lucide-react";
import "@/css/account-pages.css";

const coins = [
  { name:"تتر", symbol:"USDT", image:"https://assets.coingecko.com/coins/images/325/large/Tether.png" },
  { name:"ترون", symbol:"TRX", image:"https://assets.coingecko.com/coins/images/1094/large/tron-logo.png" },
  { name:"پپه", symbol:"PEPE", image:"https://assets.coingecko.com/coins/images/29850/large/pepe-token.jpeg" },
  { name:"بی ان بی", symbol:"BNB", image:"https://assets.coingecko.com/coins/images/825/large/bnb-icon2_2x.png" },
  { name:"سولانا", symbol:"SOL", image:"https://assets.coingecko.com/coins/images/4128/large/solana.png" },
  { name:"ایکس آر پی", symbol:"XRP", image:"https://assets.coingecko.com/coins/images/44/large/xrp-symbol-white-128.png" }
];

export default function DemoDepositCryptoPage(){
  const [params]=useSearchParams();
  const amount=Number(params.get("amount"));
  const valid=Number.isSafeInteger(amount)&&amount>=3000000&&amount<=500000000;
  const [selected,setSelected]=useState("");
  return <main className="db-account-page" dir="rtl">
    <div className="db-account-page-head">
      <div><span className="db-account-eyebrow">DERBYBET / DEMO DEPOSIT</span><h1>انتخاب ارز دیجیتال</h1><p>ارز موردنظر را برای ادامه فرایند آزمایشی انتخاب کنید.</p></div>
      <Link to="/balance" className="db-account-back"><ArrowRight size={14}/> بازگشت</Link>
    </div>
    {!valid ? <div className="db-wallet-error">مبلغ معتبر نیست. لطفاً از صفحه واریز، مبلغی بین ۳ تا ۵۰۰ میلیون ریال انتخاب کنید.</div> : <>
      <div className="db-crypto-amount"><span>مبلغ انتخاب‌شده</span><strong>{amount.toLocaleString("en-US")} ریال</strong></div>
      <div className="db-crypto-grid">{coins.map(coin=><button type="button" key={coin.symbol} onClick={()=>setSelected(coin.symbol)} className={"db-crypto-card "+(selected===coin.symbol?"selected":"")}><img src={coin.image} alt={coin.name} onError={e=>{e.currentTarget.style.visibility="hidden";}}/><span><b>{coin.name}</b><small>{coin.symbol}</small></span><i>{selected===coin.symbol?"انتخاب شد":"انتخاب"}</i></button>)}</div>
      <div className="db-crypto-note"><ShieldCheck size={17}/> این صفحه فعلاً فقط پیش‌نمایش انتخاب ارز است؛ هیچ پرداخت، انتقال رمزارز یا تراکنش واقعی انجام نمی‌شود.</div>
    </>}
  </main>;
}
