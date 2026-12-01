-- Teamo — Postgres schema for Supabase.
-- Run this once in the Supabase SQL editor (or `supabase db push`) on a fresh project.
-- This is the consolidated equivalent of main.py's old SQLite SCHEMA plus every
-- incremental ALTER TABLE that used to run in init_db() — written fresh here since
-- there's no existing Postgres database to migrate forward from.

CREATE TABLE IF NOT EXISTS users(
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT UNIQUE NOT NULL,
  password TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'employee',
  department TEXT DEFAULT '',
  designation TEXT DEFAULT '',
  phone TEXT DEFAULT '',
  joined TEXT,
  status TEXT DEFAULT 'Offline',
  active INTEGER DEFAULT 1,
  color TEXT DEFAULT '#6366f1',
  address TEXT DEFAULT '',
  gender TEXT DEFAULT '',
  personal_email TEXT DEFAULT '',
  approval TEXT DEFAULT 'approved'
);

CREATE TABLE IF NOT EXISTS tasks(
  id SERIAL PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT DEFAULT '',
  assigned_to INTEGER,
  created_by INTEGER,
  priority TEXT DEFAULT 'Medium',
  status TEXT DEFAULT 'Assigned',
  due_date TEXT,
  created_at TEXT,
  completed_at TEXT,
  work_note TEXT DEFAULT '',
  project TEXT DEFAULT ''
);

CREATE TABLE IF NOT EXISTS attendance(
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL,
  date TEXT NOT NULL,
  check_in TEXT,
  check_out TEXT,
  status TEXT DEFAULT 'Present',
  note TEXT DEFAULT '',
  UNIQUE(user_id, date)
);

CREATE TABLE IF NOT EXISTS breaks(
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL,
  date TEXT NOT NULL,
  start_time TEXT NOT NULL,
  end_time TEXT
);

CREATE TABLE IF NOT EXISTS task_attachments(
  id SERIAL PRIMARY KEY,
  task_id INTEGER NOT NULL,
  filename TEXT NOT NULL,
  stored TEXT NOT NULL,
  uploaded_by TEXT,
  ts TEXT,
  url TEXT DEFAULT ''
);

CREATE TABLE IF NOT EXISTS task_feedback(
  id SERIAL PRIMARY KEY,
  task_id INTEGER NOT NULL,
  kind TEXT NOT NULL,
  text TEXT DEFAULT '',
  author TEXT,
  ts TEXT
);

CREATE TABLE IF NOT EXISTS meeting_join_requests(
  meeting_id INTEGER,
  user_id INTEGER,
  status TEXT DEFAULT 'pending',
  ts TEXT,
  PRIMARY KEY(meeting_id, user_id)
);

CREATE TABLE IF NOT EXISTS task_comments(
  id SERIAL PRIMARY KEY,
  task_id INTEGER NOT NULL,
  user_id INTEGER,
  author TEXT,
  role TEXT,
  text TEXT NOT NULL,
  ts TEXT
);

CREATE TABLE IF NOT EXISTS task_activity(
  id SERIAL PRIMARY KEY,
  task_id INTEGER NOT NULL,
  kind TEXT,
  text TEXT,
  detail TEXT DEFAULT '',
  actor TEXT,
  role TEXT,
  ts TEXT
);

CREATE TABLE IF NOT EXISTS meetings(
  id SERIAL PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT DEFAULT '',
  date TEXT NOT NULL,
  start_time TEXT NOT NULL,
  end_time TEXT NOT NULL,
  location TEXT DEFAULT '',
  created_by INTEGER,
  room_code TEXT DEFAULT '',
  ended_early INTEGER DEFAULT 0
);

CREATE TABLE IF NOT EXISTS meeting_participants(
  meeting_id INTEGER,
  user_id INTEGER,
  PRIMARY KEY(meeting_id, user_id)
);

CREATE TABLE IF NOT EXISTS settings(
  key TEXT PRIMARY KEY,
  value TEXT
);

CREATE TABLE IF NOT EXISTS mail_log(
  id SERIAL PRIMARY KEY,
  to_addr TEXT,
  subject TEXT,
  status TEXT,
  error TEXT DEFAULT '',
  ts TEXT
);

CREATE TABLE IF NOT EXISTS permissions(
  role TEXT,
  perm TEXT,
  allowed INTEGER,
  PRIMARY KEY(role, perm)
);

CREATE TABLE IF NOT EXISTS audit_log(
  id SERIAL PRIMARY KEY,
  user_id INTEGER,
  user_name TEXT,
  action TEXT,
  details TEXT,
  ip TEXT,
  ts TEXT
);

-- ---------------------------------------------------------------------------
-- New: meeting-room chat history. Everything else about a live Teamo Meet
-- room (who's connected, mic/cam/hand state, WebRTC signaling, reactions) is
-- ephemeral and handled entirely by Supabase Realtime Presence/Broadcast on
-- the client — it never touches Postgres, the same way it never touched
-- SQLite before (it lived in the old in-memory ROOMS dict). Chat is the one
-- piece that needs to persist across reconnects/page reloads, matching the
-- old behavior of returning the last 50 messages on join.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS room_chat(
  id SERIAL PRIMARY KEY,
  room_code TEXT NOT NULL,
  user_id INTEGER NOT NULL,
  name TEXT NOT NULL,
  text TEXT NOT NULL,
  ts TEXT
);
CREATE INDEX IF NOT EXISTS room_chat_room_idx ON room_chat(room_code, id);

-- Enable Realtime on room_chat so meet.js can subscribe to new messages.
ALTER PUBLICATION supabase_realtime ADD TABLE room_chat;

-- The Express backend connects as the Postgres superuser and always bypasses RLS, so this
-- only governs the browser's direct anon-key Realtime subscription: it may SELECT (so new
-- messages are pushed live) but has no INSERT/UPDATE/DELETE policy, so direct writes from
-- the browser are refused — all writes still go through the authenticated /api/rooms/:code/chat
-- route. Note the SELECT policy is unconditional (no per-room scoping): Supabase Realtime's
-- RLS check runs as the anon role with no notion of "this browser is a participant of this
-- meeting" (Teamo doesn't use Supabase Auth), so anyone holding the public anon key could in
-- principle read other rooms' chat history over Realtime. Room codes are generated with ~41
-- bits of entropy and never listed anywhere, so this is the same trust model as the meeting
-- link itself, not a new exposure — but it's a real, accepted trade-off, not a false one.
ALTER TABLE room_chat ENABLE ROW LEVEL SECURITY;
CREATE POLICY room_chat_select_anon ON room_chat FOR SELECT USING (true);

-- ---------------------------------------------------------------------------
-- Storage bucket for task attachments (server/storage.js). Private: reads go
-- through a short-lived signed URL from the Express backend, never direct anon
-- access, so no Storage RLS policy is needed here.
-- ---------------------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public, file_size_limit)
VALUES ('task-attachments', 'task-attachments', false, 10000000)
ON CONFLICT (id) DO NOTHING;

-- Project files: anything an admin or employee uploads to the shared Project area.
-- The bytes live in the private `project-files` Storage bucket (created on first upload
-- by the backend, no size limit set on the bucket itself).
CREATE TABLE IF NOT EXISTS project_files(
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  stored TEXT NOT NULL,
  size BIGINT DEFAULT 0,
  mime TEXT DEFAULT '',
  uploaded_by INTEGER,
  uploader TEXT DEFAULT '',
  ts TEXT
);

-- Organization: departments, teams, team leads and reporting lines.
-- users.reports_to is the reporting line (admin -> manager -> team lead -> employee);
-- users.photo is a small (<=128px) JPEG data URL shown in the directory and org chart.
ALTER TABLE users ADD COLUMN IF NOT EXISTS reports_to INTEGER;
ALTER TABLE users ADD COLUMN IF NOT EXISTS photo TEXT DEFAULT '';

CREATE TABLE IF NOT EXISTS departments(
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  head_id INTEGER,
  created_at TEXT
);

CREATE TABLE IF NOT EXISTS teams(
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  department_id INTEGER,
  lead_id INTEGER,
  created_at TEXT
);

CREATE TABLE IF NOT EXISTS team_members(
  team_id INTEGER NOT NULL,
  user_id INTEGER NOT NULL,
  PRIMARY KEY(team_id, user_id)
);

-- Attendance sessions: one row per sign-in -> sign-out, so hours keep adding up when someone
-- signs out and back in during the day. attendance.check_in / check_out stay the first login and last logout.
CREATE TABLE IF NOT EXISTS attendance_sessions(
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL,
  date TEXT NOT NULL,
  start_time TEXT NOT NULL,
  end_time TEXT
);
CREATE INDEX IF NOT EXISTS attendance_sessions_user_date ON attendance_sessions(user_id, date);

-- The role shown to people (Engineer / Team Lead). users.role still decides which panel opens.
ALTER TABLE users ADD COLUMN IF NOT EXISTS job_role TEXT DEFAULT '';

-- Group chat: one room per team (team_id) plus groups made by team leads and admins.
CREATE TABLE IF NOT EXISTS chat_groups(
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  team_id INTEGER UNIQUE,
  created_by INTEGER,
  invite_token TEXT UNIQUE,
  created_at TEXT
);
CREATE TABLE IF NOT EXISTS chat_members(
  group_id INTEGER NOT NULL,
  user_id INTEGER NOT NULL,
  removed INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY(group_id, user_id)
);
CREATE TABLE IF NOT EXISTS chat_messages(
  id SERIAL PRIMARY KEY,
  group_id INTEGER NOT NULL,
  user_id INTEGER NOT NULL,
  text TEXT NOT NULL,
  ts TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS chat_messages_group ON chat_messages(group_id, id);

-- Only the server (direct database connection) may touch these tables; the public API key must not.
ALTER TABLE chat_groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE chat_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE chat_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE departments ENABLE ROW LEVEL SECURITY;
ALTER TABLE teams ENABLE ROW LEVEL SECURITY;
ALTER TABLE team_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE attendance_sessions ENABLE ROW LEVEL SECURITY;

-- Chat page: direct messages, shared files, unread counts, invitations and join requests.
ALTER TABLE chat_groups ADD COLUMN IF NOT EXISTS kind TEXT NOT NULL DEFAULT 'group';
ALTER TABLE chat_groups ADD COLUMN IF NOT EXISTS dm_key TEXT UNIQUE;
ALTER TABLE chat_members ADD COLUMN IF NOT EXISTS last_read INTEGER NOT NULL DEFAULT 0;
ALTER TABLE chat_messages ADD COLUMN IF NOT EXISTS file_key TEXT;
ALTER TABLE chat_messages ADD COLUMN IF NOT EXISTS file_name TEXT;
ALTER TABLE chat_messages ADD COLUMN IF NOT EXISTS file_size BIGINT;
ALTER TABLE chat_messages ADD COLUMN IF NOT EXISTS file_mime TEXT;
ALTER TABLE chat_messages ADD COLUMN IF NOT EXISTS deleted INTEGER NOT NULL DEFAULT 0;
CREATE TABLE IF NOT EXISTS chat_invites(
  group_id INTEGER NOT NULL,
  user_id INTEGER NOT NULL,
  invited_by INTEGER,
  ts TEXT NOT NULL,
  PRIMARY KEY(group_id, user_id)
);
CREATE TABLE IF NOT EXISTS chat_requests(
  group_id INTEGER NOT NULL,
  user_id INTEGER NOT NULL,
  ts TEXT NOT NULL,
  PRIMARY KEY(group_id, user_id)
);
ALTER TABLE chat_invites ENABLE ROW LEVEL SECURITY;
ALTER TABLE chat_requests ENABLE ROW LEVEL SECURITY;

-- Project folders: files can be grouped into folders (folder_id NULL = not in a folder).
CREATE TABLE IF NOT EXISTS project_folders(
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  created_by INTEGER,
  creator TEXT DEFAULT '',
  ts TEXT NOT NULL
);
ALTER TABLE project_files ADD COLUMN IF NOT EXISTS folder_id INTEGER;
ALTER TABLE project_folders ENABLE ROW LEVEL SECURITY;
