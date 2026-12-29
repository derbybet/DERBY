const SUPABASE_URL = "https://mnhrljqoejijuiuhiwni.supabase.co";
const SUPABASE_KEY = "sb_publishable_1_lPCnLZJsg6nc3g3i4iMQ_iNEEXXMi";

let client;
export function getSupabase() {
  if (!window.supabase?.createClient) {
    throw new Error("سرویس ورود بارگذاری نشده است. صفحه را تازه‌سازی کنید.");
  }
  if (!client) {
    client = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
    });
  }
  return client;
}
