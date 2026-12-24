import {createHash} from 'node:crypto';

// Only translate reviewed definitions. A renamed or modified rule stays in manualObjects.
const rules={
 wallet_transaction:['b5d252679436d5813c43282e31b40ce89d72db61ede50a4364c8728a617fb615','INSERT ON student_rewards',`
 UPDATE coin_balance SET amount=amount+NEW.amount WHERE owner=NEW.owner;
 UPDATE rank_coins SET amount=amount+NEW.amount WHERE owner=NEW.owner AND NEW.amount>0;
 UPDATE point_balance SET amount=amount-10*NEW.amount WHERE owner=NEW.owner AND NEW.entry ILIKE 'exchange:%';`],
 wallet_exam_points:['6ca706a1312a0a605093af5e824c28a407b86270ab7baca09131d4e4ea71efa1','UPDATE OF ended ON attempts',`
 IF OLD.ended IS NULL AND NEW.ended IS NOT NULL AND NEW.mode IN ('testing','mock') THEN
  UPDATE point_balance SET amount=amount+(SELECT points FROM attempt_points WHERE id=NEW.id) WHERE owner=NEW."user";
  UPDATE rank_points SET amount=amount+(SELECT points FROM attempt_points WHERE id=NEW.id) WHERE owner=NEW."user";
 END IF;`],
 wallet_streak:['7bff388db220ad243f147171f114ad4c5da5428f0353504a855bc79dfc0e732d','UPDATE OF ended ON attempts',`
 IF OLD.ended IS NULL AND NEW.ended IS NOT NULL AND NEW.mode IN ('training','testing') THEN
  IF json_typeof(NEW.answers::json)='array' AND json_array_length(NEW.answers::json)>0
   AND NOT EXISTS(SELECT 1 FROM json_array_elements(NEW.answers::json) WHERE json_typeof(value)='null') THEN
   INSERT INTO "Streak"(owner,day) VALUES(NEW."user",(NEW.ended+25200000)/86400000) ON CONFLICT DO NOTHING;
  END IF;
 END IF;`],
 wallet_new_user:['a6f64a89cbfac2366e23f1c674c34c223bfa64cdd14692b032201859da359fa0','INSERT ON users',`
 INSERT INTO coin_balance VALUES(NEW.id,COALESCE(NEW.opening_coins,0));
 INSERT INTO point_balance VALUES(NEW.id,0);
 INSERT INTO rank_points VALUES(NEW.id,0);
 INSERT INTO rank_coins VALUES(NEW.id,0);`],
 live_study_cleanup:['45e92b1126e84ed6c6956bf3aac212a291e7b1d15423baa2448e8ddcd5b6d7f5','INSERT ON live_study_tabs',`
 DELETE FROM live_study_tabs WHERE (closed=1 AND reported<NEW.reported-300000)
 OR (closed=0 AND reported<NEW.reported-86400000);`],
 enqueue_exam_push:['829743b391b5b8fc62de08354b33ddee0689200c56b556f237d63cc66021ea65','INSERT ON exam_mail',`
 INSERT INTO exam_push(attempt,endpoint,session_key,created,due)
 SELECT NEW.attempt,d.endpoint,d.session_key,NEW.due,NEW.due
 FROM admin_devices d JOIN sessions s ON s.key=d.session_key
 JOIN admin_exam_alerts r ON r.viewer=s."user" AND r.attempt=NEW.attempt
 WHERE s.expires>NEW.due;`],
 lumi_finished:['92aac84ddabd786d74cd23373a8600e62915259e6ea6871e05e8181c5f5ad486','UPDATE OF ended ON attempts',`
 IF OLD.ended IS NULL AND NEW.ended IS NOT NULL AND EXISTS(SELECT 1 FROM users WHERE id=NEW."user" AND role='user') THEN
  INSERT INTO lumi_outbox(event,attempt) VALUES(replace(gen_random_uuid()::text,'-',''),NEW.id);
 END IF;`],
 lumi_import:['514814394d26f399caf27d995d397b875f7562307dde9f226a01eafadda9beed','UPDATE OF state ON lumi_inbox',`
 IF OLD.state='pending' AND NEW.state='accepted' THEN
  INSERT INTO attempts("user",course,lesson,signature,mode,questions,answers,marks,position,started,deadline,ended,correct,percent)
  SELECT a."user",a.course,a.lesson,a.signature,a.mode,a.questions,a.answers,a.marks,a.position,a.started,a.deadline,a.ended,
         a.correct,100.0::double precision*a.correct/json_array_length(a.questions::json)
  FROM json_populate_record(NULL::attempts,NEW.payload::json) a;
  UPDATE lumi_inbox SET payload='' WHERE event=NEW.event;
 END IF;`],
 lumi_capture:['5d01d0e9d33815f75ca3d22cb5d8e9cdcdeec15d5764a56aee7a1fa5c678872d','INSERT ON lumi_outbox',`
 INSERT INTO lumi_origin(seq,username,created,"courseName")
 SELECT NEW.seq,u.username,u.created,c.name FROM attempts a JOIN users u ON u.id=a."user"
 JOIN courses c ON c.id=a.course WHERE a.id=NEW.attempt;`]
};

export async function installTriggers(db,pg,schema,report){
 report.triggers=[];
 for(const {name,sql} of db.prepare("SELECT name,sql FROM sqlite_schema WHERE type='trigger'").all()){
  if(!Object.hasOwn(rules,name))continue;
  const [digest,event,body]=rules[name];
  if(createHash('sha256').update(sql.replace(/\s+/g,' ')).digest('hex')!==digest)continue;
  if(name==='wallet_exam_points'&&!report.views)continue;
  const fn=schema+'.fn_'+name;
  await pg.query(`CREATE FUNCTION ${fn}() RETURNS trigger LANGUAGE plpgsql
    SET search_path=pg_catalog,${schema},pg_temp AS $$ BEGIN ${body} RETURN NEW; END; $$`);
  await pg.query(`CREATE TRIGGER ${name} AFTER ${event.replace(' ON ',' ON '+schema+'.')}
    FOR EACH ROW EXECUTE FUNCTION ${fn}()`);
  report.triggers.push(name);
  report.manualObjects=report.manualObjects.filter(o=>o.type!=='trigger'||o.name!==name);
 }
}
