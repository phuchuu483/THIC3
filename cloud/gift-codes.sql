CREATE TABLE IF NOT EXISTS gift_codes (
 id INTEGER PRIMARY KEY,
 code TEXT NOT NULL COLLATE NOCASE UNIQUE,
 percent REAL NOT NULL CHECK(percent > 0 AND percent <= 100),
 quantity INTEGER NOT NULL CHECK(quantity >= 0 AND typeof(quantity)='integer'),
 active INTEGER NOT NULL DEFAULT 1 CHECK(active IN (0,1))
);
