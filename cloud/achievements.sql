CREATE TABLE IF NOT EXISTS achievements (
 id TEXT PRIMARY KEY,
 title TEXT NOT NULL,
 image TEXT NOT NULL,
 kind TEXT NOT NULL DEFAULT 'item' CHECK(kind='item'),
 category TEXT NOT NULL DEFAULT '',
 scope TEXT NOT NULL DEFAULT 'all',
 metric TEXT NOT NULL DEFAULT 'manual' CHECK(metric IN ('manual','streak','training','testing','coins')),
 goal INTEGER NOT NULL DEFAULT 1 CHECK(goal>0),
 stock INTEGER CHECK(stock>=0),
 original INTEGER NOT NULL DEFAULT 0 CHECK(original>=0),
 sale INTEGER CHECK(sale>0 AND sale<original),
 description TEXT NOT NULL DEFAULT '',
 youtube TEXT NOT NULL DEFAULT '',
 active INTEGER NOT NULL DEFAULT 1,
 archived INTEGER NOT NULL DEFAULT 0,
 version INTEGER NOT NULL DEFAULT 1
);
INSERT OR IGNORE INTO achievements(id,title,image,scope,metric,goal) VALUES
 ('inventory','Quản lý tồn kho','/assets/hv-badge-inventory.png','logistics','testing',3),
 ('racking','Tối ưu kho bãi','/assets/hv-badge-racking.png','logistics','training',3),
 ('stocktake','Kiểm kê giỏi','/assets/hv-badge-stocktake.png','logistics','testing',1),
 ('inbound','Nhập kho đúng','/assets/hv-badge-inbound.png','logistics','training',1),
 ('coin-collector','Thợ săn xu','/assets/hv-badge-coin-collector.png','ic3','coins',30),
 ('excellent','Làm bài giỏi','/assets/hv-badge-excellent.png','ic3','testing',1),
 ('effort','Siêu nỗ lực','/assets/hv-badge-effort.png','ic3','training',3),
 ('streak','Chăm học 7 ngày','/assets/hv-badge-streak.png','ic3','streak',7);

CREATE TABLE IF NOT EXISTS achievement_bonuses (
 badge TEXT PRIMARY KEY REFERENCES achievements(id) ON DELETE CASCADE,
 coins INTEGER NOT NULL DEFAULT 0 CHECK(coins BETWEEN 0 AND 2147483647),
 product TEXT REFERENCES shop_products(id),
 CHECK((coins>0 AND product IS NULL) OR (coins=0 AND product IS NOT NULL))
);
