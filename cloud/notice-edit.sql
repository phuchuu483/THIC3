ALTER TABLE user_notices ADD COLUMN history_id INTEGER REFERENCES notice_history(id) ON DELETE CASCADE;
ALTER TABLE user_notices ADD COLUMN revision INTEGER NOT NULL DEFAULT 1;
CREATE INDEX user_notices_history ON user_notices(history_id);
-- Recover batches by insertion order only when the surviving rows identify them.
WITH batches AS (
 SELECT id,body,sent,delivered,
 SUM(delivered) OVER (PARTITION BY sent,body ORDER BY id) AS last_row,
 SUM(delivered) OVER (PARTITION BY sent,body) AS total,
 COUNT(*) OVER (PARTITION BY sent,body) AS copies FROM notice_history
), deliveries AS (
 SELECT id,body,sent,ROW_NUMBER() OVER (PARTITION BY sent,body ORDER BY id) AS pos,
 COUNT(*) OVER (PARTITION BY sent,body) AS total FROM user_notices
)
UPDATE user_notices SET history_id=(
 SELECT b.id FROM deliveries d JOIN batches b ON b.sent=d.sent AND b.body=d.body
 WHERE d.id=user_notices.id AND (b.copies=1 OR
 (b.total=d.total AND d.pos>b.last_row-b.delivered AND d.pos<=b.last_row))
);
