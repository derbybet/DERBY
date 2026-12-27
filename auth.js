(() => {
  "use strict";
  const host = document.getElementById("sectionContent");
  if (!host || !window.supabase?.createClient) {
    if (host) host.innerHTML = '<div class="empty-state"><strong>سرویس ورود بارگذاری نشد.</strong><p>صفحه را تازه‌سازی کنید.</p></div>';
    return;
  }
  const client = window.supabase.createClient(
    "https://mnhrljqoejijuiuhiwni.supabase.co",
    "sb_publishable_1_lPCnLZJsg6nc3g3i4iMQ_iNEEXXMi",
    { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } }
  );
  const redirectUrl = new URL("./profile.html", window.location.href).href;
  const esc = value => String(value ?? "").replace(/[&<>"']/g, ch => ({
    "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;"
  }[ch]));
  let mode = "login";
  let busy = false;

  function message(text, type = "info") {
    const node = host.querySelector("[data-auth-message]");
    if (node) { node.textContent = text; node.dataset.type = type; node.hidden = !text; }
  }
  function shell(content) {
    host.innerHTML = '<section class="auth-card" dir="rtl">' + content + '</section>';
  }
  function renderForm() {
    const isSignup = mode === "signup";
    const isForgot = mode === "forgot";
    const title = isSignup ? "ساخت حساب کاربری" : isForgot ? "بازیابی رمز عبور" : "ورود به حساب کاربری";
    shell(
      '<div class="auth-card-heading"><span class="auth-symbol">♙</span><p class="eyebrow">DERBY ACCOUNT</p><h2>' + title + '</h2><p>' +
      (isSignup ? "برای ساخت حساب، اطلاعات زیر را وارد کنید." : isForgot ? "لینک بازیابی به ایمیل شما ارسال می‌شود." : "برای ادامه، وارد حساب خود شوید.") +
      '</p></div>' +
      '<form id="authForm" class="auth-form" novalidate>' +
      (isSignup ? '<label>نام نمایشی<input name="displayName" type="text" autocomplete="name" maxlength="60" placeholder="نام شما" required></label>' : '') +
      '<label>ایمیل<input name="email" type="email" autocomplete="email" placeholder="name@example.com" required></label>' +
      (!isForgot ? '<label>رمز عبور<input name="password" type="password" autocomplete="' + (isSignup ? 'new-password' : 'current-password') + '" minlength="8" placeholder="حداقل ۸ کاراکتر" required></label>' : '') +
      (isSignup ? '<label>تکرار رمز عبور<input name="confirmPassword" type="password" autocomplete="new-password" minlength="8" placeholder="رمز عبور را دوباره وارد کنید" required></label>' : '') +
      '<button class="auth-submit" type="submit">' + (isSignup ? "ثبت‌نام" : isForgot ? "ارسال لینک بازیابی" : "ورود") + '</button>' +
      '</form><p class="auth-message" data-auth-message hidden role="status"></p>' +
      '<div class="auth-links">' +
      (isForgot ? '<button type="button" data-mode="login">بازگشت به ورود</button>' :
        (isSignup ? '<span>قبلاً حساب ساخته‌اید؟</span><button type="button" data-mode="login">ورود</button>' :
        '<button type="button" data-mode="forgot">فراموشی رمز عبور؟</button><span>حساب ندارید؟</span><button type="button" data-mode="signup">ثبت‌نام</button>')) +
      '</div>'
    );
    host.querySelectorAll("[data-mode]").forEach(button => button.addEventListener("click", () => {
      mode = button.dataset.mode; renderForm();
    }));
    host.querySelector("#authForm").addEventListener("submit", submitForm);
  }
  async function submitForm(event) {
    event.preventDefault();
    if (busy) return;
    const form = event.currentTarget;
    const values = new FormData(form);
    const email = String(values.get("email") || "").trim().toLowerCase();
    const password = String(values.get("password") || "");
    const displayName = String(values.get("displayName") || "").trim();
    const submit = form.querySelector("button[type=submit]");
    if (!email) return message("ایمیل معتبر وارد کنید.", "error");
    if (mode !== "forgot" && password.length < 8) return message("رمز عبور باید حداقل ۸ کاراکتر باشد.", "error");
    if (mode === "signup" && password !== values.get("confirmPassword")) return message("تکرار رمز عبور با رمز اصلی یکسان نیست.", "error");
    busy = true; submit.disabled = true; submit.textContent = "لطفاً صبر کنید…"; message("");
    try {
      if (mode === "signup") {
        const { data, error } = await client.auth.signUp({
          email, password,
          options: { data: { full_name: displayName }, emailRedirectTo: redirectUrl }
        });
        if (error) throw error;
        if (data.session) await renderAccount(data.session);
        else message("ثبت‌نام انجام شد. ایمیل خود را باز کنید و لینک تأیید را بزنید؛ سپس دوباره وارد شوید.", "success");
      } else if (mode === "forgot") {
        const { error } = await client.auth.resetPasswordForEmail(email, { redirectTo: redirectUrl });
        if (error) throw error;
        message("اگر این ایمیل در سامانه ثبت شده باشد، لینک بازیابی برای آن ارسال می‌شود.", "success");
      } else {
        const { data, error } = await client.auth.signInWithPassword({ email, password });
        if (error) throw error;
        await renderAccount(data.session);
      }
    } catch (error) {
      const raw = String(error?.message || "");
      let friendly = raw || "عملیات ناموفق بود. دوباره تلاش کنید.";
      if (/invalid login credentials/i.test(raw)) friendly = "ایمیل یا رمز عبور صحیح نیست.";
      else if (/email not confirmed/i.test(raw)) friendly = "ابتدا ایمیل خود را تأیید کنید و سپس وارد شوید.";
      else if (/user already registered/i.test(raw)) friendly = "این ایمیل قبلاً ثبت‌نام کرده است؛ از بخش ورود استفاده کنید.";
      else if (/password should be at least/i.test(raw)) friendly = "رمز عبور باید حداقل ۸ کاراکتر باشد.";
      message(friendly, "error");
    } finally {
      busy = false;
      const button = host.querySelector("#authForm button[type=submit]");
      if (button) { button.disabled = false; button.textContent = mode === "signup" ? "ثبت‌نام" : mode === "forgot" ? "ارسال لینک بازیابی" : "ورود"; }
    }
  }
  async function renderAccount(session) {
    if (!session?.user) { renderForm(); return; }
    shell('<div class="auth-loading">در حال دریافت حساب کاربری…</div>');
    let profile = null;
    const { data, error } = await client.from("profiles").select("display_name,role").eq("id", session.user.id).maybeSingle();
    if (!error) profile = data;
    const email = esc(session.user.email || "");
    const name = esc(profile?.display_name || session.user.user_metadata?.full_name || "کاربر دربی");
    const roleLabels = { user: "کاربر", admin: "مدیر", super_admin: "مدیر ارشد" };
    const role = roleLabels[profile?.role] || "کاربر";
    shell(
      '<div class="auth-account-head"><span class="auth-symbol">✓</span><p class="eyebrow">DERBY ACCOUNT</p><h2>حساب کاربری شما</h2><p>با موفقیت وارد شده‌اید.</p></div>' +
      '<div class="auth-user-details"><div><small>نام</small><strong>' + name + '</strong></div><div><small>ایمیل</small><strong dir="ltr">' + email + '</strong></div><div><small>سطح دسترسی</small><strong>' + role + '</strong></div></div>' +
      (error ? '<p class="auth-message" data-type="error">اطلاعات تکمیلی پروفایل فعلاً قابل دریافت نیست.</p>' : '') +
      '<button class="auth-submit auth-signout" type="button">خروج از حساب</button><p class="auth-message" data-auth-message hidden role="status"></p>'
    );
    host.querySelector(".auth-signout").addEventListener("click", async event => {
      const button = event.currentTarget; button.disabled = true; button.textContent = "در حال خروج…";
      const { error: signoutError } = await client.auth.signOut();
      if (signoutError) { button.disabled = false; button.textContent = "خروج از حساب"; message(signoutError.message, "error"); }
      else { mode = "login"; renderForm(); message("با موفقیت خارج شدید.", "success"); }
    });
  }
  client.auth.onAuthStateChange((event, session) => {
    if (event === "PASSWORD_RECOVERY") {
      shell('<div class="auth-card-heading"><p class="eyebrow">DERBY ACCOUNT</p><h2>تعیین رمز عبور جدید</h2></div><form id="newPasswordForm" class="auth-form"><label>رمز عبور جدید<input name="password" type="password" minlength="8" required autocomplete="new-password"></label><label>تکرار رمز عبور<input name="confirmPassword" type="password" minlength="8" required autocomplete="new-password"></label><button class="auth-submit" type="submit">ذخیره رمز جدید</button></form><p class="auth-message" data-auth-message hidden role="status"></p>');
      host.querySelector("#newPasswordForm").addEventListener("submit", async event => {
        event.preventDefault();
        const values = new FormData(event.currentTarget);
        const password = String(values.get("password") || "");
        if (password.length < 8) return message("رمز عبور باید حداقل ۸ کاراکتر باشد.", "error");
        if (password !== values.get("confirmPassword")) return message("تکرار رمز عبور یکسان نیست.", "error");
        const { error } = await client.auth.updateUser({ password });
        if (error) return message(error.message, "error");
        message("رمز عبور با موفقیت تغییر کرد.", "success");
        setTimeout(() => renderAccount({ user: session?.user }), 700);
      });
    }
  });
  (async () => {
    const { data, error } = await client.auth.getSession();
    if (error) { renderForm(); message("بررسی نشست کاربری ناموفق بود؛ دوباره تلاش کنید.", "error"); }
    else if (data.session) await renderAccount(data.session);
    else renderForm();
  })();
})();