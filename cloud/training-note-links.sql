ALTER TABLE user_notices ADD COLUMN training_note INTEGER REFERENCES training_notes(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS notices_training_note ON user_notices(training_note) WHERE training_note IS NOT NULL;
-- Link previous system notifications only when recipient, timestamp and lesson identify one reply.
UPDATE user_notices AS u SET training_note=(
 SELECT CASE WHEN COUNT(*)=1 THEN MIN(n.id) END FROM training_notes n
 WHERE n.owner=u.recipient AND n.replied=u.sent AND n.reply IS NOT NULL
 AND instr(u.body,'Admin đã trả lời ghi chú Training · Bài '||n.lesson||' · ')=1
) WHERE u.history_id IS NULL AND u.body LIKE 'Admin đã trả lời ghi chú Training · Bài %';
