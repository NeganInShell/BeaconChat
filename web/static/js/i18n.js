// Simple i18n (fa/en). Offline, stored in localStorage.

const KEY = "beacon_lang";

const DICT = {
  fa: {
    app_title: "BEACON CHAT",
    login_subtitle: "چت ریل‌تایم لوکال و خفن",
    login_tab: "ورود",
    register_tab: "ثبت‌نام",
    display_name: "نام نمایش",
    username: "نام کاربری",
    password: "رمز عبور (حداقل ۸ حرف)",
    login_btn: "ورود ⚡",
    register_btn: "ثبت‌نام ⚡",
    login_hint: "با دوستات توی شبکه محلی چت کن — بدون اینترنت",
    chats: "چت‌ها",
    contacts: "مخاطبین",
    settings: "تنظیمات",
    beacon: "Beacon",
    search: "جستجو...",
    search_messages: "جستجو در پیام‌ها...",
    conversations: "گفتگوها",
    all_contacts: "همه مخاطبین",
    online: "آنلاین",
    settings_title: "تنظیمات",
    edit_profile: "ویرایش پروفایل",
    appearance: "ظاهر و تم",
    quick_theme: "تغییر سریع تم",
    blocked_users: "کاربران مسدودشده",
    change_password: "تغییر رمز عبور",
    logout_all: "خروج از همه دستگاه‌ها",
    logout: "خروج",
    no_blocked: "کاربر مسدودشده‌ای ندارید.",
    language: "زبان",
    language_fa: "فارسی",
    language_en: "English",
    pwa_status: "وضعیت نصب برنامه (PWA)",
    pwa_install: "نصب برنامه",
    pwa_installed: "برنامه نصب شده است.",
    pwa_ready: "آماده نصب است (اگر مرورگر پشتیبانی کند).",
    pwa_insecure: "برای نصب PWA روی شبکه محلی باید با HTTPS/localhost باز شود (حالت امن).",
    pwa_unavailable: "این مرورگر نصب PWA را پشتیبانی نمی‌کند یا شرایط فعال نیست.",
    back: "بازگشت",
    message: "پیام...",
    send: "ارسال",
    search_btn: "جستجو",
    close: "بستن",
    cancel: "انصراف",
    forward: "فوروارد پیام",
    forward_btn: "فوروارد",
    poll_new: "نظرسنجی جدید",
    poll_question: "سوال نظرسنجی...",
    poll_add_option: "＋ گزینه اضافه کن",
    poll_publish: "انتشار",
    sticker: "استیکر",
    create_group: "ساخت گروه",
    group_name: "اسم گروه",
    group_create: "ساخت گروه",
    channel: "کانال",
    channel_new: "ساخت کانال جدید",
    channel_name: "اسم کانال",
    channel_desc: "توضیح کوتاه (اختیاری)",
    create: "ساخت",
    channel_join: "عضویت در کانال با لینک دعوت",
    channel_join_btn: "عضویت",
    direct_chat: "گفتگوی خصوصی",
    dm_start: "شروع گفتگو",
    members: "اعضای گروه",
    edit_profile_title: "ویرایش پروفایل",
    save: "ذخیره",
    switch_profile: "سوئیچ",
    delete: "حذف",
    change_password_title: "تغییر رمز عبور",
    current_password: "رمز فعلی",
    new_password: "رمز جدید (حداقل ۸ حرف)",
    saved_messages: "پیام‌های ذخیره‌شده",
    story: "استوری",
    loading: "در حال بارگذاری...",
    offline: "آفلاین",
    you: "شما",
    no_contacts: "مخاطبی پیدا نشد.",
  },
  en: {
    app_title: "BEACON CHAT",
    login_subtitle: "Realtime local chat, fast and clean",
    login_tab: "Login",
    register_tab: "Sign up",
    display_name: "Display name",
    username: "Username",
    password: "Password (min 8 chars)",
    login_btn: "Login ⚡",
    register_btn: "Sign up ⚡",
    login_hint: "Chat with friends on your local network — no internet needed",
    chats: "Chats",
    contacts: "Contacts",
    settings: "Settings",
    beacon: "Beacon",
    search: "Search...",
    search_messages: "Search messages...",
    conversations: "Chats",
    all_contacts: "All contacts",
    online: "online",
    settings_title: "Settings",
    edit_profile: "Edit profile",
    appearance: "Appearance & theme",
    quick_theme: "Quick theme toggle",
    blocked_users: "Blocked users",
    change_password: "Change password",
    logout_all: "Log out from all devices",
    logout: "Log out",
    no_blocked: "No blocked users.",
    language: "Language",
    language_fa: "فارسی",
    language_en: "English",
    pwa_status: "App install (PWA) status",
    pwa_install: "Install app",
    pwa_installed: "App is installed.",
    pwa_ready: "Ready to install (if browser supports it).",
    pwa_insecure: "To install PWA on LAN, open via HTTPS/localhost (secure context).",
    pwa_unavailable: "This browser doesn't support PWA install or conditions aren't met.",
    back: "Back",
    message: "Message...",
    send: "Send",
    search_btn: "Search",
    close: "Close",
    cancel: "Cancel",
    forward: "Forward message",
    forward_btn: "Forward",
    poll_new: "New poll",
    poll_question: "Poll question...",
    poll_add_option: "+ Add option",
    poll_publish: "Publish",
    sticker: "Sticker",
    create_group: "Create group",
    group_name: "Group name",
    group_create: "Create group",
    channel: "Channel",
    channel_new: "Create new channel",
    channel_name: "Channel name",
    channel_desc: "Short description (optional)",
    create: "Create",
    channel_join: "Join channel with invite link",
    channel_join_btn: "Join",
    direct_chat: "Direct chat",
    dm_start: "Start chat",
    members: "Group members",
    edit_profile_title: "Edit profile",
    save: "Save",
    switch_profile: "Switch",
    delete: "Delete",
    change_password_title: "Change password",
    current_password: "Current password",
    new_password: "New password (min 8 chars)",
    saved_messages: "Saved messages",
    story: "Story",
    loading: "Loading...",
    offline: "Offline",
    you: "You",
    no_contacts: "No contacts found.",
  },
};

export function getLang() {
  try { const v = localStorage.getItem(KEY); if (v === "en" || v === "fa") return v; } catch {}
  return "fa";
}

export function t(key) {
  const lang = getLang();
  return (DICT[lang] && DICT[lang][key]) || (DICT.fa && DICT.fa[key]) || key;
}

export function applyI18n(lang = getLang()) {
  const d = DICT[lang] || DICT.fa;
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === "en" ? "ltr" : "rtl";
  document.querySelectorAll("[data-i18n]").forEach((el) => {
    const k = el.getAttribute("data-i18n");
    if (d[k] != null) el.textContent = d[k];
  });
  document.querySelectorAll("[data-i18n-placeholder]").forEach((el) => {
    const k = el.getAttribute("data-i18n-placeholder");
    if (d[k] != null) el.setAttribute("placeholder", d[k]);
  });
  document.querySelectorAll("[data-i18n-title]").forEach((el) => {
    const k = el.getAttribute("data-i18n-title");
    if (d[k] != null) el.setAttribute("title", d[k]);
  });
}

export function setLang(lang) {
  const next = lang === "en" ? "en" : "fa";
  try { localStorage.setItem(KEY, next); } catch {}
  applyI18n(next);
  window.dispatchEvent(new CustomEvent("beacon:lang", { detail: { lang: next } }));
  return next;
}

export function initI18n() {
  applyI18n(getLang());
}
