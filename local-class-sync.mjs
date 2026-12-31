import {eventPrefix} from './cloud/reads.mjs';

// Local roster writes (including imports) and Community membership commit together.
export function setupClassSync(db){
 const prefix=eventPrefix+'{"kind":"friend","sender":';
 const offset=eventPrefix.length+1;
 for(const [event,owner,room] of [
  ['INSERT','NEW.owner','NEW.room'],
  ['UPDATE OF room','NEW.owner','NEW.room'],
  ['DELETE','OLD.owner',"''"]
 ]){
  // Match the pending invitation cleanup in community.mjs. Keep accepted
  // friendships, history, moderation settings and the old room itself.
  db.exec(`CREATE TRIGGER IF NOT EXISTS lookup_community_${event.split(' ')[0]}
   AFTER ${event} ON lookup_classes
   WHEN EXISTS(SELECT 1 FROM users WHERE id=${owner} AND role='user')
    AND coalesce((SELECT room FROM club_people WHERE id=${owner}),'')<>${room}
   BEGIN
    DELETE FROM user_notices WHERE history_id IS NULL AND training_note IS NULL
     AND instr(body,'${prefix.replaceAll("'","''")}')=1
     AND (recipient=${owner} OR CASE WHEN json_valid(substr(body,${offset}))
      THEN json_extract(substr(body,${offset}),'$.sender') END=${owner});
    DELETE FROM club_links WHERE state='pending' AND (a=${owner} OR b=${owner});
    INSERT INTO club_rooms(name) SELECT room FROM club_people
     WHERE id=${owner} AND room<>'' ON CONFLICT(name) DO NOTHING;
    INSERT INTO club_rooms(name) SELECT ${room} WHERE ${room}<>'' ON CONFLICT(name) DO NOTHING;
    INSERT INTO club_people(id,room) VALUES(${owner},${room})
     ON CONFLICT(id) DO UPDATE SET room=excluded.room;
   END`);
 }
}
