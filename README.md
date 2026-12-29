# 💬 Beacon Chat

<div align="center">

![Version](https://img.shields.io/badge/version-2.0.0-blue)
![Python](https://img.shields.io/badge/Python-3.8+-green)
![License](https://img.shields.io/badge/license-MIT-orange)
![Platform](https://img.shields.io/badge/platform-Web%20%2F%20LAN-black)

**چت ریل‌تایم لوکال، خفن و پایدار • بدون اینترنت • اوپن‌سورس**

</div>

---

## 📖 معرفی

**Beacon Chat** یه سیستم چت ریل‌تایم، سریع و کاملاً **آفلاین** برای شبکه‌های داخلی (LAN) هست — با یه فرانت‌اند وب مدرن، نئون و گلسمورفیسم.  
بدون نیاز به اینترنت، بدون سرور ابری، بدون ثبت‌نام — فقط سرور رو روی یه دستگاه اجرا کن و بقیه از مرورگر وصل بشن!

همه‌چیز (پیام‌ها + پروفایل‌ها) توی **پایگاه‌داده SQLite** ذخیره میشه، پس بعد از خروج یا حتی ری‌استارت سرور، چت‌های قبلی و پروفایلت دقیقاً همون‌طوری که بودن نمایش داده میشن.

### ✨ ویژگی‌ها

- 🌐 **فرانت‌اند وب** — تم نئون/گلسمورفیسم، ریسپانسیو (موبایل + دسکتاپ)
- ⚡ **ریل‌تایم واقعی** — پیام‌ها آنی می‌رسن (WebSocket)
- 💬 **چت خصوصی (DM)** بین هر دو نفر — کاملاً خصوصی
- 👥 **گروه‌سازی** — ساخت گروه، اضافه/حذف عضو، خروج
- 🖼️ **ارسال عکس / ویدیو / صوت / فایل** (آپلود تا ۶۰ مگابایت)
- 🧑 **پروفایل** — آواتار ایموجی، رنگ دلخواه، بیوگرافی
- ✏️ **ویرایش و حذف پیام** (فقط خودت؛ توی گروه ادمین هم می‌تونه حذف کنه)
- 👥 **لیست آنلاین** با آواتار و تعداد زنده
- ⌨️ **نشانگر تایپ کردن** (`X در حال تایپ...`)
- 🔔 **اعلان مرورگر + صدای اعلان** (با دکمه 🔔 خاموش/روشن)
- 💾 **پایداری کامل (SQLite)** — پیام‌ها و پروفایل‌ها ذخیره میشن
- 🔁 **ری‌کانکت خودکار** وقتی اتصال قطع شه
- 🔒 **کاملاً لوکال** — هیچ داده‌ای از شبکه خارج نمیشه

---

## 🚀 نصب و اجرا (سریع)

```bash
git clone https://github.com/NeganInShell/BeaconChat.git
cd BeaconChat/web
./install.sh
```

بعد توی مرورگر باز کن:

```
http://127.0.0.1:8080      # روی همین دستگاه
http://IP-LAN:8080         # برای بقیه توی شبکه (IP توی خروجی سرور چاپ میشه)
```

> دو پورت استفاده میشه: **۸۰۸۰** صفحه + آپلود (HTTP) و **۸۷۶۵** ریل‌تایم (WebSocket).
> اجرای دستی: `pip install -r requirements.txt && python3 -m beacon.app_main`

---

## 🌐 معماری و پروتکل

```
┌──────────────────────────────────────────────┐
│              شبکه محلی (LAN / WiFi)            │
│                                                │
│   💻 سرور Beacon Chat (web/beacon/)            │
│      ├─ Flask  :8080  (صفحه + آپلود فایل)      │
│      └─ WebSocket :8765 (ریل‌تایم)             │
│                                                │
│   📱 💻 📱  کلاینت‌ها (مرورگر) ── WebSocket ──┘ │
└──────────────────────────────────────────────┘
```

پروتکل روی WebSocket بصورت JSON هست:

- **کلاینت → سرور:** `history` / `message` / `edit` / `delete` / `react` / `read` / `typing` / `search` / `save` / `unsave` / `dm-open` / `group-create` / `group-add` / `group-remove` / `group-leave` / `chat-flags` / `profile-update` / `block` / `unblock`
- **سرور → کلاینت:** `welcome` / `chat_list` / `history` / `message` / `edited` / `deleted` / `reaction` / `read` / `typing` / `search` / `saved` / `users` / `user_joined` / `user_left` / `profile` / `blocked` / `system` / `error`

پایگاه‌داده (`chat.db`، SQLite) شامل این جداول هست:

| جدول | کاربرد |
|------|--------|
| `users` | نام کاربری، نام نمایش، رمز هش‌شده، آواتار، رنگ، بیوگرافی |
| `sessions` | نشست‌های فعلی (token هش‌شده) |
| `chats` | چت‌ها (DM / گروه / global) + وضعیت پین و بی‌صدا |
| `chat_members` | اعضای هر چت + نقش + آخرین خواندن |
| `messages` | پیام‌ها (شناسه، چت، فرستنده، متن، مدیا، ویرایش/حذف، واکنش، ریپلای) |
| `deleted_for_user` | پیام‌هایی که برای هر کاربر حذف‌شده‌اند |
| `reactions` | واکنش‌ها روی پیام‌ها |
| `attachments` | فایل‌های آپلود شده (مدیا) |
| `blocks` | بلو‌ها (بین دو کاربر) |
| `settings` | تنظیمات وضعیت کاربر در چت‌ها |
| `saved` | پیام‌های ذخیره‌شده توسط کاربر |

---

## 📁 ساختار پروژه

```
BeaconChat/
├── web/
│   ├── beacon/              # بک‌اند اصلی (پکیج)
│   │   ├── app_main.py      # راه‌اندازی: HTTP + WebSocket
│   │   ├── config.py        # تنظیمات ثابت
│   │   ├── database.py      # (قدیمی، منسوخ)
│   │   ├── delivery.py      # ارسال پیام به کاربران
│   │   ├── http_api.py      # Flask: صفحات، آپلود، API احراز هویت
│   │   ├── realtime.py      # سرور WebSocket + هندلر‌های inbound
│   │   ├── security.py      # Rate-limit و هش کردن
│   │   ├── state.py         # وضعیت سرور (اتصالات آنلاین)
│   │   ├── db/              # لایه پایگاه‌داده (users، chats، messages، core)
│   │   └── ws_handlers/     # هندلر‌های WS (chats، messages، profiles، dispatcher)
│   ├── server_ws.py         # launcher سازگار با نسخه‌های قدیمی
│   ├── requirements.txt     # پیش‌نیازها
│   ├── install.sh           # اینستالر خودکار
│   ├── uploads/             # فایل‌های آپلود شده (خودکار ساخته میشه)
│   ├── chat.db              # پایگاه‌داده (خودکار ساخته میشه)
│   └── static/
│       ├── index.html       # ساختار صفحه
│       ├── css/             # base / layout / chat / overlays
│       ├── js/              # ماژول‌های فرانت‌اند (ES modules)
│       ├── app.js           # (قدیمی، دست‌نخورده)
│       └── styles.css       # (قدیمی، دست‌نخورده)
├── README.md
└── .gitignore
```

---

## 🛠️ تکنولوژی‌ها

| تکنولوژی | کاربرد |
|----------|--------|
| **Python** | زبان اصلی |
| **WebSocket** | ارتباط ریل‌تایم |
| **Flask** | سرو صفحه و آپلود فایل (HTTP) |
| **SQLite** | پایگاه‌داده پایدار (پیام‌ها + پروفایل‌ها) |
| **HTML/CSS/JS** | فرانت‌اند وب (بدون فریم‌ورک) |

---

## 📜 لایسنس

MIT © [NeganInShell](https://github.com/NeganInShell)

---

<div align="center">

**ساخته شده با ❤️ و پایتون خالص توسط [NeganInShell](https://github.com/NeganInShell)**

[GitHub](https://github.com/NeganInShell/BeaconChat) • [Issues](https://github.com/NeganInShell/BeaconChat/issues)

</div>
