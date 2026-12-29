import React, { useEffect, useState } from "react";
import SportEvent from "../molecules/SportEvent";
import { sportsAdapter } from "@/services/api";

const HomeContent = () => {
  const [matches, setMatches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [serviceUnavailable, setServiceUnavailable] = useState(false);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const result = await sportsAdapter.getPopularMatches();
        if (active) setMatches(Array.isArray(result) ? result : []);
      } catch (error) {
        if (active) setServiceUnavailable(true);
        console.info("Match feed is waiting for the sports API.", error);
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => { active = false; };
  }, []);

  return (
    <div dir="rtl">
      <div className="derby-section-heading">
        <div>
          <h1>مسابقات فوتبال</h1>
          <p>مرکز دنبال‌کردن رقابت‌ها و ثبت پیش‌بینی‌های ورزشی</p>
        </div>
        <span className="derby-live-pill"><i className="derby-live-dot" /> DERBY</span>
      </div>
      <div className="derby-filter-row" aria-label="فیلتر مسابقات">
        <span className="derby-filter-chip active">همه مسابقات</span>
        <span className="derby-filter-chip">امروز</span>
        <span className="derby-filter-chip">زنده</span>
        <span className="derby-filter-chip">فردا</span>
      </div>
      {loading ? (
        <div className="derby-empty-state">در حال دریافت مسابقات...</div>
      ) : matches.length ? (
        matches.map(match => <SportEvent key={match.id} match={match} />)
      ) : (
        <div className="derby-empty-state">
          <div className="text-3xl mb-3">⚽</div>
          <strong className="block text-white mb-2">
            {serviceUnavailable ? "سرویس مسابقات هنوز متصل نشده است" : "فعلاً مسابقه‌ای برای نمایش وجود ندارد"}
          </strong>
          <span>
            {serviceUnavailable
              ? "ظاهر سایت آماده است؛ برای نمایش مسابقات واقعی باید آدرس API بک‌اند Django تنظیم شود."
              : "با اضافه‌شدن رویدادهای جدید، این بخش به‌روزرسانی می‌شود."}
          </span>
        </div>
      )}
    </div>
  );
};

export default HomeContent;
