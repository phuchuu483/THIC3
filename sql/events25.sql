CREATE TABLE IF NOT EXISTS lumi_outbox25 (
 uid INTEGER PRIMARY KEY, rev INTEGER NOT NULL
);
-- Community uses INSERT OR REPLACE for blocking. SQLite may omit DELETE triggers.
CREATE TRIGGER IF NOT EXISTS lumi27_replace_block AFTER INSERT ON club_links WHEN NEW.state='block'
BEGIN
 INSERT INTO lumi_outbox25(uid,rev) VALUES(NEW.a,CAST(unixepoch('subsec')*1000 AS INTEGER)),(NEW.b,CAST(unixepoch('subsec')*1000 AS INTEGER))
 ON CONFLICT(uid) DO UPDATE SET rev=max(rev+1,excluded.rev);
END;
CREATE TRIGGER IF NOT EXISTS lumi27_exam AFTER INSERT ON attempts WHEN NEW.ended IS NULL AND NEW.mode IN ('testing','mock')
BEGIN
 INSERT INTO lumi_outbox25(uid,rev) VALUES(NEW.user,CAST(unixepoch('subsec')*1000 AS INTEGER))
 ON CONFLICT(uid) DO UPDATE SET rev=max(rev+1,excluded.rev);
END;
CREATE TRIGGER IF NOT EXISTS lumi27_close AFTER INSERT ON club_config WHEN NEW.id=1 AND json_extract(NEW.data,'$.enabled')=0
BEGIN
 INSERT INTO lumi_outbox25(uid,rev) SELECT id,CAST(unixepoch('subsec')*1000 AS INTEGER) FROM club_people WHERE room<>''
 ON CONFLICT(uid) DO UPDATE SET rev=max(rev+1,excluded.rev);
END;
CREATE TRIGGER IF NOT EXISTS lumi25_account AFTER UPDATE OF active,chat_allowed,role ON users WHEN NEW.active<>OLD.active OR NEW.chat_allowed<>OLD.chat_allowed OR NEW.role<>OLD.role
BEGIN
 INSERT INTO lumi_outbox25(uid,rev) VALUES(OLD.id,CAST(unixepoch('subsec')*1000 AS INTEGER))
 ON CONFLICT(uid) DO UPDATE SET rev=max(rev+1,excluded.rev);
END;
CREATE TRIGGER IF NOT EXISTS lumi25_deleted AFTER DELETE ON users 
BEGIN
 INSERT INTO lumi_outbox25(uid,rev) VALUES(OLD.id,CAST(unixepoch('subsec')*1000 AS INTEGER))
 ON CONFLICT(uid) DO UPDATE SET rev=max(rev+1,excluded.rev);
END;
CREATE TRIGGER IF NOT EXISTS lumi25_logout AFTER DELETE ON sessions 
BEGIN
 INSERT INTO lumi_outbox25(uid,rev) VALUES(OLD.user,CAST(unixepoch('subsec')*1000 AS INTEGER))
 ON CONFLICT(uid) DO UPDATE SET rev=max(rev+1,excluded.rev);
END;
CREATE TRIGGER IF NOT EXISTS lumi25_class AFTER UPDATE OF room,muted ON club_people WHEN OLD.room<>NEW.room OR OLD.muted<>NEW.muted
BEGIN
 INSERT INTO lumi_outbox25(uid,rev) VALUES(OLD.id,CAST(unixepoch('subsec')*1000 AS INTEGER))
 ON CONFLICT(uid) DO UPDATE SET rev=max(rev+1,excluded.rev);
END;
CREATE TRIGGER IF NOT EXISTS lumi25_leave AFTER DELETE ON club_people 
BEGIN
 INSERT INTO lumi_outbox25(uid,rev) VALUES(OLD.id,CAST(unixepoch('subsec')*1000 AS INTEGER))
 ON CONFLICT(uid) DO UPDATE SET rev=max(rev+1,excluded.rev);
END;
CREATE TRIGGER IF NOT EXISTS lumi25_unfriend AFTER DELETE ON club_links WHEN OLD.state='friend'
BEGIN
 INSERT INTO lumi_outbox25(uid,rev) VALUES(OLD.a,CAST(unixepoch('subsec')*1000 AS INTEGER))
 ON CONFLICT(uid) DO UPDATE SET rev=max(rev+1,excluded.rev);
 INSERT INTO lumi_outbox25(uid,rev) VALUES(OLD.b,CAST(unixepoch('subsec')*1000 AS INTEGER))
 ON CONFLICT(uid) DO UPDATE SET rev=max(rev+1,excluded.rev);
END;
CREATE TRIGGER IF NOT EXISTS lumi25_block AFTER UPDATE OF state,room,a,b ON club_links WHEN OLD.state='friend' AND (NEW.state<>'friend' OR NEW.room<>OLD.room OR NEW.a<>OLD.a OR NEW.b<>OLD.b)
BEGIN
 INSERT INTO lumi_outbox25(uid,rev) VALUES(OLD.a,CAST(unixepoch('subsec')*1000 AS INTEGER))
 ON CONFLICT(uid) DO UPDATE SET rev=max(rev+1,excluded.rev);
 INSERT INTO lumi_outbox25(uid,rev) VALUES(OLD.b,CAST(unixepoch('subsec')*1000 AS INTEGER))
 ON CONFLICT(uid) DO UPDATE SET rev=max(rev+1,excluded.rev);
END;
