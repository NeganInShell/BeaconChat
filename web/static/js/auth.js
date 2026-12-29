// Login, registration, password setup and logout flows.

import { el } from "./constants.js";
import * as api from "./api.js";
import { connect, disconnect } from "./connection.js";
import { clearRuntime } from "./state.js";

let mode = "login";

function setMode(next) {
  mode = next;
  el.tabLogin.classList.toggle("sel", mode === "login");
  el.tabRegister.classList.toggle("sel", mode === "register");
  el.displayField.classList.toggle("hidden", mode !== "register");
  el.authBtn.textContent = mode === "login" ? "ورود ⚡" : "ثبت‌نام ✨";
  el.authError.classList.add("hidden");
}

export function showAuth(message) {
  el.app.classList.add("hidden");
  el.login.classList.remove("hidden");
  if (message) { el.authError.textContent = message; el.authError.classList.remove("hidden"); }
}

export async function submitAuth() {
  const username = el.authUser.value.trim();
  const password = el.authPass.value;
  el.authError.classList.add("hidden");
  try {
    let res;
    if (mode === "register") res = await api.register(username, el.authDisplay.value.trim(), password);
    else {
      try { res = await api.login(username, password); }
      catch (err) {
        if (err.message.includes("تنظیم رمز")) res = await api.setupPassword(username, password);
        else throw err;
      }
    }
    el.authPass.value = "";
    clearRuntime();
    connect();
  } catch (err) {
    el.authError.textContent = err.message;
    el.authError.classList.remove("hidden");
  }
}

export async function restoreSession() {
  try {
    const res = await api.me();
    if (res.user?.needs_password) { showAuth("این حساب نیاز به تنظیم رمز دارد"); return; }
    connect();
  } catch {
    showAuth();
  }
}

export async function doLogout() {
  disconnect();
  try { await api.logout(); } catch {}
  clearRuntime();
  showAuth();
}

export async function doLogoutAll() {
  disconnect();
  try { await api.logoutAll(); } catch {}
  clearRuntime();
  showAuth();
}

export function initAuth() {
  el.tabLogin.onclick = () => setMode("login");
  el.tabRegister.onclick = () => setMode("register");
  el.authBtn.onclick = submitAuth;
  [el.authUser, el.authPass, el.authDisplay].forEach((inp) => {
    inp.onkeydown = (e) => { if (e.key === "Enter") submitAuth(); };
  });
}
