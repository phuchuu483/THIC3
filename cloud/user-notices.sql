CREATE TABLE IF NOT EXISTS user_notices (
 id INTEGER PRIMARY KEY,
 recipient INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 body TEXT NOT NULL,
 sent INTEGER NOT NULL,
 seen INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS user_notices_recipient ON user_notices(recipient,seen,id);
