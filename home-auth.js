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

    link.textContent = displayName || (document.documentElement.lang === "en" ? "My profile" : "پروفایل من");
    link.href = "profile.html";
    link.setAttribute("aria-label", "رفتن به پروفایل کاربری");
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