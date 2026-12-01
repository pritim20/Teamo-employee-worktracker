/* Teamo – Chat page (same in both panels): direct messages, my groups, invitations, join requests */
let chatId = null, chatSection = "dms", chatTimer = null, chatPingTimer = null;
const CHAT_SECTIONS = [["dms", "Direct messages", "chat"], ["groups", "My groups", "users"], ["invites", "Invitations", "mail"], ["requests", "Join requests", "clock"]];
const chatDrafts = new Map();

/* unread messages + open invitations + requests waiting for me, shown on the sidebar */
T.chatBadge = async () => {
  const link = document.querySelector('.nav a[data-view="chat"]');
  if (!link || document.hidden) return;
  try {
    const n = await T.api("/api/chat/summary"), total = n.unread + n.invites + n.requests;
    T.setChatCounts?.(n);
    let b = link.querySelector(".nbadge");
    if (!total) return b?.remove();
    if (!b) { b = document.createElement("i"); b.className = "nbadge"; link.appendChild(b); }
    b.textContent = total > 99 ? "99+" : total;
  } catch (e) { /* the badge catches up on the next check */ }
};
// the server announces "something changed in chat": refresh the open chat page and the badge right away
T.onChatPing = () => {
  clearTimeout(chatPingTimer);
  chatPingTimer = setTimeout(() => {
    const root = document.querySelector("[data-chat]");
    if (root && !document.hidden) root.refresh(true).finally(T.chatBadge); else T.chatBadge();
  }, 250);
};
// opens the chat page on one of its sections (used by the notification bell)
T.openChatSection = (section) => {
  chatSection = section;
  if (location.hash !== "#chat") location.hash = "chat";
  else document.querySelector(`[data-tabs] [data-s="${section}"]`)?.click();
};
T.startChatBadge = () => { T.chatBadge(); setInterval(T.chatBadge, 30000); };

/* ---- group links: preview first, then "Request to join" (like other messengers) ---- */
let pendingInvite = null;
// a link opened from outside is remembered by the sign-in page; take it once the dashboard has loaded
T.takePendingInvite = () => {
  let invite;
  try { invite = JSON.parse(localStorage.getItem("teamo-chat-invite")); localStorage.removeItem("teamo-chat-invite"); } catch (e) { return; }
  if (!invite?.token || Date.now() - invite.at > 3600e3) return;
  pendingInvite = invite.token;
  history.replaceState(null, "", "#chat"); // no hashchange, so the page is drawn once
};
// The token of a Teamo group link, or null for any other address. The host is not compared: the same Teamo is reached
// as localhost, by its network address or by its web address, and a link made on one must open on the others.
const inviteToken = (href) => {
  try { const u = new URL(href, location.href), t = u.searchParams.get("chat"); return /^https?:$/.test(u.protocol) && u.pathname === "/" && /^[A-Za-z0-9_-]{24}$/.test(t || "") ? t : null; }
  catch (e) { return null; }
};
// shows the group a link leads to on the Chat page, in this same tab and sign-in
T.showInvite = (token) => {
  const root = document.querySelector("[data-chat]");
  if (root) return root.invite(token);
  pendingInvite = token;
  location.hash = "chat";
};
// a group link clicked inside Teamo never leaves the page
document.addEventListener("click", (e) => {
  const a = e.target.closest("a[href]"), token = a && inviteToken(a.href);
  if (!token || e.button || e.ctrlKey || e.metaKey || e.shiftKey) return;
  e.preventDefault();
  T.showInvite(token);
});
// message text with web addresses turned into links; everything is escaped, and only http(s) is linked
const linkify = (text) => text.split(/(https?:\/\/[^\s<>"']+)/g).map((part, i) => {
  if (!(i % 2)) return T.esc(part);
  const url = part.replace(/[.,;:!?)\]}]+$/, ""), tail = part.slice(url.length);
  return `<a href="${T.esc(url)}"${inviteToken(url) ? "" : ' target="_blank" rel="noopener noreferrer"'}>${T.esc(url)}</a>${T.esc(tail)}`;
}).join("");

T.chatView = async (el) => {
  const existing = el.querySelector("[data-chat]");
  if (existing) return existing.refresh(true); // live update: refresh in place
  el.innerHTML = `<div class="card chat" data-chat><aside class="chat-side"><nav class="otabs chat-tabs" data-tabs></nav>
      <div class="chat-side-h"><h3 data-title></h3><span data-new></span></div>
      <div class="chat-search"><input class="input" data-search placeholder="Search" autocomplete="off"></div>
      <div class="chat-list" data-list><div class="muted small" style="padding:12px">Loading…</div></div></aside>
    <section class="chat-main"><header class="chat-head" data-head></header><div class="chat-msgs" data-msgs></div><div class="chat-up muted small" data-up hidden></div>
    <form class="chat-form" data-form hidden><button type="button" class="btn btn-icon" data-act="attach" title="Share a file" aria-label="Share a file">${T.icon("clip")}</button><input type="file" data-file hidden>
      <textarea class="input" name="text" rows="1" maxlength="2000" placeholder="Write a message…" title="Enter sends · Shift + Enter starts a new line"></textarea><button class="btn primary">Send</button></form></section></div>`;
  const root = el.querySelector("[data-chat]"), $ = (s) => root.querySelector(`[data-${s}]`);
  let data = null, open = null, drawn = "", search = "", loading = null, menuOpen = false, invite = null; // invite: a group opened from its link, not joined yet
  const input = () => $("form").elements.text;
  const person = (id) => data?.people.find((p) => p.id === id);
  const api = (url, method = "POST", body) => T.api(`/api/chat${url}`, { method, body: body || (method === "POST" ? {} : undefined) });
  const act = async (fn, ok) => { try { const r = await fn(); if (ok) T.toast(ok); return r || true; } catch (e) { T.toast(e.message, "err"); } };
  const when = (ts) => (ts.slice(0, 10) === T.today() ? "" : T.fmtDate(ts.slice(0, 10)) + " · ") + T.fmtTime(ts.slice(11, 16));
  const dayName = (d) => (d === T.today() ? "Today" : d === T.addDays(T.today(), -1) ? "Yesterday" : T.fmtDate(d));
  const count = (n) => (n ? `<i class="nbadge">${n > 99 ? "99+" : n}</i>` : "");
  const none = (text) => `<div class="muted small" style="padding:12px">${text}</div>`;

  /* ---- left side ---- */
  const conv = (g) => `<button type="button" class="chat-item${g.id === chatId ? " on" : ""}" data-g="${g.id}">${g.kind === "dm" ? T.avatar(person(g.peer) || { name: g.name }, "sm") : `<span class="chat-ico">${T.icon("users")}</span>`}
    <span class="chat-text"><span class="chat-line"><b>${T.esc(g.name)}</b>${g.team ? '<span class="pill">Team</span>' : ""}</span>
    <small>${g.last ? `${g.kind === "dm" ? "" : T.esc((g.last.author || "").split(" ")[0]) + ": "}${T.esc(g.last.text.slice(0, 60))}` : g.kind === "dm" ? "No messages yet" : `${g.size} member${g.size === 1 ? "" : "s"}`}</small></span>${count(g.unread)}</button>`;
  const card = (title, sub, buttons, avatar = `<span class="chat-ico">${T.icon("users")}</span>`) => `<div class="chat-card">${avatar}<span class="chat-text"><b>${T.esc(title)}</b><small>${sub}</small><span class="chat-btns">${buttons}</span></span></div>`;
  const btn = (attrs, label, cls = "") => `<button type="button" class="btn btn-sm ${cls}" ${attrs}>${label}</button>`;
  const head = (text) => `<div class="chat-group-h">${text}</div>`;
  const drawSide = () => {
    if (!data) return;
    const q = search.trim().toLowerCase(), has = (s) => !q || s.toLowerCase().includes(q);
    const totals = { dms: data.dms.reduce((n, g) => n + g.unread, 0), groups: data.groups.reduce((n, g) => n + g.unread, 0), invites: data.invites.length, requests: data.requests.length };
    $("tabs").innerHTML = CHAT_SECTIONS.map(([k, label, icon]) => `<button type="button" data-s="${k}" class="${k === chatSection ? "on" : ""}" title="${label}" aria-label="${label}">${T.icon(icon)}${count(totals[k])}</button>`).join("");
    $("title").textContent = CHAT_SECTIONS.find(([k]) => k === chatSection)[1];
    $("new").innerHTML = chatSection === "dms" ? btn('data-act="newdm"', `${T.icon("plus")}New`, "primary") : chatSection === "groups" && data.can_create ? btn('data-act="newgroup"', `${T.icon("plus")}New group`, "primary")
      : chatSection === "invites" && (data.can_create || data.invitable.length) ? btn('data-act="sendinvite"', `${T.icon("plus")}Send invite`, "primary") : "";
    let html = "";
    if (chatSection === "dms") html = data.dms.filter((g) => has(g.name)).map(conv).join("") || none(q ? "No matching chats" : "No direct messages yet. Press New to message someone.");
    if (chatSection === "groups") {
      const mine = data.groups.filter((g) => has(g.name)), other = data.discover.filter((g) => has(g.name));
      html = (mine.map(conv).join("") || none(q ? "No matching groups" : "You're not in a group yet."))
        + (other.length ? head("Other groups") + other.map((g) => card(g.name, `${g.size} member${g.size === 1 ? "" : "s"}`,
          g.invited ? btn('data-s="invites"', "See invitation", "primary") : g.requested ? btn(`data-act="unrequest" data-id="${g.id}"`, "Cancel request") : btn(`data-act="request" data-id="${g.id}"`, "Request to join", "primary"))).join("") : "");
    }
    if (chatSection === "invites") {
      const received = data.invites.filter((i) => has(i.name)).map((i) => card(i.name, `Invited by ${T.esc(i.by || "—")} · ${when(i.ts)}`,
        btn(`data-act="accept" data-id="${i.group_id}"`, "Accept", "primary") + btn(`data-act="decline" data-id="${i.group_id}"`, "Decline"))).join("");
      const sent = data.sent_invites.filter((i) => has(i.name + " " + (person(i.user_id)?.name || ""))).map((i) => { const p = person(i.user_id) || { name: "Someone" };
        return card(p.name, `invited to <b>${T.esc(i.name)}</b> · not answered yet`, btn(`data-act="cancelinvite" data-id="${i.group_id}" data-u="${i.user_id}"`, "Cancel invite"), T.avatar(p, "sm")); }).join("");
      html = (received ? head("Received") + received : "") + (sent ? head("Sent") + sent : "")
        || none(data.invitable.length ? "No invitations yet. Press Send invite to invite someone to a group." : "No invitations waiting for you.");
    }
    if (chatSection === "requests") {
      const waiting = data.requests.filter((r) => has(r.name + " " + (person(r.user_id)?.name || ""))), mine = data.sent.filter((r) => has(r.name));
      html = (waiting.length ? head("Waiting for your approval") + waiting.map((r) => { const p = person(r.user_id) || { name: "Someone" };
        return card(p.name, `wants to join <b>${T.esc(r.name)}</b> · ${when(r.ts)}`, btn(`data-act="approve" data-id="${r.group_id}" data-u="${r.user_id}"`, "Approve", "primary") + btn(`data-act="reject" data-id="${r.group_id}" data-u="${r.user_id}"`, "Decline"), T.avatar(p, "sm")); }).join("") : "")
        + (mine.length ? head("Your requests") + mine.map((r) => card(r.name, "Pending — waiting for the team lead or an admin", btn(`data-act="unrequest" data-id="${r.group_id}"`, "Cancel request"))).join("") : "")
        || none("No pending join requests.");
    }
    $("list").innerHTML = html;
  };

  /* ---- conversation ---- */
  const drawHead = () => {
    const o = open;
    $("head").innerHTML = o ? `${o.kind === "dm" ? T.avatar(o.peer || { name: o.name }) : ""}<div style="min-width:0"><h3>${T.esc(o.name)}</h3><span class="muted small">${o.kind === "dm" ? T.esc(o.peer ? `${T.roleName(o.peer)}${o.peer.designation ? " · " + o.peer.designation : ""}` : "") : `${o.members.length} member${o.members.length === 1 ? "" : "s"}${o.member ? "" : " · you're viewing as admin"}`}</span></div><div class="grow"></div>
      ${o.kind === "dm" ? "" : `${btn('data-act="members"', `${T.icon("users")}Members`)}${o.can_manage ? btn('data-act="share"', "Share link") : ""}
      ${o.can_rename ? `<button type="button" class="btn btn-icon" data-act="rename" title="Rename group" aria-label="Rename group">${T.icon("edit")}</button>` : ""}
      ${o.can_leave ? `<button type="button" class="btn btn-icon" data-act="leave" title="Leave group" aria-label="Leave group">${T.icon("logout")}</button>` : ""}
      ${o.can_delete ? `<button type="button" class="btn btn-icon del" data-act="delete" title="Delete group" aria-label="Delete group">${T.icon("trash")}</button>` : ""}`}
      <div class="chat-menu"><button type="button" class="btn btn-icon" data-act="menu" title="More options" aria-label="More options" aria-haspopup="menu" aria-expanded="${menuOpen}">${T.icon("dots")}</button>
        <div class="chat-drop" role="menu"${menuOpen ? "" : " hidden"}><button type="button" role="menuitem" data-act="close">${T.icon("x")}Close chat</button></div></div>` : "";
    $("head").hidden = !o;
    $("form").hidden = !o || !o.can_send;
  };
  const bubble = (m) => {
    const mine = m.user_id === T.me.user.id, del = !m.deleted && (mine || open.can_manage);
    return `<div class="msg${mine ? " mine" : ""}${m.deleted ? " gone" : ""}"><small><b>${mine ? "You" : T.esc(m.author || "Former member")}</b> · ${T.fmtTime(m.ts.slice(11, 16))}${del ? ` <button type="button" class="msg-del" data-act="delmsg" data-id="${m.id}" title="Delete message" aria-label="Delete message">${T.icon("trash")}</button>` : ""}</small>
      <div>${m.deleted ? "Message deleted" : `${m.file_name ? `<button type="button" class="msg-file" data-act="file" data-id="${m.id}">${T.icon("clip")}<span>${T.esc(m.file_name)}<em>${T.fmtSize(m.file_size)}</em></span></button>` : ""}${m.text ? `<p>${linkify(m.text)}</p>` : ""}`}</div></div>`;
  };
  const drawMessages = (fresh) => {
    const key = `${open.id}|${open.can_manage}|${open.messages.map((m) => `${m.id}${m.deleted ? "x" : ""}`).join()}`;
    if (key === drawn) return;
    const box = $("msgs"), atEnd = fresh || box.scrollHeight - box.scrollTop - box.clientHeight < 60;
    let day = "";
    const html = open.messages.map((m) => { const d = m.ts.slice(0, 10), sep = d !== day ? `<div class="msg-day"><span>${dayName(d)}</span></div>` : ""; day = d; return sep + bubble(m); }).join("")
      || '<div class="chat-empty muted">No messages yet. Say hello 👋</div>';
    box.replaceChildren(); box.insertAdjacentHTML("beforeend", html); drawn = key;
    if (atEnd) box.scrollTop = box.scrollHeight;
  };
  const closeChat = (note = "Pick a chat on the left to start talking.") => {
    open = null; menuOpen = false; drawn = ""; drawHead(); $("msgs").replaceChildren(); $("msgs").insertAdjacentHTML("beforeend", `<div class="chat-empty muted">${T.icon("chat")}<p>${note}</p></div>`);
  };

  const loadMessages = async () => {
    const gid = chatId;
    if (!gid) return;
    try {
      const d = await T.api(`/api/chat/groups/${gid}`);
      if (!root.isConnected || gid !== chatId) return;
      const fresh = open?.id !== gid;
      open = d; drawHead(); drawMessages(fresh);
      const g = data && [...data.dms, ...data.groups].find((x) => x.id === gid);
      if (g?.unread) { g.unread = 0; drawSide(); T.chatBadge(); }
    } catch (e) {
      if (root.isConnected && gid === chatId && /not found/i.test(e.message)) { chatId = null; closeChat("You no longer have access to that chat."); loadData().catch(() => {}); }
    }
  };
  const loadData = async () => {
    const d = await T.api("/api/chat");
    if (!root.isConnected) return;
    data = d;
    d.people.forEach((p) => T.peopleCache.set(p.id, p));
    if (chatId && ![...d.dms, ...d.groups].some((g) => g.id === chatId) && open?.id !== chatId) chatId = null;
    drawSide();
    if (invite) followInvite(); else if (!chatId) closeChat();
  };
  // one refresh at a time; a request that arrives meanwhile runs right after
  let again = false;
  root.refresh = (all) => {
    if (loading) { again = again || all || false; return loading; }
    loading = (async () => { if (all) await loadData(); await loadMessages(); })().catch(() => {}).finally(() => { loading = null; if (again !== false) { again = false; if (root.isConnected) root.refresh(true); } });
    return loading;
  };
  const select = (id) => {
    if (open) chatDrafts.set(open.id, input().value);
    chatId = id; open = null; drawn = ""; menuOpen = false; invite = null; drawHead(); $("msgs").replaceChildren(); $("form").hidden = true;
    input().value = chatDrafts.get(id) || ""; fit(); drawSide(); loadMessages();
  };

  /* ---- a group opened from its link: ask to join, then wait for the team lead or an admin ---- */
  const drawInvite = () => {
    const g = invite;
    const note = { can_join: "You can join this group now.", can_request: g.declined ? "Your request was declined. You can send it again." : "The team lead or an admin has to accept your request before you can read and send messages.",
      requested: "Waiting for the team lead or an admin to accept your request. The chat opens here as soon as they do." }[g.status];
    const [action, label, cls] = { can_join: ["invitejoin", "Join group", "primary"], can_request: ["invitejoin", "Request to join", "primary"], requested: ["invitecancel", "Cancel request", ""] }[g.status];
    const about = `${g.team ? "Team chat" : "Group chat"} · ${g.size} member${g.size === 1 ? "" : "s"}${g.lead ? ` · Led by ${T.esc(g.lead)}` : ""}`;
    $("head").innerHTML = `<div style="min-width:0"><h3>${T.esc(g.name)}</h3><span class="muted small">${about}</span></div><div class="grow"></div><button type="button" class="btn btn-icon" data-act="close" title="Close chat" aria-label="Close chat">${T.icon("x")}</button>`;
    $("head").hidden = false; $("form").hidden = true;
    $("msgs").innerHTML = `<div class="invite"><span class="invite-ico">${T.icon(g.status === "requested" ? "clock" : "users")}</span><h2>${T.esc(g.name)}</h2><div class="muted">${about}</div>
      ${g.faces.length ? `<div class="avatars">${g.faces.map((f) => T.avatar(f, "sm")).join("")}${g.size > g.faces.length ? `<span class="invite-more">+${g.size - g.faces.length}</span>` : ""}</div>` : ""}
      <p class="muted small" role="status">${note}</p><button type="button" class="btn ${cls} lg" data-act="${action}">${label}</button></div>`;
  };
  // each refresh moves the waiting screen on: accepted opens the chat, declined offers to ask again
  const followInvite = () => {
    const g = invite;
    if (data.groups.some((x) => x.id === g.id && x.member)) {
      T.toast(g.status === "requested" ? `Your request was accepted — welcome to “${g.name}”` : `You're in “${g.name}”`);
      chatSection = "groups"; select(g.id); T.chatBadge(); return;
    }
    const status = data.invites.some((i) => i.group_id === g.id) ? "can_join" : data.sent.some((r) => r.group_id === g.id) ? "requested" : g.status === "can_join" ? "can_join" : "can_request";
    if (status === g.status) return;
    g.declined = g.status === "requested" && status === "can_request";
    g.status = status; drawInvite();
  };
  root.invite = async (token) => {
    let g;
    try { g = await api("/link-info", "POST", { token }); } catch (e) { return T.toast(e.message, "err"); }
    if (!root.isConnected) return;
    chatSection = "groups";
    if (g.status === "member") { if (!data) await root.refresh(true); return select(g.id); }
    if (open) chatDrafts.set(open.id, input().value);
    chatId = null; open = null; drawn = ""; menuOpen = false; invite = { ...g, token };
    input().value = ""; drawSide(); drawInvite();
  };

  /* ---- dialogs ---- */
  const line = (p, right = "") => `<div class="chat-pick">${T.avatar(p, "sm")}<span><b>${T.esc(p.name)}</b><small class="muted">${T.esc(T.roleName(p))}${p.designation ? " · " + T.esc(p.designation) : ""}</small></span>${right}</div>`;
  const newDm = () => {
    let ov;
    const others = data.people.filter((p) => p.id !== T.me.user.id);
    const list = (q) => others.filter((p) => `${p.name} ${p.designation || ""}`.toLowerCase().includes(q.toLowerCase())).map((p) => line(p, btn(`data-dm="${p.id}"`, "Message", "primary"))).join("") || none("Nobody found");
    T.modal({ title: "New message", submit: "", body: `<input class="input" data-find placeholder="Search people" style="margin-bottom:10px"><div class="chat-picks" data-found>${list("")}</div>`, onOpen: (o) => {
      ov = o;
      o.querySelector("[data-find]").oninput = (e) => (o.querySelector("[data-found]").innerHTML = list(e.target.value));
      o.addEventListener("click", async (e) => { const b = e.target.closest("[data-dm]"); if (!b) return; b.disabled = true;
        const r = await act(() => api("/dm", "POST", { user_id: b.dataset.dm }));
        ov.querySelector("[data-x]").click();
        if (r) { chatSection = "dms"; await loadData(); select(r.id); } });
    } });
  };
  const newGroup = async () => {
    const f = await T.modal({ title: "New chat group", submit: "Create group", body: `<div class="form-grid">${T.field("Group name", "name", "", "text", "full required maxlength='80'")}
      <div class="field full"><label>Members</label><div class="chat-picks">${data.people.filter((p) => p.id !== T.me.user.id).map((p) => `<label class="chat-pick">${T.avatar(p, "sm")}<span><b>${T.esc(p.name)}</b><small class="muted">${T.esc(T.roleName(p))}</small></span><input type="checkbox" name="members[]" value="${p.id}"></label>`).join("") || '<span class="muted">Nobody else to add yet</span>'}</div></div></div>` });
    if (!f) return;
    const r = await act(() => api("/groups", "POST", f), "Group created");
    if (r) { chatSection = "groups"; await loadData(); select(r.id); }
  };
  // pick a group, tick the people, send: they answer under Invitations on their own screen
  const sendInvite = async () => {
    if (!data.invitable.length) return T.toast("Create a group first, under My groups", "err");
    const choices = (gid) => {
      const g = data.invitable.find((x) => x.id === gid), taken = new Set([...g.member_ids, ...data.sent_invites.filter((i) => i.group_id === gid).map((i) => i.user_id)]);
      return data.people.filter((p) => !taken.has(p.id) && p.id !== T.me.user.id).map((p) => `<label class="chat-pick">${T.avatar(p, "sm")}<span><b>${T.esc(p.name)}</b><small class="muted">${T.esc(T.roleName(p))}${p.designation ? " · " + T.esc(p.designation) : ""}</small></span><input type="checkbox" name="members[]" value="${p.id}"></label>`).join("")
        || '<div class="muted small">Everyone is already in this group or invited to it.</div>';
    };
    const first = data.invitable.find((g) => g.id === chatId) || data.invitable[0];
    const f = await T.modal({ title: "Send invitation", submit: "Send invitation", body: `<div class="form-grid">
      <div class="field full"><label>Group</label><select class="input" name="group_id">${data.invitable.map((g) => `<option value="${g.id}"${g.id === first.id ? " selected" : ""}>${T.esc(g.name)}</option>`).join("")}</select></div>
      <div class="field full"><label>People to invite</label><div class="chat-picks" data-people>${choices(first.id)}</div></div></div>`,
      onOpen: (o) => (o.querySelector("[name=group_id]").onchange = (e) => (o.querySelector("[data-people]").innerHTML = choices(Number(e.target.value)))) });
    if (!f) return;
    const ids = f.members || [];
    if (!ids.length) return T.toast("Tick at least one person", "err");
    await act(async () => { for (const user_id of ids) await api(`/groups/${f.group_id}/invites`, "POST", { user_id }); }, ids.length === 1 ? "Invitation sent" : `${ids.length} invitations sent`);
    await root.refresh(true);
  };
  const members = () => {
    let ov;
    const gid = open.id;
    const body = () => {
      const inside = new Set(open.members.map((m) => m.id)), asked = new Set(open.invited.map((m) => m.id));
      const others = data.people.filter((p) => !inside.has(p.id) && !asked.has(p.id));
      const choose = (attr, label) => `<select class="input" ${attr}><option value="">${label}</option>${others.map((p) => `<option value="${p.id}">${T.esc(p.name)} — ${T.esc(T.roleName(p))}</option>`).join("")}</select>`;
      return `${open.can_manage ? `<div class="chat-add">${choose("data-addm", "Add a member now…")}${choose("data-invite", "Send an invitation…")}</div>` : ""}
        <div class="chat-picks">${open.members.map((m) => line({ ...m, designation: m.id === open.lead_id ? "Leads this team" : m.designation },
          (m.id !== T.me.user.id ? btn(`data-dm="${m.id}"`, "Message") : "") + (open.can_manage && m.id !== T.me.user.id ? btn(`data-rmm="${m.id}"`, "Remove") : ""))).join("")}
        ${open.invited.length ? head("Invited, not answered yet") + open.invited.map((m) => line(person(m.id) || m, btn(`data-uninvite="${m.id}"`, "Cancel"))).join("") : ""}</div>`;
    };
    const change = async (fn, ok) => {
      await act(fn, ok);
      await loadData(); await loadMessages();
      if (open?.id === gid && ov.isConnected) ov.querySelector("[data-mbox]").innerHTML = body(); else ov.querySelector("[data-x]")?.click();
    };
    T.modal({ title: `Members · ${open.name}`, submit: "", body: `<div data-mbox>${body()}</div>`, onOpen: (o) => {
      ov = o;
      o.addEventListener("change", (e) => {
        const add = e.target.closest("[data-addm]"), inv = e.target.closest("[data-invite]");
        if (add?.value) change(() => api(`/groups/${gid}/members`, "POST", { user_id: add.value }), "Member added");
        if (inv?.value) change(() => api(`/groups/${gid}/invites`, "POST", { user_id: inv.value }), "Invitation sent");
      });
      o.addEventListener("click", async (e) => {
        const rm = e.target.closest("[data-rmm]"), un = e.target.closest("[data-uninvite]"), dm = e.target.closest("[data-dm]");
        if (rm) { rm.disabled = true; change(() => api(`/groups/${gid}/members/${rm.dataset.rmm}`, "DELETE"), "Member removed"); }
        if (un) { un.disabled = true; change(() => api(`/groups/${gid}/invites/${un.dataset.uninvite}`, "DELETE"), "Invitation cancelled"); }
        if (dm) { const r = await act(() => api("/dm", "POST", { user_id: dm.dataset.dm })); o.querySelector("[data-x]").click(); if (r) { chatSection = "dms"; await loadData(); select(r.id); } }
      });
    } });
  };
  const share = async () => {
    const gid = open.id, link = (t) => `${location.origin}/?chat=${t}`;
    const r = await act(() => api(`/groups/${gid}/link`));
    if (!r) return;
    T.modal({ title: `Share link · ${open.name}`, submit: "", body: `<p class="muted small" style="margin-bottom:10px">Send this link to people with a Teamo account. Opening it shows the group and a <b>Request to join</b> button; the team lead or an admin approves each request.</p>
      <div class="row" style="gap:8px"><input class="input" data-url readonly value="${T.esc(link(r.token))}"><button type="button" class="btn primary" data-copy>Copy</button></div>
      <button type="button" class="btn btn-sm mt" data-reset>Reset link (the old one stops working)</button>`, onOpen: (o) => {
      const url = o.querySelector("[data-url]");
      o.querySelector("[data-copy]").onclick = async () => {
        // the clipboard API only exists on https or localhost; the older command covers a plain http address
        let ok = false;
        try { await navigator.clipboard.writeText(url.value); ok = true; } catch (e) { url.select(); ok = document.execCommand("copy"); }
        T.toast(ok ? "Link copied" : "Select the link and copy it", ok ? "ok" : "err");
      };
      o.querySelector("[data-reset]").onclick = async () => { const n = await act(() => api(`/groups/${gid}/link`, "POST", { reset: true }), "New link created"); if (n) url.value = link(n.token); };
    } });
  };

  /* ---- the three-dot menu, and closing the open chat ---- */
  const setMenu = (on) => { menuOpen = on; drawHead(); };
  // leaves the conversation without leaving the group; what was typed is kept for next time
  const close = () => {
    if (open) chatDrafts.set(open.id, input().value);
    chatId = null; invite = null; input().value = ""; fit(); closeChat(); drawSide();
  };
  // a click anywhere else, or Escape, shuts the menu; the listeners go away with the page
  const away = new AbortController();
  const shut = (e) => {
    if (!root.isConnected) return away.abort();
    if (menuOpen && (e.type === "keydown" ? e.key === "Escape" : !e.target.closest(".chat-menu"))) setMenu(false);
  };
  document.addEventListener("click", shut, { capture: true, signal: away.signal });
  document.addEventListener("keydown", shut, { signal: away.signal });

  /* ---- events ---- */
  root.onclick = async (e) => {
    const s = e.target.closest("[data-s]"), g = e.target.closest("[data-g]"), a = e.target.closest("[data-act]");
    if (s) { chatSection = s.dataset.s; return drawSide(); }
    if (g) return select(Number(g.dataset.g));
    if (!a || !data) return;
    const { id, u } = a.dataset, kind = a.dataset.act;
    const done = async (fn, ok) => { a.disabled = true; await act(fn, ok); await root.refresh(true); T.chatBadge(); a.disabled = false; };
    if (kind === "menu") setMenu(!menuOpen);
    else if (kind === "close") close();
    else if (kind === "invitejoin") { a.disabled = true; const r = await act(() => api("/join", "POST", { token: invite.token }));
      if (!r) { a.disabled = false; return; }
      if (r.status === "requested") { invite.status = "requested"; invite.declined = false; drawInvite(); T.toast("Request sent"); }
      await root.refresh(true); }
    else if (kind === "invitecancel") { a.disabled = true; if (await act(() => api(`/groups/${invite.id}/requests`, "DELETE"), "Request cancelled")) { invite.status = "can_request"; drawInvite(); await root.refresh(true); } else a.disabled = false; }
    else if (kind === "newdm") newDm();
    else if (kind === "newgroup") newGroup();
    else if (kind === "sendinvite") sendInvite();
    else if (kind === "cancelinvite") done(() => api(`/groups/${id}/invites/${u}`, "DELETE"), "Invitation cancelled");
    else if (kind === "members") members();
    else if (kind === "share") share();
    else if (kind === "attach") $("file").click();
    else if (kind === "request") done(() => api(`/groups/${id}/requests`), "Request sent to the team lead");
    else if (kind === "unrequest") done(() => api(`/groups/${id}/requests`, "DELETE"), "Request cancelled");
    else if (kind === "accept") { a.disabled = true; if (await act(() => api(`/invites/${id}/accept`), "You joined the group")) { chatSection = "groups"; await loadData(); select(Number(id)); T.chatBadge(); } }
    else if (kind === "decline") done(() => api(`/invites/${id}/decline`), "Invitation declined");
    else if (kind === "approve") done(() => api(`/groups/${id}/requests/${u}/approve`), "Added to the group");
    else if (kind === "reject") done(() => api(`/groups/${id}/requests/${u}/reject`), "Request declined");
    else if (kind === "file") {
      const m = open.messages.find((x) => x.id == id);
      T.openProjectFile({ api: `/api/chat/messages/${m.id}/file`, name: m.file_name, size: m.file_size, mime: m.file_mime, uploader: m.author || "" });
    } else if (kind === "delmsg") { if (await T.confirm("Delete message", "Delete this message for everyone?")) done(() => api(`/messages/${id}`, "DELETE")); }
    else if (kind === "rename") {
      const gid = open.id, f = await T.modal({ title: "Rename group", submit: "Save", body: `<div class="form-grid">${T.field("Group name", "name", open.name, "text", "full required maxlength='80'")}</div>` });
      if (f) done(() => api(`/groups/${gid}`, "PUT", f), "Group renamed");
    } else if (kind === "leave" || kind === "delete") {
      const gid = open.id, leave = kind === "leave";
      const yes = await T.modal({ title: leave ? "Leave group" : "Delete group", submit: leave ? "Leave" : "Delete", danger: true, body: `<p class="muted">${T.esc(leave ? `Leave "${open.name}"? You'll stop receiving its messages.` : `Delete "${open.name}" with all its messages and files?`)}</p>` });
      if (!yes) return;
      if (await act(() => (leave ? api(`/groups/${gid}/leave`) : api(`/groups/${gid}`, "DELETE")), leave ? "You left the group" : "Group deleted")) { chatId = null; open = null; closeChat(); await loadData(); T.chatBadge(); }
    }
  };
  const fit = () => { // one line until the text needs more; the latest message stays in view as the bar grows
    const t = input(), box = $("msgs"), atEnd = box.scrollHeight - box.scrollTop - box.clientHeight < 60;
    t.style.height = "44px";
    if (t.value) t.style.height = Math.min(Math.max(44, t.scrollHeight + 2), 130) + "px";
    if (atEnd) box.scrollTop = box.scrollHeight;
  };
  $("search").oninput = (e) => { search = e.target.value; drawSide(); };
  input().oninput = fit;
  input().onkeydown = (e) => { if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); $("form").requestSubmit(); } };
  $("form").onsubmit = async (e) => {
    e.preventDefault();
    const text = input().value.trim(), gid = chatId;
    if (!text || !gid) return;
    input().value = ""; fit(); chatDrafts.delete(gid);
    try { await api(`/groups/${gid}/messages`, "POST", { text }); await root.refresh(true); }
    catch (err) { T.toast(err.message, "err"); input().value = text; }
    $("msgs").scrollTop = $("msgs").scrollHeight;
  };
  $("file").onchange = async (e) => {
    const file = e.target.files[0], gid = chatId, text = input().value.trim(), up = $("up");
    e.target.value = "";
    if (!file || !gid) return;
    T.uploading = true; up.hidden = false; up.textContent = `Uploading ${file.name}…`;
    try {
      const s = await api(`/groups/${gid}/files/sign`, "POST", { name: file.name });
      await T.putFile(s.upload_url, file, (p) => (up.textContent = `Uploading ${file.name} — ${Math.round(p * 100)}%`));
      await api(`/groups/${gid}/messages`, "POST", { text, file: { key: s.key, name: file.name, size: file.size, type: file.type } });
      if (text && gid === chatId) { input().value = ""; fit(); }
    } catch (err) { T.toast(err.message, "err"); }
    T.uploading = false; up.hidden = true;
    await root.refresh(true); $("msgs").scrollTop = $("msgs").scrollHeight;
  };

  clearInterval(chatTimer);
  let ticks = 0;
  // the live nudge delivers messages straight away; this slower check covers a missed one
  chatTimer = setInterval(() => {
    if (!root.isConnected) return clearInterval(chatTimer);
    if (!document.hidden) root.refresh(++ticks % 3 === 0 || !!invite); // while waiting for approval, check every time
  }, 5000);
  closeChat();
  await root.refresh(true);
  if (pendingInvite && root.isConnected) { const token = pendingInvite; pendingInvite = null; await root.invite(token); }
};
