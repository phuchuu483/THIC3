const onlineStudentsSQL = `
 SELECT u.id,u.username,u.first,u.last,u.seen,a.id AS attempt,a.lesson,a.mode,c.id AS courseId,c.name AS course
 FROM users u
 LEFT JOIN (
   SELECT DISTINCT s.user,t.attempt FROM live_attempt_tabs t JOIN sessions s ON s.key=t.session_key
   JOIN attempts a ON a.id=t.attempt AND a.user=s.user
   WHERE t.reported>? AND s.expires>? AND a.ended IS NULL AND (a.deadline IS NULL OR a.deadline>?)
 ) live ON live.user=u.id
 LEFT JOIN attempts a ON a.id=live.attempt LEFT JOIN courses c ON c.id=a.course
 WHERE u.role='user' AND u.active=1 AND u.seen>? AND EXISTS (
   SELECT 1 FROM sessions s WHERE s.user=u.id AND s.expires>?)
 ORDER BY u.last,u.first,u.username,a.started DESC`;

export function onlineStudentsQuery(time) {
 return [onlineStudentsSQL,time-35000,time,time,time-90000,time];
}
export function liveReport(key,data,time) {
 if(typeof data.tab!=='string'||!/^[a-zA-Z0-9-]{12,80}$/.test(data.tab)) return null;
 if(data.attempt===null) return ['DELETE FROM live_attempt_tabs WHERE session_key=? AND tab=?',key,data.tab];
 if(!Number.isSafeInteger(data.attempt)||data.attempt<1) return null;
 return [`INSERT INTO live_attempt_tabs(session_key,tab,attempt,reported)
 SELECT s.key,?,a.id,? FROM sessions s JOIN attempts a ON a.user=s.user
 WHERE s.key=? AND s.expires>? AND a.id=? AND a.ended IS NULL
 ON CONFLICT(session_key,tab) DO UPDATE SET attempt=excluded.attempt,reported=excluded.reported`,
 data.tab,time,key,time,data.attempt];
}
