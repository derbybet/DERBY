import BetsTabs from "@/components/organisms/bet/BetsTabs";
import Navbar from "@/components/organisms/navigation/Navbar";
import DemoBetHistory from "@/components/organisms/bet/DemoBetHistory";

const BetsPage = () => (
  <>
    <Navbar />
    <main className="db-bets-page pt-[50px]" dir="rtl">
      <DemoBetHistory />
      <section className="db-legacy-bets"><h2>سوابق حساب</h2><BetsTabs /></section>
    </main>
  </>
);
export default BetsPage;
