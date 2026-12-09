CREATE TABLE IF NOT EXISTS live_attempt_tabs (
 session_key TEXT NOT NULL REFERENCES sessions(key) ON DELETE CASCADE,
 tab TEXT NOT NULL,
 attempt INTEGER NOT NULL REFERENCES attempts(id) ON DELETE CASCADE,
 reported INTEGER NOT NULL,
 PRIMARY KEY(session_key,tab)
);
