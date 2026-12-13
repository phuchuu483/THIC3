CREATE TRIGGER IF NOT EXISTS revision_reward_actions_insert AFTER INSERT ON reward_actions BEGIN UPDATE app_revision SET revision=revision+1 WHERE id=1; END;
