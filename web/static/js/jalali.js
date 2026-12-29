// Vendored Persian (Jalali) calendar — pure JS, offline, no dependencies.
// Gregorian ↔ Jalali conversion and Persian date formatting.

export const JALALI_MONTHS = [
  "فروردین", "اردیبهشت", "خرداد", "تیر", "مرداد", "شهریور",
  "مهر", "آبان", "آذر", "دی", "بهمن", "اسفند",
];

const PERSIAN_DIGITS = "۰۱۲۳۴۵۶۷۸۹";
export const toPersianNum = (n) => String(n).replace(/\d/g, (d) => PERSIAN_DIGITS[d]);

// Jalali leap year rule (valid for years >= 1): ((y * 106 + 108) % 33) < 7
export function isJalaliLeap(y) {
  return ((y * 106 + 108) % 33) < 7;
}

export function daysInMonth(y, m) {
  if (m <= 6) return 31;
  if (m <= 11) return 30;
  return isJalaliLeap(y) ? 30 : 29;
}

export function daysInJalaliYear(y) {
  return isJalaliLeap(y) ? 366 : 365;
}

// Days from Jalali 1/1/1 to a Jalali date (1-based)
function jalaliDaysToJDN(jy, jm, jd) {
  let days = 0;
  for (let y = 1; y < jy; y++) days += daysInJalaliYear(y);
  for (let m = 1; m < jm; m++) days += daysInMonth(jy, m);
  days += jd - 1;
  return days;
}

// Julian Day Number of a Gregorian date (standard formula, 1-based months)
export function gregorianToJDN(gy, gm, gd) {
  const a = Math.floor((14 - gm) / 12);
  const y = gy + 4800 - a;
  const m = gm + 12 * a - 3;
  return gd + Math.floor((153 * m + 2) / 5) + 365 * y + Math.floor(y / 4) - Math.floor(y / 100) + Math.floor(y / 400) - 32045;
}

// Jalali epoch anchor: derive from the canonical fact Jalali 1404-01-01 = Gregorian 2025-03-21
// (days from Jalali 1/1/1 to 1404-01-01 = 512392 per the leap-year rule)
const JALALI_EPOCH_JDN = gregorianToJDN(2025, 3, 21) - 512392;

// JDN → Gregorian (via known anchor 2440588 = 1970-01-01)
function jdnToGregorian(jdn) {
  const ms = (jdn - 2440588) * 86400000;
  const d = new Date(Date.UTC(1970, 0, 1) + ms);
  return { y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate() };
}

// Gregorian → Jalali
export function gregorianToJalali(gy, gm, gd) {
  const jdn = gregorianToJDN(gy, gm, gd);
  let days = jdn - JALALI_EPOCH_JDN;
  let jy = 1;
  while (days >= daysInJalaliYear(jy)) { days -= daysInJalaliYear(jy); jy++; }
  let jm = 1;
  while (days >= daysInMonth(jy, jm)) { days -= daysInMonth(jy, jm); jm++; }
  return { y: jy, m: jm, d: days + 1 };
}

// Jalali → Gregorian
export function jalaliToGregorian(jy, jm, jd) {
  const jdn = JALALI_EPOCH_JDN + jalaliDaysToJDN(jy, jm, jd);
  return jdnToGregorian(jdn);
}

// Format helpers
export function formatPersianDate(epoch, { withTime = true } = {}) {
  if (!epoch) return "";
  const date = new Date(epoch * 1000);
  const j = gregorianToJalali(date.getFullYear(), date.getMonth() + 1, date.getDate());
  let s = `${toPersianNum(j.d)} ${JALALI_MONTHS[j.m - 1]} ${toPersianNum(j.y)}`;
  if (withTime) {
    s += " — " + date.toLocaleTimeString("fa-IR", { hour: "2-digit", minute: "2-digit" });
  }
  return s;
}

export function formatPersianTime(epoch) {
  if (!epoch) return "";
  return new Date(epoch * 1000).toLocaleTimeString("fa-IR", { hour: "2-digit", minute: "2-digit" });
}

export function formatPersianFull(epoch) {
  if (!epoch) return "";
  const date = new Date(epoch * 1000);
  const j = gregorianToJalali(date.getFullYear(), date.getMonth() + 1, date.getDate());
  const weekday = date.toLocaleDateString("fa-IR", { weekday: "long" });
  return `${toPersianNum(j.d)} ${JALALI_MONTHS[j.m - 1]} ${toPersianNum(j.y)} (${weekday})`;
}
