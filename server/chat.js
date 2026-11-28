// Chat: direct messages, team rooms, custom groups, invitations and join requests.
//
// Who may do what:
//  - direct message: any two people; only those two can ever read it (admins included in "only")
//  - read and post in a group: members (admins can open every group)
//  - manage a group (add, invite, remove, approve requests, share/reset link, rename, delete):
//    the linked team's lead, the person who created it (while still in it) and admins
//  - create groups: team leads and admins
//  - join a group: by accepting an invitation, or by asking and being approved. The group link only
//    shows what the group is and lets the person send that request (an invited person, or someone who
//    manages the group, joins straight away).
// Chat writes use pool.query on purpose: execute() would make every open dashboard reload on each
// message. chatPing() nudges only the chat screens and the unread badge.
const crypto = require("crypto");
const { pool, row, rows } = require("./db");
const { need } = require("./org");
const { audit, nowTs } = require("./util");
const { chatPing } = require("./realtime");
const { projectUploadUrl, projectFileExists, projectDownloadUrl, removeProjectFiles } = require("./storage");

module.exports = function mount(app) {
  const signedIn = need("directory.view");
  const q = async (sql, args) => (await pool.query(sql, args)).rows;
  const ping = () => chatPing().catch(() => {}); // a missed nudge only means waiting for the next poll
  const isAdmin = (req) => req.user.role === "admin" || req.perms.includes("teams.manage");
  const canCreate = async (req) => isAdmin(req) || req.user.job_role === "Team Lead" || !!(await row("SELECT 1 x FROM teams WHERE lead_id=? LIMIT 1", [req.user.id]));
  const activeUser = (uid) => row("SELECT id,name FROM users WHERE id=? AND approval='approved' AND active=1", [Number(uid) || 0]);
  const fileKey = (gid) => new RegExp(`^chat/${gid}/\\d+-[0-9a-f]{8}-[A-Za-z0-9._-]+$`);

  // joining starts the unread count from now, and settles any invitation or request still open
  async function addMember(gid, uid) {
    await q(`INSERT INTO chat_members(group_id,user_id,removed,last_read) VALUES($1,$2,0,(SELECT COALESCE(MAX(id),0) FROM chat_messages WHERE group_id=$1))
      ON CONFLICT (group_id,user_id) DO UPDATE SET removed=0, last_read=EXCLUDED.last_read`, [gid, uid]);
    await clearPending(gid, uid);
  }
  async function clearPending(gid, uid) {
    await q("DELETE FROM chat_invites WHERE group_id=$1 AND user_id=$2", [gid, uid]);
    await q("DELETE FROM chat_requests WHERE group_id=$1 AND user_id=$2", [gid, uid]);
  }

  // a team that has no room yet gets one, filled with the team as it is now (single statement, so it can't half-happen)
  const ensureTeamRooms = () => pool.query(`WITH made AS (
      INSERT INTO chat_groups(name,team_id,created_at) SELECT name,id,$1 FROM teams ON CONFLICT (team_id) DO NOTHING RETURNING id,team_id)
    INSERT INTO chat_members(group_id,user_id)
      SELECT made.id, m.user_id FROM made JOIN team_members m ON m.team_id=made.team_id
      UNION SELECT made.id, t.lead_id FROM made JOIN teams t ON t.id=made.team_id WHERE t.lead_id IS NOT NULL
    ON CONFLICT DO NOTHING`, [nowTs()]);

  // every conversation as seen by user $1
  const GROUP = `SELECT g.id, g.kind, g.team_id, g.created_by, g.invite_token, COALESCE(t.name, g.name) AS name, t.lead_id,
      me.user_id IS NOT NULL AS member, COALESCE(me.last_read,0) AS last_read,
      (SELECT COUNT(*)::int FROM chat_members m JOIN users u ON u.id=m.user_id AND u.active=1 WHERE m.group_id=g.id AND m.removed=0) AS size
    FROM chat_groups g LEFT JOIN teams t ON t.id=g.team_id
    LEFT JOIN chat_members me ON me.group_id=g.id AND me.user_id=$1 AND me.removed=0`;
  const canSee = (req, g) => (g.kind === "dm" ? g.member : g.member || isAdmin(req) || g.lead_id === req.user.id);
  const canManage = (req, g) => g.kind !== "dm" && (isAdmin(req) || g.lead_id === req.user.id || (g.created_by === req.user.id && g.member));
  const findGroup = async (req, gid) => (Number.isInteger(gid) ? (await q(`${GROUP} WHERE g.id=$2`, [req.user.id, gid]))[0] : null);

  // loads the conversation the request is about, answering 404 to anyone who isn't allowed to see it
  const withGroup = (manage) => async (req, res, next) => {
    const g = await findGroup(req, Number(req.params.id));
    if (!g || !canSee(req, g)) return res.status(404).json({ error: "Chat not found" });
    if (manage && !canManage(req, g)) return res.status(403).json({ error: "Only the team lead, the group creator or an admin can do that" });
    req.group = g;
    next();
  };

  // numbers for the badge on the sidebar and on the chat sections; $2 = viewer is an admin
  const MANAGED = "($2::boolean OR t.lead_id=$1 OR (g.created_by=$1 AND EXISTS(SELECT 1 FROM chat_members c WHERE c.group_id=g.id AND c.user_id=$1 AND c.removed=0)))";
  app.get("/api/chat/summary", signedIn, async (req, res) => {
    const [n] = await q(`SELECT
      (SELECT COUNT(*)::int FROM chat_members m JOIN chat_messages x ON x.group_id=m.group_id AND x.id>m.last_read AND x.user_id<>$1 AND x.deleted=0 WHERE m.user_id=$1 AND m.removed=0) AS unread,
      (SELECT COUNT(*)::int FROM chat_invites WHERE user_id=$1) AS invites,
      (SELECT COUNT(*)::int FROM chat_requests r JOIN chat_groups g ON g.id=r.group_id LEFT JOIN teams t ON t.id=g.team_id JOIN users u ON u.id=r.user_id AND u.active=1 WHERE ${MANAGED}) AS requests`, [req.user.id, isAdmin(req)]);
    res.json(n);
  });

  app.get("/api/chat", signedIn, async (req, res) => {
    await ensureTeamRooms();
    const me = req.user.id;
    const [all, create, people, invites, requests, outgoing] = await Promise.all([
      q(`SELECT x.*, l.text last_text, l.ts last_ts, l.id last_id, l.file_name last_file, l.deleted last_deleted, u.name last_author,
          (SELECT COUNT(*)::int FROM chat_messages c WHERE x.member AND c.group_id=x.id AND c.id>x.last_read AND c.user_id<>$1 AND c.deleted=0) AS unread,
          EXISTS(SELECT 1 FROM chat_requests r WHERE r.group_id=x.id AND r.user_id=$1) AS requested,
          EXISTS(SELECT 1 FROM chat_invites i WHERE i.group_id=x.id AND i.user_id=$1) AS invited,
          (SELECT m.user_id FROM chat_members m WHERE x.kind='dm' AND m.group_id=x.id AND m.user_id<>$1 LIMIT 1) AS peer,
          ARRAY(SELECT m.user_id FROM chat_members m WHERE x.kind='group' AND m.group_id=x.id AND m.removed=0) AS member_ids
        FROM (${GROUP}) x LEFT JOIN LATERAL (SELECT * FROM chat_messages WHERE group_id=x.id ORDER BY id DESC LIMIT 1) l ON true
        LEFT JOIN users u ON u.id=l.user_id ORDER BY l.id DESC NULLS LAST, x.name`, [me]),
      canCreate(req),
      q("SELECT id,name,color,photo,job_role,designation,status, EXISTS(SELECT 1 FROM teams WHERE lead_id=users.id) is_lead FROM users WHERE approval='approved' AND active=1 ORDER BY name"),
      q(`SELECT i.group_id, COALESCE(t.name,g.name) AS name, u.name AS by, i.ts FROM chat_invites i JOIN chat_groups g ON g.id=i.group_id
          LEFT JOIN teams t ON t.id=g.team_id LEFT JOIN users u ON u.id=i.invited_by WHERE i.user_id=$1 ORDER BY i.ts DESC`, [me]),
      q(`SELECT r.group_id, r.user_id, r.ts, COALESCE(t.name,g.name) AS name FROM chat_requests r JOIN chat_groups g ON g.id=r.group_id LEFT JOIN teams t ON t.id=g.team_id
          JOIN users u ON u.id=r.user_id AND u.active=1 WHERE ${MANAGED} ORDER BY r.ts`, [me, isAdmin(req)]),
      q(`SELECT i.group_id, i.user_id, i.ts, COALESCE(t.name,g.name) AS name FROM chat_invites i JOIN chat_groups g ON g.id=i.group_id LEFT JOIN teams t ON t.id=g.team_id
          JOIN users u ON u.id=i.user_id AND u.active=1 WHERE ${MANAGED} ORDER BY i.ts DESC`, [me, isAdmin(req)]),
    ]);
    const byId = new Map(people.map((p) => [p.id, p]));
    const item = (g) => ({
      id: g.id, kind: g.kind, name: g.kind === "dm" ? byId.get(g.peer)?.name || "Former member" : g.name, peer: g.peer,
      team: !!g.team_id, size: g.size, member: g.member, unread: g.unread, requested: g.requested, invited: g.invited,
      last: !g.last_id || !canSee(req, g) ? null : { text: g.last_deleted ? "Message deleted" : g.last_text || `📎 ${g.last_file}`, author: g.last_author, mine: false, ts: g.last_ts },
    });
    const groups = all.filter((g) => g.kind === "group");
    res.json({
      can_create: create, people, invites,
      // groups the viewer may invite people into, and the invitations still unanswered there
      invitable: all.filter((g) => g.kind === "group" && canManage(req, g)).map((g) => ({ id: g.id, name: g.name, member_ids: g.member_ids })), sent_invites: outgoing,
      // an empty direct chat shows only to whoever opened it
      dms: all.filter((g) => g.kind === "dm" && g.member && (g.last_id || g.created_by === me)).map(item),
      groups: groups.filter((g) => canSee(req, g)).map(item),
      discover: groups.filter((g) => !canSee(req, g)).map(item),
      requests: requests, sent: groups.filter((g) => g.requested).map((g) => ({ group_id: g.id, name: g.name })),
    });
  });

  // ---- conversations ----------------------------------------------------------------------------
  app.post("/api/chat/dm", signedIn, async (req, res) => {
    const u = await activeUser(req.body.user_id);
    if (!u || u.id === req.user.id) return res.status(400).json({ error: "Pick someone to message" });
    const key = [req.user.id, u.id].sort((a, b) => a - b).join(":");
    await q("INSERT INTO chat_groups(name,kind,dm_key,created_by,created_at) VALUES('', 'dm', $1, $2, $3) ON CONFLICT (dm_key) DO NOTHING", [key, req.user.id, nowTs()]);
    const [g] = await q("SELECT id FROM chat_groups WHERE dm_key=$1", [key]);
    await q("INSERT INTO chat_members(group_id,user_id) VALUES($1,$2),($1,$3) ON CONFLICT (group_id,user_id) DO UPDATE SET removed=0", [g.id, req.user.id, u.id]);
    res.json({ ok: true, id: g.id });
  });

  app.post("/api/chat/groups", signedIn, async (req, res) => {
    if (!(await canCreate(req))) return res.status(403).json({ error: "Only team leads and admins can create chat groups" });
    const name = String(req.body.name || "").trim().slice(0, 80);
    if (!name) return res.status(400).json({ error: "Group name is required" });
    const ids = [...new Set([req.user.id, ...[].concat(req.body.members || []).map(Number).filter(Number.isInteger)])];
    const [g] = await q("INSERT INTO chat_groups(name,created_by,created_at) VALUES($1,$2,$3) RETURNING id", [name, req.user.id, nowTs()]);
    await q("INSERT INTO chat_members(group_id,user_id) SELECT $1, id FROM users WHERE id = ANY($2::int[]) AND approval='approved' AND active=1", [g.id, ids]);
    await audit(req, "CHAT_GROUP_CREATE", `Created chat group ${name}`);
    await ping();
    res.json({ ok: true, id: g.id });
  });

  app.get("/api/chat/groups/:id", signedIn, withGroup(false), async (req, res) => {
    const g = req.group, manage = canManage(req, g), dm = g.kind === "dm";
    const [members, messages, invited] = await Promise.all([
      q("SELECT u.id,u.name,u.color,u.photo,u.job_role,u.designation,u.status,u.active, COALESCE(u.id=$2::int,false) is_lead FROM chat_members m JOIN users u ON u.id=m.user_id WHERE m.group_id=$1 AND m.removed=0 AND (u.active=1 OR $3::boolean) ORDER BY u.name", [g.id, g.lead_id, dm]),
      q(`SELECT * FROM (SELECT c.id,c.user_id,c.text,c.ts,c.file_name,c.file_size,c.file_mime,c.deleted,u.name author FROM chat_messages c LEFT JOIN users u ON u.id=c.user_id
          WHERE c.group_id=$1 ORDER BY c.id DESC LIMIT 200) x ORDER BY id`, [g.id]),
      manage ? q("SELECT u.id,u.name FROM chat_invites i JOIN users u ON u.id=i.user_id WHERE i.group_id=$1 ORDER BY u.name", [g.id]) : [],
    ]);
    const lastId = messages.length ? messages[messages.length - 1].id : 0;
    if (g.member && lastId > g.last_read) await q("UPDATE chat_members SET last_read=$1 WHERE group_id=$2 AND user_id=$3 AND last_read<$1", [lastId, g.id, req.user.id]);
    const peer = dm ? members.find((m) => m.id !== req.user.id) : null;
    res.json({
      id: g.id, kind: g.kind, name: dm ? peer?.name || "Former member" : g.name, peer, team: !!g.team_id, lead_id: g.lead_id, member: g.member,
      can_manage: manage, can_delete: manage && !g.team_id, can_rename: manage && !g.team_id,
      can_leave: !dm && g.member && g.lead_id !== req.user.id, can_send: dm ? !!peer?.active : true,
      members, invited, messages: messages.map((m) => (m.deleted ? { ...m, text: "", file_name: null } : m)),
    });
  });

  app.put("/api/chat/groups/:id", signedIn, withGroup(true), async (req, res) => {
    const name = String(req.body.name || "").trim().slice(0, 80);
    if (!name) return res.status(400).json({ error: "Group name is required" });
    if (req.group.team_id) return res.status(400).json({ error: "A team chat takes its name from the team" });
    await q("UPDATE chat_groups SET name=$1 WHERE id=$2", [name, req.group.id]);
    await audit(req, "CHAT_GROUP_RENAME", `Renamed chat group ${req.group.name} to ${name}`);
    await ping();
    res.json({ ok: true });
  });

  app.delete("/api/chat/groups/:id", signedIn, withGroup(true), async (req, res) => {
    const gid = req.group.id;
    if (req.group.team_id) return res.status(400).json({ error: "A team's chat room stays as long as the team exists" });
    const files = (await q("SELECT file_key FROM chat_messages WHERE group_id=$1 AND file_key IS NOT NULL", [gid])).map((m) => m.file_key);
    await removeProjectFiles(files);
    for (const t of ["chat_messages", "chat_members", "chat_invites", "chat_requests"]) await q(`DELETE FROM ${t} WHERE group_id=$1`, [gid]);
    await q("DELETE FROM chat_groups WHERE id=$1", [gid]);
    await audit(req, "CHAT_GROUP_DELETE", `Deleted chat group ${req.group.name}`);
    await ping();
    res.json({ ok: true });
  });

  // ---- messages and shared files ----------------------------------------------------------------
  const canPost = async (req, res) => {
    if (req.group.kind !== "dm") return true;
    const other = await row("SELECT u.active FROM chat_members m JOIN users u ON u.id=m.user_id WHERE m.group_id=? AND m.user_id<>?", [req.group.id, req.user.id]);
    if (other?.active) return true;
    res.status(400).json({ error: "This account is no longer active" });
    return false;
  };

  app.post("/api/chat/groups/:id/files/sign", signedIn, withGroup(false), async (req, res) => {
    const name = String(req.body.name || "").trim().slice(0, 200);
    if (!name) return res.status(400).json({ error: "File name is required" });
    if (!(await canPost(req, res))) return;
    const key = `chat/${req.group.id}/${Date.now()}-${crypto.randomBytes(4).toString("hex")}-${name.replace(/[^A-Za-z0-9._-]+/g, "_").slice(-120)}`;
    res.json({ key, upload_url: await projectUploadUrl(key) });
  });

  app.post("/api/chat/groups/:id/messages", signedIn, withGroup(false), async (req, res) => {
    const text = String(req.body.text || "").trim(), f = req.body.file;
    if (!text && !f) return res.status(400).json({ error: "Type a message first" });
    if (text.length > 2000) return res.status(400).json({ error: "Messages can be up to 2000 characters" });
    if (!(await canPost(req, res))) return;
    let file = [null, null, null, null];
    if (f) {
      const key = String(f.key || ""), name = String(f.name || "").trim().slice(0, 200);
      if (!name || !fileKey(req.group.id).test(key) || !(await projectFileExists(key))) return res.status(400).json({ error: "The file did not finish uploading" });
      file = [key, name, Math.max(0, Math.floor(Number(f.size) || 0)), String(f.type || "").slice(0, 120)];
    }
    const [m] = await q("INSERT INTO chat_messages(group_id,user_id,text,ts,file_key,file_name,file_size,file_mime) VALUES($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id", [req.group.id, req.user.id, text, nowTs(), ...file]);
    if (req.group.member) await q("UPDATE chat_members SET last_read=$1 WHERE group_id=$2 AND user_id=$3", [m.id, req.group.id, req.user.id]);
    await ping();
    res.json({ ok: true, id: m.id });
  });

  // a message the viewer may see, with its conversation
  async function findMessage(req, res) {
    const m = await row("SELECT * FROM chat_messages WHERE id=?", [Number(req.params.mid) || 0]);
    const g = m && await findGroup(req, m.group_id);
    if (!g || !canSee(req, g) || m.deleted) { res.status(404).json({ error: "Message not found" }); return null; }
    return { m, g };
  }
  app.get("/api/chat/messages/:mid/file", signedIn, async (req, res) => {
    const found = await findMessage(req, res);
    if (!found) return;
    if (!found.m.file_key) return res.status(404).json({ error: "File not found" });
    res.json({ url: await projectDownloadUrl(found.m.file_key, req.query.view ? null : found.m.file_name) });
  });
  app.delete("/api/chat/messages/:mid", signedIn, async (req, res) => {
    const found = await findMessage(req, res);
    if (!found) return;
    if (found.m.user_id !== req.user.id && !canManage(req, found.g)) return res.status(403).json({ error: "You can only delete your own messages" });
    if (found.m.file_key) await removeProjectFiles([found.m.file_key]);
    await q("UPDATE chat_messages SET deleted=1, text='', file_key=NULL, file_name=NULL WHERE id=$1", [found.m.id]);
    await ping();
    res.json({ ok: true });
  });

  // ---- members ----------------------------------------------------------------------------------
  app.post("/api/chat/groups/:id/members", signedIn, withGroup(true), async (req, res) => {
    const u = await activeUser(req.body.user_id);
    if (!u) return res.status(400).json({ error: "Pick a valid person" });
    await addMember(req.group.id, u.id);
    await audit(req, "CHAT_MEMBER_ADD", `Added ${u.name} to chat ${req.group.name}`);
    await ping();
    res.json({ ok: true });
  });

  app.delete("/api/chat/groups/:id/members/:uid", signedIn, withGroup(true), async (req, res) => {
    const uid = Number(req.params.uid) || 0;
    if (uid === req.group.lead_id && !isAdmin(req)) return res.status(403).json({ error: "The team lead can't be removed from the team chat" });
    // kept as "removed" so the old join link can't let them straight back in
    await q("UPDATE chat_members SET removed=1 WHERE group_id=$1 AND user_id=$2", [req.group.id, uid]);
    await clearPending(req.group.id, uid);
    await audit(req, "CHAT_MEMBER_REMOVE", `Removed a member from chat ${req.group.name}`);
    await ping();
    res.json({ ok: true });
  });

  app.post("/api/chat/groups/:id/leave", signedIn, withGroup(false), async (req, res) => {
    const g = req.group;
    if (g.kind === "dm" || !g.member) return res.status(400).json({ error: "You're not a member of this group" });
    if (g.lead_id === req.user.id) return res.status(400).json({ error: "The team lead can't leave the team chat" });
    await q("DELETE FROM chat_members WHERE group_id=$1 AND user_id=$2", [g.id, req.user.id]);
    await audit(req, "CHAT_LEAVE", `Left chat ${g.name}`);
    await ping();
    res.json({ ok: true });
  });

  // ---- invitations ------------------------------------------------------------------------------
  app.post("/api/chat/groups/:id/invites", signedIn, withGroup(true), async (req, res) => {
    const u = await activeUser(req.body.user_id);
    if (!u) return res.status(400).json({ error: "Pick a valid person" });
    if (await row("SELECT 1 x FROM chat_members WHERE group_id=? AND user_id=? AND removed=0", [req.group.id, u.id])) return res.status(400).json({ error: `${u.name} is already in this group` });
    // they already asked to join, so an invitation is as good as approving them
    if (await row("SELECT 1 x FROM chat_requests WHERE group_id=? AND user_id=?", [req.group.id, u.id])) { await addMember(req.group.id, u.id); await ping(); return res.json({ ok: true, joined: true }); }
    await q("INSERT INTO chat_invites(group_id,user_id,invited_by,ts) VALUES($1,$2,$3,$4) ON CONFLICT (group_id,user_id) DO NOTHING", [req.group.id, u.id, req.user.id, nowTs()]);
    await audit(req, "CHAT_INVITE", `Invited ${u.name} to chat ${req.group.name}`);
    await ping();
    res.json({ ok: true });
  });
  app.delete("/api/chat/groups/:id/invites/:uid", signedIn, withGroup(true), async (req, res) => {
    await q("DELETE FROM chat_invites WHERE group_id=$1 AND user_id=$2", [req.group.id, Number(req.params.uid) || 0]);
    await ping();
    res.json({ ok: true });
  });
  app.post("/api/chat/invites/:gid/:decision", signedIn, async (req, res) => {
    const gid = Number(req.params.gid) || 0, accept = req.params.decision === "accept";
    if (!accept && req.params.decision !== "decline") return res.status(400).json({ error: "Invalid action" });
    if (!(await row("SELECT 1 x FROM chat_invites WHERE group_id=? AND user_id=?", [gid, req.user.id]))) return res.status(404).json({ error: "This invitation is no longer open" });
    if (accept) await addMember(gid, req.user.id); else await q("DELETE FROM chat_invites WHERE group_id=$1 AND user_id=$2", [gid, req.user.id]);
    await ping();
    res.json({ ok: true, id: gid });
  });

  // ---- join requests ----------------------------------------------------------------------------
  const fileRequest = (gid, uid) => q("INSERT INTO chat_requests(group_id,user_id,ts) VALUES($1,$2,$3) ON CONFLICT (group_id,user_id) DO NOTHING", [gid, uid, nowTs()]);
  app.post("/api/chat/groups/:id/requests", signedIn, async (req, res) => {
    const g = await findGroup(req, Number(req.params.id));
    if (!g || g.kind !== "group") return res.status(404).json({ error: "Chat not found" });
    if (g.member) return res.status(400).json({ error: "You're already in this group" });
    await fileRequest(g.id, req.user.id);
    await audit(req, "CHAT_REQUEST", `Asked to join chat ${g.name}`);
    await ping();
    res.json({ ok: true });
  });
  app.delete("/api/chat/groups/:id/requests", signedIn, async (req, res) => { // withdraw my own request
    await q("DELETE FROM chat_requests WHERE group_id=$1 AND user_id=$2", [Number(req.params.id) || 0, req.user.id]);
    await ping();
    res.json({ ok: true });
  });
  app.post("/api/chat/groups/:id/requests/:uid/:decision", signedIn, withGroup(true), async (req, res) => {
    const uid = Number(req.params.uid) || 0, approve = req.params.decision === "approve";
    if (!approve && req.params.decision !== "reject") return res.status(400).json({ error: "Invalid action" });
    if (!(await row("SELECT 1 x FROM chat_requests WHERE group_id=? AND user_id=?", [req.group.id, uid]))) return res.status(404).json({ error: "This request was already handled" });
    if (approve) await addMember(req.group.id, uid); else await q("DELETE FROM chat_requests WHERE group_id=$1 AND user_id=$2", [req.group.id, uid]);
    await audit(req, approve ? "CHAT_REQUEST_APPROVE" : "CHAT_REQUEST_REJECT", `${approve ? "Approved" : "Declined"} a join request for chat ${req.group.name}`);
    await ping();
    res.json({ ok: true });
  });

  // ---- group link -------------------------------------------------------------------------------
  // returns the group's join token, making one the first time; {reset:true} replaces it so old links stop working
  app.post("/api/chat/groups/:id/link", signedIn, withGroup(true), async (req, res) => {
    let token = req.group.invite_token;
    if (!token || req.body.reset) {
      token = crypto.randomBytes(18).toString("base64url");
      await q("UPDATE chat_groups SET invite_token=$1 WHERE id=$2", [token, req.group.id]);
    }
    res.json({ token });
  });

  // what the link leads to, as seen by the person who opened it
  async function fromLink(req, res) {
    const token = String(req.body.token || "");
    const found = token && await row("SELECT id FROM chat_groups WHERE invite_token=? AND kind='group'", [token]);
    if (!found) { res.status(404).json({ error: "This group link is no longer valid" }); return null; }
    const g = await findGroup(req, found.id);
    const open = await row("SELECT EXISTS(SELECT 1 FROM chat_invites WHERE group_id=? AND user_id=?) AS invited, EXISTS(SELECT 1 FROM chat_requests WHERE group_id=? AND user_id=?) AS requested", [g.id, req.user.id, g.id, req.user.id]);
    const direct = open.invited || canManage(req, g);
    return { g, direct, status: g.member ? "member" : direct ? "can_join" : open.requested ? "requested" : "can_request" };
  }

  // the preview shown before joining: name, size, lead and a few faces, never the messages
  app.post("/api/chat/link-info", signedIn, async (req, res) => {
    const found = await fromLink(req, res);
    if (!found) return;
    const { g, status } = found;
    const faces = await q("SELECT u.id,u.name,u.color,u.photo, COALESCE(u.id=$2::int,false) is_lead FROM chat_members m JOIN users u ON u.id=m.user_id AND u.active=1 WHERE m.group_id=$1 AND m.removed=0 ORDER BY COALESCE(u.id=$2::int,false) DESC, u.name LIMIT 6", [g.id, g.lead_id]);
    res.json({ id: g.id, name: g.name, team: !!g.team_id, size: g.size, status, lead: faces.find((f) => f.is_lead)?.name || null, faces });
  });

  app.post("/api/chat/join", signedIn, async (req, res) => {
    const found = await fromLink(req, res);
    if (!found) return;
    const { g, direct, status } = found;
    if (status === "member") return res.json({ ok: true, id: g.id, name: g.name, status });
    if (direct) { await addMember(g.id, req.user.id); await audit(req, "CHAT_JOIN", `Joined chat ${g.name} by link`); }
    else { await fileRequest(g.id, req.user.id); await audit(req, "CHAT_REQUEST", `Asked to join chat ${g.name} by link`); }
    await ping();
    res.json({ ok: true, id: g.id, name: g.name, status: direct ? "joined" : "requested" });
  });
};
