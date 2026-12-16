CREATE TABLE IF NOT EXISTS gift_codes (
 id INTEGER PRIMARY KEY,
 code TEXT NOT NULL COLLATE NOCASE UNIQUE,
 percent REAL NOT NULL CHECK(percent > 0 AND percent <= 100),
 quantity INTEGER NOT NULL CHECK(quantity >= 0 AND typeof(quantity)='integer'),
 active INTEGER NOT NULL DEFAULT 1 CHECK(active IN (0,1))
);

-- Existing codes retain their initial quota, with a default limit of one per account.
CREATE TABLE IF NOT EXISTS gift_options (
 gift INTEGER PRIMARY KEY REFERENCES gift_codes(id) ON DELETE CASCADE,
 kind TEXT NOT NULL CHECK(kind IN ('discount','coins','product')),
 coins INTEGER NOT NULL DEFAULT 0,
 product TEXT,
 start TEXT NOT NULL DEFAULT '',
 end TEXT NOT NULL DEFAULT '',
 perUser INTEGER NOT NULL CHECK(perUser>=1),
 archived INTEGER NOT NULL DEFAULT 0,
 version INTEGER NOT NULL DEFAULT 1
);
CREATE TABLE IF NOT EXISTS gift_claims (
 id INTEGER PRIMARY KEY,
 gift INTEGER NOT NULL REFERENCES gift_codes(id),
 owner INTEGER NOT NULL,
 code TEXT NOT NULL,
 reward TEXT NOT NULL,
 created INTEGER NOT NULL,
 request TEXT NOT NULL,
 UNIQUE(owner,request)
);
CREATE INDEX IF NOT EXISTS gift_claims_owner ON gift_claims(gift,owner);

-- One ticket snapshot per send. Each notification resolves its own recipient's name.
CREATE TABLE IF NOT EXISTS gift_tickets (
 history INTEGER PRIMARY KEY REFERENCES notice_history(id) ON DELETE CASCADE,
 request TEXT NOT NULL UNIQUE,
 gift INTEGER REFERENCES gift_codes(id) ON DELETE SET NULL,
 code TEXT NOT NULL,
 reward TEXT NOT NULL,
 expires TEXT NOT NULL
);
