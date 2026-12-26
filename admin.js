import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";

// These are public browser settings, not secret keys.
// Replace them with the Project URL and publishable key from Supabase.
const SUPABASE_URL = "https://mnhrljqoejijuiuhiwni.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_1_lPCnLZJsg6nc3g3i4iMQ_iNEEXXMi";

const loginPanel = document.getElementById("loginPanel");
const dashboardPanel = document.getElementById("dashboardPanel");
const loginForm = document.getElementById("loginForm");
const loginMessage = document.getElementById("loginMessage");
const adminIdentity = document.getElementById("adminIdentity");
const logoutButton = document.getElementById("logoutButton");

let supabase = null;

function showLogin(message = "") {
  loginPanel.classList.remove("hidden");
  dashboardPanel.classList.add("hidden");
  loginMessage.textContent = message;
}

function showDashboard(email, role) {
  loginPanel.classList.add("hidden");
  dashboardPanel.classList.remove("hidden");
  adminIdentity.textContent = email + " · " + (role === "super_admin" ? "مدیر اصلی" : "مدیر");
}

async function verifySession(session) {
  if (!session?.user) {
    showLogin();
    return;
  }
  const { data: profile, error } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", session.user.id)
    .single();

  if (error || !profile || !["admin", "super_admin"].includes(profile.role)) {
    await supabase.auth.signOut();
    showLogin("این حساب دسترسی مدیریت DERBY را ندارد.");
    return;
  }
  showDashboard(session.user.email || "حساب مدیر", profile.role);
}

if (SUPABASE_URL.startsWith("https://") && !SUPABASE_PUBLISHABLE_KEY.startsWith("YOUR_")) {
  supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);
  const { data } = await supabase.auth.getSession();
  await verifySession(data.session);
  supabase.auth.onAuthStateChange((_event, session) => {
    queueMicrotask(() => verifySession(session));
  });
} else {
  showLogin("برای فعال‌سازی ورود، نشانی پروژه و کلید عمومی Supabase باید تنظیم شود.");
}

loginForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!supabase) {
    loginMessage.textContent = "تنظیمات اتصال Supabase هنوز وارد نشده است.";
    return;
  }
  const email = new FormData(loginForm).get("email");
  const password = new FormData(loginForm).get("password");
  loginMessage.textContent = "در حال بررسی حساب...";
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    loginMessage.textContent = "ورود انجام نشد؛ ایمیل و رمز عبور را بررسی کن.";
    return;
  }
  await verifySession(data.session);
});

logoutButton.addEventListener("click", async () => {
  if (supabase) await supabase.auth.signOut();
  showLogin("از حساب مدیریت خارج شدی.");
});