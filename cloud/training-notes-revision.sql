CREATE TRIGGER IF NOT EXISTS revision_training_notes_insert AFTER INSERT ON training_notes BEGIN UPDATE app_revision SET revision=revision+1 WHERE id=1; END;
CREATE TRIGGER IF NOT EXISTS revision_training_notes_update AFTER UPDATE ON training_notes BEGIN UPDATE app_revision SET revision=revision+1 WHERE id=1; END;
CREATE TRIGGER IF NOT EXISTS revision_training_notes_delete AFTER DELETE ON training_notes BEGIN UPDATE app_revision SET revision=revision+1 WHERE id=1; END;
