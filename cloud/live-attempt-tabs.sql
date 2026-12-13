CREATE TABLE IF NOT EXISTS live_attempt_tabs (
 session_key TEXT NOT NULL REFERENCES sessions(key) ON DELETE CASCADE,
 tab TEXT NOT NULL,
 attempt INTEGER NOT NULL REFERENCES attempts(id) ON DELETE CASCADE,
 reported INTEGER NOT NULL,
 PRIMARY KEY(session_key,tab)
);

-- Track all open student pages, including those outside an exercise.
CREATE TABLE IF NOT EXISTS live_study_tabs (
 session_key TEXT NOT NULL REFERENCES sessions(key) ON DELETE CASCADE,
 tab TEXT NOT NULL,
 attempt INTEGER REFERENCES attempts(id) ON DELETE SET NULL,
 reported INTEGER NOT NULL,
 closed INTEGER NOT NULL DEFAULT 0,
 PRIMARY KEY(session_key,tab)
);
CREATE INDEX IF NOT EXISTS live_study_recent ON live_study_tabs(closed,reported);
CREATE INDEX IF NOT EXISTS live_study_attempt ON live_study_tabs(attempt);
CREATE TRIGGER IF NOT EXISTS live_study_cleanup AFTER INSERT ON live_study_tabs
BEGIN
 DELETE FROM live_study_tabs WHERE closed=1 AND reported<NEW.reported-300000;
 DELETE FROM live_study_tabs WHERE closed=0 AND reported<NEW.reported-86400000;
END;
