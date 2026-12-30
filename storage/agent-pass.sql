CREATE TABLE IF NOT EXISTS lumi_agent_pass(
 digest TEXT PRIMARY KEY, owner INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 direction TEXT NOT NULL CHECK(direction IN ('lan','cloud')), binding TEXT NOT NULL,
 expires INTEGER NOT NULL, sessionEnd INTEGER NOT NULL, source TEXT
);
CREATE INDEX IF NOT EXISTS lumi_pass_expiry ON lumi_agent_pass(expires);
