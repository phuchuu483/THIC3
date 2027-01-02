// The common answer/navigation path changes one existing row. Keep authorization,
// deadline, attempt identity and input bounds in the same atomic UPDATE.
export async function saveProgress(db,id,key,data) {
 if (data.compact!==true || !Number.isSafeInteger(data.started) || typeof data.version!=='string') return;
 const moving=data.position!==undefined, choosing=data.choice!==undefined;
 const marking=data.mark!==undefined;
 if (!moving && !choosing && !marking) return;
 if (marking && (typeof data.mark!=='boolean' || !Number.isSafeInteger(data.index) || data.index<0)) return;
 if (moving && (!Number.isSafeInteger(data.position)||data.position<0)) return;
 if (choosing && (!Number.isSafeInteger(data.index)||data.index<0||!Number.isSafeInteger(data.choice)||data.choice<0)) return;
 if (!choosing && !marking && data.index!==undefined) return;
 const changes=[], values=[], bounds=[], limits=[];
 if (moving) {
  changes.push('position=?'); values.push(data.position);
  bounds.push('? < json_array_length(questions)'); limits.push(data.position);
 }
 if (choosing) {
  const path='$['+data.index+']';
  changes.push("answers=CASE WHEN mode='training' AND json_extract(answers,?) IS NOT NULL THEN answers ELSE json_set(answers,?,?) END");
  values.push(path,path,data.choice);
  bounds.push('? < json_array_length(questions,?)'); limits.push(data.choice,path+'.options');
 }
 if (marking) {
  bounds.push('? < json_array_length(questions)'); limits.push(data.index);
  if (data.mark) {
   changes.push("marks=CASE WHEN EXISTS(SELECT 1 FROM json_each(marks) WHERE value=?) THEN marks ELSE json_insert(marks,'$[#]',?) END");
   values.push(data.index,data.index);
  } else {
   changes.push("marks=COALESCE(json_remove(marks,(SELECT '$['||key||']' FROM json_each(marks) WHERE value=? LIMIT 1)),marks)");
   values.push(data.index);
  }
 }
 const now=Date.now();
 const update=db.prepare(`UPDATE attempts SET ${changes.join(',')} WHERE id=? AND started=? AND signature=?
  AND mode IN ('training','testing') AND ended IS NULL AND (deadline IS NULL OR deadline>?) AND ${bounds.join(' AND ')}
  AND EXISTS (SELECT 1 FROM sessions s JOIN users u ON u.id=s.user JOIN courses c ON c.id=attempts.course
   WHERE s.key=? AND s.expires>? AND u.active=1 AND c.active=1 AND NOT EXISTS (SELECT 1 FROM majors WHERE id=c.major AND active=0) AND u.id=attempts.user
   AND (u.role='admin' OR EXISTS (SELECT 1 FROM grants g WHERE g.user=u.id AND g.course=c.id)))
  RETURNING answers,marks,position,CASE WHEN mode='training' THEN
   (SELECT json_group_array(json_object('index',q.key,'answer',q.value->>'$.answer',
    'explanation',q.value->>'$.explanation','source',q.value->>'$.source'))
    FROM json_each(attempts.questions) q WHERE json_extract(attempts.answers,'$['||q.key||']') IS NOT NULL)
   ELSE '[]' END AS feedback`).bind(...values,id,data.started,data.version,now,...limits,key,now);
 const touch=db.prepare('UPDATE users SET seen=? WHERE active=1 AND seen<? AND id=(SELECT user FROM sessions WHERE key=? AND expires>?)').bind(now,now-20000,key,now);
 const batch=[update];
 if (marking) {
  // changes() refers to the guarded UPDATE immediately before this statement in the same batch.
  const source="SELECT a.user,q.id FROM attempts a JOIN questions q ON q.id=json_extract(a.questions,?) WHERE a.id=? AND a.mode='training' AND changes()=1";
  const sql=data.mark?'INSERT OR IGNORE INTO training_bookmarks(user,question) '+source:'DELETE FROM training_bookmarks WHERE (user,question) IN ('+source+')';
  batch.push(db.prepare(sql).bind('$['+data.index+'].id',id));
 }
 batch.push(touch);
 const [result]=await db.batch(batch);
 const row=result.results[0];
 if (row) return {compact:true,position:row.position,answers:JSON.parse(row.answers),marks:JSON.parse(row.marks),feedback:JSON.parse(row.feedback)};
}
