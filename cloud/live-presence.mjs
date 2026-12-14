const onlineStudentsSQL = `
 WITH pages AS (
   SELECT s.user,t.attempt,t.reported
   FROM live_study_tabs t JOIN sessions s ON s.key=t.session_key
   WHERE t.closed=0 AND t.reported>? AND s.expires>?
 ), live AS (
   SELECT DISTINCT p.user,p.attempt
   FROM pages p JOIN attempts a ON a.id=p.attempt AND a.user=p.user
   WHERE a.ended IS NULL AND (a.deadline IS NULL OR a.deadline>?)
 ), students AS (
   SELECT u.id,u.username,u.first,u.last,MAX(u.seen,COALESCE(r.reported,0)) AS seen,
     (u.active=1 AND r.reported IS NOT NULL) AS online
   FROM users u LEFT JOIN (SELECT user,MAX(reported) AS reported FROM pages GROUP BY user) r ON r.user=u.id
   WHERE u.role='user'
 )
 SELECT u.*,a.id AS attempt,a.lesson,a.mode,c.id AS courseId,c.name AS course
 FROM students u LEFT JOIN live ON live.user=u.id AND u.online=1
 LEFT JOIN attempts a ON a.id=live.attempt LEFT JOIN courses c ON c.id=a.course
 ORDER BY u.online DESC,u.seen DESC,u.last,u.first,u.username,a.started DESC`;

export function onlineStudentsQuery(time) {
 // Background tabs may only run their timers once per minute.
 return [onlineStudentsSQL,time-75000,time,time];
}
export function liveReport(key,data,time) {
 if(typeof data.tab!=='string'||!/^[a-zA-Z0-9-]{12,80}$/.test(data.tab)) return null;
 const attempt=data.attempt;
 if(attempt!==null&&(!Number.isSafeInteger(attempt)||attempt<1))return null;
 // A delayed heartbeat must never reopen a closed page.
 return [`INSERT INTO live_study_tabs(session_key,tab,attempt,reported,closed)
 SELECT s.key,?,?,?,? FROM sessions s WHERE s.key=? AND s.expires>?
 AND (? IS NULL OR EXISTS(SELECT 1 FROM attempts a WHERE a.user=s.user AND a.id=? AND a.ended IS NULL))
 ON CONFLICT(session_key,tab) DO UPDATE SET attempt=excluded.attempt,reported=excluded.reported,closed=excluded.closed
 WHERE live_study_tabs.closed=0`,data.tab,attempt,time,data.closed===true?1:0,key,time,attempt,attempt];
}
