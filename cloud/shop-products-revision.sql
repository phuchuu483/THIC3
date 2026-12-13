CREATE TRIGGER IF NOT EXISTS revision_shop_products_insert AFTER INSERT ON shop_products BEGIN UPDATE app_revision SET revision=revision+1 WHERE id=1; END;
CREATE TRIGGER IF NOT EXISTS revision_shop_products_update AFTER UPDATE ON shop_products BEGIN UPDATE app_revision SET revision=revision+1 WHERE id=1; END;
CREATE TRIGGER IF NOT EXISTS revision_shop_products_delete AFTER DELETE ON shop_products BEGIN UPDATE app_revision SET revision=revision+1 WHERE id=1; END;
