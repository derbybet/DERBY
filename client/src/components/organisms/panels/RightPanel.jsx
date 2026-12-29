import React, { useContext, useState } from "react";
import { Button } from "../../ui/button";
import { useBets } from "@/context/betsContext";
import AuthContext from "@/context/authContext";
import { useToast } from "@/hooks/use-toast";
import { showSuccessToast } from "@/services/toastService";
import { useErrorHandler } from "@/hooks/useErrorHandler";
import BetsList from "@/components/organisms/bet/BetsList";
import BetSummary from "@/components/molecules/Bet/BetSummary";
import { sportsAdapter } from "@/services/api";

const RightPanel = () => {
  const { user, handleSetBalance } = useContext(AuthContext);
  const { selectedBets, removeBet, clearBets } = useBets();
  const [stake, setStake] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const { toast } = useToast();
  const { handleError } = useErrorHandler();
  const betsCount = Object.keys(selectedBets).length;
  const totalMultiplier = Object.values(selectedBets).reduce((acc,bet) => acc * parseFloat(bet.odds),1).toFixed(2);

  const handlePlaceBet = async () => {
    try {
      setIsLoading(true);
      const betSlipData = { total_amount:parseFloat(stake), bets:Object.entries(selectedBets).map(([matchId,bet]) => ({match:parseInt(matchId),bet_option:bet.betOptionId,odds:parseFloat(bet.odds)})) };
      const data = await sportsAdapter.createBetSlip(betSlipData);
      handleSetBalance(data.user_balance);
      showSuccessToast(toast,"پیش‌بینی با موفقیت ثبت شد.");
      clearBets(); setStake("");
    } catch (error) { handleError(error); }
    finally { setIsLoading(false); }
  };

  const isFormValid = betsCount > 0 && stake > 0 && user;
  return (
    <div className="derby-panel derby-bet-slip" dir="rtl">
      <div className="derby-panel-heading"><span>برگه پیش‌بینی</span><span className="derby-panel-kicker">{betsCount} انتخاب</span></div>
      <div className="px-3 py-2">
        {betsCount ? <BetsList betsCount={betsCount} bets={selectedBets} onRemoveBet={removeBet} /> : <div className="derby-empty-state text-xs">هنوز انتخابی اضافه نکرده‌ای. از ضرایب مسابقه یک گزینه انتخاب کن.</div>}
      </div>
      <div className="derby-slip-total">
        <BetSummary stake={stake} betsCount={betsCount} totalMultiplier={betsCount ? totalMultiplier : 0} onStakeChange={e => setStake(e.target.value)} />
        <Button className="derby-primary-btn w-full mt-2" disabled={!isFormValid || isLoading} onClick={handlePlaceBet}>{isLoading ? "در حال ثبت..." : "ثبت پیش‌بینی"}</Button>
        {!user && <p className="text-center text-xs derby-muted mt-3">برای ثبت پیش‌بینی ابتدا وارد حساب شو.</p>}
      </div>
    </div>
  );
};
export default RightPanel;
