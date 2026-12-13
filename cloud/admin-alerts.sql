ALTER TABLE users ADD COLUMN email TEXT;
CREATE TABLE admin_exam_alerts (
 viewer INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 attempt INTEGER NOT NULL REFERENCES attempts(id) ON DELETE CASCADE,
 seen INTEGER NOT NULL DEFAULT 0,
 PRIMARY KEY(viewer,attempt)
);
CREATE INDEX exam_alert_attempt ON admin_exam_alerts(attempt);
CREATE TABLE admin_devices (
 endpoint TEXT PRIMARY KEY,
 session_key TEXT NOT NULL REFERENCES sessions(key) ON DELETE CASCADE,
 subscription TEXT NOT NULL
);
CREATE INDEX device_session ON admin_devices(session_key);
CREATE TABLE exam_mail (
 id TEXT PRIMARY KEY,
 attempt INTEGER UNIQUE NOT NULL REFERENCES attempts(id) ON DELETE CASCADE,
 summary TEXT NOT NULL,
 due INTEGER NOT NULL,
 tries INTEGER NOT NULL DEFAULT 0,
 sent INTEGER
);
CREATE INDEX pending_mail ON exam_mail(due) WHERE sent IS NULL;
