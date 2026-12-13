CREATE TRIGGER IF NOT EXISTS revision_achievements_insert AFTER INSERT ON achievements BEGIN UPDATE app_revision SET revision=revision+1 WHERE id=1; END;
CREATE TRIGGER IF NOT EXISTS revision_achievements_update AFTER UPDATE ON achievements BEGIN UPDATE app_revision SET revision=revision+1 WHERE id=1; END;
CREATE TRIGGER IF NOT EXISTS revision_achievements_delete AFTER DELETE ON achievements BEGIN UPDATE app_revision SET revision=revision+1 WHERE id=1; END;
