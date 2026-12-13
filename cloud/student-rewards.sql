CREATE TABLE IF NOT EXISTS student_rewards (
  owner INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  entry TEXT NOT NULL,
  course INTEGER,
  title TEXT NOT NULL,
  amount INTEGER NOT NULL,
  created INTEGER NOT NULL,
  equipped INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY(owner,entry)
);
CREATE INDEX IF NOT EXISTS student_rewards_week ON student_rewards(course,created,owner);
INSERT OR IGNORE INTO student_rewards(owner,entry,course,title,amount,created)
SELECT user,'earn:'||course||':'||lesson||':'||mode,course,
  (CASE mode WHEN 'training' THEN 'Training' ELSE 'Testing' END)||' · Bài '||lesson,
  CASE mode WHEN 'training' THEN 3 ELSE 10 END, MIN(ended)
FROM attempts WHERE ended IS NOT NULL AND lesson IS NOT NULL AND
 ((mode='training' AND NOT EXISTS(SELECT 1 FROM json_each(attempts.answers) WHERE value IS NULL))
 OR (mode='testing' AND percent>=90)) GROUP BY user,course,lesson,mode;
