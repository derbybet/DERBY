import React, { useEffect, useState } from "react";
import { Accordion } from "@/components/ui/accordion";
import ListItem from "../../atoms/ListItem";
import AccordionPanelItem from "../../molecules/AccordionPanelItem";
import { useErrorHandler } from "@/hooks/useErrorHandler";
import { sportsAdapter } from "@/services/api";

const LeftPanel = () => {
  const [popular, setPopular] = useState([]);
  const [sports, setSports] = useState([]);
  const { handleError } = useErrorHandler();

  useEffect(() => {
    const load = async () => {
      try {
        const [leagues, sportsList] = await Promise.all([sportsAdapter.getPopularLeagues(), sportsAdapter.getSportsWithLeagues()]);
        setPopular(leagues); setSports(sportsList);
      } catch (err) { handleError(err); }
    };
    load();
  }, []);

  return (
    <div className="derby-panel" dir="rtl">
      <div className="derby-panel-heading"><span>لیگ‌های محبوب</span><span className="derby-panel-kicker">TOP LEAGUES</span></div>
      <div className="divide-y divide-white/5">
        {popular.length ? popular.map(league => <ListItem key={league.id} country={league.country_code} to={league.url_path}>{league.name}</ListItem>) : <div className="px-4 py-4 text-xs derby-muted">لیگ محبوبی ثبت نشده است.</div>}
      </div>
      <div className="border-t border-white/10 mt-2">
        <div className="derby-panel-heading"><span>ورزش‌ها</span><span className="derby-panel-kicker">SPORTS</span></div>
        <Accordion type="single" collapsible className="w-full">
          {sports.length ? sports.map(sport => <AccordionPanelItem key={sport.id} title={sport.name}>{sport.leagues.map(league => <ListItem key={league.id || league.url_path} country={league.country_code} to={league.url_path}>{league.name}</ListItem>)}</AccordionPanelItem>) : <div className="px-4 py-4 text-xs derby-muted">ورزشی برای نمایش وجود ندارد.</div>}
        </Accordion>
      </div>
    </div>
  );
};
export default LeftPanel;
