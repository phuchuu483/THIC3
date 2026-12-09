CREATE TABLE IF NOT EXISTS notice_history (
 id INTEGER PRIMARY KEY, body TEXT NOT NULL, sent INTEGER NOT NULL,
 audience TEXT, delivered INTEGER NOT NULL
);
-- Old deliveries contain a shared send timestamp and body, but no audience label.
INSERT INTO notice_history(body,sent,delivered)
SELECT body,sent,COUNT(*) FROM user_notices
WHERE NOT EXISTS (SELECT 1 FROM notice_history)
GROUP BY sent,body ORDER BY sent,MIN(id);
