/* Teamo shared helpers: API, UI components, charts, shell */
const T = {};

// One sign-in page for everyone: the account's role decides which dashboard opens.
T.loginUrl = () => "/";

T.api = async (url, opts = {}) => {
  const res = await fetch(url, {
    method: opts.method || "GET",
    headers: { "X-Portal": location.pathname.startsWith("/employee") ? "employee" : "admin", ...(opts.body && !(opts.body instanceof FormData) ? { "Content-Type": "application/json" } : {}) },
    body: opts.body instanceof FormData ? opts.body : opts.body ? JSON.stringify(opts.body) : undefined,
    credentials: "same-origin",
  });
  if (res.status === 401) { location.href = T.loginUrl(); throw new Error("Session expired"); }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "Something went wrong");
  return data;
};

T.esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

const P = {
  grid: "M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z",
  users: "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75",
  check: "M9 11l3 3L22 4M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11",
  clock: "M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM12 6v6l4 2",
  video: "M23 7l-7 5 7 5V7zM14 5H3a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2z",
  chart: "M18 20V10M12 20V4M6 20v-6",
  cog: "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z",
  shield: "M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z",
  chat: "M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z",
  file: "M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6M8 13h8M8 17h5",
  link: "M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71",
  folder: "M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z",
  network: "M10 3h4v4h-4zM12 7v4M5 11h14M5 11v3M19 11v3M12 11v3M3 14h4v4H3zM10 14h4v4h-4zM17 14h4v4h-4z",
  upload: "M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12",
  send: "M22 2L11 13M22 2l-7 20-4-9-9-4z",
  list: "M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01",
  logout: "M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9",
  calendar: "M19 4H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2zM16 2v4M8 2v4M3 10h18",
  user: "M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z",
  plus: "M12 5v14M5 12h14",
  edit: "M12 20h9M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z",
  trash: "M3 6h18M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6M10 11v6M14 11v6M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2",
  x: "M18 6L6 18M6 6l12 12",
  search: "M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM21 21l-4.35-4.35",
  menu: "M3 12h18M3 6h18M3 18h18",
  moon: "M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z",
  sun: "M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10zM12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42",
  tick: "M20 6L9 17l-5-5",
  login: "M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4M10 17l5-5-5-5M15 12H3",
  pin: "M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0zM12 13a3 3 0 1 0 0-6 3 3 0 0 0 0 6z",
  download: "M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3",
  activity: "M22 12h-4l-3 9L9 3l-3 9H2",
  alert: "M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM12 8v4M12 16h.01",
  briefcase: "M20 7H4a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2zM16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16",
  lock: "M19 11H5a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7a2 2 0 0 0-2-2zM7 11V7a5 5 0 0 1 10 0v4",
  dots: "M12 5v.01M12 12v.01M12 19v.01",
  bell: "M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.73 21a2 2 0 0 1-3.46 0",
  clip: "M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48",
  mail: "M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2zM22 6l-10 7L2 6",
  zap: "M13 2L3 14h9l-1 8 10-12h-9l1-8z",
};
T.icon = (n, cls = "i") => `<svg class="${cls}" viewBox="0 0 24 24"><path d="${P[n] || ""}"/></svg>`;
T.logo = `<img src="/static/img/logo.png" alt="Teamo">`;

T.initials = (n) => (n || "?").split(" ").map((x) => x[0]).slice(0, 2).join("").toUpperCase();
T.avatar = (u, size = "") => u.photo ? `<img class="avatar ${size}" src="${T.esc(u.photo)}" alt="${T.esc(u.name)}">` : `<div class="avatar ${size}" style="background:${u.color || "#6366f1"}">${T.esc(T.initials(u.name))}</div>`;
T.person = (u, sub) => `<div class="person">${T.avatar(u)}<div style="min-width:0"><div class="n">${T.esc(u.name)}</div><div class="d">${T.esc(sub ?? u.designation ?? "")}</div></div></div>`;

const BADGE = {
  Present: "green", Late: "amber", Absent: "red", Leave: "blue", "Not marked": "gray", "Not checked in": "gray", "Logged out": "gray",
  Assigned: "amber", "In Progress": "blue", Submitted: "violet", Approved: "green",
  High: "red", Medium: "amber", Low: "gray",
  Available: "green", Busy: "red", "In Meeting": "violet", "On Break": "amber", Away: "gray", Offline: "gray", "Checked out": "cyan",
  Scheduled: "amber", Completed: "green", admin: "violet", manager: "cyan", employee: "gray", Active: "green", Inactive: "red",
};
T.badge = (s) => `<span class="badge b-${BADGE[s] || "gray"}">${T.esc(s)}</span>`;
// live user status: "In Meeting" gets a video icon instead of the plain dot, so it reads at a glance on the dashboard
T.statusBadge = (s) => s === "In Meeting" ? `<span class="badge b-violet ic">${T.icon("video", "i")}${T.esc(s)}</span>` : T.badge(s || "Offline");

T.fmtDate = (d) => d ? new Date(d + "T00:00:00").toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) : "—";
T.fmtTime = (t) => { if (!t) return "—"; const [h, m] = t.split(":").map(Number); return `${((h + 11) % 12) + 1}:${String(m).padStart(2, "0")} ${h >= 12 ? "PM" : "AM"}`; };
// Company time: the server tells us the current time in the company timezone (/api/me), and we keep the
// difference to this device's clock. Everything on screen (top-right clock, "today", hours worked) then agrees
// with the check-in times the server stores, even when the device is set to another timezone.
T.clockOffset = 0;
T.now = () => new Date(Date.now() + T.clockOffset);
T.syncClock = (serverTime) => { const t = serverTime && new Date(serverTime.replace(" ", "T")); if (t && !isNaN(t)) T.clockOffset = t - Date.now(); };
T.today = () => { const d = T.now(), p = (n) => String(n).padStart(2, "0"); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; };
T.addDays = (iso, n) => { const d = new Date(iso + "T00:00:00"); d.setDate(d.getDate() + n); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };

/* toast */
T.toast = (msg, type = "ok") => {
  let box = document.querySelector(".toasts");
  if (!box) { box = document.createElement("div"); box.className = "toasts"; document.body.appendChild(box); }
  const el = document.createElement("div");
  el.className = `toast ${type}`;
  el.innerHTML = `${T.icon(type === "err" ? "alert" : "tick")}<span>${T.esc(msg)}</span>`;
  box.appendChild(el);
  setTimeout(() => el.remove(), 3200);
};

/* modal: returns a promise resolving with form data object or null */
T.modal = ({ title, body, submit = "Save", danger = false, wide = false, onOpen }) => new Promise((resolve) => {
  const ov = document.createElement("div");
  ov.className = "overlay";
  ov.innerHTML = `<form class="modal" style="${wide ? "max-width:760px" : ""}">
    <div class="modal-h"><h3>${T.esc(title)}</h3><button type="button" class="icon-btn" data-x>${T.icon("x")}</button></div>
    <div class="modal-b">${body}</div>
    <div class="modal-f"><button type="button" class="btn" data-x>Cancel</button>
    ${submit ? `<button class="btn ${danger ? "danger" : "primary"}">${T.esc(submit)}</button>` : ""}</div></form>`;
  const close = (v) => { ov.remove(); resolve(v); };
  ov.addEventListener("click", (e) => { if (e.target === ov || e.target.closest("[data-x]")) close(null); });
  ov.querySelector("form").addEventListener("submit", (e) => {
    e.preventDefault();
    const fd = new FormData(e.target), out = {};
    for (const [k, v] of fd.entries()) {
      if (k.endsWith("[]")) (out[k.slice(0, -2)] ||= []).push(v); else out[k] = v;
    }
    close(out);
  });
  document.body.appendChild(ov);
  onOpen && onOpen(ov);
  ov.querySelector("input,select,textarea")?.focus();
});
T.confirm = (title, text) => T.modal({ title, body: `<p class="muted">${T.esc(text)}</p>`, submit: "Delete", danger: true });

T.field = (label, name, value = "", type = "text", extra = "") =>
  `<div class="field ${extra.includes("full") ? "full" : ""}"><label>${label}</label>${type === "textarea"
    ? `<textarea class="input" name="${name}" rows="3">${T.esc(value)}</textarea>`
    : `<input class="input" name="${name}" type="${type}" value="${T.esc(value)}" ${extra.replace("full", "")}>`}</div>`;
T.select = (label, name, options, value = "", extra = "") =>
  `<div class="field ${extra.replace("disabled", "")}"><label>${label}</label><select class="input" name="${name}" ${extra.includes("disabled") ? "disabled" : ""}>${options.map((o) => {
    const [v, l] = Array.isArray(o) ? o : [o, o];
    return `<option value="${T.esc(v)}" ${String(v) === String(value) ? "selected" : ""}>${T.esc(l)}</option>`;
  }).join("")}</select></div>`;

/* meeting links */
T.where = (loc, expired = false) => {
  const isLink = (loc || "").startsWith("/meet/") || /^https?:\/\//.test(loc || "");
  if (expired && isLink) return `<span class="muted">Meeting ended · link expired</span>`;
  if ((loc || "").startsWith("/meet/")) {
    const url = location.origin + loc + "?as=" + (location.pathname.startsWith("/employee") ? "employee" : "admin");
    return `<a href="${T.esc(url)}" target="_blank" rel="noopener" style="color:var(--brand);font-weight:600;word-break:break-all">${T.esc(location.origin + loc)}</a>`;
  }
  return isLink ? `<a href="${T.esc(loc)}" data-join target="_blank" rel="noopener" style="color:var(--brand);font-weight:600;word-break:break-all">${T.esc(loc)}</a>` : T.esc(loc || "—");
};

/* pre-join check: asks the browser for camera/microphone access, then opens the meeting */
T.joinMeeting = async (url) => {
  let stream = null;
  const f = await T.modal({
    title: "Join meeting", submit: "Join now",
    body: `<div style="background:#0b0d1f;border-radius:14px;overflow:hidden;aspect-ratio:16/9;display:grid;place-items:center;color:#c7d2fe;position:relative">
        <video id="pv" autoplay muted playsinline style="width:100%;height:100%;object-fit:cover;transform:scaleX(-1);display:none"></video>
        <div id="pvmsg" class="small" style="padding:16px;text-align:center">Allow camera and microphone access when your browser asks…</div></div>
      <div class="row" style="gap:20px;margin-top:14px"><label class="row" style="gap:6px"><input type="checkbox" id="cam" checked>Camera on</label>
        <label class="row" style="gap:6px"><input type="checkbox" id="mic" checked>Microphone on</label></div>
      <p class="small muted" style="margin-top:12px">You'll be asked to confirm again on the meeting page. Anyone with the link can join.</p>`,
    onOpen: async (ov) => {
      const msg = ov.querySelector("#pvmsg"), vid = ov.querySelector("#pv");
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
        vid.srcObject = stream; vid.style.display = "block"; msg.style.display = "none";
      } catch (e) {
        msg.textContent = "Camera/microphone access was blocked. You can still join and allow access on the meeting page, or enable it in your browser's site settings.";
        ov.querySelector("#cam").checked = ov.querySelector("#mic").checked = false;
      }
      const sync = () => {
        stream?.getVideoTracks().forEach((t) => (t.enabled = ov.querySelector("#cam").checked));
        stream?.getAudioTracks().forEach((t) => (t.enabled = ov.querySelector("#mic").checked));
        vid.style.visibility = ov.querySelector("#cam").checked ? "visible" : "hidden";
      };
      ov.querySelector("#cam").onchange = ov.querySelector("#mic").onchange = sync;
      ov._opts = () => ({ cam: ov.querySelector("#cam").checked, mic: ov.querySelector("#mic").checked });
      ov.querySelector("form").addEventListener("submit", () => { window.__joinOpts = ov._opts(); }, true);
    },
  });
  stream?.getTracks().forEach((t) => t.stop());
  if (!f) return;
  const o = window.__joinOpts || {};
  const hash = `#config.startWithVideoMuted=${!o.cam}&config.startWithAudioMuted=${!o.mic}&config.prejoinConfig.enabled=true`;
  window.open(url + hash, "_blank", "noopener");
};
document.addEventListener("click", (e) => {
  const a = e.target.closest("a[data-join]");
  if (a) { e.preventDefault(); T.joinMeeting(a.href); }
});

/* task discussion: comments between the assignee and the managers */
T.discuss = (id) => new Promise((resolve) => {
  let timer, last = "";
  const draw = async (ov, force) => {
    const d = await T.api(`/api/tasks/${id}/comments`), box = ov.querySelector("#thread");
    const sig = JSON.stringify(d.comments.map((m) => m.id));
    if (!force && sig === last) return;
    last = sig;
    ov.querySelector(".modal-h h3").textContent = `Discussion · ${d.task.title}`;
    const atEnd = box.scrollHeight - box.scrollTop - box.clientHeight < 40 || force;
    box.innerHTML = d.comments.map((m) => { const mine = m.user_id === d.me;
      return `<div style="display:flex;flex-direction:column;align-items:${mine ? "flex-end" : "flex-start"};margin-bottom:10px">
        <div class="small muted" style="margin-bottom:2px"><b>${mine ? "You" : T.esc(m.author)}</b> · ${T.esc(m.ts.slice(5, 16))}</div>
        <div style="max-width:85%;padding:9px 13px;border-radius:14px;white-space:pre-wrap;word-break:break-word;background:${mine ? "var(--brand)" : "var(--surface-2)"};color:${mine ? "#fff" : "inherit"};border:1px solid var(--border)">${T.esc(m.text)}</div></div>`; }).join("")
      || '<div class="muted small" style="text-align:center;padding:30px 0">No messages yet. Ask a question or discuss the requirements.</div>';
    if (atEnd) box.scrollTop = box.scrollHeight;
  };
  T.modal({ title: "Discussion", submit: "", wide: true,
    body: `<div id="thread" style="height:340px;overflow-y:auto;padding:4px 2px"></div>
      <div class="row" style="gap:8px;margin-top:12px;align-items:flex-end"><textarea class="input" id="msg" rows="2" placeholder="Write a message… (Enter to send, Shift+Enter for a new line)" style="flex:1;resize:none"></textarea>
      <button type="button" class="btn primary" id="send">Send</button></div>`,
    onOpen: (ov) => {
      const send = async () => {
        const t = ov.querySelector("#msg"), text = t.value.trim();
        if (!text) return;
        t.disabled = true;
        try { await T.api(`/api/tasks/${id}/comments`, { method: "POST", body: { text } }); t.value = ""; await draw(ov, true); } catch (e) { T.toast(e.message, "err"); }
        t.disabled = false; t.focus();
      };
      ov.querySelector("#send").onclick = send;
      ov.querySelector("#msg").onkeydown = (e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } };
      draw(ov, true).catch((e) => T.toast(e.message, "err"));
      timer = setInterval(() => draw(ov).catch(() => {}), 3000);
    } }).then(() => { clearInterval(timer); resolve(); });
});
T.discussBtn = (t) => `<button class="btn btn-icon" data-discuss="${t.id}" title="Discussion" aria-label="Discussion">${T.icon("chat")}</button>`;
document.addEventListener("click", (e) => { const b = e.target.closest("[data-discuss]"); if (b) { e.stopPropagation(); T.discuss(b.dataset.discuss).then(() => T.reload && T.reload()); } });

/* task activity history */
T.history = async (id) => {
  const d = await T.api(`/api/tasks/${id}/activity`);
  const ICON = { created: ["plus", "#6366f1"], status: ["clock", "#3b82f6"], submitted: ["tick", "#8b5cf6"], file: ["download", "#06b6d4"], note: ["edit", "#64748b"], changes: ["alert", "#ef4444"], approved: ["check", "#10b981"] };
  await T.modal({ title: `History · ${d.task.title}`, submit: "", wide: true,
    body: d.events.length ? `<div style="position:relative;padding-left:6px">${d.events.map((e) => { const [ic, col] = ICON[e.kind] || ["clock", "#64748b"];
      return `<div style="display:flex;gap:12px;padding:0 0 18px;position:relative"><div style="flex:none;width:30px;height:30px;border-radius:50%;display:grid;place-items:center;background:${col};color:#fff"><span style="width:16px;height:16px;display:block">${T.icon(ic)}</span></div>
        <div style="flex:1;min-width:0"><div><b>${T.esc(e.actor)}</b> ${T.esc(e.text)}</div>
        ${e.detail ? `<div class="small" style="margin-top:4px;padding:7px 10px;border-radius:10px;background:var(--surface-2);border:1px solid var(--border);white-space:pre-wrap;word-break:break-word">${T.esc(e.detail)}</div>` : ""}
        <div class="small muted" style="margin-top:3px">${T.esc((e.ts || "").slice(0, 16))}</div></div></div>`; }).join("")}</div>` : '<div class="empty">No activity yet</div>' });
};
T.historyBtn = (t) => `<button class="btn btn-icon" data-history="${t.id}" title="History" aria-label="History">${T.icon("clock")}</button>`;
document.addEventListener("click", (e) => { const b = e.target.closest("[data-history]"); if (b) { e.stopPropagation(); T.history(b.dataset.history).catch((er) => T.toast(er.message, "err")); } });

/* one task card used everywhere (admin and employee, every status); height follows its content */
T.taskCard = (t, { actions = "", staff = false } = {}) => {
  const open = t.status !== "Approved", late = open && t.due_date < T.today();
  const redo = t.last_feedback_kind === "changes" && ["Assigned", "In Progress"].includes(t.status);
  return `<div class="task-card ${t.status === "Approved" ? "done" : ""}">
    <div class="tc-head"><div class="tc-title">${T.esc(t.title)}</div><div class="tc-badges">${T.badge(t.priority)}${T.badge(t.status)}</div></div>
    ${t.project ? `<div class="small muted" style="margin-top:-4px">${T.icon("list")} ${T.esc(t.project)}</div>` : ""}
    ${t.description ? `<div class="tc-desc">${T.esc(t.description)}</div>` : ""}
    ${redo ? `<div class="small" style="padding:8px 10px;border-radius:10px;background:rgba(239,68,68,.1);color:var(--red)"><b>Changes requested:</b> ${T.esc(t.last_feedback)}</div>` : ""}
    <div class="tc-meta">${staff ? (t.assignee ? `<span class="row" style="gap:8px">${T.avatar({ name: t.assignee, color: t.assignee_color }, "sm")}<span class="small bold">${T.esc(t.assignee)}</span></span>` : '<span class="small muted">Unassigned</span>') : `<span class="small muted">By ${T.esc(t.creator || "—")}</span>`}
      <span class="small ${late ? "" : "muted"}" style="${late ? "color:var(--red);font-weight:700" : ""}">${T.icon("calendar")} Due ${T.fmtDate(t.due_date)}</span></div>
    <div class="task-actions">${T.discussBtn(t)}${T.historyBtn(t)}<span class="sp"></span>${actions}</div></div>`;
};

/* task review helpers */
T.attachments = (list, { removable = false } = {}) => list.length
  ? list.map((a) => `<span class="row" style="gap:4px"><a class="btn" style="padding:4px 10px;font-size:12.5px;max-width:260px" ${a.url ? `href="${T.esc(a.url)}" target="_blank" rel="noopener noreferrer" title="${T.esc(a.url)}"` : `href="/api/attachments/${a.id}" title="Download ${T.esc(a.filename)}"`}>${T.icon(a.url ? "link" : "download")}<span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${T.esc(a.url ? a.url.replace(/^https?:\/\//, "") : a.filename)}</span></a>
      ${(typeof removable === "function" ? removable(a) : removable) ? `<button type="button" class="btn btn-icon del" style="width:28px;height:28px" data-rmatt="${a.id}" title="Remove" aria-label="Remove">${T.icon("x")}</button>` : ""}</span>`).join(" ")
  : '<span class="muted small">No attachments</span>';
/* paste-link + attach-file fields, shared by the task forms; read back with T.readAttach(overlay) */
T.attachFields = () => `<div class="field full"><label>Attach files (optional, up to 5 files, 10 MB each)</label><input class="input" id="att-files" type="file" multiple></div>
  <div class="field full"><label>Paste links (optional, one per line)</label><textarea class="input" id="att-links" rows="2" placeholder="https://docs.google.com/…"></textarea></div>`;
T.sendAttach = async (taskId, ov) => {
  const files = ov.querySelector("#att-files").files, links = ov.querySelector("#att-links").value.trim();
  if (!files.length && !links) return;
  const fd = new FormData();
  [...files].forEach((x) => fd.append("files", x));
  fd.append("links", links);
  await T.api(`/api/tasks/${taskId}/attachments`, { method: "POST", body: fd });
};
document.addEventListener("click", async (e) => {
  const b = e.target.closest("[data-rmatt]");
  if (!b) return;
  try { await T.api(`/api/task-attachments/${b.dataset.rmatt}`, { method: "DELETE" }); b.closest("span.row").remove(); T.toast("Attachment removed"); } catch (er) { T.toast(er.message, "err"); }
});
/* ---------------- Project files (same page in both panels) ---------------- */
// the role people see is the account's role, which also decides the panel that opens at sign-in
T.roleName = (p) => (p.role === "admin" ? "Admin" : p.role === "manager" ? "Manager" : "Employee");
T.fmtSize = (n) => { n = Number(n) || 0; const u = ["B", "KB", "MB", "GB", "TB"]; let i = 0; while (n >= 1024 && i < u.length - 1) { n /= 1024; i++; } return `${i ? n.toFixed(n >= 100 ? 0 : 1) : n} ${u[i]}`; };
// Bytes go browser -> Supabase Storage with a one-time signed URL (the function only signs + records),
// so file size isn't limited by Netlify. XHR rather than fetch so the progress bar is real.
T.putFile = (url, file, onProgress) => new Promise((resolve, reject) => {
  const x = new XMLHttpRequest(), fd = new FormData();
  fd.append("cacheControl", "3600");
  fd.append("", file);
  x.open("PUT", url);
  x.upload.onprogress = (e) => e.lengthComputable && onProgress(e.loaded / e.total);
  x.onload = () => {
    if (x.status >= 200 && x.status < 300) return resolve();
    let m = "";
    try { m = JSON.parse(x.responseText).message || ""; } catch (_) {}
    reject(new Error(/exceeded the maximum allowed size/i.test(m) ? "This file is larger than the storage plan allows" : m || `Upload failed (${x.status})`));
  };
  x.onerror = () => reject(new Error("Network error while uploading"));
  x.send(fd);
});
const FILE_KIND = { img: /^image\/|\.(png|jpe?g|gif|webp|svg|bmp|avif)$/i, vid: /^video\/|\.(mp4|webm|mov|m4v|ogv)$/i, aud: /^audio\/|\.(mp3|wav|ogg|m4a|aac)$/i, pdf: /pdf$|\.pdf$/i, txt: /^text\/|json$|\.(txt|md|csv|json|log|xml|ya?ml|js|css|py)$/i };
T.fileKind = (f) => Object.keys(FILE_KIND).find((k) => FILE_KIND[k].test(f.mime || "") || FILE_KIND[k].test(f.name)) || "";
const fileApi = (f) => f.api || `/api/project-files/${f.id}/download`;
T.downloadProjectFile = async (f) => {
  const { url } = await T.api(typeof f === "object" ? fileApi(f) : `/api/project-files/${f}/download`);
  const a = document.createElement("a"); a.href = url; a.rel = "noopener"; document.body.appendChild(a); a.click(); a.remove();
};
// opens the file for viewing in a popup (image, video, audio, PDF, text); other types get a Download prompt
T.openProjectFile = async (f) => {
  const kind = T.fileKind(f), ov = document.createElement("div");
  ov.className = "overlay";
  ov.innerHTML = `<div class="modal" style="max-width:min(1000px,96vw)"><div class="modal-h"><h3 style="word-break:break-all">${T.esc(f.name)}</h3><button type="button" class="icon-btn" data-x>${T.icon("x")}</button></div>
    <div class="modal-b fview"><div class="muted">Opening…</div></div>
    <div class="modal-f"><span class="muted small" style="margin-right:auto">${T.fmtSize(f.size)} · ${T.esc(f.uploader)}</span><button type="button" class="btn primary" data-dl>${T.icon("download")}Download</button></div></div>`;
  const close = () => ov.remove();
  ov.addEventListener("click", (e) => { if (e.target === ov || e.target.closest("[data-x]")) close(); });
  ov.querySelector("[data-dl]").onclick = () => T.downloadProjectFile(f).catch((e) => T.toast(e.message, "err"));
  document.body.appendChild(ov);
  const box = ov.querySelector(".fview");
  if (!kind) { box.innerHTML = `<div class="empty">This file type can't be previewed here.<br>Use Download to open it on your computer.</div>`; return; }
  try {
    const { url } = await T.api(`${fileApi(f)}?view=1`), u = T.esc(url);
    if (kind === "txt") { // shown as text inside the page, so nothing in the file can run
      if (f.size > 2 * 1024 * 1024) { box.innerHTML = `<div class="empty">This text file is too large to preview. Use Download.</div>`; return; }
      box.innerHTML = `<pre class="ftext"></pre>`;
      box.querySelector("pre").textContent = await (await fetch(url)).text();
      return;
    }
    box.innerHTML = kind === "img" ? `<img src="${u}" alt="${T.esc(f.name)}">`
      : kind === "vid" ? `<video src="${u}" controls autoplay></video>`
      : kind === "aud" ? `<audio src="${u}" controls autoplay style="width:100%"></audio>`
      : `<iframe src="${u}" title="${T.esc(f.name)}"></iframe>`;
  } catch (e) { box.innerHTML = `<div class="empty">${T.esc(e.message)}</div>`; }
};
let projectFolder = null; // the folder that is open (null = the top level); kept across live updates
// Shared by every redraw of the page, so what is on screen and what a click looks up are always the same list.
let projectFiles = [], projectFolders = [], projectAsked = 0;
const loadProject = async () => {
  const n = ++projectAsked;
  const [files, folders] = await Promise.all([T.api("/api/project-files"), T.api("/api/project-folders")]);
  if (n === projectAsked) { projectFiles = files; projectFolders = folders; } // a slower, older answer is dropped
};
T.projectView = async (el, me) => {
  const fileIcon = (f) => /^image\//.test(f.mime) ? "file" : /^video\//.test(f.mime) ? "video" : "file";
  await loadProject();
  const typed = el.querySelector("#pq")?.value || "";
  el.innerHTML = `<div class="fitpage pview"><div class="card pdropcard"><div class="card-h"><div id="ptitle" class="pcrumb"></div><div id="pactions" class="row" style="gap:8px"></div></div>
    <label class="dropzone" id="pdrop">${T.icon("upload")}<b id="pdropt"></b><span class="muted small">Images, videos, documents, archives — anything</span>
      <input type="file" id="pfile" multiple hidden></label><div id="pup"></div></div>
    <div class="pbelow"><div class="card"><div class="card-h"><h3 id="plisth"></h3>
      <div class="search">${T.icon("search")}<input class="input" id="pq" placeholder="Search files"></div></div><div id="plist"></div></div></div></div>`;
  const mayChange = (f) => me.role !== "employee" || f.created_by === me.id;
  const folderBtns = (f) => (mayChange(f) ? `<button type="button" class="btn btn-icon" data-frename="${f.id}" title="Rename folder" aria-label="Rename folder">${T.icon("edit")}</button><button type="button" class="btn btn-icon del" data-fdel="${f.id}" title="Delete folder" aria-label="Delete folder">${T.icon("trash")}</button>` : "");
  const folderTile = (f, inside, buttons) => `<div class="pfolder" data-fopen="${f.id}" tabindex="0" title="Open folder"><span class="pfico">${T.icon("folder")}</span><span class="pfname"><b>${T.esc(f.name)}</b><small>${inside.length} file${inside.length === 1 ? "" : "s"}${inside.length ? " · " + T.fmtSize(inside.reduce((n, x) => n + Number(x.size || 0), 0)) : ""}${f.creator ? " · " + T.esc(f.creator) : ""}</small></span><span class="pfbtns">${buttons}</span></div>`;
  // The page lists folders only; files are seen inside one (or in search results). Files uploaded before folders
  // were required have none: they are gathered under "Unsorted files" (id 0) for as long as any are left.
  const draw = () => {
    const list = projectFiles, folders = projectFolders, q = el.querySelector("#pq").value.trim().toLowerCase();
    const unsorted = list.filter((f) => !f.folder_id);
    const folder = projectFolder === 0 ? (unsorted.length ? { id: 0, name: "Unsorted files" } : null) : folders.find((f) => f.id === projectFolder);
    if (!folder) projectFolder = null; // deleted or emptied meanwhile
    el.querySelector("#ptitle").innerHTML = folder ? `<button type="button" class="btn btn-sm" data-fopen="">← All folders</button><h3>${T.icon("folder")}${T.esc(folder.name)}</h3>` : "<h3>Project data</h3>";
    el.querySelector("#pactions").innerHTML = folder ? (folder.id ? folderBtns(folder) : "") : `<button type="button" class="btn primary" data-fnew>${T.icon("plus")}New folder</button>`;
    el.querySelector("#pdropt").textContent = "Drop files here or click to upload";
    el.querySelector("#plisth").textContent = folder ? "Files in this folder" : q ? "Search results" : "Project folders";
    if (!folder && !q) {
      const tiles = folders.map((f) => folderTile(f, list.filter((x) => x.folder_id === f.id), folderBtns(f)));
      if (unsorted.length) tiles.push(folderTile({ id: 0, name: "Unsorted files" }, unsorted, ""));
      el.querySelector("#plist").innerHTML = tiles.length ? `<div class="pgrid" data-fit="folders">${tiles.join("")}</div>` : '<div class="empty">No folders yet — press New folder to make one</div>';
      return;
    }
    // a search at the top level looks through every folder
    const here = folder ? list.filter((f) => (f.folder_id || 0) === folder.id) : list;
    const shown = here.filter((f) => !q || (f.name + " " + f.uploader).toLowerCase().includes(q));
    const where = (f) => (folder ? "" : `<span class="pill">${T.esc(folders.find((x) => x.id === f.folder_id)?.name || "Unsorted files")}</span>`);
    el.querySelector("#plist").innerHTML = shown.length ? `<div class="table-wrap"><table><thead><tr><th>File</th><th>Size</th><th>Uploaded by</th><th>Date</th><th></th></tr></thead><tbody data-fit="files-${projectFolder ?? "all"}">${shown.map((f) => `<tr class="frow" data-open="${f.id}" tabindex="0" title="Click to view">
      <td><span class="row" style="gap:10px">${T.icon(fileIcon(f))}<b style="word-break:break-all">${T.esc(f.name)}</b>${where(f)}</span></td>
      <td>${T.fmtSize(f.size)}</td><td>${T.esc(f.uploader)}</td><td>${T.esc((f.ts || "").slice(0, 16))}</td>
      <td style="white-space:nowrap"><button class="btn btn-sm" data-dl="${f.id}">${T.icon("download")}Download</button>
      ${me.role !== "employee" || f.uploaded_by === me.id ? `<button class="btn btn-icon del" data-rm="${f.id}" title="Delete" aria-label="Delete">${T.icon("trash")}</button>` : ""}</td></tr>`).join("")}</tbody></table></div>`
      : `<div class="empty">${q ? "No files match your search" : "This folder is empty — upload the first file above"}</div>`;
  };
  const refresh = async () => { await loadProject(); draw(); };
  const act = async (fn, ok) => { try { const r = await fn(); await refresh(); if (ok) T.toast(ok); return r; } catch (e) { T.toast(e.message, "err"); } };
  const nameBox = (title, value, submit) => T.modal({ title, submit, body: `<div class="form-grid">${T.field("Folder name", "name", value, "text", "full required maxlength='80'")}</div>` });
  const open = (id) => { projectFolder = id; el.querySelector("#pq").value = ""; draw(); };
  // one handler for the whole page: a live redraw can reuse elements, so nothing is wired to them one by one
  el.onclick = async (e) => {
    const hit = (s) => e.target.closest(`[data-${s}]`);
    if (hit("fnew")) {
      const f = await nameBox("New project folder", "", "Create folder");
      if (f) { const r = await act(() => T.api("/api/project-folders", { method: "POST", body: f }), "Folder created"); if (r) open(r.id); }
    } else if (hit("frename")) {
      const folder = projectFolders.find((x) => x.id == hit("frename").dataset.frename);
      const f = await nameBox("Rename folder", folder.name, "Save");
      if (f) act(() => T.api(`/api/project-folders/${folder.id}`, { method: "PUT", body: f }), "Folder renamed");
    } else if (hit("fdel")) {
      const folder = projectFolders.find((x) => x.id == hit("fdel").dataset.fdel);
      if (projectFiles.some((x) => x.folder_id === folder.id)) return T.toast("Delete the files in this folder first", "err");
      if (await T.confirm("Delete folder", `Delete the empty folder "${folder.name}"?`)) act(() => T.api(`/api/project-folders/${folder.id}`, { method: "DELETE" }), "Folder deleted");
    } else if (hit("dl")) {
      const b = hit("dl"); b.disabled = true;
      try { await T.downloadProjectFile(b.dataset.dl); } catch (er) { T.toast(er.message, "err"); }
      b.disabled = false;
    } else if (hit("rm")) {
      const f = projectFiles.find((x) => x.id == hit("rm").dataset.rm);
      const line = hit("rm").closest("tr");
      if (!(await T.confirm("Delete file", `Delete "${f.name}" for everyone?`))) return;
      line.hidden = true; // off the screen at once
      await act(() => T.api(`/api/project-files/${f.id}`, { method: "DELETE" }), "File deleted");
      line.hidden = false; // the redraw has removed it, or the delete failed and it is still there
    } else if (hit("fopen")) { const id = hit("fopen").dataset.fopen; open(id === "" ? null : Number(id)); }
    else if (hit("open")) T.openProjectFile(projectFiles.find((x) => x.id == hit("open").dataset.open));
  };
  el.onkeydown = (e) => { if (e.key === "Enter" && e.target.matches("[data-open],.pfolder")) e.target.click(); };
  // every upload asks which folder it goes in (the open one is picked already), or makes a new folder for it
  const askFolder = async (files) => {
    await loadProject();
    const folders = projectFolders, open = folders.some((f) => f.id === projectFolder) ? projectFolder : "";
    const names = files.length === 1 ? `“${files[0].name}”` : `${files.length} files`;
    const options = [["", "— Choose a folder —"], ...folders.map((f) => [f.id, f.name]), ["new", "+ New folder"]];
    const f = await T.modal({ title: "Upload to folder", submit: "Upload", body: `<p class="muted small" style="margin-bottom:12px;word-break:break-all">Which folder should ${T.esc(names)} go in?</p>
      <div class="form-grid">${folders.length ? T.select("Folder", "folder", options, open, "full") : '<input type="hidden" name="folder" value="new">'}
      <div class="field full" id="newfolder"><label>New folder name</label><input class="input" name="name" maxlength="80"></div></div>`,
      onOpen: (ov) => {
        const sel = ov.querySelector("select"), box = ov.querySelector("#newfolder"), name = box.querySelector("input");
        const sync = () => { const make = !sel || sel.value === "new"; box.hidden = !make; name.required = make; };
        if (sel) { sel.required = true; sel.onchange = sync; }
        sync();
      } });
    if (!f) return null;
    if (f.folder !== "new") return Number(f.folder) || null;
    const made = await T.api("/api/project-folders", { method: "POST", body: { name: f.name } });
    await refresh();
    return made.id;
  };
  const upload = async (files) => {
    if (!files.length) return;
    let target;
    try { target = await askFolder(files); } catch (e) { return T.toast(e.message, "err"); }
    if (!target) return;
    for (const f of files) {
      const row = document.createElement("div");
      row.className = "uprow";
      row.innerHTML = `<div class="row" style="justify-content:space-between"><b style="word-break:break-all">${T.esc(f.name)}</b><span class="muted small">${T.fmtSize(f.size)}</span></div><div class="bar"><i></i></div><div class="small muted pst">Starting…</div>`;
      el.querySelector("#pup").prepend(row);
      const bar = row.querySelector(".bar i"), st = row.querySelector(".pst");
      T.uploading = (T.uploading || 0) + 1;
      try {
        const { key, upload_url } = await T.api("/api/project-files/sign", { method: "POST", body: { name: f.name } });
        await T.putFile(upload_url, f, (p) => { bar.style.width = Math.round(p * 100) + "%"; st.textContent = `Uploading… ${Math.round(p * 100)}%`; });
        st.textContent = "Saving…";
        await T.api("/api/project-files", { method: "POST", body: { key, name: f.name, size: f.size, type: f.type, folder_id: target } });
        bar.style.width = "100%"; row.classList.add("done"); st.textContent = "Uploaded";
        await refresh();
        setTimeout(() => row.remove(), 4000);
      } catch (e) { row.classList.add("fail"); st.textContent = e.message; T.toast(`${f.name}: ${e.message}`, "err"); }
      finally { T.uploading--; }
    }
  };
  const pick = el.querySelector("#pfile"), drop = el.querySelector("#pdrop");
  pick.onchange = () => { upload([...pick.files]); pick.value = ""; };
  // set as properties (not added as listeners): a live redraw runs this again on the same elements
  drop.ondragenter = drop.ondragover = (e) => { e.preventDefault(); drop.classList.add("over"); };
  drop.ondragleave = () => drop.classList.remove("over");
  drop.ondrop = (e) => { e.preventDefault(); drop.classList.remove("over"); upload([...e.dataTransfer.files]); };
  const search = el.querySelector("#pq");
  if (!search.value && typed) search.value = typed;
  search.oninput = draw;
  draw();
};
T.feedbackList = (list) => list.map((f) => `<div style="padding:8px 12px;margin-top:8px;border-radius:12px;border:1px solid var(--border);background:var(--surface-2)">
  <div class="small muted"><b>${T.esc(f.author)}</b> ${f.kind === "approved" ? "approved this work" : "requested changes"} · ${T.esc(f.ts.slice(0, 16))}</div>
  ${f.text ? `<div style="white-space:pre-wrap">${T.esc(f.text)}</div>` : ""}</div>`).join("");

/* charts */
T.bars = (data, { alt = false, suffix = "" } = {}) => {
  const max = Math.max(1, ...data.map((d) => d.value));
  return `<div class="bars ${data.length > 12 ? "dense" : ""}">${data.map((d) =>
    `<div class="bar"><div class="col ${alt ? "alt" : ""}" data-v="${d.value}${suffix}" style="height:${Math.max(2, (d.value / max) * 100)}%"></div><div class="x">${T.esc(d.label)}</div></div>`).join("")}</div>`;
};
T.donut = (parts, centerLabel = "Total") => {
  const total = parts.reduce((a, p) => a + p.value, 0) || 1;
  const r = 60, C = 2 * Math.PI * r;
  let off = 0;
  const segs = parts.map((p) => {
    const len = (p.value / total) * C;
    const s = `<circle cx="75" cy="75" r="${r}" fill="none" stroke="${p.color}" stroke-width="16" stroke-dasharray="${Math.max(0, len - 3)} ${C}" stroke-dashoffset="${-off}" stroke-linecap="round" transform="rotate(-90 75 75)"/>`;
    off += len; return s;
  }).join("");
  return `<div class="donut-wrap"><div class="donut"><svg viewBox="0 0 150 150" width="150" height="150">
    <circle cx="75" cy="75" r="${r}" fill="none" stroke="var(--surface-2)" stroke-width="16"/>${segs}</svg>
    <div class="center"><div><b>${parts.reduce((a, p) => a + p.value, 0)}</b><small>${centerLabel}</small></div></div></div>
    <div class="legend">${parts.map((p) => `<div><i style="background:${p.color}"></i>${T.esc(p.label)}<span>${p.value}</span></div>`).join("")}</div></div>`;
};
T.stat = (label, value, icon, color, foot = "") =>
  `<div class="card stat c-${color}"><div class="top"><div class="ico">${T.icon(icon)}</div></div>
   <div><div class="val">${value}</div><div class="lbl">${label}</div></div>${foot ? `<div class="foot">${foot}</div>` : ""}</div>`;

/* theme */
T.applyTheme = () => {
  let t = "light";
  try { t = localStorage.getItem("teamo-theme") || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"); } catch (e) {}
  document.documentElement.dataset.theme = t;
};
T.toggleTheme = () => {
  const t = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
  document.documentElement.dataset.theme = t;
  try { localStorage.setItem("teamo-theme", t); } catch (e) {}
  document.querySelector("#themeBtn").innerHTML = T.icon(t === "dark" ? "sun" : "moon");
};
T.applyTheme();

/* ---------------- Live refresh without flicker ----------------
   A live update used to rebuild the whole view (innerHTML), so everything repainted, lost scroll/hover and
   replayed animations. While a live refresh runs, innerHTML writes inside the page are applied as a diff
   instead: nodes that didn't change stay untouched, only the differences are patched. */
T.morph = (el, html) => {
  const next = document.createElement("template");
  next.innerHTML = html;
  // Only attributes and text are patched. A field the user has touched keeps what they typed or picked (the browser
  // stops following the attribute once a field is edited), so a live update never overwrites input in progress.
  const sync = (a, b) => {
    for (const at of [...a.attributes]) if (!b.hasAttribute(at.name)) a.removeAttribute(at.name);
    for (const at of b.attributes) if (a.getAttribute(at.name) !== at.value) a.setAttribute(at.name, at.value);
  };
  const walk = (from, to) => {
    const old = [...from.childNodes], neu = [...to.childNodes];
    for (let i = 0; i < neu.length; i++) {
      const o = old[i], n = neu[i];
      if (!o) { from.appendChild(n); continue; }
      if (o.nodeType !== n.nodeType || o.nodeName !== n.nodeName) { from.replaceChild(n, o); continue; }
      if (o.nodeType !== 1) { if (o.nodeValue !== n.nodeValue) o.nodeValue = n.nodeValue; continue; }
      sync(o, n);
      walk(o, n);
    }
    for (let i = old.length - 1; i >= neu.length; i--) if (!(old[i].nodeType === 1 && old[i].hasAttribute("data-live-keep"))) from.removeChild(old[i]); // data-live-keep: filled in separately after load, so it stays put instead of blanking
  };
  walk(el, next.content);
};
T.liveRoot = null; // set to the page area while a live refresh is running
(() => {
  const d = Object.getOwnPropertyDescriptor(Element.prototype, "innerHTML");
  Object.defineProperty(Element.prototype, "innerHTML", {
    configurable: true,
    get() { return d.get.call(this); },
    set(h) { if (T.liveRoot && T.liveRoot.contains(this) && this.tagName !== "TEMPLATE") T.morph(this, String(h)); else d.set.call(this, h); },
  });
})();

/* Fit to screen: a list marked data-fit="name" shows only the rows that fit and gets page buttons for the rest,
   so the page never scrolls. A chart marked data-zoom is shrunk to fit. Narrow (phone) screens scroll as usual. */
const fitPage = new Map(); // the page each list is on, kept across live updates
T.startFit = (view) => {
  const main = view.closest(".main");
  const px = (v) => parseFloat(v) || 0;
  // room between the top of a box and the bottom of the screen, less the padding and borders that close around it
  const room = (box) => {
    let tail = 0;
    for (let n = box; n && n !== main; n = n.parentElement) {
      const s = getComputedStyle(n);
      tail += px(s.marginBottom) + (n === box ? 0 : px(s.paddingBottom) + px(s.borderBottomWidth));
    }
    return main.getBoundingClientRect().bottom - (box.getBoundingClientRect().top + main.scrollTop) - tail;
  };
  const fit = () => {
    view.querySelectorAll(".pager").forEach((p) => p.remove());
    view.querySelectorAll(".fit-off").forEach((x) => x.classList.remove("fit-off"));
    view.querySelectorAll("[data-zoom]").forEach((z) => (z.style.zoom = ""));
    if (innerWidth <= 900) return;
    view.querySelectorAll("[data-zoom]").forEach((z) => {
      const box = z.parentElement, s = getComputedStyle(box), r = z.getBoundingClientRect();
      if (!r.height) return;
      const k = Math.min(1, (room(box) - px(s.paddingTop) - px(s.paddingBottom) - 2) / r.height, (box.clientWidth - px(s.paddingLeft) - px(s.paddingRight)) / z.scrollWidth);
      if (k < 1) z.style.zoom = Math.max(0.3, k);
    });
    view.querySelectorAll("[data-fit]").forEach((list) => {
      const items = [...list.children];
      if (!items.length || !list.offsetParent) return;
      const rows = []; // items side by side count as one row
      for (const item of items) {
        const r = item.getBoundingClientRect(), last = rows[rows.length - 1];
        if (last && Math.abs(r.top - last.top) < 4) { last.items.push(item); last.bottom = Math.max(last.bottom, r.bottom); }
        else rows.push({ top: r.top, bottom: r.bottom, items: [item] });
      }
      // a dashboard list has a set height and its page buttons sit in the card's title line; other lists run to the
      // bottom of the screen (a table's heading row is above its first line) and keep space for the buttons below
      const inCard = list.classList.contains("scroll"), box = list.closest(".table-wrap") || list;
      const height = inCard ? list.clientHeight : room(box) - (rows[0].top - box.getBoundingClientRect().top);
      const buttons = inCard ? 0 : 42;
      if (rows[rows.length - 1].bottom - rows[0].top <= height + 1) return;
      const pages = [[]];
      let top = rows[0].top;
      for (const row of rows) {
        if (pages[pages.length - 1].length && row.bottom - top > height - buttons) { pages.push([]); top = row.top; }
        pages[pages.length - 1].push(row);
      }
      if (pages.length < 2) return;
      const key = list.dataset.fit, at = Math.min(fitPage.get(key) || 0, pages.length - 1);
      fitPage.set(key, at);
      pages.forEach((page, i) => i !== at && page.forEach((row) => row.items.forEach((x) => x.classList.add("fit-off"))));
      const bar = document.createElement("div");
      bar.className = "pager";
      bar.innerHTML = `<button type="button" class="btn btn-sm" data-pg="-1" ${at ? "" : "disabled"} aria-label="Previous page">${inCard ? "‹" : "‹ Prev"}</button><span>${at + 1} / ${pages.length}</span><button type="button" class="btn btn-sm" data-pg="1" ${at < pages.length - 1 ? "" : "disabled"} aria-label="Next page">${inCard ? "›" : "Next ›"}</button>`;
      bar.dataset.for = key;
      const title = inCard && list.parentElement.querySelector(".card-h");
      if (title) title.querySelector("h3").after(bar);
      else box.after(bar);
    });
  };
  const watch = new MutationObserver((changes) => {
    // the running clocks change every second but never change the layout
    if (changes.every((c) => (c.target.nodeType === 1 ? c.target : c.target.parentElement)?.closest("[data-timer]"))) return;
    run();
  });
  const run = () => { watch.disconnect(); try { fit(); } finally { watch.observe(view, { childList: true, subtree: true }); } };
  view.addEventListener("click", (e) => {
    const b = e.target.closest("[data-pg]");
    if (!b) return;
    e.stopPropagation();
    const key = b.parentElement.dataset.for;
    fitPage.set(key, (fitPage.get(key) || 0) + Number(b.dataset.pg));
    run();
  }, true);
  window.addEventListener("resize", run);
  document.fonts?.ready.then(run);
  run();
};

/* shell: builds sidebar + topbar, routes by hash */
T.shell = ({ me, nav, views, tagline }) => {
  const root = document.getElementById("app");
  const items = nav.filter((n) => !n.perm || me.perms.includes(n.perm));
  root.innerHTML = `<div class="app">
    <div class="side-slot" id="sideSlot"><aside class="sidebar" id="sidebar">
      <div class="brand"><div class="brand-mark" id="brandMark" title="Click to keep the sidebar open or closed" style="cursor:pointer">${T.logo}</div><div class="brand-text"><div class="brand-name">Teamo</div><div class="brand-tag">${T.esc(tagline)}</div></div></div>
      <div class="nav-label">Menu</div>
      <nav class="nav">${items.map((n) => `<a data-view="${n.id}" title="${T.esc(n.label)}">${T.icon(n.icon)}<span>${n.label}</span></a>`).join("")}
        <a class="logout" id="logoutBtn" title="Logout">${T.icon("logout")}<span>Logout</span></a></nav>
      <div class="side-card">${T.avatar(me.user)}<div><div class="who">${T.esc(me.user.name)}</div><div class="role">${T.roleName(me.user)}</div></div></div>
    </aside></div>
    <div class="scrim" id="scrim"></div>
    <main class="main">
      <header class="topbar">
        <button class="icon-btn menu-btn" id="menuBtn">${T.icon("menu")}</button>
        <div><h1 id="pageTitle">Dashboard</h1><div class="sub" id="pageSub"></div></div>
        <div class="spacer"></div>
        <div class="clock" title="Company time${T.timezone ? " (" + T.timezone + ")" : ""}">${T.icon("clock")}<b id="clockT"></b><span id="clockD"></span></div>
        <button class="icon-btn" id="themeBtn" title="Toggle theme">${T.icon(document.documentElement.dataset.theme === "dark" ? "sun" : "moon")}</button>
      </header>
      <section class="content" id="view"></section>
    </main></div>`;

  const tick = () => {
    const d = T.now();
    document.getElementById("clockT").textContent = d.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" });
    document.getElementById("clockD").textContent = d.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" });
  };
  tick(); setInterval(tick, 15000);

  const sb = document.getElementById("sidebar"), scrim = document.getElementById("scrim");
  const closeNav = () => { sb.classList.remove("open"); scrim.classList.remove("open"); };
  document.getElementById("menuBtn").onclick = () => { sb.classList.add("open"); scrim.classList.add("open"); };
  scrim.onclick = closeNav;
  // Sidebar shows icons only; it opens while the pointer is over it and closes when the pointer leaves.
  // The page resizes with it (wide when it is closed, narrower when it is open).
  // Clicking the logo keeps it open, clicking again closes it back to icons.
  const slot = document.getElementById("sideSlot"), mark = document.getElementById("brandMark");
  const mobile = () => matchMedia("(max-width:900px)").matches;
  let pinned = false, fit;
  try { pinned = localStorage.getItem("teamo-sb-pin") === "1"; } catch (e) { /* ignore */ }
  const setOpen = (v) => {
    sb.classList.toggle("collapsed", !v); slot.classList.toggle("pinned", v);
    clearTimeout(fit); fit = setTimeout(() => window.dispatchEvent(new Event("resize")), 240); // let charts/tables re-fit
  };
  setOpen(pinned);
  sb.onmouseenter = () => { if (!mobile()) setOpen(true); };
  sb.onmouseleave = () => { if (!mobile() && !pinned) setOpen(false); };
  mark.onclick = () => { pinned = !pinned; setOpen(pinned); try { localStorage.setItem("teamo-sb-pin", pinned ? "1" : "0"); } catch (e) { /* ignore */ } };
  document.getElementById("themeBtn").onclick = T.toggleTheme;
  document.getElementById("logoutBtn").onclick = async () => { await T.api("/api/logout", { method: "POST" }); location.href = T.loginUrl(); };
  root.querySelectorAll(".nav a[data-view]").forEach((a) => (a.onclick = () => { location.hash = a.dataset.view; closeNav(); }));

  // live updates: a Supabase Realtime broadcast fires on every write anywhere in the
  // app (server/db.js's execute() sends it), replacing the old /api/pulse version-number
  // poll — which can't exist as written server-side anyway, since Netlify Functions don't
  // share process memory between invocations the way the old DATA_VERSION global did.
  // Bursts of writes (e.g. saving several settings keys at once) are coalesced into one
  // re-render, and a re-render never interrupts active typing or an open dialog.
  let activeItem = null, activeView = null, pulseDebounce;
  const triggerLiveRefresh = () => {
    if (!activeItem || !activeView || document.hidden || T.uploading) return; // a live re-render would wipe running upload bars
    if (document.querySelector(".overlay")) { T.onLive && T.onLive(); return; } // an open popup refreshes itself instead of the page behind it
    liveRender(false);
  };
  // Redraws the open page in place: only what changed is patched, so nothing blanks or jumps. One redraw runs at a
  // time (two at once would make the second one rebuild the page); changes that arrive meanwhile get one more pass.
  let liveBusy = false, liveAgain = null;
  const liveRender = async (afterAction) => {
    if (liveBusy) { liveAgain = !!(liveAgain || afterAction); return; }
    liveBusy = true;
    for (let after = afterAction; after !== null; after = liveAgain, liveAgain = null) {
      const view = activeView, item = activeItem;
      if (!view || !item) break;
      T.liveRoot = view;
      try {
        await views[item.id](view);
        // after something the viewer just did, drop-downs go back to what the server now says
        if (after) view.querySelectorAll("select").forEach((s) => { const o = [...s.options].find((x) => x.defaultSelected) || s.options[0]; if (o) s.value = o.value; });
      } catch (e) { /* keep showing what is there; the next change or timed check tries again */ }
      T.liveRoot = null;
    }
    liveBusy = false;
  };
  (async () => {
    try {
      const cfg = await fetch("/api/public-config").then((r) => r.json());
      window.supabase.createClient(cfg.supabase_url, cfg.supabase_anon_key)
        .channel("pulse")
        .on("broadcast", { event: "changed" }, () => { clearTimeout(pulseDebounce); pulseDebounce = setTimeout(() => { triggerLiveRefresh(); T.notify?.(); }, 400); })
        .subscribe();
      window.supabase.createClient(cfg.supabase_url, cfg.supabase_anon_key)
        .channel("chat").on("broadcast", { event: "changed" }, () => T.onChatPing?.()).subscribe();
    } catch (e) { /* live updates are a nice-to-have; views still work without them */ }
  })();
  // A broadcast that arrives while this tab is in the background is deliberately skipped
  // (triggerLiveRefresh's document.hidden check) to avoid wasted work — but nothing then
  // retroactively catches it up, so without this the view would sit stale until some
  // unrelated future change happens to fire another broadcast, or the user refreshes by
  // hand. Catch up once, right when the tab becomes visible again.
  document.addEventListener("visibilitychange", () => { if (!document.hidden) triggerLiveRefresh(); });

  let refreshTimer;
  const route = async () => {
    clearInterval(refreshTimer);
    T.liveRoot = null;
    activeItem = null; activeView = null;
    const id = location.hash.slice(1) || items[0].id;
    const item = items.find((n) => n.id === id) || items[0];
    root.querySelectorAll(".nav a[data-view]").forEach((a) => a.classList.toggle("active", a.dataset.view === item.id));
    document.getElementById("pageTitle").textContent = item.title || item.label;
    document.getElementById("pageSub").textContent = item.sub || "";
    const view = document.createElement("div"); // a fresh box per page, so a page still loading can't overwrite the next one
    document.getElementById("view").replaceChildren(view);
    view.innerHTML = `<div class="grid g-4">${'<div class="skeleton"></div>'.repeat(4)}</div>`;
    try {
      await views[item.id](view);
      view.firstElementChild?.classList.add("view");
      activeItem = item; activeView = view;
      // live nudges redraw at once; this timed check covers a missed one (the chat page keeps itself up to date)
      if (item.id !== "chat") refreshTimer = setInterval(triggerLiveRefresh, item.refresh || 30000);
    } catch (e) {
      view.innerHTML = `<div class="card empty">${T.icon("alert")}<p class="mt">${T.esc(e.message)}</p></div>`;
    }
  };
  T.reload = () => (activeView ? liveRender(true) : route()); // after an action: update in place, no loading flash
  window.addEventListener("hashchange", route);
  T.reopen = route; // draw the current page from scratch (used when the bell points at it)
  route();
  T.startFit(document.getElementById("view"));
  T.startChatBadge?.();
  T.startNotifications?.();
};

// my own name or photo changed: update the sidebar card and the open page without reloading
T.refreshMe = async () => {
  const me = await T.api("/api/me");
  Object.assign(T.me.user, me.user);
  const card = document.querySelector(".side-card");
  if (card) card.innerHTML = `${T.avatar(T.me.user)}<div><div class="who">${T.esc(T.me.user.name)}</div><div class="role">${T.roleName(T.me.user)}</div></div>`;
  T.onLive?.();
  T.reload?.();
};

T.boot = async (expected, start) => {
  try {
    const me = await T.api("/api/me");
    T.syncClock(me.server_time); T.timezone = me.timezone;
    if (expected === "employee" ? me.user.role !== "employee" : me.user.role === "employee") { location.href = T.loginUrl(expected === "employee" ? "employee" : "admin"); return; }
    T.me = me;
    try { localStorage.setItem("teamo-panel", expected === "employee" ? "employee" : "admin"); } catch (e) {}
    T.takePendingInvite?.(); // before the first page is drawn, so a group link lands straight on the chat page
    start(me);
  } catch (e) { location.href = T.loginUrl(expected === "employee" ? "employee" : "admin"); }
};
