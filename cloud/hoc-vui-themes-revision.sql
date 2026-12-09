CREATE TRIGGER IF NOT EXISTS revision_hv_theme_configs_insert AFTER insert ON hv_theme_configs BEGIN UPDATE app_revision SET revision=revision+1 WHERE id=1; END;
CREATE TRIGGER IF NOT EXISTS revision_hv_theme_configs_update AFTER update ON hv_theme_configs BEGIN UPDATE app_revision SET revision=revision+1 WHERE id=1; END;
CREATE TRIGGER IF NOT EXISTS revision_hv_theme_configs_delete AFTER delete ON hv_theme_configs BEGIN UPDATE app_revision SET revision=revision+1 WHERE id=1; END;
CREATE TRIGGER IF NOT EXISTS revision_hv_theme_versions_insert AFTER insert ON hv_theme_versions BEGIN UPDATE app_revision SET revision=revision+1 WHERE id=1; END;
CREATE TRIGGER IF NOT EXISTS revision_hv_theme_versions_update AFTER update ON hv_theme_versions BEGIN UPDATE app_revision SET revision=revision+1 WHERE id=1; END;
CREATE TRIGGER IF NOT EXISTS revision_hv_theme_versions_delete AFTER delete ON hv_theme_versions BEGIN UPDATE app_revision SET revision=revision+1 WHERE id=1; END;
