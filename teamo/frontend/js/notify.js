/* Teamo – the bell in the top bar: everything that is waiting for you, in both panels */
(() => {
  let groups = [], chat = null, timer = null, asked = 0;
  const CHAT = [["requests", "requests", "Chat join requests to approve"], ["invites", "invites", "Group invitations"], ["unread", "dms", "Unread chat messages"]];
  const all = () => [
    ...groups,
    ...CHAT.filter(([k]) => chat?.[k]).map(([k, section, title]) => ({ view: "chat", section, title, count: chat[k], lines: [] })),
  ];
  const line = (l) => `<span class="nt-line"><span>${T.esc(l.text)}</span><em>${T.esc([l.sub, l.due ? `due ${T.fmtDate(l.due)}` : "", l.time ? T.fmtTime(l.time) : ""].filter(Boolean).join(" · "))}</em></span>`;
  const draw = () => {
    const bell = document.getElementById("noteBtn"), panel = document.getElementById("notePanel");
    if (!bell) return;
    const list = all(), total = list.reduce((n, g) => n + g.count, 0);
    bell.querySelector(".nbadge").textContent = total > 99 ? "99+" : total;
    bell.querySelector(".nbadge").hidden = !total;
    bell.title = total ? `${total} pending` : "Nothing pending";
    bell.setAttribute("aria-label", `Notifications: ${bell.title}`);
    panel.querySelector("[data-note-list]").innerHTML = list.map((g, i) => `<button type="button" class="nt-item" data-note="${i}"><span class="nt-head"><b>${T.esc(g.title)}</b><i>${g.count}</i></span>${g.lines.map(line).join("")}${g.count > g.lines.length && g.lines.length ? `<span class="nt-more">+${g.count - g.lines.length} more</span>` : ""}</button>`).join("")
      || '<div class="nt-empty">Nothing pending 🎉</div>';
  };
  T.notify = async () => {
    if (!document.getElementById("noteBtn") || document.hidden) return;
    const n = ++asked;
    try {
      const d = await T.api("/api/notifications");
      if (n !== asked) return;
      groups = d.groups; draw();
    } catch (e) { /* the next check catches up */ }
  };
  // the chat badge already asks for its counts; the bell shows the same numbers
  T.setChatCounts = (n) => { chat = n; draw(); };

  const show = (on) => {
    const panel = document.getElementById("notePanel");
    panel.hidden = !on;
    document.getElementById("noteBtn").setAttribute("aria-expanded", on);
    if (on) { T.notify(); T.chatBadge?.(); }
  };
  const go = (g) => {
    show(false);
    if (g.view === "chat") return T.openChatSection(g.section);
    if (g.view === "tasks" && g.tab) T.showTaskTab?.(g.tab);
    if (location.hash === `#${g.view}`) T.reopen(); else location.hash = g.view;
  };
  T.startNotifications = () => {
    const theme = document.getElementById("themeBtn");
    if (!theme || document.getElementById("noteBtn")) return;
    theme.insertAdjacentHTML("beforebegin", `<div class="nt"><button type="button" class="icon-btn" id="noteBtn" aria-haspopup="true" aria-expanded="false">${T.icon("bell")}<i class="nbadge" hidden></i></button>
      <div class="nt-panel" id="notePanel" hidden><h3>Pending</h3><div data-note-list><div class="nt-empty">Loading…</div></div></div></div>`);
    document.getElementById("noteBtn").onclick = () => show(document.getElementById("notePanel").hidden);
    document.addEventListener("click", (e) => {
      const item = e.target.closest("[data-note]");
      if (item) return go(all()[Number(item.dataset.note)]);
      if (!e.target.closest(".nt") && !document.getElementById("notePanel").hidden) show(false);
    });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !document.getElementById("notePanel").hidden) show(false); });
    document.addEventListener("visibilitychange", () => { if (!document.hidden) T.notify(); });
    clearInterval(timer);
    timer = setInterval(T.notify, 30000);
    T.notify();
  };
})();
