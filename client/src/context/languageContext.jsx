import React, { createContext, useContext, useEffect, useMemo, useState } from "react";

const LanguageContext = createContext({ language: "fa", setLanguage: () => {}, t: (value) => value });
export const LANGUAGES = [
  { code: "fa", label: "فارسی", currency: "IRR", dir: "rtl" },
  { code: "en", label: "English", currency: "USD", dir: "ltr" },
  { code: "de", label: "Deutsch", currency: "EUR", dir: "ltr" },
  { code: "fr", label: "Français", currency: "EUR", dir: "ltr" },
  { code: "es", label: "Español", currency: "EUR", dir: "ltr" },
  { code: "tr", label: "Türkçe", currency: "TRY", dir: "ltr" },
  { code: "ar", label: "العربية", currency: "AED", dir: "rtl" },
  { code: "en-GB", label: "English (UK)", currency: "GBP", dir: "ltr" }
];

const dictionaries = {
  fa: {
    "DERBYBET · MULTI-SPORTS": "دربی‌بت · چندورزشی",
    "Feel every": "تمام لحظه‌ها را",
    "moment.": "با هیجان تجربه کن.",
    "Explore international competitions, fixtures and live scores from connected sports data.": "رقابت‌های بین‌المللی، برنامه مسابقات و نتایج زنده را دنبال کنید.",
    "Explore matches": "مشاهده مسابقات",
    "UPCOMING MATCH": "مسابقه پیش‌رو",
    "LIVE FEED": "پخش زنده اطلاعات",
    "Loading live fixtures…": "در حال بارگذاری مسابقات…",
    "No upcoming match available": "مسابقه پیش‌رویی موجود نیست",
    "INFORMATION ONLY": "صرفاً اطلاع‌رسانی",
    "Live sports information, fixtures and scores. No deposits, real-money bets or payouts are available on this preview.": "اطلاعات ورزشی، برنامه و نتایج مسابقات. در این نسخه امکان واریز، شرط‌بندی با پول واقعی یا پرداخت وجود ندارد.",
    "SPORTS": "ورزش‌ها",
    "COMPETITIONS": "رقابت‌ها",
    "All competitions": "همه رقابت‌ها",
    "LIVE DATA": "داده‌های زنده",
    "Upcoming matches": "مسابقات پیش‌رو",
    "Updating live data…": "در حال به‌روزرسانی اطلاعات زنده…",
    "Connected to OddsGrid": "متصل به OddsGrid",
    "Loading": "در حال بارگذاری",
    "Refresh": "به‌روزرسانی",
    "Today": "امروز",
    "Tomorrow": "فردا",
    "All dates": "همه تاریخ‌ها",
    "Available events": "رویدادهای موجود",
    "COMPETITION / MATCH": "رقابت / مسابقه",
    "Match details": "جزئیات مسابقه",
    "Loading live matches…": "در حال بارگذاری مسابقات زنده…",
    "No live events match your filters.": "رویداد زنده‌ای مطابق فیلترهای شما یافت نشد.",
    "Fixtures and decimal prices are supplied by OddsGrid. Prices may change.": "برنامه مسابقات و ضرایب اعشاری توسط OddsGrid ارائه می‌شود و ممکن است تغییر کند.",
    "Source: OddsGrid": "منبع: OddsGrid",
    "EXPLORE": "کاوش",
    "OddsGrid football feed": "داده فوتبال OddsGrid",
    "PREVIEW SLIP": "برگه آزمایشی",
    "Selections": "انتخاب‌ها",
    "Your slip is empty": "برگه شما خالی است",
    "Select a price to preview your selections.": "برای مشاهده انتخاب‌ها، یک ضریب انتخاب کنید.",
    "Combined prices": "ضریب ترکیبی",
    "Preview only · Betting unavailable": "صرفاً نمایشی · شرط‌بندی غیرفعال",
    "Selections stay in this browser preview and are never submitted.": "انتخاب‌ها فقط در این پیش‌نمایش مرورگر باقی می‌مانند و ارسال نمی‌شوند.",
    "THE DERBYBET EXPERIENCE": "تجربه دربی‌بت",
    "Designed around": "طراحی‌شده برای",
    "the matchday.": "روز مسابقه.",
    "Live fixture discovery and current market information, presented in a responsive sports platform concept. Regulated services will only be introduced after formal partner and compliance approval.": "برنامه مسابقات و اطلاعات بازار به‌روز، در قالب یک پلتفرم ورزشی واکنش‌گرا ارائه می‌شود. خدمات تحت نظارت تنها پس از تأیید رسمی شرکا و الزامات قانونی ارائه خواهند شد.",
    "Transparent information display": "نمایش شفاف اطلاعات",
    "Mobile-first match centre": "مرکز مسابقات سازگار با موبایل",
    "No real-money transactions": "بدون تراکنش پول واقعی",
    "About": "درباره ما",
    "Matches": "مسابقات",
    "Main navigation": "منوی اصلی",
    "Website language": "زبان سایت",
    "Sports information preview": "پیش‌نمایش اطلاعات ورزشی",
    "No real-money gambling or wagering services are provided.": "هیچ‌گونه خدمات قمار یا شرط‌بندی با پول واقعی ارائه نمی‌شود.",
    "My account": "حساب کاربری من", "Account settings": "تنظیمات حساب", "DEMO BALANCE": "اعتبار آزمایشی",
    "Home": "صفحه اصلی", "Sports": "ورزش‌ها", "Football": "فوتبال", "Matches": "مسابقات",
    "Sign in": "ورود", "Sign up": "ثبت‌نام", "Create account": "ایجاد حساب",
    "Email": "ایمیل", "Password": "رمز عبور", "Username": "نام کاربری",
    "Back": "بازگشت", "Refresh": "به‌روزرسانی", "Loading…": "در حال بارگذاری…",
    "Loading": "در حال بارگذاری", "Today": "امروز", "Tomorrow": "فردا",
    "Live": "زنده", "All": "همه", "Search": "جستجو", "Search teams or leagues": "جستجوی تیم یا لیگ",
    "Profile": "پروفایل", "My profile": "پروفایل من", "Sign out": "خروج از حساب",
    "Wallet": "کیف پول", "Deposit": "واریز", "Withdraw": "برداشت", "Transactions": "تراکنش‌ها",
    "DEMO BALANCE": "موجودی آزمایشی", "Account": "حساب کاربری",
    "Member ID:": "شناسه کاربر:", "ID:": "شناسه:", "No matches found": "مسابقه‌ای پیدا نشد",
    "No data available": "اطلاعاتی برای نمایش وجود ندارد"
  },

  en: {
    "شناسه:": "ID:", "حساب کاربری من": "My account", "پروفایل و مدیریت حساب": "Profile and account settings",
    "حساب کاربری": "Account", "پروفایل من": "My profile", "تنظیمات اعلان": "Notification settings",
    "برداشت اعتبار مجازی": "Withdraw demo balance", "تاریخچه بازی ها": "Game history",
    "سابقه شرط های ورزشی": "Sports prediction history", "بونوس ها": "Bonuses", "تراکنش ها": "Transactions",
    "فعالیت من": "My activity", "تغییر رمز عبور": "Change password", "صفحه اصلی": "Home",
    "خروج از حساب": "Sign out", "اعتبار مجازی": "Demo balance", "بازگشت": "Back",
    "مرکز مدیریت": "Administration", "درخواست‌های مالی آزمایشی کاربران و اعلان‌های جدید.": "Users’ demo wallet requests and new notifications.",
    "به‌روزرسانی": "Refresh", "منوی مدیریت": "Admin menu", "اعلان‌های مالی": "Wallet requests",
    "در انتظار بررسی": "Pending review", "اعلان خوانده‌نشده · بروزرسانی خودکار هر ۱۵ ثانیه": "Unread notifications · auto-refresh every 15 seconds",
    "درخواست‌های کاربران": "User requests", "در حال دریافت اعلان‌ها…": "Loading notifications…",
    "هنوز درخواست مالی آزمایشی ثبت نشده است.": "No demo wallet requests yet.",
    "درخواست واریز": "Deposit request", "درخواست برداشت": "Withdrawal request", "شناسه کاربر:": "Member ID:",
    "مبلغ پایه:": "Base amount:", "کارمزد ۲٪:": "2% fee:", "مبلغ پرداختی/برداشتی:": "Total amount:",
    "واحد پول حساب:": "Account currency:", "ارز دیجیتال:": "Crypto:", "آدرس مقصد:": "Destination address:",
    "تأیید شده": "Approved", "رد شده": "Rejected", "درخواست قدیمی": "Legacy request",
    "تأیید و اعمال در موجودی": "Approve and update balance", "رد درخواست": "Reject request",
    "علامت‌گذاری به‌عنوان خوانده‌شده": "Mark as read", "انتخاب ارز دیجیتال": "Choose cryptocurrency",
    "مبلغ واریز آزمایشی": "Demo deposit amount", "مبلغ واردشده": "Entered amount",
    "کارمزد واریز ۲٪ (اضافه می‌شود)": "2% deposit fee (added)", "مبلغ نهایی قابل پرداخت": "Total amount due",
    "کیف پول مقصد": "Destination wallet", "آدرس کیف پول": "Wallet address", "انتخاب شد": "Selected",
    "انتخاب": "Select", "ثبت درخواست واریز آزمایشی": "Submit demo deposit request",
    "درخواست ثبت شد": "Request submitted", "کپی آدرس": "Copy address", "کپی ممو": "Copy memo",
    "در حال دریافت قیمت‌ها…": "Loading prices…", "به‌روزرسانی نرخ": "Refresh rates",
    "ثبت درخواست برداشت آزمایشی": "Submit demo withdrawal request", "موجودی آزمایشی": "Demo balance",
    "ورود": "Sign in", "ثبت‌نام": "Create account", "ایمیل": "Email", "رمز عبور": "Password",
    "نام کاربری": "Username", "ورزش‌ها": "Sports", "فوتبال": "Football", "مسابقات": "Matches",
    "همه": "All", "زنده": "Live", "امروز": "Today", "فردا": "Tomorrow"
  },
  de: {
    "شناسه:": "ID:", "حساب کاربری من": "Mein Konto", "پروفایل و مدیریت حساب": "Profil und Kontoeinstellungen",
    "حساب کاربری": "Konto", "پروفایل من": "Mein Profil", "تنظیمات اعلان": "Benachrichtigungen",
    "برداشت اعتبار مجازی": "Demo-Guthaben auszahlen", "تاریخچه بازی ها": "Spielverlauf",
    "سابقه شرط های ورزشی": "Sportvorhersagen", "بونوس ها": "Boni", "تراکنش ها": "Transaktionen",
    "فعالیت من": "Meine Aktivität", "تغییر رمز عبور": "Passwort ändern", "صفحه اصلی": "Startseite",
    "خروج از حساب": "Abmelden", "اعتبار مجازی": "Demo-Guthaben", "بازگشت": "Zurück",
    "مرکز مدیریت": "Verwaltung", "به‌روزرسانی": "Aktualisieren", "منوی مدیریت": "Admin-Menü",
    "اعلان‌های مالی": "Wallet-Anfragen", "در انتظار بررسی": "Ausstehend", "درخواست‌های کاربران": "Benutzeranfragen",
    "درخواست واریز": "Einzahlungsanfrage", "درخواست برداشت": "Auszahlungsanfrage",
    "مبلغ پایه:": "Grundbetrag:", "کارمزد ۲٪:": "Gebühr 2 %:", "مبلغ پرداختی/برداشتی:": "Gesamtbetrag:",
    "واحد پول حساب:": "Kontowährung:", "ارز دیجیتال:": "Kryptowährung:", "آدرس مقصد:": "Zieladresse:",
    "تأیید شده": "Genehmigt", "رد شده": "Abgelehnt", "تأیید و اعمال در موجودی": "Genehmigen und Guthaben aktualisieren",
    "رد درخواست": "Anfrage ablehnen", "انتخاب ارز دیجیتال": "Kryptowährung wählen",
    "مبلغ واریز آزمایشی": "Demo-Einzahlungsbetrag", "مبلغ واردشده": "Eingegebener Betrag",
    "کارمزد واریز ۲٪ (اضافه می‌شود)": "Einzahlungsgebühr 2 % (wird addiert)",
    "مبلغ نهایی قابل پرداخت": "Zu zahlender Gesamtbetrag", "کیف پول مقصد": "Ziel-Wallet",
    "آدرس کیف پول": "Wallet-Adresse", "انتخاب شد": "Ausgewählt", "انتخاب": "Auswählen",
    "ثبت درخواست واریز آزمایشی": "Demo-Einzahlung beantragen", "ورود": "Anmelden",
    "ثبت‌نام": "Registrieren", "ایمیل": "E-Mail", "رمز عبور": "Passwort",
    "ورزش‌ها": "Sportarten", "فوتبال": "Fußball", "مسابقات": "Spiele", "همه": "Alle", "زنده": "Live",
    "امروز": "Heute", "فردا": "Morgen"
  },
  fr: {
    "شناسه:": "ID :", "حساب کاربری من": "Mon compte", "پروفایل و مدیریت حساب": "Profil et paramètres du compte",
    "حساب کاربری": "Compte", "پروفایل من": "Mon profil", "تنظیمات اعلان": "Notifications",
    "برداشت اعتبار مجازی": "Retirer le solde démo", "تاریخچه بازی ها": "Historique des jeux",
    "سابقه شرط های ورزشی": "Historique des pronostics", "بونوس ها": "Bonus", "تراکنش ها": "Transactions",
    "فعالیت من": "Mon activité", "تغییر رمز عبور": "Changer le mot de passe", "صفحه اصلی": "Accueil",
    "خروج از حساب": "Déconnexion", "اعتبار مجازی": "Solde démo", "بازگشت": "Retour",
    "مرکز مدیریت": "Administration", "به‌روزرسانی": "Actualiser", "منوی مدیریت": "Menu admin",
    "اعلان‌های مالی": "Demandes de portefeuille", "در انتظار بررسی": "En attente", "درخواست‌های کاربران": "Demandes des utilisateurs",
    "درخواست واریز": "Demande de dépôt", "درخواست برداشت": "Demande de retrait",
    "مبلغ پایه:": "Montant de base :", "کارمزد ۲٪:": "Frais de 2 % :", "مبلغ پرداختی/برداشتی:": "Montant total :",
    "واحد پول حساب:": "Devise du compte :", "ارز دیجیتال:": "Crypto :", "آدرس مقصد:": "Adresse de destination :",
    "تأیید شده": "Approuvée", "رد شده": "Refusée", "تأیید و اعمال در موجودی": "Approuver et mettre à jour le solde",
    "رد درخواست": "Refuser la demande", "انتخاب ارز دیجیتال": "Choisir une cryptomonnaie",
    "مبلغ واریز آزمایشی": "Montant du dépôt démo", "مبلغ واردشده": "Montant saisi",
    "کارمزد واریز ۲٪ (اضافه می‌شود)": "Frais de dépôt 2 % (ajoutés)",
    "مبلغ نهایی قابل پرداخت": "Total à payer", "کیف پول مقصد": "Portefeuille de destination",
    "آدرس کیف پول": "Adresse du portefeuille", "انتخاب شد": "Sélectionné", "انتخاب": "Choisir",
    "ثبت درخواست واریز آزمایشی": "Envoyer la demande de dépôt démo", "ورود": "Connexion",
    "ثبت‌نام": "Créer un compte", "ایمیل": "E-mail", "رمز عبور": "Mot de passe",
    "ورزش‌ها": "Sports", "فوتبال": "Football", "مسابقات": "Matchs", "همه": "Tous", "زنده": "En direct",
    "امروز": "Aujourd’hui", "فردا": "Demain"
  },
  es: {
    "شناسه:": "ID:", "حساب کاربری من": "Mi cuenta", "پروفایل و مدیریت حساب": "Perfil y configuración de cuenta",
    "حساب کاربری": "Cuenta", "پروفایل من": "Mi perfil", "تنظیمات اعلان": "Notificaciones",
    "برداشت اعتبار مجازی": "Retirar saldo demo", "تاریخچه بازی ها": "Historial de juegos",
    "سابقه شرط های ورزشی": "Historial de pronósticos", "بونوس ها": "Bonificaciones", "تراکنش ها": "Transacciones",
    "فعالیت من": "Mi actividad", "تغییر رمز عبور": "Cambiar contraseña", "صفحه اصلی": "Inicio",
    "خروج از حساب": "Cerrar sesión", "اعتبار مجازی": "Saldo demo", "بازگشت": "Volver",
    "مرکز مدیریت": "Administración", "به‌روزرسانی": "Actualizar", "منوی مدیریت": "Menú de administración",
    "اعلان‌های مالی": "Solicitudes de saldo", "در انتظار بررسی": "Pendiente", "درخواست‌های کاربران": "Solicitudes de usuarios",
    "درخواست واریز": "Solicitud de depósito", "درخواست برداشت": "Solicitud de retiro",
    "مبلغ پایه:": "Importe base:", "کارمزد ۲٪:": "Comisión del 2 %:", "مبلغ پرداختی/برداشتی:": "Importe total:",
    "واحد پول حساب:": "Moneda de la cuenta:", "ارز دیجیتال:": "Criptomoneda:", "آدرس مقصد:": "Dirección de destino:",
    "تأیید شده": "Aprobada", "رد شده": "Rechazada", "تأیید و اعمال در موجودی": "Aprobar y actualizar saldo",
    "رد درخواست": "Rechazar solicitud", "انتخاب ارز دیجیتال": "Elegir criptomoneda",
    "مبلغ واریز آزمایشی": "Importe de depósito demo", "مبلغ واردشده": "Importe introducido",
    "کارمزد واریز ۲٪ (اضافه می‌شود)": "Comisión de depósito del 2 % (se añade)",
    "مبلغ نهایی قابل پرداخت": "Total a pagar", "کیف پول مقصد": "Billetera de destino",
    "آدرس کیف پول": "Dirección de billetera", "انتخاب شد": "Seleccionado", "انتخاب": "Elegir",
    "ثبت درخواست واریز آزمایشی": "Enviar solicitud de depósito demo", "ورود": "Iniciar sesión",
    "ثبت‌نام": "Crear cuenta", "ایمیل": "Correo electrónico", "رمز عبور": "Contraseña",
    "ورزش‌ها": "Deportes", "فوتبال": "Fútbol", "مسابقات": "Partidos", "همه": "Todos", "زنده": "En directo",
    "امروز": "Hoy", "فردا": "Mañana"
  },
  tr: {
    "شناسه:": "Üye No:", "حساب کاربری من": "Hesabım", "پروفایل و مدیریت حساب": "Profil ve hesap ayarları",
    "حساب کاربری": "Hesap", "پروفایل من": "Profilim", "تنظیمات اعلان": "Bildirim ayarları",
    "برداشت اعتبار مجازی": "Demo bakiyeyi çek", "تاریخچه بازی ها": "Oyun geçmişi",
    "سابقه شرط های ورزشی": "Spor tahmin geçmişi", "بونوس ها": "Bonuslar", "تراکنش ها": "İşlemler",
    "فعالیت من": "Etkinliğim", "تغییر رمز عبور": "Şifreyi değiştir", "صفحه اصلی": "Ana sayfa",
    "خروج از حساب": "Çıkış yap", "اعتبار مجازی": "Demo bakiye", "بازگشت": "Geri",
    "مرکز مدیریت": "Yönetim", "به‌روزرسانی": "Yenile", "منوی مدیریت": "Yönetim menüsü",
    "اعلان‌های مالی": "Cüzdan talepleri", "در انتظار بررسی": "Beklemede", "درخواست‌های کاربران": "Kullanıcı talepleri",
    "درخواست واریز": "Yatırma talebi", "درخواست برداشت": "Çekme talebi",
    "مبلغ پایه:": "Ana tutar:", "کارمزد ۲٪:": "%2 ücret:", "مبلغ پرداختی/برداشتی:": "Toplam tutar:",
    "واحد پول حساب:": "Hesap para birimi:", "ارز دیجیتال:": "Kripto:", "آدرس مقصد:": "Hedef adres:",
    "تأیید شده": "Onaylandı", "رد شده": "Reddedildi", "تأیید و اعمال در موجودی": "Onayla ve bakiyeyi güncelle",
    "رد درخواست": "Talebi reddet", "انتخاب ارز دیجیتال": "Kripto para seç",
    "مبلغ واریز آزمایشی": "Demo yatırma tutarı", "مبلغ واردشده": "Girilen tutar",
    "کارمزد واریز ۲٪ (اضافه می‌شود)": "%2 yatırma ücreti (eklenir)",
    "مبلغ نهایی قابل پرداخت": "Ödenecek toplam", "کیف پول مقصد": "Hedef cüzdan",
    "آدرس کیف پول": "Cüzdan adresi", "انتخاب شد": "Seçildi", "انتخاب": "Seç",
    "ثبت درخواست واریز آزمایشی": "Demo yatırma talebi gönder", "ورود": "Giriş yap",
    "ثبت‌نام": "Kayıt ol", "ایمیل": "E-posta", "رمز عبور": "Şifre",
    "ورزش‌ها": "Sporlar", "فوتبال": "Futbol", "مسابقات": "Maçlar", "همه": "Tümü", "زنده": "Canlı",
    "امروز": "Bugün", "فردا": "Yarın"
  },
  ar: {
    "شناسه:": "المعرّف:", "حساب کاربری من": "حسابي", "پروفایل و مدیریت حساب": "الملف الشخصي وإعدادات الحساب",
    "حساب کاربری": "الحساب", "پروفایل من": "ملفي الشخصي", "تنظیمات اعلان": "إعدادات الإشعارات",
    "برداشت اعتبار مجازی": "سحب الرصيد التجريبي", "تاریخچه بازی ها": "سجل الألعاب",
    "سابقه شرط های ورزشی": "سجل التوقعات الرياضية", "بونوس ها": "المكافآت", "تراکنش ها": "المعاملات",
    "فعالیت من": "نشاطي", "تغییر رمز عبور": "تغيير كلمة المرور", "صفحه اصلی": "الرئيسية",
    "خروج از حساب": "تسجيل الخروج", "اعتبار مجازی": "الرصيد التجريبي", "بازگشت": "رجوع",
    "مرکز مدیریت": "الإدارة", "به‌روزرسانی": "تحديث", "منوی مدیریت": "قائمة الإدارة",
    "اعلان‌های مالی": "طلبات المحفظة", "در انتظار بررسی": "قيد المراجعة", "درخواست‌های کاربران": "طلبات المستخدمين",
    "درخواست واریز": "طلب إيداع", "درخواست برداشت": "طلب سحب",
    "مبلغ پایه:": "المبلغ الأساسي:", "کارمزد ۲٪:": "رسوم ٢٪:", "مبلغ پرداختی/برداشتی:": "المبلغ الإجمالي:",
    "واحد پول حساب:": "عملة الحساب:", "ارز دیجیتال:": "العملة الرقمية:", "آدرس مقصد:": "عنوان الوجهة:",
    "تأیید شده": "تمت الموافقة", "رد شده": "مرفوض", "تأیید و اعمال در موجودی": "الموافقة وتحديث الرصيد",
    "رد درخواست": "رفض الطلب", "انتخاب ارز دیجیتال": "اختر عملة رقمية",
    "مبلغ واریز آزمایشی": "مبلغ الإيداع التجريبي", "مبلغ واردشده": "المبلغ المُدخل",
    "کارمزد واریز ۲٪ (اضافه می‌شود)": "رسوم إيداع ٢٪ (تُضاف)",
    "مبلغ نهایی قابل پرداخت": "الإجمالي المستحق", "کیف پول مقصد": "المحفظة المستهدفة",
    "آدرس کیف پول": "عنوان المحفظة", "انتخاب شد": "تم الاختيار", "انتخاب": "اختر",
    "ثبت درخواست واریز آزمایشی": "إرسال طلب الإيداع التجريبي", "ورود": "تسجيل الدخول",
    "ثبت‌نام": "إنشاء حساب", "ایمیل": "البريد الإلكتروني", "رمز عبور": "كلمة المرور",
    "ورزش‌ها": "الرياضات", "فوتبال": "كرة القدم", "مسابقات": "المباريات", "همه": "الكل", "زنده": "مباشر",
    "امروز": "اليوم", "فردا": "غدًا"
  }
};

const clean = (value) => value?.replace(/\s+/g, " ").trim();
export const LanguageProvider = ({ children }) => {
  const [language, setLanguageState] = useState(() => {
    try { return localStorage.getItem("derbybet-language") || "fa"; } catch { return "fa"; }
  });
  const setLanguage = (next) => {
    setLanguageState(next);
    try { localStorage.setItem("derbybet-language", next); } catch {}
  };
  const t = (value) => dictionaries[language]?.[clean(value)] || value;
  useEffect(() => {
    const meta = LANGUAGES.find((item) => item.code === language) || LANGUAGES[0];
    document.documentElement.lang = language;
    document.documentElement.dir = meta.dir;
    document.body.dataset.language = language;
    const translateTree = (root) => {
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      const nodes = [];
      while (walker.nextNode()) nodes.push(walker.currentNode);
      nodes.forEach((node) => {
        if (!node.__dbOriginal) node.__dbOriginal = node.nodeValue;
        const original = clean(node.__dbOriginal);
        node.nodeValue = node.__dbOriginal;
        if (dictionaries[language]?.[original]) node.nodeValue = node.__dbOriginal.replace(original, dictionaries[language][original]);
      });
      root.querySelectorAll?.("input[placeholder],textarea[placeholder],button[aria-label],a[aria-label],[title]").forEach((el) => {
        ["placeholder", "aria-label", "title"].forEach((attr) => {
          if (!el.hasAttribute(attr)) return;
          const key = "data-db-original-" + attr;
          if (!el.hasAttribute(key)) el.setAttribute(key, el.getAttribute(attr));
          const original = el.getAttribute(key);
          el.setAttribute(attr, dictionaries[language]?.[clean(original)] || (language === "fa" ? original : original));
        });
      });
    };
    translateTree(document.body);
    const observer = new MutationObserver((records) => records.forEach((record) => {
      record.addedNodes.forEach((node) => { if (node.nodeType === 1) translateTree(node); else if (node.nodeType === 3 && node.parentElement) translateTree(node.parentElement); });
    }));
    observer.observe(document.body, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, [language]);
  const value = useMemo(() => ({ language, setLanguage, t }), [language]);
  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
};
export const useLanguage = () => useContext(LanguageContext);
