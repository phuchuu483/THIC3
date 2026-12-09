-- Apply once only to the remote schema supplied on 2026-12-08.
CREATE TABLE learning_migration_guard_20261208 (ok INTEGER NOT NULL CHECK(ok=1));
INSERT INTO learning_migration_guard_20261208 SELECT (SELECT COUNT(*) FROM sqlite_schema WHERE type='table' AND name IN ('chat_unread','user_notices','notice_history','ui_templates','ui_theme_packs','ui_assets','ui_asset_migrations','subject_ui_configs','subject_ui_config_versions','major_ui_configs','major_ui_config_versions'))=0 AND EXISTS(SELECT 1 FROM app_revision WHERE id=1);

-- chat-unread.sql
CREATE TABLE IF NOT EXISTS chat_unread (
 viewer INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 message INTEGER NOT NULL REFERENCES chat_messages(id) ON DELETE CASCADE,
 PRIMARY KEY(viewer,message)
);
CREATE INDEX IF NOT EXISTS chat_unread_message ON chat_unread(message);


-- user-notices.sql
CREATE TABLE IF NOT EXISTS user_notices (
 id INTEGER PRIMARY KEY,
 recipient INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 body TEXT NOT NULL,
 sent INTEGER NOT NULL,
 seen INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS user_notices_recipient ON user_notices(recipient,seen,id);


-- notice-history.sql
CREATE TABLE IF NOT EXISTS notice_history (
 id INTEGER PRIMARY KEY, body TEXT NOT NULL, sent INTEGER NOT NULL,
 audience TEXT, delivered INTEGER NOT NULL
);
-- Old deliveries contain a shared send timestamp and body, but no audience label.
INSERT INTO notice_history(body,sent,delivered)
SELECT body,sent,COUNT(*) FROM user_notices
WHERE NOT EXISTS (SELECT 1 FROM notice_history)
GROUP BY sent,body ORDER BY sent,MIN(id);


-- notice-edit.sql
ALTER TABLE user_notices ADD COLUMN history_id INTEGER REFERENCES notice_history(id) ON DELETE CASCADE;
ALTER TABLE user_notices ADD COLUMN revision INTEGER NOT NULL DEFAULT 1;
CREATE INDEX user_notices_history ON user_notices(history_id);
-- Recover batches by insertion order only when the surviving rows identify them.
WITH batches AS (
 SELECT id,body,sent,delivered,
 SUM(delivered) OVER (PARTITION BY sent,body ORDER BY id) AS last_row,
 SUM(delivered) OVER (PARTITION BY sent,body) AS total,
 COUNT(*) OVER (PARTITION BY sent,body) AS copies FROM notice_history
), deliveries AS (
 SELECT id,body,sent,ROW_NUMBER() OVER (PARTITION BY sent,body ORDER BY id) AS pos,
 COUNT(*) OVER (PARTITION BY sent,body) AS total FROM user_notices
)
UPDATE user_notices SET history_id=(
 SELECT b.id FROM deliveries d JOIN batches b ON b.sent=d.sent AND b.body=d.body
 WHERE d.id=user_notices.id AND (b.copies=1 OR
 (b.total=d.total AND d.pos>b.last_row-b.delivered AND d.pos<=b.last_row))
);


-- subject-ui.sql
CREATE TABLE IF NOT EXISTS ui_templates (
 id INTEGER PRIMARY KEY, name TEXT NOT NULL, layout_config TEXT NOT NULL CHECK(json_valid(layout_config))
);
CREATE TABLE IF NOT EXISTS ui_theme_packs (
 id INTEGER PRIMARY KEY, template INTEGER NOT NULL REFERENCES ui_templates(id), name TEXT NOT NULL, description TEXT NOT NULL,
 thumbnail TEXT NOT NULL, config TEXT NOT NULL CHECK(json_valid(config))
);
CREATE TABLE IF NOT EXISTS ui_assets (
 id INTEGER PRIMARY KEY, name TEXT NOT NULL, url TEXT NOT NULL UNIQUE
);
CREATE TABLE IF NOT EXISTS subject_ui_configs (
 course INTEGER PRIMARY KEY REFERENCES courses(id) ON DELETE CASCADE, draft TEXT, published TEXT,
 version INTEGER NOT NULL DEFAULT 0, revision INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS subject_ui_config_versions (
 course INTEGER NOT NULL REFERENCES courses(id) ON DELETE CASCADE, version INTEGER NOT NULL,
 snapshot TEXT NOT NULL, actor INTEGER REFERENCES users(id) ON DELETE SET NULL, created INTEGER NOT NULL,
 PRIMARY KEY(course,version)
);
INSERT OR IGNORE INTO ui_templates VALUES(1,'Học Vui · IC3 Spark','{"enabled":false,"pack":1,"color":"#174c2d","banner":"","background":"","mobile":"","mascot":"","position":50,"brightness":100,"opacity":100,"overlay":0,"density":"balanced","columns":0,"sidebar":true,"greeting":"","flags":{},"widgets":["stats","lessons","extras"]}');
INSERT OR IGNORE INTO ui_theme_packs VALUES(1,1,'Kho vận hiện đại','Không gian kho vận thân thiện.','/assets/admin-modern.jpg','{"color":"#227438","mascot":"/assets/admin-cat-clerk.jpg","banner":"/assets/theme-banner-modern.jpg","background":"/assets/theme-banner-modern.jpg"}');
INSERT OR IGNORE INTO ui_theme_packs VALUES(2,1,'Kho thông minh & Tự động hóa','Thiết bị và tự động hóa nhà kho.','/assets/admin-smart.jpg','{"color":"#276680","mascot":"/assets/admin-cat-builder.jpg","banner":"/assets/theme-banner-smart.jpg","background":"/assets/theme-banner-smart.jpg"}');
INSERT OR IGNORE INTO ui_theme_packs VALUES(3,1,'Chuỗi cung ứng & Vận tải','Luồng hàng, vận chuyển và giao nhận.','/assets/admin-supply.jpg','{"color":"#885e21","mascot":"/assets/admin-cat-builder.jpg","banner":"/assets/theme-banner-supply.jpg","background":"/assets/theme-banner-supply.jpg"}');
INSERT OR IGNORE INTO ui_theme_packs VALUES(4,1,'Quản trị tồn kho & Phân tích','Số liệu, báo cáo và phân tích tồn kho.','/assets/admin-stock.jpg','{"color":"#227267","mascot":"/assets/admin-cat-analyst.jpg","banner":"/assets/theme-banner-stock.jpg","background":"/assets/theme-banner-stock.jpg"}');
INSERT OR IGNORE INTO ui_assets(id,name,url) VALUES(1,'Kho ngập nắng','/assets/admin-daylight.jpg');
INSERT OR IGNORE INTO ui_assets(id,name,url) VALUES(2,'Kho vận','/assets/admin-warehouse.jpg');
INSERT OR IGNORE INTO ui_assets(id,name,url) VALUES(3,'Phòng học','/assets/study-room.webp');
INSERT OR IGNORE INTO ui_assets(id,name,url) VALUES(4,'Mèo thủ kho','/assets/admin-cat-clerk.jpg');
INSERT OR IGNORE INTO ui_assets(id,name,url) VALUES(5,'Mèo kỹ sư','/assets/admin-cat-builder.jpg');
INSERT OR IGNORE INTO ui_assets(id,name,url) VALUES(6,'Mèo phân tích','/assets/admin-cat-analyst.jpg');
INSERT OR IGNORE INTO ui_assets(id,name,url) VALUES(7,'Kho hiện đại','/assets/admin-modern.jpg');
INSERT OR IGNORE INTO ui_assets(id,name,url) VALUES(8,'Kho thông minh','/assets/admin-smart.jpg');
INSERT OR IGNORE INTO ui_assets(id,name,url) VALUES(9,'Chuỗi cung ứng','/assets/admin-supply.jpg');
INSERT OR IGNORE INTO ui_assets(id,name,url) VALUES(10,'Phân tích tồn kho','/assets/admin-stock.jpg');
INSERT OR IGNORE INTO ui_assets(id,name,url) VALUES(11,'Kho vận · Mèo thủ kho','/assets/theme-banner-modern.jpg');
INSERT OR IGNORE INTO ui_assets(id,name,url) VALUES(12,'Tự động hóa · Xe nâng','/assets/theme-banner-smart.jpg');
INSERT OR IGNORE INTO ui_assets(id,name,url) VALUES(13,'Chuỗi cung ứng · Cảng hàng','/assets/theme-banner-supply.jpg');
INSERT OR IGNORE INTO ui_assets(id,name,url) VALUES(14,'Phân tích · Kho dữ liệu','/assets/theme-banner-stock.jpg');


-- studio-art.sql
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


-- major-ui.sql
CREATE TABLE IF NOT EXISTS major_ui_configs (
 major INTEGER PRIMARY KEY REFERENCES majors(id) ON DELETE CASCADE, draft TEXT, published TEXT,
 version INTEGER NOT NULL DEFAULT 0, revision INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS major_ui_config_versions (
 major INTEGER NOT NULL REFERENCES majors(id) ON DELETE CASCADE, version INTEGER NOT NULL,
 snapshot TEXT NOT NULL, actor INTEGER REFERENCES users(id) ON DELETE SET NULL, created INTEGER NOT NULL,
 PRIMARY KEY(major,version)
);


-- chat-unread-revision.sql
CREATE TRIGGER IF NOT EXISTS revision_chat_unread_insert AFTER INSERT ON chat_unread BEGIN UPDATE app_revision SET revision=revision+1 WHERE id=1; END;
CREATE TRIGGER IF NOT EXISTS revision_chat_unread_delete AFTER DELETE ON chat_unread BEGIN UPDATE app_revision SET revision=revision+1 WHERE id=1; END;


-- user-notices-revision.sql
CREATE TRIGGER IF NOT EXISTS revision_user_notices_insert AFTER INSERT ON user_notices BEGIN UPDATE app_revision SET revision=revision+1 WHERE id=1; END;
CREATE TRIGGER IF NOT EXISTS revision_user_notices_update AFTER UPDATE ON user_notices BEGIN UPDATE app_revision SET revision=revision+1 WHERE id=1; END;
CREATE TRIGGER IF NOT EXISTS revision_user_notices_delete AFTER DELETE ON user_notices BEGIN UPDATE app_revision SET revision=revision+1 WHERE id=1; END;


-- subject-ui-revision.sql
CREATE TRIGGER IF NOT EXISTS revision_ui_templates_insert AFTER insert ON ui_templates BEGIN UPDATE app_revision SET revision=revision+1 WHERE id=1; END;
CREATE TRIGGER IF NOT EXISTS revision_ui_templates_update AFTER update ON ui_templates BEGIN UPDATE app_revision SET revision=revision+1 WHERE id=1; END;
CREATE TRIGGER IF NOT EXISTS revision_ui_templates_delete AFTER delete ON ui_templates BEGIN UPDATE app_revision SET revision=revision+1 WHERE id=1; END;
CREATE TRIGGER IF NOT EXISTS revision_ui_theme_packs_insert AFTER insert ON ui_theme_packs BEGIN UPDATE app_revision SET revision=revision+1 WHERE id=1; END;
CREATE TRIGGER IF NOT EXISTS revision_ui_theme_packs_update AFTER update ON ui_theme_packs BEGIN UPDATE app_revision SET revision=revision+1 WHERE id=1; END;
CREATE TRIGGER IF NOT EXISTS revision_ui_theme_packs_delete AFTER delete ON ui_theme_packs BEGIN UPDATE app_revision SET revision=revision+1 WHERE id=1; END;
CREATE TRIGGER IF NOT EXISTS revision_ui_assets_insert AFTER insert ON ui_assets BEGIN UPDATE app_revision SET revision=revision+1 WHERE id=1; END;
CREATE TRIGGER IF NOT EXISTS revision_ui_assets_update AFTER update ON ui_assets BEGIN UPDATE app_revision SET revision=revision+1 WHERE id=1; END;
CREATE TRIGGER IF NOT EXISTS revision_ui_assets_delete AFTER delete ON ui_assets BEGIN UPDATE app_revision SET revision=revision+1 WHERE id=1; END;
CREATE TRIGGER IF NOT EXISTS revision_subject_ui_configs_insert AFTER insert ON subject_ui_configs BEGIN UPDATE app_revision SET revision=revision+1 WHERE id=1; END;
CREATE TRIGGER IF NOT EXISTS revision_subject_ui_configs_update AFTER update ON subject_ui_configs BEGIN UPDATE app_revision SET revision=revision+1 WHERE id=1; END;
CREATE TRIGGER IF NOT EXISTS revision_subject_ui_configs_delete AFTER delete ON subject_ui_configs BEGIN UPDATE app_revision SET revision=revision+1 WHERE id=1; END;
CREATE TRIGGER IF NOT EXISTS revision_subject_ui_config_versions_insert AFTER insert ON subject_ui_config_versions BEGIN UPDATE app_revision SET revision=revision+1 WHERE id=1; END;
CREATE TRIGGER IF NOT EXISTS revision_subject_ui_config_versions_update AFTER update ON subject_ui_config_versions BEGIN UPDATE app_revision SET revision=revision+1 WHERE id=1; END;
CREATE TRIGGER IF NOT EXISTS revision_subject_ui_config_versions_delete AFTER delete ON subject_ui_config_versions BEGIN UPDATE app_revision SET revision=revision+1 WHERE id=1; END;

CREATE TRIGGER IF NOT EXISTS revision_major_ui_configs_insert AFTER INSERT ON major_ui_configs BEGIN UPDATE app_revision SET revision=revision+1 WHERE id=1; END;
CREATE TRIGGER IF NOT EXISTS revision_major_ui_configs_update AFTER UPDATE ON major_ui_configs BEGIN UPDATE app_revision SET revision=revision+1 WHERE id=1; END;
CREATE TRIGGER IF NOT EXISTS revision_major_ui_configs_delete AFTER DELETE ON major_ui_configs BEGIN UPDATE app_revision SET revision=revision+1 WHERE id=1; END;
CREATE TRIGGER IF NOT EXISTS revision_major_ui_config_versions_insert AFTER INSERT ON major_ui_config_versions BEGIN UPDATE app_revision SET revision=revision+1 WHERE id=1; END;
CREATE TRIGGER IF NOT EXISTS revision_major_ui_config_versions_update AFTER UPDATE ON major_ui_config_versions BEGIN UPDATE app_revision SET revision=revision+1 WHERE id=1; END;
CREATE TRIGGER IF NOT EXISTS revision_major_ui_config_versions_delete AFTER DELETE ON major_ui_config_versions BEGIN UPDATE app_revision SET revision=revision+1 WHERE id=1; END;
CREATE TRIGGER IF NOT EXISTS revision_notice_history_insert AFTER INSERT ON notice_history BEGIN UPDATE app_revision SET revision=revision+1 WHERE id=1; END;
CREATE TRIGGER IF NOT EXISTS revision_notice_history_update AFTER UPDATE ON notice_history BEGIN UPDATE app_revision SET revision=revision+1 WHERE id=1; END;
CREATE TRIGGER IF NOT EXISTS revision_notice_history_delete AFTER DELETE ON notice_history BEGIN UPDATE app_revision SET revision=revision+1 WHERE id=1; END;
CREATE TRIGGER IF NOT EXISTS revision_ui_asset_migrations_insert AFTER INSERT ON ui_asset_migrations BEGIN UPDATE app_revision SET revision=revision+1 WHERE id=1; END;
CREATE TRIGGER IF NOT EXISTS revision_ui_asset_migrations_update AFTER UPDATE ON ui_asset_migrations BEGIN UPDATE app_revision SET revision=revision+1 WHERE id=1; END;
CREATE TRIGGER IF NOT EXISTS revision_ui_asset_migrations_delete AFTER DELETE ON ui_asset_migrations BEGIN UPDATE app_revision SET revision=revision+1 WHERE id=1; END;
UPDATE app_revision SET revision=revision+1 WHERE id=1;
DROP TABLE learning_migration_guard_20261208;
