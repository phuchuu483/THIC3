CREATE TRIGGER IF NOT EXISTS revision_majors_insert AFTER INSERT ON majors BEGIN UPDATE app_revision SET revision=revision+1 WHERE id=1; END;
CREATE TRIGGER IF NOT EXISTS revision_majors_update AFTER UPDATE ON majors BEGIN UPDATE app_revision SET revision=revision+1 WHERE id=1; END;
CREATE TRIGGER IF NOT EXISTS revision_majors_delete AFTER DELETE ON majors BEGIN UPDATE app_revision SET revision=revision+1 WHERE id=1; END;
