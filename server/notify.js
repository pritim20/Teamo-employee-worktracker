// What is waiting for the signed-in person, for the bell in the top bar. Chat counts come from /api/chat/summary.
const { rows } = require("./db");
const { requireLogin, userPerms } = require("./auth");
const { today, nowTime } = require("./util");

const SHOWN = 3; // names listed under each heading; the count says how many there are in all

module.exports = function mount(app) {
  app.get("/api/notifications", requireLogin(), async (req, res) => {
    const u = req.user, d = today(), groups = [];
    const add = (view, tab, title, list, line) => { if (list.length) groups.push({ view, tab, title, count: list.length, lines: list.slice(0, SHOWN).map(line) }); };

    if (u.role === "employee") {
      const [tasks, meetings] = await Promise.all([
        rows("SELECT t.title,t.status,t.due_date,(SELECT kind FROM task_feedback f WHERE f.task_id=t.id ORDER BY f.id DESC LIMIT 1) last_kind FROM tasks t WHERE t.assigned_to=? AND t.status IN ('Assigned','In Progress') ORDER BY t.due_date", [u.id]),
        rows("SELECT m.title,m.start_time FROM meetings m JOIN meeting_participants p ON p.meeting_id=m.id WHERE p.user_id=? AND m.date=? AND m.end_time>? AND m.ended_early=0 ORDER BY m.start_time", [u.id, d, nowTime()]),
      ]);
      // each task appears once, under the most urgent heading that applies
      const redo = tasks.filter((t) => t.last_kind === "changes");
      const late = tasks.filter((t) => t.last_kind !== "changes" && t.due_date < d);
      const rest = tasks.filter((t) => !redo.includes(t) && !late.includes(t));
      const task = (t) => ({ text: t.title, due: t.due_date });
      add("tasks", "Open", "Changes requested", redo, task);
      add("tasks", "Open", "Overdue tasks", late, task);
      add("tasks", "Assigned", "Tasks to start", rest.filter((t) => t.status === "Assigned"), task);
      add("tasks", "In Progress", "Tasks to submit", rest.filter((t) => t.status === "In Progress"), task);
      add("meetings", null, "Meetings still to come today", meetings, (m) => ({ text: m.title, time: m.start_time }));
    } else {
      const perms = await userPerms(u), may = (p) => perms.includes(p);
      const [signups, tasks, joins] = await Promise.all([
        may("employees.manage") ? rows("SELECT name,personal_email FROM users WHERE approval='pending' ORDER BY id") : [],
        may("tasks.manage") ? rows("SELECT t.title,t.status,t.due_date,x.name FROM tasks t LEFT JOIN users x ON x.id=t.assigned_to WHERE t.status='Submitted' OR (t.status IN ('Assigned','In Progress') AND t.due_date<?) ORDER BY t.due_date", [d]) : [],
        may("meetings.manage") ? rows("SELECT x.name,m.title FROM meeting_join_requests r JOIN meetings m ON m.id=r.meeting_id JOIN users x ON x.id=r.user_id WHERE r.status='pending' AND m.ended_early=0 AND (m.date>? OR (m.date=? AND m.end_time>?)) ORDER BY r.ts", [d, d, nowTime()]) : [],
      ]);
      add("organization", null, "Sign-ups waiting for approval", signups, (x) => ({ text: x.name, sub: x.personal_email }));
      add("tasks", "Submitted", "Work waiting for your review", tasks.filter((t) => t.status === "Submitted"), (t) => ({ text: t.title, sub: t.name }));
      add("meetings", null, "Meeting join requests", joins, (x) => ({ text: x.name, sub: x.title }));
      add("tasks", "All", "Overdue tasks", tasks.filter((t) => t.status !== "Submitted"), (t) => ({ text: t.title, sub: t.name, due: t.due_date }));
    }
    res.json({ groups });
  });
};
