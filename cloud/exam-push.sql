CREATE TABLE IF NOT EXISTS exam_push (
 id INTEGER PRIMARY KEY,
 attempt INTEGER NOT NULL REFERENCES attempts(id) ON DELETE CASCADE,
 endpoint TEXT NOT NULL REFERENCES admin_devices(endpoint) ON DELETE CASCADE,
 session_key TEXT NOT NULL REFERENCES sessions(key) ON DELETE CASCADE,
 created INTEGER NOT NULL, due INTEGER NOT NULL, tries INTEGER NOT NULL DEFAULT 0,
 UNIQUE(attempt,endpoint)
);
CREATE INDEX IF NOT EXISTS exam_push_due ON exam_push(due);
CREATE TRIGGER IF NOT EXISTS enqueue_exam_push AFTER INSERT ON exam_mail BEGIN
 INSERT INTO exam_push(attempt,endpoint,session_key,created,due)
 SELECT NEW.attempt,d.endpoint,d.session_key,NEW.due,NEW.due
 FROM admin_devices d JOIN sessions s ON s.key=d.session_key
 JOIN admin_exam_alerts r ON r.viewer=s.user AND r.attempt=NEW.attempt
 WHERE s.expires>NEW.due;
END;
