# Telegram UI Benchmark Reference (Practical)

هدف: مرجع عملی برای بازطراحی UI در BeaconChat (آفلاین). این فایل چک‌لیست مشخص و قابل‌مقایسه می‌دهد؛ نه کپی پیکسل‌به‌پیکسل.

## 1) منابع تصویری واقعی (دانلودشده، نه ساختگی)
فایل‌های واقعی دانلودشده از Wikimedia Commons (تصاویر واقعی تلگرام):

- `telegram-android-v3.3-english.png` (1080x1920, PNG) — اسکرین‌شات موبایل Telegram Android v3.3 (English). منبع: Wikimedia Commons (`File:Telegram Android screenshot (v 3.3, English).png`).
- `telegram-android-v3.3-spanish.png` (1080x1920, PNG) — اسکرین‌شات موبایل Telegram Android v3.3 (Spanish). منبع: Wikimedia Commons (`File:Telegram Android screenshot (v 3.3, Spanish).png`).
- `telegram-secret-chat-en.png` (1440x2560, PNG) — اسکرین‌شات موبایل (صفحه/حالت Secret Chat، English). منبع: Wikimedia Commons (`File:Telegram secret chat - en.png`).
- `telegram-desktop-windows-screenshot.png` (857x643, PNG) — اسکرین‌شات Telegram Desktop (Windows). منبع: Wikimedia Commons (`File:Telegram Desktop Screenshot.PNG`).
- `telegram-desktop-ubuntu.png` (1600x900, PNG) — اسکرین‌شات Telegram Desktop روی Ubuntu. منبع: Wikimedia Commons (`File:Telegram Desktop en Ubuntu.png`).
- `telegram-android-chat-sample.svg` (SVG) — نمونه/نمای چت Android (Material-style) از Wikimedia Commons (`File:Telegram Android chat screenshot (Android L).svg`). این فایل وکتور مرجع است (نه عکس مستقیم از دیوایس)، اما فایل واقعی Commons است.

نکته صداقت: نسخه‌های موبایل موجود (v3.3) قدیمی‌اند؛ برای جزئیات «ترند فعلی» فقط از الگوهای پایدار استفاده شود (ناوبری پایین، FAB، ساختار لیست/چت/تنظیمات) و جزئیات نسخه‌محور حدس زده نشود.

## 2) الگوی موبایل (هدف اصلی بازطراحی)

### 2.1 ناوبری پایین (Bottom Nav)
- تب‌ها: `Chats` / `Contacts` / `Settings` (۳ تب اصلی، واضح و هم‌عرض).
- تب فعال با رنگ accent و آیکن/لیبل خوانا؛ تب‌های غیرفعال خنثی.
- نوار پایین ثابت (sticky) و همیشه در دسترس در صفحه اصلی لیست گفتگوها.
- آیکون‌ها ساده، line/filled سبک تلگرامی؛ لیبل کوتاه زیر آیکون.

### 2.2 هدر صفحه Chats
- عنوان بزرگ/خوانا (`Telegram`/نام اپ) سمت شروع (در RTL راست).
- اکشن‌های هدر مینیمال (مثلاً جستجو).
- بدون سایه سنگین؛ حس flat و تمیز.

### 2.3 نوار جستجو
- فیلد جستجوی pill/rounded در بالای لیست (یا قابل دسترس از هدر).
- placeholder کوتاه (`Search...`)، آیکن ذره‌بین.
- پس‌زمینه کمی متمایز از بک‌گراند اصلی.

### 2.4 ردیف Stories/Status (بالای لیست چت)
- ردیف افقی اسکرول‌شونده از آواتارهای دایره‌ای.
- آیتم اول «My Story/Your story» با affordance افزودن (+).
- حلقه وضعیت دور آواتار (accent/gradient سبک) برای استوری فعال.

### 2.5 لیست گفتگوها (Chat List)
- هر ردیف: آواتار دایره‌ای + نام (bold) + پیش‌نمایش آخرین پیام (یک خط، خاکستری) + زمان سمت انتها.
- badge unread شمارا (دایره/pill کوچک با accent) سمت انتها.
- آیتم `Saved Messages` قابل‌دسترس و ترجیحاً پین/بالا (آیکن بوکمارک/آبی).
- پین‌شده‌ها در بالای لیست؛ جداکننده ظریف.
- حالت خالی/کم‌محتوا هم نباید صفحه را مرده نشان دهد (empty state واضح).
- Divider بسیار ظریف یا فاصله‌گذاری whitespace (نه خطوط پررنگ).

### 2.6 FAB (دکمه اقدام اصلی)
- FAB دایره‌ای شناور سمت انتهای پایین (بالای bottom nav)، رنگ accent.
- آیکن مداد/پیام جدید.
- سایه ملایم، اندازه لمس مناسب (حداقل ~56px).

### 2.7 صفحه چت (Conversation)
- هدر چت: back + آواتار + نام + وضعیت/last seen + اکشن (call/search/menu) مینیمال.
- پس‌زمینه چت با تکسچر/گرادیان بسیار ملایم (نه نویزدار/سنگین).
- حباب پیام:
  - پیام خودی و طرف مقابل از دو جهت (دو تراز).
  - گوشه‌ها گرد؛ گوشه نزدیک «دم» کمی متفاوت.
  - رنگ متمایز برای outgoing (معمولاً tint accent/سبز-آبی ملایم در تم روشن) و incoming (سفید/خنثی).
  - زمان داخل حباب، کوچک و کم‌کنتراست.
  - وضعیت ارسال/خوانده (check/double-check) برای outgoing.
- تاریخ/Day separator به صورت pill کوچک وسط صفحه.
- Composer پایین:
  - فیلد متن pill/rounded بزرگ.
  - آیکن attach و emoji سمت‌ها.
  - دکمه send/mic دایره‌ای accent.

### 2.8 صفحه Settings (موبایل)
- بخش پروفایل بالا: آواتار بزرگ، نام، شماره/شناسه، وضعیت.
- گروه‌بندی آیتم‌ها در کارت/سکشن‌های جدا (Account, Chat Settings, Privacy, Notifications, Data and Storage, Appearance, ...).
- هر آیتم: آیکن رنگی کوچک + لیبل + chevron.
- فاصله‌گذاری généreous، پس‌زمینه کلی کمی خاکستری در تم روشن.

## 3) الگوی دسکتاپ
- دو ستون: sidebar لیست گفتگوها (عرض ثابت/محدود) + پنل چت.
- سرچ بالای sidebar.
- هدر پنل چت با اطلاعات مخاطب و اکشن‌ها.
- Composer چسبیده پایین پنل چت.
- فضای خالی/placeholder وقتی چتی انتخاب نشده (`Select a chat...`).

## 4) توکن‌های بصری (راهنما، نه مقدار سخت‌گیرانه)
- رنگ accent پیش‌فرض تلگرامی: آبی (`~#3390ec` محدوده)؛ قابل تغییر توسط تم.
- گوشه‌ها: radius زیاد برای حباب/اینپوت/کارت (8–18px بسته به جزء).
- تایپوگرافی: sans خوانا، سلسله‌مراتب واضح (نام bold، متا muted).
- آیکون‌ها outline ساده و هم‌وزن.
- سایه کم؛ جداسازی بیشتر با رنگ سطح/فاصله.
- حالت تاریک: سطوح تیره لایه‌ای، نه سیاه کاملاً مسطح برای همه اجزا.

## 5) رفتار/کیفیت (برای تطابق حس تلگرام)
- RTL کامل برای فارسی (لیست، حباب‌ها، چینش هدر/کامپوزر).
- حالت خالی، لودینگ، و خطا مشخص.
- هدف‌های لمسی >= 44px.
- بدون CDN/فونت خارجی (آفلاین/PWA).
- تغییر تم/تنظیمات باید زنده اعمال شود.

## 6) نگاشت سریع به BeaconChat (برای اجرا)
- اضافه/تثبیت bottom nav موبایل: Chats / Contacts / Settings.
- افزودن FAB «پیام جدید» در نمای موبایل.
- بازطراحی chat list: Saved Messages بالا، badge unread، meta زمان، preview یک‌خطی.
- اضافه کردن ردیف stories (حتی اگر داده واقعی ندارد، UI slot خالی/placeholder).
- هماهنگ‌سازی composer و bubble styles با الگوی بالا.
- تنظیمات به صورت سکشن‌بندی‌شده و تم‌محور.

## 7) فایل‌های محلی مرتبط
- اسکرین‌شات‌های baseline BeaconChat (اگر موجود): `beacon-login-dark.png`, `beacon-login-light.png` (این‌ها مرجع BeaconChat هستند، نه تلگرام).
