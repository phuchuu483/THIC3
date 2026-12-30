-- D1 only. Rotate the snapshot token on catalog changes, never on login/activity.
CREATE TABLE IF NOT EXISTS lumi_catalog_version(id INTEGER PRIMARY KEY CHECK(id=1), token TEXT NOT NULL);
INSERT OR IGNORE INTO lumi_catalog_version VALUES(1,lower(hex(randomblob(16))));
CREATE TABLE IF NOT EXISTS lumi_room_scores(
 event TEXT PRIMARY KEY, student INTEGER NOT NULL REFERENCES users(id), course INTEGER NOT NULL REFERENCES courses(id),
 title TEXT NOT NULL, lesson INTEGER NOT NULL, started INTEGER NOT NULL, submitted INTEGER NOT NULL,
 correct INTEGER NOT NULL, total INTEGER NOT NULL, passScore INTEGER NOT NULL, digest TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS lumi_room_student ON lumi_room_scores(student,submitted);
CREATE TRIGGER IF NOT EXISTS lumi_version_users_insert AFTER insert ON users
BEGIN UPDATE lumi_catalog_version SET token=lower(hex(randomblob(16))) WHERE id=1; END;
CREATE TRIGGER IF NOT EXISTS lumi_version_users_update AFTER update OF username,first,last,email,password,role,created,active,chat_allowed ON users
BEGIN UPDATE lumi_catalog_version SET token=lower(hex(randomblob(16))) WHERE id=1; END;
CREATE TRIGGER IF NOT EXISTS lumi_version_users_delete AFTER delete ON users
BEGIN UPDATE lumi_catalog_version SET token=lower(hex(randomblob(16))) WHERE id=1; END;
CREATE TRIGGER IF NOT EXISTS lumi_version_majors_insert AFTER insert ON majors
BEGIN UPDATE lumi_catalog_version SET token=lower(hex(randomblob(16))) WHERE id=1; END;
CREATE TRIGGER IF NOT EXISTS lumi_version_majors_update AFTER update ON majors
BEGIN UPDATE lumi_catalog_version SET token=lower(hex(randomblob(16))) WHERE id=1; END;
CREATE TRIGGER IF NOT EXISTS lumi_version_majors_delete AFTER delete ON majors
BEGIN UPDATE lumi_catalog_version SET token=lower(hex(randomblob(16))) WHERE id=1; END;
CREATE TRIGGER IF NOT EXISTS lumi_version_courses_insert AFTER insert ON courses
BEGIN UPDATE lumi_catalog_version SET token=lower(hex(randomblob(16))) WHERE id=1; END;
CREATE TRIGGER IF NOT EXISTS lumi_version_courses_update AFTER update ON courses
BEGIN UPDATE lumi_catalog_version SET token=lower(hex(randomblob(16))) WHERE id=1; END;
CREATE TRIGGER IF NOT EXISTS lumi_version_courses_delete AFTER delete ON courses
BEGIN UPDATE lumi_catalog_version SET token=lower(hex(randomblob(16))) WHERE id=1; END;
CREATE TRIGGER IF NOT EXISTS lumi_version_course_timing_insert AFTER insert ON course_timing
BEGIN UPDATE lumi_catalog_version SET token=lower(hex(randomblob(16))) WHERE id=1; END;
CREATE TRIGGER IF NOT EXISTS lumi_version_course_timing_update AFTER update ON course_timing
BEGIN UPDATE lumi_catalog_version SET token=lower(hex(randomblob(16))) WHERE id=1; END;
CREATE TRIGGER IF NOT EXISTS lumi_version_course_timing_delete AFTER delete ON course_timing
BEGIN UPDATE lumi_catalog_version SET token=lower(hex(randomblob(16))) WHERE id=1; END;
CREATE TRIGGER IF NOT EXISTS lumi_version_questions_insert AFTER insert ON questions
BEGIN UPDATE lumi_catalog_version SET token=lower(hex(randomblob(16))) WHERE id=1; END;
CREATE TRIGGER IF NOT EXISTS lumi_version_questions_update AFTER update ON questions
BEGIN UPDATE lumi_catalog_version SET token=lower(hex(randomblob(16))) WHERE id=1; END;
CREATE TRIGGER IF NOT EXISTS lumi_version_questions_delete AFTER delete ON questions
BEGIN UPDATE lumi_catalog_version SET token=lower(hex(randomblob(16))) WHERE id=1; END;
CREATE TRIGGER IF NOT EXISTS lumi_version_grants_insert AFTER insert ON grants
BEGIN UPDATE lumi_catalog_version SET token=lower(hex(randomblob(16))) WHERE id=1; END;
CREATE TRIGGER IF NOT EXISTS lumi_version_grants_update AFTER update ON grants
BEGIN UPDATE lumi_catalog_version SET token=lower(hex(randomblob(16))) WHERE id=1; END;
CREATE TRIGGER IF NOT EXISTS lumi_version_grants_delete AFTER delete ON grants
BEGIN UPDATE lumi_catalog_version SET token=lower(hex(randomblob(16))) WHERE id=1; END;
