import React, { useEffect, useState } from "react";
import SportEvent from "../molecules/SportEvent";
import { useErrorHandler } from "@/hooks/useErrorHandler";
import { sportsAdapter } from "@/services/api";

const HomeContent = () => {
  const [matches, setMatches] = useState([]);
  const [loading, setLoading] = useState(true);
  const { handleError } = useErrorHandler();

  useEffect(() => {
    const load = async () => {
      try { setMatches(await sportsAdapter.getPopularMatches()); }
      catch (err) { handleError(err); }
      finally { setLoading(false); }
    };
    load();
  }, []);

  return (
    <div dir="rtl">
      <div className="derby-section-heading">
        <div><h1>مسابقات فوتبال</h1><p>جدیدترین رویدادها و رقابت‌های پیش‌رو</p></div>
        <span className="derby-live-pill"><i className="derby-live-dot" /> LIVE</span>
      </div>
      <div className="derby-filter-row" aria-label="فیلتر مسابقات">
        <span className="derby-filter-chip active">همه مسابقات</span>
        <span className="derby-filter-chip">امروز</span><span className="derby-filter-chip">زنده</span><span className="derby-filter-chip">فردا</span>
      </div>
      {loading ? <div className="derby-empty-state">در حال دریافت مسابقات...</div> :
        matches.length ? matches.map(match => <SportEvent key={match.id} match={match} />) :
        <div className="derby-empty-state"><div className="text-3xl mb-3">⚽</div><strong className="block text-white mb-2">فعلاً مسابقه‌ای موجود نیست</strong><span>با اضافه شدن رویدادهای جدید، این بخش به‌روزرسانی می‌شود.</span></div>}
    </div>
  );
};
export default HomeContent;
