CREATE TRIGGER IF NOT EXISTS revision_chat_unread_insert AFTER INSERT ON chat_unread BEGIN UPDATE app_revision SET revision=revision+1 WHERE id=1; END;
CREATE TRIGGER IF NOT EXISTS revision_chat_unread_delete AFTER DELETE ON chat_unread BEGIN UPDATE app_revision SET revision=revision+1 WHERE id=1; END;
