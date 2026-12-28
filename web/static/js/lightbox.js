// Full-screen viewer for images, videos and file attachments.

import { el } from "./constants.js";
import { esc } from "./state.js";

export function openLight(media, kind) {
  el.lbContent.innerHTML = "";
  if (kind === "image") { const i = document.createElement("img"); i.src = media.url; el.lbContent.appendChild(i); }
  else if (kind === "video") { const v = document.createElement("video"); v.src = media.url; v.controls = true; v.autoplay = true; el.lbContent.appendChild(v); }
  else { const a = document.createElement("a"); a.className = "file-card"; a.href = media.url; a.target = "_blank"; a.innerHTML = `<div class="file-ic">📄</div><div class="file-meta"><div class="file-name">${esc(media.name || "فایل")}</div></div>`; el.lbContent.appendChild(a); }
  el.lightbox.classList.remove("hidden");
}
