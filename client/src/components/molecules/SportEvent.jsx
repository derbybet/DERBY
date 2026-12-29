import React from "react";
import { formatMatchDate } from "@/utils/formatMatchDate";
import { useBets } from "@/context/betsContext";
import BetButton from "@/components/atoms/Bet/BetButton";
import { Link } from "react-router";

const SportEvent = ({ match }) => {
  const { selectedBets, toggleBet } = useBets();
  const selectedBet = selectedBets[match.id]?.betType;
  const options = match.bet_options?.filter(opt => opt.bet_type === "1X2") || [];

  return (
    <article className="derby-match-card" dir="rtl">
      <div className="derby-match-meta"><span className="derby-match-league">{match.queue || "لیگ فوتبال"}</span><span>{match.status === "live" ? "● زنده" : "مسابقه پیش‌رو"}</span></div>
      <div className="derby-match-body">
        <Link to={`/match/${match.id}`} className="derby-teams">
          <span className="derby-team-row"><span className="derby-team-badge">{match.home_team?.charAt(0) || "م"}</span><span className="derby-team-name">{match.home_team}</span></span>
          <span className="derby-team-row"><span className="derby-team-badge">{match.away_team?.charAt(0) || "م"}</span><span className="derby-team-name">{match.away_team}</span></span>
          <span className="derby-match-time">{formatMatchDate(match.start_time)}</span>
        </Link>
        <div className="derby-odds-grid">
          {options.map(opt => <BetButton key={opt.id} title={opt.value === "home" ? "میزبان" : opt.value === "away" ? "میهمان" : "مساوی"} odds={opt.odds} isSelected={selectedBet?.betOptionId === opt.id} onClick={() => toggleBet(match.id,opt,match)} />)}
        </div>
      </div>
    </article>
  );
};
export default SportEvent;
