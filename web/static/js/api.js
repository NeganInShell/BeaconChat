// HTTP API and file upload helpers.

export async function api(path, body) {
  const res = await fetch(path, {
    method: body === undefined ? "GET" : "POST",
    credentials: "same-origin",
    headers: body === undefined ? {} : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  let data = {};
  try { data = await res.json(); } catch {}
  if (!res.ok) throw new Error(data.error || `خطا (${res.status})`);
  return data;
}

export const register = (username, display_name, password) => api("/api/register", { username, display_name, password });
export const login = (username, password) => api("/api/login", { username, password });
export const setupPassword = (username, password) => api("/api/setup-password", { username, password });
export const logout = () => api("/api/logout", {});
export const logoutAll = () => api("/api/logout-all", {});
export const changePassword = (current, newPassword) => api("/api/change-password", { current, new: newPassword });
export const me = () => api("/api/me");

export function uploadFile(file, onProgress) {
  return new Promise((resolve, reject) => {
    const fd = new FormData(); fd.append("file", file);
    const xhr = new XMLHttpRequest();
    xhr.open("POST", "/upload");
    xhr.withCredentials = true;
    xhr.upload.onprogress = (e) => { if (e.lengthComputable && onProgress) onProgress(e.loaded / e.total); };
    xhr.onload = () => {
      let data = {};
      try { data = JSON.parse(xhr.responseText); } catch {}
      if (xhr.status === 200) resolve(data);
      else reject(new Error(data.error || `آپلود نشد (${xhr.status})`));
    };
    xhr.onerror = () => reject(new Error("خطا در آپلود"));
    xhr.send(fd);
  });
}
