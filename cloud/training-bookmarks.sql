CREATE TABLE training_bookmarks (
 user INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 question INTEGER NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
 PRIMARY KEY(user,question)
);
INSERT OR IGNORE INTO training_bookmarks(user,question)
 SELECT a.user,q.id FROM attempts a JOIN json_each(a.marks) mark
 JOIN questions q ON q.id=json_extract(a.questions,'$['||mark.value||'].id')
 WHERE a.mode='training';
UPDATE attempts AS a SET marks=(
 SELECT json_group_array(idx) FROM (
  SELECT item.key AS idx FROM json_each(a.questions) item
  JOIN training_bookmarks b ON b.user=a.user AND b.question=json_extract(item.value,'$.id')
  ORDER BY item.key
 )
) WHERE a.mode='training' AND a.ended IS NULL;
