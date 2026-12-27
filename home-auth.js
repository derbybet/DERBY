(() => {
  "use strict";
  const link = document.querySelector(".topbar .login-link");
  if (!link || !window.supabase?.createClient) return;

  const client = window.supabase.createClient(
    "https://mnhrljqoejijuiuhiwni.supabase.co",
    "sb_publishable_1_lPCnLZJsg6nc3g3i4iMQ_iNEEXXMi",
    { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } }
  );

  const pointsLabel = document.documentElement.lang === "en" ? "Points" : "امتیاز";
  const setPoints = (totalPoints) => {
    const formattedPoints = Number(totalPoints || 0).toLocaleString(document.documentElement.lang === "en" ? "en-US" : "fa-IR");
    link.innerHTML = '<span class="header-points-label">' + pointsLabel + '</span><strong class="header-points-value">' + formattedPoints + '</strong>';
    link.href = "profile.html?view=predictions";
    link.setAttribute("aria-label", pointsLabel + ": " + formattedPoints + "؛ رفتن به پیش‌بینی‌های من");
  };

  // Render the points shortcut immediately, so the login label never flashes on refresh.
  setPoints(0);

  const showSignedIn = async (session) => {
    if (!session?.user) {
      setPoints(0);
      return;
    }

    let totalPoints = 0;
    try {
      const [classic, sport] = await Promise.all([
        client.from("match_prediction_scores").select("points").eq("user_id", session.user.id),
        client.from("sportscore_match_prediction_scores").select("points").eq("user_id", session.user.id)
      ]);
      if (!classic.error && Array.isArray(classic.data)) {
        totalPoints += classic.data.reduce((sum, row) => sum + Number(row.points || 0), 0);
      }
      if (!sport.error && Array.isArray(sport.data)) {
        totalPoints += sport.data.reduce((sum, row) => sum + Number(row.points || 0), 0);
      }
    } catch (_) {}
    setPoints(totalPoints);
  };

  client.auth.getSession().then(({ data, error }) => {
    if (!error) showSignedIn(data.session);
  });

  client.auth.onAuthStateChange((_event, session) => {
    showSignedIn(session);
  });

  window.addEventListener("pageshow", () => {
    client.auth.getSession().then(({ data, error }) => {
      if (!error) showSignedIn(data.session);
    });
  });
})();