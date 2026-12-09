CREATE TABLE IF NOT EXISTS calendar_notes (
 user INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 day TEXT NOT NULL,
 body TEXT NOT NULL,
 PRIMARY KEY(user,day)
);
CREATE TRIGGER IF NOT EXISTS revision_calendar_notes_insert AFTER INSERT ON calendar_notes BEGIN UPDATE app_revision SET revision=revision+1 WHERE id=1; END;
CREATE TRIGGER IF NOT EXISTS revision_calendar_notes_update AFTER UPDATE ON calendar_notes BEGIN UPDATE app_revision SET revision=revision+1 WHERE id=1; END;
CREATE TRIGGER IF NOT EXISTS revision_calendar_notes_delete AFTER DELETE ON calendar_notes BEGIN UPDATE app_revision SET revision=revision+1 WHERE id=1; END;
