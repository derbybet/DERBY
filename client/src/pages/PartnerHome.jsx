import React, { useMemo, useState } from "react";
import "../css/partner-home.css";
import { Activity, ArrowRight, BarChart3, CalendarDays, ChevronDown, ChevronRight, CircleHelp, Globe2, Menu, ShieldCheck, Sparkles, Trophy, X } from "lucide-react";

const fixtures = [
  { league: "Bundesliga · UI example", time: "15:30", home: "Bayern Munich", away: "Borussia Dortmund", homeCode: "FCB", awayCode: "BVB", tag: "Der Klassiker", date: "Example fixture" },
  { league: "Premier League · UI example", time: "17:30", home: "Arsenal", away: "Liverpool", homeCode: "ARS", awayCode: "LIV", tag: "Top match", date: "Example fixture" },
  { league: "La Liga · UI example", time: "20:00", home: "Real Madrid", away: "Barcelona", homeCode: "RMA", awayCode: "BAR", tag: "El Clásico", date: "Example fixture" },
];

const leagues = ["All matches", "Bundesliga", "Premier League", "La Liga", "Champions League"];

function BrandMark() {
  return <div className="db-brand-mark"><span>D</span><i /></div>;
}

export default function PartnerHome() {
  const [activeLeague, setActiveLeague] = useState("All matches");
  const [mobileOpen, setMobileOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const visibleFixtures = useMemo(() => activeLeague === "All matches" ? fixtures : fixtures.filter(f => f.league.toLowerCase().includes(activeLeague.toLowerCase())), [activeLeague]);

  return (
    <div className="db-site">
      <div className="db-topline"><span><span className="db-dot" /> SPORTS DATA & MATCH INSIGHTS</span><span>Independent sports information · Germany</span></div>
      <header className="db-header">
        <a className="db-brand" href="#home" aria-label="DerbyBet home"><BrandMark /><span>DERBY<span className="db-brand-accent">BET</span><small>SPORTS INTELLIGENCE</small></span></a>
        <button className="db-mobile-toggle" onClick={() => setMobileOpen(!mobileOpen)} aria-label="Toggle navigation">{mobileOpen ? <X /> : <Menu />}</button>
        <nav className={mobileOpen ? "db-nav db-nav-open" : "db-nav"}>
          <a href="#matches" onClick={() => setMobileOpen(false)}>Matches</a><a href="#competitions" onClick={() => setMobileOpen(false)}>Competitions</a><a href="#insights" onClick={() => setMobileOpen(false)}>Insights</a><a href="#about" onClick={() => setMobileOpen(false)}>About</a>
        </nav>
        <a className="db-header-cta" href="#contact">Partner with us <ArrowRight size={16}/></a>
      </header>

      <main id="home">
        <section className="db-hero">
          <div className="db-hero-copy">
            <div className="db-eyebrow"><Sparkles size={14}/> THE GAME, IN FOCUS</div>
            <h1>Every match.<br/><em>More insight.</em></h1>
            <p className="db-hero-lead">A sharper way to follow football. Explore match previews, competition coverage and clear, structured sports information — all in one place.</p>
            <div className="db-hero-actions"><a className="db-primary-btn" href="#matches">Explore match centre <ArrowRight size={17}/></a><a className="db-text-link" href="#about">Discover DerbyBet <ChevronRight size={16}/></a></div>
            <div className="db-trust-row"><span><ShieldCheck size={16}/> Transparent information</span><span><Globe2 size={16}/> Built for international audiences</span></div>
          </div>
          <div className="db-hero-visual">
            <div className="db-orbit db-orbit-one"/><div className="db-orbit db-orbit-two"/>
            <div className="db-hero-ball">⚽</div>
            <div className="db-float-card db-float-top"><span className="db-mini-icon"><Activity size={15}/></span><span><b>Match centre</b><small>One clear view of the game</small></span></div>
            <div className="db-float-card db-float-bottom"><span className="db-mini-icon gold"><BarChart3 size={15}/></span><span><b>Deeper context</b><small>Form · fixtures · competitions</small></span></div>
            <div className="db-hero-stamp">DB<span>+</span></div>
          </div>
          <div className="db-hero-foot"><span>01 / SPORTS OVERVIEW</span><span>SCROLL TO EXPLORE ↓</span></div>
        </section>

        <section className="db-match-section" id="matches">
          <div className="db-section-heading"><div><div className="db-eyebrow">MATCH CENTRE</div><h2>Featured fixtures</h2><p>A preview of the DerbyBet match experience.</p></div><div className="db-preview-label"><span/> DEMO DATA · NOT LIVE</div></div>
          <div className="db-league-tabs">{leagues.map(l => <button key={l} className={activeLeague === l ? "active" : ""} onClick={() => setActiveLeague(l)}>{l}</button>)}</div>
          <div className="db-fixture-grid">{visibleFixtures.length ? visibleFixtures.map((f, i) => <article className="db-fixture-card" key={f.home}><div className="db-fixture-meta"><span><Trophy size={13}/>{f.league}</span><span>{f.date}</span></div><div className="db-fixture-tag">{f.tag}</div><div className="db-teams"><div className="db-team"><div className="db-team-badge">{f.homeCode}</div><b>{f.home}</b></div><span className="db-vs">VS</span><div className="db-team"><div className="db-team-badge">{f.awayCode}</div><b>{f.away}</b></div></div><div className="db-fixture-bottom"><span><CalendarDays size={14}/> {f.time} · Central European Time</span><span className="db-details">Match preview <ChevronRight size={14}/></span></div></article>) : <div className="db-empty">No preview fixtures in this category yet.</div>}</div>
          <p className="db-demo-note"><CircleHelp size={14}/> Fixtures and times above are illustrative interface content, not a live schedule or betting offer.</p>
        </section>

        <section className="db-competition-section" id="competitions">
          <div className="db-section-heading"><div><div className="db-eyebrow">FOLLOW YOUR COMPETITIONS</div><h2>Football without the noise.</h2><p>Designed to make the details easy to find and the game easier to follow.</p></div></div>
          <div className="db-competition-grid"><div className="db-competition-card"><span className="db-comp-icon">🇩🇪</span><div><b>Bundesliga</b><small>Germany · League coverage</small></div><ChevronRight/></div><div className="db-competition-card"><span className="db-comp-icon">🏴</span><div><b>Premier League</b><small>England · League coverage</small></div><ChevronRight/></div><div className="db-competition-card"><span className="db-comp-icon">🇪🇸</span><div><b>La Liga</b><small>Spain · League coverage</small></div><ChevronRight/></div><div className="db-competition-card"><span className="db-comp-icon">⭐</span><div><b>Champions League</b><small>Europe · Competition coverage</small></div><ChevronRight/></div></div>
        </section>

        <section className="db-insights-section" id="insights">
          <div className="db-insights-art"><div className="db-chart-card"><div className="db-chart-head"><span>PERFORMANCE SNAPSHOT</span><span className="db-chart-pill">SAMPLE</span></div><div className="db-chart-bars">{[38,55,43,72,61,86,67,94,73,82,58,100].map((h,i)=><i key={i} style={{height:h+"%"}}/>)}</div><div className="db-chart-foot"><span>Form trends</span><span>Illustrative visual</span></div></div></div>
          <div className="db-insights-copy"><div className="db-eyebrow">BUILT AROUND THE SPORT</div><h2>Context that brings the match closer.</h2><p>From competition pages to match previews, DerbyBet is being shaped around a clean, mobile-first experience that keeps sports information organised and accessible.</p><ul><li><ShieldCheck/> Clear distinction between information and offers</li><li><BarChart3/> Structured match and competition views</li><li><Activity/> A responsive experience across devices</li></ul></div>
        </section>

        <section className="db-about-section" id="about"><div className="db-about-number">DB / 2026</div><div><div className="db-eyebrow">ABOUT DERBYBET</div><h2>Made for people<br/>who live the game.</h2></div><p>DerbyBet is developing a sports-focused digital destination with an emphasis on usability, transparent information and responsible communication. Commercial partnerships and regulated services will only be presented after formal approval.</p></section>

        <section className="db-contact-section" id="contact"><div><div className="db-eyebrow">LET'S TALK PARTNERSHIPS</div><h2>Good partnerships<br/><em>start with a conversation.</em></h2><p>For affiliate, media and business enquiries, contact the DerbyBet team.</p></div><form className="db-contact-form" onSubmit={e => {e.preventDefault(); setSent(true);}}><label htmlFor="db-email">Business email</label><div className="db-email-row"><input id="db-email" type="email" placeholder="name@company.com" value={email} onChange={e => {setEmail(e.target.value); setSent(false);}} required/><button type="submit" aria-label="Submit email"><ArrowRight/></button></div><small>{sent ? "Demo only — no message was sent. The official contact channel will be added after confirmation." : "This demo form does not transmit or store personal data."}</small><p className="db-contact-pending">Official business contact details will be published after verification.</p></form></section>
      </main>

      <footer className="db-footer"><a className="db-brand" href="#home"><BrandMark/><span>DERBY<span className="db-brand-accent">BET</span><small>SPORTS INTELLIGENCE</small></span></a><div className="db-footer-links"><a href="#about">About</a><a href="#contact">Contact</a><a href="#matches">Match centre</a></div><div className="db-footer-note">© 2026 DerbyBet. All rights reserved.<br/><span>Sports information preview. No wagering or deposits are offered on this page.</span></div></footer>
    </div>
  );
}
