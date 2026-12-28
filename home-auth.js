(() => {
  "use strict";
  const link = document.querySelector(".home-topbar .login-link, .topbar .login-link");
  if (!link || !window.supabase?.createClient) return;

  const client = window.supabase.createClient(
    "https://mnhrljqoejijuiuhiwni.supabase.co",
    "sb_publishable_1_lPCnLZJsg6nc3g3i4iMQ_iNEEXXMi",
    { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } }
  );

  const pointsLabel = document.documentElement.lang === "en" ? "Points" : "امتیاز";
  const setPoints = (totalPoints, loading = false) => {
    const formattedPoints = loading ? "…" : Number(totalPoints || 0).toLocaleString(document.documentElement.lang === "en" ? "en-US" : "fa-IR");
    link.innerHTML = '<span class="header-points-label">' + pointsLabel + '</span><strong class="header-points-value">' + formattedPoints + '</strong>';
    link.href = "profile.html?view=predictions";
    link.setAttribute("aria-label", pointsLabel + ": " + formattedPoints + "؛ رفتن به پیش‌بینی‌های من");
    link.style.visibility = "visible";
  };

  // Keep the header shortcut hidden until this script replaces the static login text.
  setPoints(0, true);

  let refreshPromise = null;
  const refreshPoints = async () => {
    if (refreshPromise) return refreshPromise;
    refreshPromise = (async () => {
      try {
        const { data, error } = await client.auth.getSession();
        if (error) throw error;
        const user = data.session?.user;
        if (!user) { setPoints(0); return; }

        const [classic, sport] = await Promise.all([
          client.from("match_prediction_scores").select("points").eq("user_id", user.id),
          client.from("sportscore_match_prediction_scores").select("points").eq("user_id", user.id)
        ]);
        if (classic.error && sport.error) throw classic.error;
        const total = [
          ...(classic.error ? [] : (classic.data || [])),
          ...(sport.error ? [] : (sport.data || []))
        ].reduce((sum, row) => sum + Number(row.points || 0), 0);
        setPoints(total);
      } catch (error) {
        console.warn("DERBY header points:", error);
        // Keep the link usable even if the score service is temporarily unavailable.
        setPoints(0);
      } finally {
        refreshPromise = null;
      }
    })();
    return refreshPromise;
  };

  refreshPoints();
  client.auth.onAuthStateChange(() => { refreshPoints(); });
  window.addEventListener("pageshow", refreshPoints);
  window.addEventListener("focus", refreshPoints);
})();