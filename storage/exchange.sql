-- One local school server paired with one D1 database. No historical backfill.
CREATE TABLE IF NOT EXISTS lumi_mirrors(
 owner INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
 origin TEXT NOT NULL, digest TEXT NOT NULL, checked INTEGER NOT NULL, writing INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS lumi_wallet_retry(owner INTEGER PRIMARY KEY REFERENCES lumi_mirrors(owner) ON DELETE CASCADE, retry INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS lumi_outbox(
 seq INTEGER PRIMARY KEY AUTOINCREMENT,
 event TEXT UNIQUE NOT NULL,
 attempt INTEGER NOT NULL UNIQUE REFERENCES attempts(id) ON DELETE CASCADE,
 delivered INTEGER
);
-- Keep names stable across retries even if a teacher edits the course or account.
CREATE TABLE IF NOT EXISTS lumi_origin(
 seq INTEGER PRIMARY KEY REFERENCES lumi_outbox(seq) ON DELETE CASCADE,
 username TEXT NOT NULL, created INTEGER NOT NULL, courseName TEXT NOT NULL
);
CREATE TRIGGER IF NOT EXISTS lumi_capture AFTER INSERT ON lumi_outbox
BEGIN
 INSERT INTO lumi_origin(seq,username,created,courseName)
 SELECT NEW.seq,u.username,u.created,c.name FROM attempts a JOIN users u ON u.id=a.user
 JOIN courses c ON c.id=a.course WHERE a.id=NEW.attempt;
END;
INSERT OR IGNORE INTO lumi_origin(seq,username,created,courseName)
 SELECT o.seq,u.username,u.created,c.name FROM lumi_outbox o JOIN attempts a ON a.id=o.attempt
 JOIN users u ON u.id=a.user JOIN courses c ON c.id=a.course WHERE o.seq NOT IN (SELECT seq FROM lumi_origin);
CREATE TABLE IF NOT EXISTS lumi_inbox(
 event TEXT PRIMARY KEY, digest TEXT NOT NULL, payload TEXT NOT NULL, received INTEGER NOT NULL,
 state TEXT NOT NULL DEFAULT 'pending'
);
CREATE TABLE IF NOT EXISTS lumi_cursor(id INTEGER PRIMARY KEY CHECK(id=1),last_seq INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS lumi_unsent ON lumi_outbox(seq) WHERE delivered IS NULL;
CREATE INDEX IF NOT EXISTS lumi_sent ON lumi_outbox(delivered);
CREATE INDEX IF NOT EXISTS lumi_review ON lumi_inbox(state);
CREATE INDEX IF NOT EXISTS lumi_pending ON lumi_inbox(received) WHERE state='pending';
INSERT OR IGNORE INTO lumi_cursor VALUES(1,0);
CREATE TRIGGER IF NOT EXISTS lumi_finished AFTER UPDATE OF ended ON attempts
WHEN OLD.ended IS NULL AND NEW.ended IS NOT NULL AND EXISTS(SELECT 1 FROM users WHERE id=NEW.user AND role='user')
BEGIN
 INSERT INTO lumi_outbox(event,attempt) VALUES(lower(hex(randomblob(16))),NEW.id);
END;
CREATE TRIGGER IF NOT EXISTS lumi_import AFTER UPDATE OF state ON lumi_inbox
WHEN OLD.state='pending' AND NEW.state='accepted'
BEGIN
 INSERT INTO attempts(user,course,lesson,signature,mode,questions,answers,marks,position,started,deadline,ended,correct,percent)
 SELECT p->>'$.user',p->>'$.course',p->>'$.lesson',p->>'$.signature',p->>'$.mode',p->>'$.questions',
        p->>'$.answers',p->>'$.marks',p->>'$.position',p->>'$.started',p->>'$.deadline',p->>'$.ended',
        p->>'$.correct',100.0*(p->>'$.correct')/json_array_length(p->>'$.questions')
 FROM (SELECT NEW.payload AS p);
 UPDATE lumi_inbox SET payload='' WHERE event=NEW.event;
END;
