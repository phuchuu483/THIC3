CREATE TRIGGER IF NOT EXISTS revision_user_notices_insert AFTER INSERT ON user_notices BEGIN UPDATE app_revision SET revision=revision+1 WHERE id=1; END;
CREATE TRIGGER IF NOT EXISTS revision_user_notices_update AFTER UPDATE ON user_notices BEGIN UPDATE app_revision SET revision=revision+1 WHERE id=1; END;
CREATE TRIGGER IF NOT EXISTS revision_user_notices_delete AFTER DELETE ON user_notices BEGIN UPDATE app_revision SET revision=revision+1 WHERE id=1; END;
