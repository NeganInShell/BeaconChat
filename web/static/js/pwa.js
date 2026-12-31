let deferredPrompt = null;

function isStandalone() {
  return window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;
}

function isSecure() {
  return location.protocol === "https:" || location.hostname === "localhost" || location.hostname === "127.0.0.1";
}

export function getPWAStatus() {
  if (isStandalone()) return { key: "pwa_installed", canInstall: false };
  if (deferredPrompt) return { key: "pwa_ready", canInstall: true };
  if (!isSecure()) return { key: "pwa_insecure", canInstall: false };
  return { key: "pwa_unavailable", canInstall: false };
}

export async function installPWA() {
  if (!deferredPrompt) return false;
  deferredPrompt.prompt();
  try { await deferredPrompt.userChoice; } catch {}
  deferredPrompt = null;
  window.dispatchEvent(new CustomEvent("beacon:pwa"));
  return true;
}

export function initPWA() {
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferredPrompt = e;
    window.dispatchEvent(new CustomEvent("beacon:pwa"));
  });
  window.addEventListener("appinstalled", () => {
    deferredPrompt = null;
    window.dispatchEvent(new CustomEvent("beacon:pwa"));
  });

  // Register SW (secure context only in practice, but try anyway).
  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("/sw.js").then(() => {
        window.dispatchEvent(new CustomEvent("beacon:pwa"));
      }).catch(() => {
        window.dispatchEvent(new CustomEvent("beacon:pwa"));
      });
    });
  }
}
