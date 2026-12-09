-- Built-in artwork for Course Studio. Existing subject drafts and published snapshots are independent.
CREATE TABLE IF NOT EXISTS ui_asset_migrations (name TEXT PRIMARY KEY);
INSERT OR IGNORE INTO ui_assets(name,url) VALUES('Mèo thủ kho','/assets/studio-linh-vat-thu-kho.png');
INSERT OR IGNORE INTO ui_assets(name,url) VALUES('Mèo kỹ sư','/assets/studio-linh-vat-ky-su.png');
INSERT OR IGNORE INTO ui_assets(name,url) VALUES('Mèo phân tích','/assets/studio-linh-vat-phan-tich.png');
INSERT OR IGNORE INTO ui_assets(name,url) VALUES('Mèo trợ lý','/assets/studio-linh-vat-tro-ly.png');
INSERT OR IGNORE INTO ui_assets(name,url) VALUES('Vườn cây','/assets/studio-hinh-nen-vuon-cay.jpg');
INSERT OR IGNORE INTO ui_assets(name,url) VALUES('Nhà kho','/assets/studio-hinh-nen-nha-kho.jpg');
INSERT OR IGNORE INTO ui_assets(name,url) VALUES('Cảng biển','/assets/studio-hinh-nen-cang-bien.jpg');
INSERT OR IGNORE INTO ui_assets(name,url) VALUES('Đường vận tải','/assets/studio-hinh-nen-duong-van-tai.jpg');
INSERT OR IGNORE INTO ui_assets(name,url) VALUES('Tin học','/assets/studio-bieu-tuong-tin-hoc.png');
INSERT OR IGNORE INTO ui_assets(name,url) VALUES('Kho vận','/assets/studio-bieu-tuong-kho-van.png');
INSERT OR IGNORE INTO ui_assets(name,url) VALUES('Ngoại ngữ','/assets/studio-bieu-tuong-ngoai-ngu.png');
INSERT OR IGNORE INTO ui_assets(name,url) VALUES('Toán','/assets/studio-bieu-tuong-toan.png');
INSERT OR IGNORE INTO ui_assets(name,url) VALUES('Khoa học','/assets/studio-bieu-tuong-khoa-hoc.png');
INSERT OR IGNORE INTO ui_assets(name,url) VALUES('Địa lý','/assets/studio-bieu-tuong-dia-ly.png');
INSERT OR IGNORE INTO ui_assets(name,url) VALUES('Ngữ văn','/assets/studio-bieu-tuong-ngu-van.png');
INSERT OR IGNORE INTO ui_assets(name,url) VALUES('Dấu chân mèo','/assets/studio-bieu-tuong-dau-chan-meo.png');
INSERT OR IGNORE INTO ui_assets(name,url) VALUES('Kho vận hiện đại','/assets/studio-goi-chu-de-kho-van.jpg');
INSERT OR IGNORE INTO ui_assets(name,url) VALUES('Kho thông minh','/assets/studio-goi-chu-de-kho-thong-minh.jpg');
INSERT OR IGNORE INTO ui_assets(name,url) VALUES('Chuỗi cung ứng','/assets/studio-goi-chu-de-chuoi-cung-ung.jpg');
INSERT OR IGNORE INTO ui_assets(name,url) VALUES('Phân tích tồn kho','/assets/studio-goi-chu-de-phan-tich-ton-kho.jpg');
INSERT OR IGNORE INTO ui_assets(name,url) VALUES('Banner kho hàng','/assets/studio-banner-kho-hang.jpg');
UPDATE ui_theme_packs SET thumbnail='/assets/studio-goi-chu-de-kho-van.jpg', config=json_patch(config,json_object('courseIcon',COALESCE(json_extract(config,'$.courseIcon'),'/assets/studio-bieu-tuong-kho-van.png'),
 'mascot',CASE json_extract(config,'$.mascot') WHEN '/assets/admin-cat-clerk.jpg' THEN '/assets/studio-linh-vat-thu-kho.png' ELSE json_extract(config,'$.mascot') END,
 'background',CASE json_extract(config,'$.background') WHEN '/assets/theme-banner-modern.jpg' THEN '/assets/studio-hinh-nen-vuon-cay.jpg' ELSE json_extract(config,'$.background') END))
 WHERE id=1 AND thumbnail='/assets/admin-modern.jpg' AND NOT EXISTS(SELECT 1 FROM ui_asset_migrations WHERE name='studio-art-1');
UPDATE ui_theme_packs SET thumbnail='/assets/studio-goi-chu-de-kho-thong-minh.jpg', config=json_patch(config,json_object('courseIcon',COALESCE(json_extract(config,'$.courseIcon'),'/assets/studio-bieu-tuong-kho-van.png'),
 'mascot',CASE json_extract(config,'$.mascot') WHEN '/assets/admin-cat-builder.jpg' THEN '/assets/studio-linh-vat-ky-su.png' ELSE json_extract(config,'$.mascot') END,
 'background',CASE json_extract(config,'$.background') WHEN '/assets/theme-banner-smart.jpg' THEN '/assets/studio-hinh-nen-nha-kho.jpg' ELSE json_extract(config,'$.background') END))
 WHERE id=2 AND thumbnail='/assets/admin-smart.jpg' AND NOT EXISTS(SELECT 1 FROM ui_asset_migrations WHERE name='studio-art-1');
UPDATE ui_theme_packs SET thumbnail='/assets/studio-goi-chu-de-chuoi-cung-ung.jpg', config=json_patch(config,json_object('courseIcon',COALESCE(json_extract(config,'$.courseIcon'),'/assets/studio-bieu-tuong-kho-van.png'),
 'mascot',CASE json_extract(config,'$.mascot') WHEN '/assets/admin-cat-builder.jpg' THEN '/assets/studio-linh-vat-tro-ly.png' ELSE json_extract(config,'$.mascot') END,
 'background',CASE json_extract(config,'$.background') WHEN '/assets/theme-banner-supply.jpg' THEN '/assets/studio-hinh-nen-cang-bien.jpg' ELSE json_extract(config,'$.background') END))
 WHERE id=3 AND thumbnail='/assets/admin-supply.jpg' AND NOT EXISTS(SELECT 1 FROM ui_asset_migrations WHERE name='studio-art-1');
UPDATE ui_theme_packs SET thumbnail='/assets/studio-goi-chu-de-phan-tich-ton-kho.jpg', config=json_patch(config,json_object('courseIcon',COALESCE(json_extract(config,'$.courseIcon'),'/assets/studio-bieu-tuong-kho-van.png'),
 'mascot',CASE json_extract(config,'$.mascot') WHEN '/assets/admin-cat-analyst.jpg' THEN '/assets/studio-linh-vat-phan-tich.png' ELSE json_extract(config,'$.mascot') END,
 'background',CASE json_extract(config,'$.background') WHEN '/assets/theme-banner-stock.jpg' THEN '/assets/studio-hinh-nen-duong-van-tai.jpg' ELSE json_extract(config,'$.background') END))
 WHERE id=4 AND thumbnail='/assets/admin-stock.jpg' AND NOT EXISTS(SELECT 1 FROM ui_asset_migrations WHERE name='studio-art-1');
INSERT OR IGNORE INTO ui_asset_migrations VALUES('studio-art-1');INSERT OR IGNORE INTO ui_assets(name,url) VALUES('Khác','/assets/course-ui-other.svg');

INSERT OR IGNORE INTO ui_assets(name,url) VALUES('Tin học quốc tế','/assets/picker-tin-hoc.png');
INSERT OR IGNORE INTO ui_assets(name,url) VALUES('Quản trị kho hàng','/assets/picker-kho-van.png');
INSERT OR IGNORE INTO ui_assets(name,url) VALUES('Tiếng Anh','/assets/picker-tieng-anh.png');
INSERT OR IGNORE INTO ui_assets(name,url) VALUES('Toán học','/assets/picker-toan-hoc.png');
INSERT OR IGNORE INTO ui_assets(name,url) VALUES('Khoa học','/assets/picker-khoa-hoc.png');
INSERT OR IGNORE INTO ui_assets(name,url) VALUES('Lịch sử & Địa lý','/assets/picker-lich-su-dia-ly.png');
INSERT OR IGNORE INTO ui_assets(name,url) VALUES('Ngữ văn','/assets/picker-ngu-van.png');
INSERT OR IGNORE INTO ui_assets(name,url) VALUES('Khác','/assets/picker-khac.png');
