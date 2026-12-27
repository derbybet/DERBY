(() => {
  "use strict";
  const link = document.querySelector(".topbar .login-link");
  if (!link || !window.supabase?.createClient) return;

  const client = window.supabase.createClient(
    "https://mnhrljqoejijuiuhiwni.supabase.co",
    "sb_publishable_1_lPCnLZJsg6nc3g3i4iMQ_iNEEXXMi",
    { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } }
  );

  const showSignedIn = async (session) => {
    if (!session?.user) {
      link.textContent = document.documentElement.lang === "en" ? "Sign in" : "ورود";
      link.href = "profile.html";
      link.removeAttribute("aria-label");
      return;
    }

    let displayName = session.user.user_metadata?.full_name || "";
    try {
      const { data } = await client
        .from("profiles")
        .select("display_name")
        .eq("id", session.user.id)
        .maybeSingle();
      if (data?.display_name) displayName = data.display_name;
    } catch (_) {}

    let totalPoints = 0;
    try {
      const { data: scoreRows, error: scoreError } = await client
        .from("match_prediction_scores")
        .select("points")
        .eq("user_id", session.user.id);
      if (!scoreError && Array.isArray(scoreRows)) {
        totalPoints = scoreRows.reduce((sum, row) => sum + Number(row.points || 0), 0);
      }
    } catch (_) {}

    const pointsLabel = document.documentElement.lang === "en" ? "Points" : "امتیاز";
    const formattedPoints = totalPoints.toLocaleString(document.documentElement.lang === "en" ? "en-US" : "fa-IR");
    link.innerHTML = '<span class="header-points-label">' + pointsLabel + '</span><strong class="header-points-value">' + formattedPoints + '</strong>';
    link.href = "profile.html?view=predictions";
    link.setAttribute("aria-label", pointsLabel + ": " + formattedPoints + "؛ رفتن به پیش‌بینی‌های من");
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