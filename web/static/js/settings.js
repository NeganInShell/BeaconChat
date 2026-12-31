// Appearance/settings: themes, font, density. Offline, persisted in localStorage.

const KEY = "beacon_settings_v1";

export const THEME_PRESETS = {
  night: { label: "شب", scheme: "dark", vars: {"--bg":"#0e1621","--sidebar-bg":"#17212b","--surface":"#1c2837","--hover":"rgba(255,255,255,0.06)","--hover-strong":"rgba(255,255,255,0.10)","--stroke":"rgba(255,255,255,0.08)","--text":"#e9e9e9","--muted":"#7d8a97","--accent":"#3390ec","--accent-strong":"#2b7de0","--accent-soft":"rgba(51,144,236,0.18)","--own-bubble":"#2b5278","--own-bubble-border":"rgba(82,136,193,0.45)","--other-bubble":"#182533","--other-bubble-border":"rgba(255,255,255,0.05)","--shadow":"0 6px 22px rgba(0,0,0,0.30)"} },
  day: { label: "روز", scheme: "light", vars: {"--bg":"#ffffff","--sidebar-bg":"#f1f3f5","--surface":"#eef1f4","--hover":"rgba(0,0,0,0.045)","--hover-strong":"rgba(0,0,0,0.08)","--stroke":"rgba(0,0,0,0.08)","--text":"#1c1c1e","--muted":"#707c84","--accent":"#3390ec","--accent-strong":"#2b7de0","--accent-soft":"rgba(51,144,236,0.14)","--own-bubble":"#d9ecfd","--own-bubble-border":"rgba(51,144,236,0.30)","--other-bubble":"#ffffff","--other-bubble-border":"rgba(0,0,0,0.06)","--shadow":"0 6px 20px rgba(0,0,0,0.12)"} },
  "night-blue": { label: "آبی شب", scheme: "dark", vars: {"--bg":"#0f1a2b","--sidebar-bg":"#18233a","--surface":"#1f2f4a","--hover":"rgba(255,255,255,0.06)","--hover-strong":"rgba(255,255,255,0.10)","--stroke":"rgba(255,255,255,0.09)","--text":"#e6edf7","--muted":"#8ea2bf","--accent":"#5ea1ff","--accent-strong":"#4a8fe8","--accent-soft":"rgba(94,161,255,0.18)","--own-bubble":"#2f4f7a","--own-bubble-border":"rgba(120,170,235,0.40)","--other-bubble":"#1a2a42","--other-bubble-border":"rgba(255,255,255,0.06)","--shadow":"0 6px 22px rgba(0,0,0,0.32)"} },
  amoled: { label: "AMOLED", scheme: "dark", vars: {"--bg":"#000000","--sidebar-bg":"#0b0b0b","--surface":"#141414","--hover":"rgba(255,255,255,0.07)","--hover-strong":"rgba(255,255,255,0.12)","--stroke":"rgba(255,255,255,0.10)","--text":"#f0f0f0","--muted":"#8a8a8a","--accent":"#3ea6ff","--accent-strong":"#2d93e8","--accent-soft":"rgba(62,166,255,0.18)","--own-bubble":"#1f3a57","--own-bubble-border":"rgba(62,166,255,0.35)","--other-bubble":"#141414","--other-bubble-border":"rgba(255,255,255,0.08)","--shadow":"0 6px 22px rgba(0,0,0,0.55)"} },
  graphite: { label: "گرافیت", scheme: "dark", vars: {"--bg":"#1a1d21","--sidebar-bg":"#212529","--surface":"#2a2f35","--hover":"rgba(255,255,255,0.06)","--hover-strong":"rgba(255,255,255,0.10)","--stroke":"rgba(255,255,255,0.09)","--text":"#e6e6e6","--muted":"#9aa0a6","--accent":"#7aa2f7","--accent-strong":"#688fdc","--accent-soft":"rgba(122,162,247,0.18)","--own-bubble":"#3a4760","--own-bubble-border":"rgba(122,162,247,0.35)","--other-bubble":"#262b31","--other-bubble-border":"rgba(255,255,255,0.06)","--shadow":"0 6px 22px rgba(0,0,0,0.32)"} },
  emerald: { label: "زمردی", scheme: "dark", vars: {"--bg":"#0f1a17","--sidebar-bg":"#162622","--surface":"#1d332d","--hover":"rgba(255,255,255,0.06)","--hover-strong":"rgba(255,255,255,0.10)","--stroke":"rgba(255,255,255,0.09)","--text":"#e8f3ef","--muted":"#8fb0a5","--accent":"#2ec27e","--accent-strong":"#26a86d","--accent-soft":"rgba(46,194,126,0.18)","--own-bubble":"#1f5a45","--own-bubble-border":"rgba(46,194,126,0.35)","--other-bubble":"#18302a","--other-bubble-border":"rgba(255,255,255,0.06)","--shadow":"0 6px 22px rgba(0,0,0,0.30)"} },
  sunset: { label: "غروب", scheme: "dark", vars: {"--bg":"#1a1416","--sidebar-bg":"#241a1d","--surface":"#312126","--hover":"rgba(255,255,255,0.06)","--hover-strong":"rgba(255,255,255,0.10)","--stroke":"rgba(255,255,255,0.09)","--text":"#f3ecec","--muted":"#c2aeb2","--accent":"#ff7a59","--accent-strong":"#e86a4a","--accent-soft":"rgba(255,122,89,0.18)","--own-bubble":"#6a3a35","--own-bubble-border":"rgba(255,122,89,0.35)","--other-bubble":"#2a1d21","--other-bubble-border":"rgba(255,255,255,0.06)","--shadow":"0 6px 22px rgba(0,0,0,0.32)"} },
  violet: { label: "بنفش", scheme: "dark", vars: {"--bg":"#171322","--sidebar-bg":"#1f1930","--surface":"#2a2242","--hover":"rgba(255,255,255,0.06)","--hover-strong":"rgba(255,255,255,0.10)","--stroke":"rgba(255,255,255,0.09)","--text":"#efeafd","--muted":"#a89bc7","--accent":"#9b7dff","--accent-strong":"#8668ea","--accent-soft":"rgba(155,125,255,0.18)","--own-bubble":"#4a3a7a","--own-bubble-border":"rgba(155,125,255,0.35)","--other-bubble":"#241d3a","--other-bubble-border":"rgba(255,255,255,0.06)","--shadow":"0 6px 22px rgba(0,0,0,0.32)"} },
  ocean: { label: "اقیانوس", scheme: "dark", vars: {"--bg":"#0c1820","--sidebar-bg":"#12232e","--surface":"#19313f","--hover":"rgba(255,255,255,0.06)","--hover-strong":"rgba(255,255,255,0.10)","--stroke":"rgba(255,255,255,0.09)","--text":"#e8f4f8","--muted":"#93b3c2","--accent":"#2bb8d6","--accent-strong":"#1ea2be","--accent-soft":"rgba(43,184,214,0.18)","--own-bubble":"#1f5568","--own-bubble-border":"rgba(43,184,214,0.35)","--other-bubble":"#162a35","--other-bubble-border":"rgba(255,255,255,0.06)","--shadow":"0 6px 22px rgba(0,0,0,0.30)"} },
  coffee: { label: "قهوه‌ای", scheme: "dark", vars: {"--bg":"#1a1613","--sidebar-bg":"#241e19","--surface":"#302824","--hover":"rgba(255,255,255,0.06)","--hover-strong":"rgba(255,255,255,0.10)","--stroke":"rgba(255,255,255,0.09)","--text":"#f2ece6","--muted":"#b8a99a","--accent":"#d4a373","--accent-strong":"#bf8f60","--accent-soft":"rgba(212,163,115,0.18)","--own-bubble":"#5a4332","--own-bubble-border":"rgba(212,163,115,0.35)","--other-bubble":"#2a2320","--other-bubble-border":"rgba(255,255,255,0.06)","--shadow":"0 6px 22px rgba(0,0,0,0.30)"} },
  rose: { label: "رز", scheme: "dark", vars: {"--bg":"#1c1418","--sidebar-bg":"#261a20","--surface":"#33222b","--hover":"rgba(255,255,255,0.06)","--hover-strong":"rgba(255,255,255,0.10)","--stroke":"rgba(255,255,255,0.09)","--text":"#f7edf1","--muted":"#c7aab7","--accent":"#ff6fa1","--accent-strong":"#e85f8f","--accent-soft":"rgba(255,111,161,0.18)","--own-bubble":"#6a3550","--own-bubble-border":"rgba(255,111,161,0.35)","--other-bubble":"#2c1d25","--other-bubble-border":"rgba(255,255,255,0.06)","--shadow":"0 6px 22px rgba(0,0,0,0.32)"} },
  mint: { label: "نعنایی روشن", scheme: "light", vars: {"--bg":"#f6fbf9","--sidebar-bg":"#edf7f3","--surface":"#e3f1eb","--hover":"rgba(0,0,0,0.04)","--hover-strong":"rgba(0,0,0,0.07)","--stroke":"rgba(0,0,0,0.08)","--text":"#18322b","--muted":"#5f7f75","--accent":"#2a9d8f","--accent-strong":"#23867a","--accent-soft":"rgba(42,157,143,0.14)","--own-bubble":"#d7f0e8","--own-bubble-border":"rgba(42,157,143,0.28)","--other-bubble":"#ffffff","--other-bubble-border":"rgba(0,0,0,0.06)","--shadow":"0 6px 20px rgba(0,0,0,0.10)"} },
  sand: { label: "شنی", scheme: "light", vars: {"--bg":"#fbf8f3","--sidebar-bg":"#f5efe6","--surface":"#efe7da","--hover":"rgba(0,0,0,0.04)","--hover-strong":"rgba(0,0,0,0.07)","--stroke":"rgba(0,0,0,0.08)","--text":"#2e2a24","--muted":"#7a7267","--accent":"#c58b4e","--accent-strong":"#ad7740","--accent-soft":"rgba(197,139,78,0.16)","--own-bubble":"#f3e3cd","--own-bubble-border":"rgba(197,139,78,0.30)","--other-bubble":"#ffffff","--other-bubble-border":"rgba(0,0,0,0.06)","--shadow":"0 6px 20px rgba(0,0,0,0.10)"} },
  sky: { label: "آسمانی", scheme: "light", vars: {"--bg":"#f5f9fd","--sidebar-bg":"#edf4fb","--surface":"#e4eef8","--hover":"rgba(0,0,0,0.04)","--hover-strong":"rgba(0,0,0,0.07)","--stroke":"rgba(0,0,0,0.08)","--text":"#1d2f42","--muted":"#6e8298","--accent":"#3a8dde","--accent-strong":"#2f79c2","--accent-soft":"rgba(58,141,222,0.14)","--own-bubble":"#dcebfa","--own-bubble-border":"rgba(58,141,222,0.28)","--other-bubble":"#ffffff","--other-bubble-border":"rgba(0,0,0,0.06)","--shadow":"0 6px 20px rgba(0,0,0,0.10)"} },
  lavender: { label: "یاسی", scheme: "light", vars: {"--bg":"#faf8fd","--sidebar-bg":"#f3eff9","--surface":"#ebe5f5","--hover":"rgba(0,0,0,0.04)","--hover-strong":"rgba(0,0,0,0.07)","--stroke":"rgba(0,0,0,0.08)","--text":"#2d2640","--muted":"#7a7390","--accent":"#7b6bd6","--accent-strong":"#6858c2","--accent-soft":"rgba(123,107,214,0.14)","--own-bubble":"#e5def8","--own-bubble-border":"rgba(123,107,214,0.28)","--other-bubble":"#ffffff","--other-bubble-border":"rgba(0,0,0,0.06)","--shadow":"0 6px 20px rgba(0,0,0,0.10)"} },
  peach: { label: "هلویی", scheme: "light", vars: {"--bg":"#fff9f6","--sidebar-bg":"#fbf0ea","--surface":"#f6e7de","--hover":"rgba(0,0,0,0.04)","--hover-strong":"rgba(0,0,0,0.07)","--stroke":"rgba(0,0,0,0.08)","--text":"#3a2d28","--muted":"#8a766d","--accent":"#e07a5f","--accent-strong":"#c96a52","--accent-soft":"rgba(224,122,95,0.14)","--own-bubble":"#f9e1d8","--own-bubble-border":"rgba(224,122,95,0.28)","--other-bubble":"#ffffff","--other-bubble-border":"rgba(0,0,0,0.06)","--shadow":"0 6px 20px rgba(0,0,0,0.10)"} },
  mono: { label: "مونوکروم", scheme: "light", vars: {"--bg":"#f7f7f7","--sidebar-bg":"#f0f0f0","--surface":"#e8e8e8","--hover":"rgba(0,0,0,0.045)","--hover-strong":"rgba(0,0,0,0.08)","--stroke":"rgba(0,0,0,0.10)","--text":"#1f1f1f","--muted":"#6f6f6f","--accent":"#3f3f3f","--accent-strong":"#2f2f2f","--accent-soft":"rgba(0,0,0,0.08)","--own-bubble":"#dfdfdf","--own-bubble-border":"rgba(0,0,0,0.12)","--other-bubble":"#ffffff","--other-bubble-border":"rgba(0,0,0,0.08)","--shadow":"0 6px 20px rgba(0,0,0,0.10)"} },
  "high-contrast": { label: "کنتراست بالا", scheme: "dark", vars: {"--bg":"#050505","--sidebar-bg":"#0f0f0f","--surface":"#161616","--hover":"rgba(255,255,255,0.10)","--hover-strong":"rgba(255,255,255,0.16)","--stroke":"rgba(255,255,255,0.22)","--text":"#ffffff","--muted":"#d0d0d0","--accent":"#00d4ff","--accent-strong":"#00b8df","--accent-soft":"rgba(0,212,255,0.20)","--own-bubble":"#003a4a","--own-bubble-border":"rgba(0,212,255,0.65)","--other-bubble":"#141414","--other-bubble-border":"rgba(255,255,255,0.22)","--shadow":"0 6px 22px rgba(0,0,0,0.60)"} },
  solarized: { label: "Solarized", scheme: "dark", vars: {"--bg":"#002b36","--sidebar-bg":"#073642","--surface":"#0b3f4c","--hover":"rgba(255,255,255,0.06)","--hover-strong":"rgba(255,255,255,0.10)","--stroke":"rgba(147,161,161,0.22)","--text":"#eee8d5","--muted":"#93a1a1","--accent":"#268bd2","--accent-strong":"#1f76b3","--accent-soft":"rgba(38,139,210,0.20)","--own-bubble":"#0f4f63","--own-bubble-border":"rgba(38,139,210,0.40)","--other-bubble":"#073642","--other-bubble-border":"rgba(147,161,161,0.18)","--shadow":"0 6px 22px rgba(0,0,0,0.35)"} },
  nord: { label: "Nord", scheme: "dark", vars: {"--bg":"#2e3440","--sidebar-bg":"#3b4252","--surface":"#434c5e","--hover":"rgba(255,255,255,0.06)","--hover-strong":"rgba(255,255,255,0.10)","--stroke":"rgba(216,222,233,0.12)","--text":"#eceff4","--muted":"#d8dee9","--accent":"#88c0d0","--accent-strong":"#74aec0","--accent-soft":"rgba(136,192,208,0.20)","--own-bubble":"#4c6578","--own-bubble-border":"rgba(136,192,208,0.40)","--other-bubble":"#3b4252","--other-bubble-border":"rgba(216,222,233,0.10)","--shadow":"0 6px 22px rgba(0,0,0,0.30)"} },
};

export const FONT_PRESETS = {
  system: { label: "پیش‌فرض سیستم", value: '"Segoe UI", "Tahoma", "Vazirmatn", system-ui, -apple-system, sans-serif' },
  tahoma: { label: "Tahoma", value: '"Tahoma", "Segoe UI", system-ui, sans-serif' },
  segoe: { label: "Segoe UI", value: '"Segoe UI", "Tahoma", system-ui, sans-serif' },
  vazir: { label: "Vazirmatn (در صورت نصب)", value: '"Vazirmatn", "Segoe UI", "Tahoma", system-ui, sans-serif' },
  serif: { label: "Serif", value: 'Georgia, "Times New Roman", serif' },
  mono: { label: "Monospace", value: '"Cascadia Code", "Consolas", "Liberation Mono", monospace' },
};

export const ACCENT_PRESETS = [
  "#3390ec", "#5ea1ff", "#7c5cff", "#34c759", "#ff9500", "#ff5e7e", "#00bfa5", "#e53935",
];

export const DEFAULT_SETTINGS = {
  theme: "night",
  accent: "",              // empty = use theme accent
  fontSize: 15,            // px
  fontFamily: "system",
  bubbleRadius: 12,
  chatBg: "dots",          // dots | none
  density: "comfortable",  // comfortable | compact
  autoTheme: false,
  dayTheme: "day",
  nightTheme: "night",
  dayStart: "07:00",
  nightStart: "19:00",
};

function parseHHMM(v, fallback) {
  const m = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(String(v || ""));
  if (!m) return fallback;
  return { h: Number(m[1]), min: Number(m[2]) };
}
function minutesOfDay(h, m) { return h * 60 + m; }
export function resolveAutoTheme(s, now = new Date()) {
  const day = parseHHMM(s.dayStart, { h: 7, min: 0 });
  const night = parseHHMM(s.nightStart, { h: 19, min: 0 });
  const cur = minutesOfDay(now.getHours(), now.getMinutes());
  const a = minutesOfDay(day.h, day.min);
  const b = minutesOfDay(night.h, night.min);
  const isDay = a <= b ? (cur >= a && cur < b) : (cur >= a || cur < b);
  const wanted = isDay ? (s.dayTheme || "day") : (s.nightTheme || "night");
  return THEME_PRESETS[wanted] ? wanted : (isDay ? "day" : "night");
}

function clamp(n, min, max) { return Math.min(max, Math.max(min, n)); }

export function loadSettings() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw);
    const merged = {
      ...DEFAULT_SETTINGS,
      ...parsed,
      fontSize: clamp(Number(parsed.fontSize) || DEFAULT_SETTINGS.fontSize, 12, 22),
      bubbleRadius: clamp(Number(parsed.bubbleRadius) ?? DEFAULT_SETTINGS.bubbleRadius, 0, 20),
    };
    if (!THEME_PRESETS[merged.theme]) merged.theme = DEFAULT_SETTINGS.theme;
    if (!THEME_PRESETS[merged.dayTheme]) merged.dayTheme = DEFAULT_SETTINGS.dayTheme;
    if (!THEME_PRESETS[merged.nightTheme]) merged.nightTheme = DEFAULT_SETTINGS.nightTheme;
    merged.autoTheme = !!merged.autoTheme;
    return merged;
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(s) {
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch {}
}

function hexToRgb(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex || "");
  if (!m) return null;
  const n = parseInt(m[1], 16);
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}

function mixAccentSoft(hex) {
  const rgb = hexToRgb(hex);
  if (!rgb) return null;
  return `rgba(${rgb.r},${rgb.g},${rgb.b},0.18)`;
}

export function applySettings(s) {
  const effectiveTheme = s.autoTheme ? resolveAutoTheme(s) : (s.theme || "night");
  const preset = THEME_PRESETS[effectiveTheme] || THEME_PRESETS[s.theme] || THEME_PRESETS.night;
  const root = document.documentElement;
  root.setAttribute("data-theme", preset.scheme === "light" ? "light" : "dark");
  root.setAttribute("data-theme-preset", effectiveTheme);

  // Apply theme vars
  for (const [k, v] of Object.entries(preset.vars)) root.style.setProperty(k, v);

  // Accent override
  const accent = (s.accent && /^#[0-9a-f]{6}$/i.test(s.accent)) ? s.accent : preset.vars["--accent"];
  root.style.setProperty("--accent", accent);
  root.style.setProperty("--accent-strong", accent);
  const soft = mixAccentSoft(accent) || preset.vars["--accent-soft"];
  root.style.setProperty("--accent-soft", soft);

  // Font
  const font = (FONT_PRESETS[s.fontFamily] || FONT_PRESETS.system).value;
  root.style.setProperty("--font", font);
  root.style.setProperty("--base-font-size", s.fontSize + "px");
  root.style.setProperty("--bubble-radius", s.bubbleRadius + "px");
  root.style.setProperty("--bubble-radius-sm", Math.max(4, s.bubbleRadius - 7) + "px");

  // Chat background
  root.setAttribute("data-chat-bg", s.chatBg || "dots");
  root.setAttribute("data-density", s.density || "comfortable");

  // Keep legacy themeBtn in sync
  const btn = document.getElementById("themeBtn");
  if (btn) btn.textContent = preset.scheme === "light" ? "☀️" : "🌙";

  // sync meta theme-color for PWA/titlebar
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute("content", preset.vars["--sidebar-bg"] || "#0e1621");
}

let _settings = null;
let _autoThemeTimer = null;
function ensureAutoThemeTimer() {
  if (_autoThemeTimer) return;
  _autoThemeTimer = setInterval(() => {
    const s = getSettings();
    if (s.autoTheme) applySettings(s);
  }, 60 * 1000);
}
export function getSettings() { if (!_settings) _settings = loadSettings(); return _settings; }
export function setSettings(patch) {
  const next = { ...getSettings(), ...patch };
  _settings = next;
  saveSettings(next);
  applySettings(next);
  return next;
}
export function initSettings() {
  _settings = loadSettings();
  applySettings(_settings);
  ensureAutoThemeTimer();
  return _settings;
}

// Compatibility for old imports
export function getTheme() {
  const s = getSettings();
  const p = THEME_PRESETS[s.theme] || THEME_PRESETS.night;
  return p.scheme === "light" ? "light" : "dark";
}
export function toggleTheme() {
  const s = getSettings();
  const p = THEME_PRESETS[s.theme] || THEME_PRESETS.night;
  const next = p.scheme === "light" ? "night" : "day";
  setSettings({ theme: next, accent: "" });
}

import { el } from "./constants.js";

function pNum(n) { return String(n).replace(/\d/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[d]); }

export function renderSettingsUI() {
  const s = getSettings();
  // theme presets
  if (el.themePresetGrid) {
    el.themePresetGrid.innerHTML = "";
    Object.entries(THEME_PRESETS).forEach(([key, preset]) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "theme-preset" + (s.theme === key ? " sel" : "");
      b.dataset.theme = key;
      b.style.setProperty("--preview-bg", preset.vars["--sidebar-bg"]);
      b.style.setProperty("--preview-surface", preset.vars["--surface"]);
      b.style.setProperty("--preview-accent", preset.vars["--accent"]);
      b.style.setProperty("--preview-text", preset.vars["--text"]);
      b.innerHTML = `<span class="tp-swatches"><i></i><i></i><i></i></span><span class="tp-label">${preset.label}</span>`;
      b.onclick = () => { setSettings({ theme: key, accent: "" }); renderSettingsUI(); };
      el.themePresetGrid.appendChild(b);
    });
  }
  // accent
  if (el.accentGrid) {
    el.accentGrid.innerHTML = "";
    const current = (s.accent && /^#[0-9a-f]{6}$/i.test(s.accent)) ? s.accent : (THEME_PRESETS[s.theme]?.vars["--accent"] || "#3390ec");
    ACCENT_PRESETS.forEach((c) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "accent-swatch" + (current.toLowerCase() === c.toLowerCase() ? " sel" : "");
      b.style.background = c;
      b.title = c;
      b.onclick = () => { setSettings({ accent: c }); renderSettingsUI(); };
      el.accentGrid.appendChild(b);
    });
  }
  // font size
  if (el.fontSizeRange) { el.fontSizeRange.value = String(s.fontSize); }
  if (el.fontSizeValue) { el.fontSizeValue.textContent = pNum(s.fontSize) + " px"; }
  // font family
  if (el.fontFamilySelect) {
    el.fontFamilySelect.innerHTML = "";
    Object.entries(FONT_PRESETS).forEach(([key, f]) => {
      const o = document.createElement("option");
      o.value = key; o.textContent = f.label;
      if (s.fontFamily === key) o.selected = true;
      el.fontFamilySelect.appendChild(o);
    });
  }
  // bubble radius
  if (el.bubbleRadiusRange) { el.bubbleRadiusRange.value = String(s.bubbleRadius); }
  if (el.bubbleRadiusValue) { el.bubbleRadiusValue.textContent = pNum(s.bubbleRadius) + " px"; }
  // chat bg
  if (el.chatBgSelect) el.chatBgSelect.value = s.chatBg || "dots";
  if (el.densitySelect) el.densitySelect.value = s.density || "comfortable";

  // auto theme
  if (el.autoThemeToggle) el.autoThemeToggle.checked = !!s.autoTheme;
  const fillThemeSelect = (sel, value) => {
    if (!sel) return;
    sel.innerHTML = "";
    Object.entries(THEME_PRESETS).forEach(([key, preset]) => {
      const o = document.createElement("option");
      o.value = key; o.textContent = preset.label + (preset.scheme === "light" ? " (روشن)" : " (تیره)");
      if (value === key) o.selected = true;
      sel.appendChild(o);
    });
  };
  fillThemeSelect(el.dayThemeSelect, s.dayTheme || "day");
  fillThemeSelect(el.nightThemeSelect, s.nightTheme || "night");
  if (el.dayStartInput) el.dayStartInput.value = s.dayStart || "07:00";
  if (el.nightStartInput) el.nightStartInput.value = s.nightStart || "19:00";
}

export function openSettingsModal() {
  renderSettingsUI();
  el.settingsModal?.classList.remove("hidden");
}

export function closeSettingsModal() {
  el.settingsModal?.classList.add("hidden");
}

export function initSettingsUI() {
  el.settingsBtn && (el.settingsBtn.onclick = openSettingsModal);
  el.settingsClose && (el.settingsClose.onclick = closeSettingsModal);
  el.settingsModal && el.settingsModal.addEventListener("click", (e) => { if (e.target === el.settingsModal) closeSettingsModal(); });
  el.accentReset && (el.accentReset.onclick = () => { setSettings({ accent: "" }); renderSettingsUI(); });
  el.fontSizeRange && el.fontSizeRange.addEventListener("input", () => {
    setSettings({ fontSize: Number(el.fontSizeRange.value) });
    if (el.fontSizeValue) el.fontSizeValue.textContent = pNum(getSettings().fontSize) + " px";
  });
  el.fontFamilySelect && el.fontFamilySelect.addEventListener("change", () => {
    setSettings({ fontFamily: el.fontFamilySelect.value });
  });
  el.bubbleRadiusRange && el.bubbleRadiusRange.addEventListener("input", () => {
    setSettings({ bubbleRadius: Number(el.bubbleRadiusRange.value) });
    if (el.bubbleRadiusValue) el.bubbleRadiusValue.textContent = pNum(getSettings().bubbleRadius) + " px";
  });
  el.chatBgSelect && el.chatBgSelect.addEventListener("change", () => setSettings({ chatBg: el.chatBgSelect.value }));
  el.densitySelect && el.densitySelect.addEventListener("change", () => setSettings({ density: el.densitySelect.value }));
  el.autoThemeToggle && el.autoThemeToggle.addEventListener("change", () => { setSettings({ autoTheme: !!el.autoThemeToggle.checked }); renderSettingsUI(); });
  el.dayThemeSelect && el.dayThemeSelect.addEventListener("change", () => setSettings({ dayTheme: el.dayThemeSelect.value }));
  el.nightThemeSelect && el.nightThemeSelect.addEventListener("change", () => setSettings({ nightTheme: el.nightThemeSelect.value }));
  el.dayStartInput && el.dayStartInput.addEventListener("change", () => setSettings({ dayStart: el.dayStartInput.value || "07:00" }));
  el.nightStartInput && el.nightStartInput.addEventListener("change", () => setSettings({ nightStart: el.nightStartInput.value || "19:00" }));
  el.settingsReset && (el.settingsReset.onclick = () => {
    setSettings({ ...DEFAULT_SETTINGS });
    renderSettingsUI();
  });
}
