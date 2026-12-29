import LeftPanel from "@/components/organisms/panels/LeftPanel";
import Navbar from "@/components/organisms/navigation/Navbar";
import RightPanel from "@/components/organisms/panels/RightPanel";
import { BetsProvider } from "@/context/betsContext";
import { useEffect, useState } from "react";
import { useParams, Link } from "react-router";
import { sportsAdapter } from "@/services/api";
import SportEvent from "@/components/molecules/SportEvent";
import ErrorMessage from "@/components/atoms/ErrorMessage";

const MatchPage = () => {
  const { matchId } = useParams();
  const [matchData, setMatchData] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    const fetchMatchData = async () => {
      try {
        setError(null);
        const response = await sportsAdapter.getMatchDetails(matchId);
        if (response.error) throw new Error(response.error);
        setMatchData(response);
      } catch (err) {
        setMatchData(null);
        setError(err.message || "خطا در دریافت اطلاعات مسابقه");
      }
    };
    fetchMatchData();
  }, [matchId]);

  return (
    <div className="derby-app-shell" dir="rtl">
      <Navbar />
      <BetsProvider>
        <main className="derby-main-grid">
          <section className="derby-side-column"><LeftPanel /></section>
          <section className="derby-content-column">
            <div className="derby-section-heading"><div><h1>جزئیات مسابقه</h1><p>اطلاعات و گزینه‌های پیش‌بینی</p></div><Link className="derby-ghost-btn" to="/">بازگشت به مسابقات</Link></div>
            {error ? <ErrorMessage error={error} /> : matchData ? <SportEvent match={matchData} /> : <div className="derby-empty-state">در حال دریافت اطلاعات مسابقه...</div>}
          </section>
          <section className="derby-side-column"><RightPanel /></section>
        </main>
        <nav className="derby-mobile-bottom" aria-label="ناوبری اصلی">
          <Link to="/">⌂<span>خانه</span></Link><Link to="/user/bets">▤<span>پیش‌بینی‌ها</span></Link><Link to="/balance">◈<span>کیف پول</span></Link><Link to="/login">♙<span>حساب</span></Link>
        </nav>
      </BetsProvider>
    </div>
  );
};
export default MatchPage;
