CREATE TRIGGER IF NOT EXISTS revision_theme_studio AFTER UPDATE ON theme_revision
BEGIN UPDATE app_revision SET revision=revision+1 WHERE id=1; END;
