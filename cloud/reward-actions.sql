CREATE TABLE IF NOT EXISTS reward_actions (
 id INTEGER PRIMARY KEY,
 owner INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 actor INTEGER NOT NULL,
 username TEXT NOT NULL,
 action TEXT NOT NULL,
 target TEXT NOT NULL,
 title TEXT NOT NULL,
 course INTEGER,
 subject TEXT,
 refund INTEGER NOT NULL DEFAULT 0,
 created INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS reward_actions_owner ON reward_actions(owner,id DESC);
CREATE INDEX IF NOT EXISTS reward_actions_badges ON reward_actions(owner,course,target,id DESC);
