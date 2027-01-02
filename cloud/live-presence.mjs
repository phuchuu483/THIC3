const onlineStudentsSQL = `
 WITH recent AS (
   SELECT s.user,t.attempt,t.reported,t.closed
   FROM live_study_tabs t JOIN sessions s ON s.key=t.session_key
   WHERE t.reported>? AND s.expires>?
 ), pages AS (
   SELECT * FROM recent WHERE closed=0 AND reported>?
 ), live AS (
   SELECT DISTINCT p.user,p.attempt
   FROM pages p JOIN attempts a ON a.id=p.attempt AND a.user=p.user
   WHERE NOT EXISTS (SELECT 1 FROM courses c JOIN majors m ON m.id=c.major WHERE c.id=a.course AND m.active=0) AND a.ended IS NULL AND (a.deadline IS NULL OR a.deadline>?)
 ), students AS (
   SELECT u.id,u.username,u.first,u.last,MAX(u.seen,COALESCE(r.reported,0)) AS seen,
     (SELECT p.image FROM student_rewards sr JOIN shop_products p ON p.id=substr(sr.entry,6)
      WHERE sr.owner=u.id AND sr.equipped=1 AND p.image LIKE '/assets/%' LIMIT 1) AS avatar,
     (u.active=1 AND r.online IS NULL AND EXISTS (
       SELECT 1 FROM recent t JOIN attempts b ON b.id=t.attempt AND b.user=t.user
       WHERE t.user=u.id AND t.reported=r.reported AND t.closed=0 AND b.ended IS NULL AND NOT EXISTS (SELECT 1 FROM courses c JOIN majors m ON m.id=c.major WHERE c.id=b.course AND m.active=0)
       AND (b.deadline IS NULL OR b.deadline>?)
     )) AS interrupted,
     (u.active=1 AND r.online IS NOT NULL) AS online
   FROM users u LEFT JOIN (SELECT user,MAX(reported) AS reported,MAX(CASE WHEN closed=0 AND reported>? THEN reported END) AS online
     FROM recent GROUP BY user) r ON r.user=u.id
   WHERE u.role='user'
 )
 SELECT u.*,a.id AS attempt,a.lesson,a.mode,a.started,a.deadline,a.position,
   json_array_length(a.questions) AS size,
   (SELECT COUNT(*) FROM json_each(a.answers) WHERE value IS NOT NULL) AS answered,
   c.id AS courseId,c.name AS course
 FROM students u LEFT JOIN live ON live.user=u.id AND u.online=1
 LEFT JOIN attempts a ON a.id=live.attempt LEFT JOIN courses c ON c.id=a.course
 ORDER BY u.online DESC,(a.id IS NOT NULL) DESC,u.interrupted DESC,u.seen DESC,u.last,u.first,u.username,a.started DESC`;

export function onlineStudentsQuery(time) {
 // Background tabs may only run their timers once per minute.
 // Show a missed heartbeat for up to ten minutes after the last signal.
 const cutoff=time-75000;
 return [onlineStudentsSQL,time-600000,time,cutoff,time,time,cutoff];
}
// Keep the exam heartbeat separate from user interaction. Old clients only send heartbeats.
export const communityOnlineSQL=`SELECT DISTINCT s.user AS id FROM live_study_tabs t
 JOIN sessions s ON s.key=t.session_key
 JOIN users u ON u.id=s.user AND u.active=1
 LEFT JOIN club_activity a ON a.session_key=t.session_key AND a.tab=t.tab
 WHERE t.closed=0 AND t.reported>? AND s.expires>? AND COALESCE(a.interacted,t.reported)>?`;
export function onlineCommunity(time){
 return [communityOnlineSQL,time-75000,time,time-90000];
}
export function interactionReport(key,data,time){
 if(data.closed||!Number.isSafeInteger(data.idleMs)||data.idleMs<0)return null;
 return [`INSERT INTO club_activity(session_key,tab,interacted)
 SELECT session_key,tab,? FROM live_study_tabs WHERE session_key=? AND tab=? AND closed=0
 ON CONFLICT(session_key,tab) DO UPDATE SET interacted=excluded.interacted
 WHERE excluded.interacted>club_activity.interacted+1000`,time-Math.min(data.idleMs,120000),key,data.tab];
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
