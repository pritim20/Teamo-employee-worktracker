// Deleting an account removes everything that belongs to that person: their records, their tasks (with the
// comments and files on them), their chat messages and direct chats, and the files they uploaded. Things other
// people share with them (teams, group chats, meetings, folders) stay, with the link to the person cleared.
const { pool, batch } = require("./db");
const { pulse, chatPing } = require("./realtime");
const { removeFiles, removeProjectFiles } = require("./storage");

// what will be lost, shown to the admin before they confirm
async function userDataSummary(uid) {
  const { rows: [n] } = await pool.query(`SELECT
    (SELECT COUNT(*)::int FROM attendance WHERE user_id=$1) AS attendance_days,
    (SELECT COUNT(*)::int FROM tasks WHERE assigned_to=$1) AS tasks,
    (SELECT COUNT(*)::int FROM chat_messages WHERE user_id=$1 OR group_id IN (SELECT g.id FROM chat_groups g JOIN chat_members m ON m.group_id=g.id WHERE g.kind='dm' AND m.user_id=$1)) AS messages,
    (SELECT COUNT(*)::int FROM project_files WHERE uploaded_by=$1) AS files`, [uid]);
  return n;
}

// All database changes happen in one transaction: either the account and its data are gone, or nothing changed.
// They are sent together in one trip, so deleting stays quick even when the database is far away.
async function purgeUser(uid) {
  const id = Number(uid);
  if (!Number.isInteger(id)) throw new Error("Invalid user id");
  const tasks = `(SELECT id FROM tasks WHERE assigned_to=${id})`;
  const dms = "(SELECT id FROM purge_dms)";
  const emails = `(SELECT lower(e) FROM users, unnest(ARRAY[email, personal_email]) e WHERE users.id=${id} AND e<>'')`;
  const results = await batch([
    // noted first, because the memberships that identify direct chats are removed further down
    `CREATE TEMP TABLE purge_dms ON COMMIT DROP AS SELECT g.id FROM chat_groups g JOIN chat_members m ON m.group_id=g.id WHERE g.kind='dm' AND m.user_id=${id}`,
    `SELECT stored FROM task_attachments WHERE task_id IN ${tasks} AND stored<>''`,
    `SELECT file_key FROM chat_messages WHERE file_key IS NOT NULL AND (user_id=${id} OR group_id IN ${dms})`,
    `DELETE FROM project_files WHERE uploaded_by=${id} RETURNING stored`,
    ...["task_comments", "task_feedback", "task_activity", "task_attachments"].map((t) => `DELETE FROM ${t} WHERE task_id IN ${tasks}`),
    `DELETE FROM tasks WHERE assigned_to=${id}`,
    `DELETE FROM task_comments WHERE user_id=${id}`,
    ...["chat_messages", "chat_members", "chat_invites", "chat_requests"].map((t) => `DELETE FROM ${t} WHERE user_id=${id} OR group_id IN ${dms}`),
    `DELETE FROM chat_groups WHERE id IN ${dms}`,
    `UPDATE chat_invites SET invited_by=NULL WHERE invited_by=${id}`,
    ...["attendance", "attendance_sessions", "breaks", "meeting_participants", "meeting_join_requests", "room_chat", "team_members", "audit_log"].map((t) => `DELETE FROM ${t} WHERE user_id=${id}`),
    ...[["tasks", "created_by"], ["meetings", "created_by"], ["chat_groups", "created_by"], ["teams", "lead_id"], ["departments", "head_id"], ["users", "reports_to"]]
      .map(([table, column]) => `UPDATE ${table} SET ${column}=NULL WHERE ${column}=${id}`),
    `UPDATE project_folders SET created_by=NULL, creator='' WHERE created_by=${id}`,
    `DELETE FROM mail_log WHERE lower(to_addr) IN ${emails}`,
    `DELETE FROM users WHERE id=${id}`,
  ]);
  const taskFiles = results[1].rows.map((a) => a.stored);
  const sharedFiles = [...results[2].rows.map((m) => m.file_key), ...results[3].rows.map((f) => f.stored)];
  // stored files go last: if this fails the account is still fully deleted, only unused files remain in storage
  await Promise.all([
    Promise.all([removeFiles(taskFiles), removeProjectFiles(sharedFiles)]).catch((e) => console.error("Could not remove stored files of deleted user", id, e)),
    Promise.all([pulse(), chatPing()]).catch(() => {}), // open dashboards drop the person straight away
  ]);
}

module.exports = { purgeUser, userDataSummary };
