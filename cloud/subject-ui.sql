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

CREATE TABLE IF NOT EXISTS course_logos (
 course INTEGER PRIMARY KEY REFERENCES courses(id) ON DELETE CASCADE,
 logo TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS major_banners (
 major INTEGER PRIMARY KEY REFERENCES majors(id) ON DELETE CASCADE,
 banner TEXT NOT NULL
);
