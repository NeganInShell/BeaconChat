// Compatibility wrapper: theme API is now backed by settings.js.
export { initSettings as initTheme, toggleTheme, getTheme, applySettings as applyTheme } from "./settings.js";
