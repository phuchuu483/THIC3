CREATE TABLE IF NOT EXISTS training_notes (
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 owner INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 course INTEGER NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
 lesson INTEGER NOT NULL, body TEXT NOT NULL, sent INTEGER NOT NULL,
 reply TEXT, replied INTEGER, responder INTEGER REFERENCES users(id) ON DELETE SET NULL
);
CREATE INDEX IF NOT EXISTS training_notes_lesson ON training_notes(owner,course,lesson,id);
CREATE INDEX IF NOT EXISTS training_notes_pending ON training_notes(id) WHERE reply IS NULL;
