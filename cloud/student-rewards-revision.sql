CREATE TRIGGER IF NOT EXISTS revision_student_rewards_insert AFTER INSERT ON student_rewards BEGIN UPDATE app_revision SET revision=revision+1 WHERE id=1; END;
CREATE TRIGGER IF NOT EXISTS revision_student_rewards_update AFTER UPDATE ON student_rewards BEGIN UPDATE app_revision SET revision=revision+1 WHERE id=1; END;
CREATE TRIGGER IF NOT EXISTS revision_student_rewards_delete AFTER DELETE ON student_rewards BEGIN UPDATE app_revision SET revision=revision+1 WHERE id=1; END;
