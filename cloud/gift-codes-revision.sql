CREATE TRIGGER IF NOT EXISTS revision_gift_codes_insert AFTER INSERT ON gift_codes BEGIN UPDATE app_revision SET revision=revision+1 WHERE id=1; END;
CREATE TRIGGER IF NOT EXISTS revision_gift_codes_update AFTER UPDATE ON gift_codes BEGIN UPDATE app_revision SET revision=revision+1 WHERE id=1; END;
CREATE TRIGGER IF NOT EXISTS revision_gift_codes_delete AFTER DELETE ON gift_codes BEGIN UPDATE app_revision SET revision=revision+1 WHERE id=1; END;
