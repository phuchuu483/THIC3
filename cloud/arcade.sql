-- Apply once on existing Pages D1 databases. Local startup also runs this file.
INSERT OR IGNORE INTO shop_products(id,title,image,kind,stock,original) VALUES
 ('stickman-hook','Stickman Hook','/assets/lumi-game-covers.webp','game',9999,250),
 ('subway-dash','Subway Dash 3D','/assets/lumi-game-covers.webp','game',9999,400),
 ('geometry-dash','Neon Dash','/assets/lumi-game-covers.webp','game',9999,300),
 ('drive-mad','Drive Mad','/assets/lumi-game-covers.webp','game',9999,350),
 ('arena-survivor','Arena Survivor','/assets/lumi-game-covers.webp','game',9999,500),
 ('block-blast','Block Blast & 2048','/assets/lumi-game-covers.webp','game',9999,200);
