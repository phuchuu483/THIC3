CREATE TABLE IF NOT EXISTS course_timing (course INTEGER PRIMARY KEY REFERENCES courses(id) ON DELETE CASCADE, mock_minutes INTEGER NOT NULL DEFAULT 60, testing_minutes INTEGER);
CREATE TRIGGER IF NOT EXISTS revision_course_timing_insert AFTER INSERT ON course_timing BEGIN UPDATE app_revision SET revision=revision+1 WHERE id=1; END;
CREATE TRIGGER IF NOT EXISTS revision_course_timing_update AFTER UPDATE ON course_timing BEGIN UPDATE app_revision SET revision=revision+1 WHERE id=1; END;
CREATE TRIGGER IF NOT EXISTS revision_course_timing_delete AFTER DELETE ON course_timing BEGIN UPDATE app_revision SET revision=revision+1 WHERE id=1; END;
