CREATE TABLE IF NOT EXISTS shop_products (
 id TEXT PRIMARY KEY,
 title TEXT NOT NULL,
 image TEXT NOT NULL,
 kind TEXT NOT NULL CHECK(kind IN ('game','avatar','item')),
 stock INTEGER NOT NULL CHECK(stock>=0),
 original INTEGER NOT NULL CHECK(original>0),
 sale INTEGER CHECK(sale>0 AND sale<original),
 description TEXT NOT NULL DEFAULT '',
 youtube TEXT NOT NULL DEFAULT '',
 archived INTEGER NOT NULL DEFAULT 0,
 version INTEGER NOT NULL DEFAULT 1
);
INSERT OR IGNORE INTO shop_products(id,title,image,kind,stock,original) VALUES
 ('memory','Game trí nhớ','/assets/hv-memory.webp','game',100,250),
 ('tech','Mèo công nghệ','/assets/hv-tech.png','avatar',100,150),
 ('champion','Mèo quán quân','/assets/hv-champion.png','avatar',100,150);
