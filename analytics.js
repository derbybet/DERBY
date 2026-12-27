import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";

const URL = "https://mnhrljqoejijuiuhiwni.supabase.co";
const KEY = "sb_publishable_1_lPCnLZJsg6nc3g3i4iMQ_iNEEXXMi";
const client = createClient(URL, KEY, { auth: { persistSession: true, autoRefreshToken: false } });

function storedId(key) {
  try {
    let value = localStorage.getItem(key);
    if (!value) {
      value = crypto.randomUUID();
      localStorage.setItem(key, value);
    }
    return value;
  } catch {
    return crypto.randomUUID();
  }
}

function getSessionId() {
  const key = "derby_analytics_session";
  const now = Date.now();
  try {
    const saved = JSON.parse(sessionStorage.getItem(key) || "null");
    if (saved?.id && now - saved.lastSeen < 30 * 60 * 1000) {
      saved.lastSeen = now;
      sessionStorage.setItem(key, JSON.stringify(saved));
      return saved.id;
    }
    const next = { id: crypto.randomUUID(), lastSeen: now };
    sessionStorage.setItem(key, JSON.stringify(next));
    return next.id;
  } catch {
    return crypto.randomUUID();
  }
}

(async () => {
  try {
    const visitor_id = storedId("derby_analytics_visitor");
    const session_id = getSessionId();
    const source = /;\s*wv\)|\bwv\b|DERBYApp/i.test(navigator.userAgent) ? "app" : "web";
    const page = (location.pathname.split("/").pop() || "index.html").slice(0, 120);
    const { data } = await client.auth.getSession();
    await client.from("analytics_events").insert({
      event_type: "page_view",
      source,
      visitor_id,
      session_id,
      page,
      user_id: data?.session?.user?.id || null
    });
  } catch (error) {
    console.debug("DERBY analytics unavailable", error);
  }
})();