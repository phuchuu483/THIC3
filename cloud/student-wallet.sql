CREATE TABLE IF NOT EXISTS point_balance (
 owner INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
 amount INTEGER NOT NULL DEFAULT 0 CHECK(amount>=0)
);
CREATE TABLE IF NOT EXISTS coin_balance (
 owner INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
 amount INTEGER NOT NULL DEFAULT 0 CHECK(amount>=0)
);
CREATE TABLE IF NOT EXISTS rank_points (
 owner INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
 amount INTEGER NOT NULL DEFAULT 0 CHECK(amount>=0)
);
CREATE TABLE IF NOT EXISTS rank_coins (
 owner INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
 amount INTEGER NOT NULL DEFAULT 0 CHECK(amount>=0)
);
CREATE TABLE IF NOT EXISTS Streak (
 owner INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 day INTEGER NOT NULL,
 PRIMARY KEY(owner,day)
);

-- Carry forward existing balances once, including purchases and earned bonuses.
INSERT OR IGNORE INTO coin_balance
 SELECT u.id,1250+COALESCE(SUM(r.amount),0) FROM users u LEFT JOIN student_rewards r ON r.owner=u.id GROUP BY u.id;
INSERT OR IGNORE INTO rank_coins
 SELECT u.id,COALESCE(SUM(r.amount),0) FROM users u LEFT JOIN student_rewards r ON r.owner=u.id AND r.amount>0 GROUP BY u.id;
-- Score the question snapshot for each attempt, even after the course size changes.
CREATE VIEW IF NOT EXISTS attempt_points AS
 SELECT id,user,correct * CASE WHEN correct=json_array_length(questions) THEN 20 ELSE 10 END AS points
 FROM attempts WHERE ended IS NOT NULL AND mode IN ('testing','mock');

INSERT OR IGNORE INTO rank_points SELECT id,0 FROM users;
INSERT OR IGNORE INTO point_balance SELECT id,0 FROM users;
-- Rebuild only on the first installation of this scoring rule.
UPDATE rank_points SET amount=COALESCE(
 (SELECT SUM(points) FROM attempt_points WHERE user=rank_points.owner),0)
 WHERE NOT EXISTS (SELECT 1 FROM sqlite_schema WHERE name='wallet_exam_points');
UPDATE point_balance SET amount=MAX(0,
 (SELECT amount FROM rank_points WHERE owner=point_balance.owner)
 - COALESCE((SELECT SUM(amount)*10 FROM student_rewards
             WHERE owner=point_balance.owner AND entry LIKE 'exchange:%'),0))
 WHERE NOT EXISTS (SELECT 1 FROM sqlite_schema WHERE name='wallet_exam_points');

INSERT OR IGNORE INTO Streak
 SELECT user,CAST((ended+25200000)/86400000 AS INTEGER) FROM attempts
 WHERE ended IS NOT NULL AND mode IN ('training','testing') AND json_array_length(answers)>0
 AND NOT EXISTS(SELECT 1 FROM json_each(answers) WHERE value IS NULL);

CREATE TRIGGER IF NOT EXISTS wallet_new_user AFTER INSERT ON users BEGIN
 INSERT INTO coin_balance VALUES(NEW.id,1250);
 INSERT INTO point_balance VALUES(NEW.id,0);
 INSERT INTO rank_points VALUES(NEW.id,0);
 INSERT INTO rank_coins VALUES(NEW.id,0);
END;

DROP TRIGGER IF EXISTS wallet_completed;
CREATE TRIGGER IF NOT EXISTS wallet_exam_points AFTER UPDATE OF ended ON attempts
WHEN OLD.ended IS NULL AND NEW.ended IS NOT NULL AND NEW.mode IN ('testing','mock') BEGIN
 UPDATE point_balance SET amount=amount+(SELECT points FROM attempt_points WHERE id=NEW.id) WHERE owner=NEW.user;
 UPDATE rank_points SET amount=amount+(SELECT points FROM attempt_points WHERE id=NEW.id) WHERE owner=NEW.user;
END;

CREATE TRIGGER IF NOT EXISTS wallet_streak AFTER UPDATE OF ended ON attempts
WHEN OLD.ended IS NULL AND NEW.ended IS NOT NULL BEGIN
 INSERT OR IGNORE INTO Streak(owner,day)
 SELECT NEW.user,CAST((NEW.ended+25200000)/86400000 AS INTEGER)
 WHERE NEW.mode IN ('training','testing') AND json_array_length(NEW.answers)>0
 AND NOT EXISTS(SELECT 1 FROM json_each(NEW.answers) WHERE value IS NULL);
END;

CREATE TRIGGER IF NOT EXISTS wallet_transaction AFTER INSERT ON student_rewards BEGIN
 UPDATE coin_balance SET amount=amount+NEW.amount WHERE owner=NEW.owner;
 UPDATE rank_coins SET amount=amount+NEW.amount WHERE owner=NEW.owner AND NEW.amount>0;
 UPDATE point_balance SET amount=amount-10*NEW.amount WHERE owner=NEW.owner AND NEW.entry LIKE 'exchange:%';
END;
