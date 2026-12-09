-- Cấu hình giao diện Học vui (theme môn / theme trang Khóa học của ngành), lưu theo id môn (courses) hoặc ngành (majors).
-- draft: bản nháp của Admin (học viên không đọc). hv_theme_versions: lịch sử xuất bản, bản có version lớn nhất là bản đang áp dụng.
CREATE TABLE IF NOT EXISTS hv_theme_configs (
 kind TEXT NOT NULL CHECK(kind IN ('course','major')), ref INTEGER NOT NULL,
 draft TEXT CHECK(draft IS NULL OR json_valid(draft)), version INTEGER NOT NULL DEFAULT 0,
 PRIMARY KEY(kind,ref)
);
CREATE TABLE IF NOT EXISTS hv_theme_versions (
 kind TEXT NOT NULL CHECK(kind IN ('course','major')), ref INTEGER NOT NULL, version INTEGER NOT NULL,
 config TEXT NOT NULL CHECK(json_valid(config)), actor INTEGER REFERENCES users(id) ON DELETE SET NULL, created INTEGER NOT NULL,
 PRIMARY KEY(kind,ref,version)
);
-- Chủ đề của từng bài trong môn (tên + khoá icon theo theme Học vui). Bài không có dòng ở đây hiện là "Bài N".
CREATE TABLE IF NOT EXISTS hv_lesson_topics (
 course INTEGER NOT NULL REFERENCES courses(id) ON DELETE CASCADE, lesson INTEGER NOT NULL CHECK(lesson>0),
 title TEXT NOT NULL CHECK(length(title) BETWEEN 1 AND 120), icon TEXT NOT NULL DEFAULT '' CHECK(length(icon)<=60),
 PRIMARY KEY(course,lesson)
);
CREATE TRIGGER IF NOT EXISTS hv_theme_course_delete AFTER DELETE ON courses BEGIN
 DELETE FROM hv_theme_versions WHERE kind='course' AND ref=old.id; DELETE FROM hv_theme_configs WHERE kind='course' AND ref=old.id;
END;
CREATE TRIGGER IF NOT EXISTS hv_theme_major_delete AFTER DELETE ON majors BEGIN
 DELETE FROM hv_theme_versions WHERE kind='major' AND ref=old.id; DELETE FROM hv_theme_configs WHERE kind='major' AND ref=old.id;
END;

-- Giao diện mặc định (chạy một lần, không ghi đè cấu hình Admin đã lưu): kho hàng, IC3 Spark, ngành Logistics, ngành THQT.
CREATE TABLE IF NOT EXISTS ui_asset_migrations (name TEXT PRIMARY KEY);
INSERT OR IGNORE INTO hv_theme_versions(kind,ref,version,config,actor,created) SELECT 'course',id,1,'{"themeId":"warehouse-cinematic-v3","shopThemeId":"hoc-vui-shop-cinematic","override":{}}',NULL,(CAST(strftime('%s','now') AS INTEGER)*1000)
 FROM courses WHERE (name LIKE '%kho hàng%') AND NOT EXISTS (SELECT 1 FROM ui_asset_migrations WHERE name='hv-theme-seed-1')
 AND NOT EXISTS (SELECT 1 FROM hv_theme_configs c WHERE c.kind='course' AND c.ref=courses.id);
INSERT OR IGNORE INTO hv_theme_versions(kind,ref,version,config,actor,created) SELECT 'course',id,1,'{"themeId":"ic3-spark-cinematic","shopThemeId":"hoc-vui-shop-cinematic","override":{}}',NULL,(CAST(strftime('%s','now') AS INTEGER)*1000)
 FROM courses WHERE (name LIKE '%IC3%') AND NOT EXISTS (SELECT 1 FROM ui_asset_migrations WHERE name='hv-theme-seed-1')
 AND NOT EXISTS (SELECT 1 FROM hv_theme_configs c WHERE c.kind='course' AND c.ref=courses.id);
INSERT OR IGNORE INTO hv_theme_versions(kind,ref,version,config,actor,created) SELECT 'major',id,1,'{"themeId":"logistics-course-cinematic","override":{},"home":{"enabled":true,"themeId":"logistics-home-cinematic"},"assignments":{"themeId":"logistics-assignments-cinematic"},"attempt":{"themeId":"logistics-attempt-cinematic"}}',NULL,(CAST(strftime('%s','now') AS INTEGER)*1000)
 FROM majors WHERE (name LIKE 'Logi%') AND NOT EXISTS (SELECT 1 FROM ui_asset_migrations WHERE name='hv-theme-seed-1')
 AND NOT EXISTS (SELECT 1 FROM hv_theme_configs c WHERE c.kind='major' AND c.ref=majors.id);
INSERT OR IGNORE INTO hv_theme_versions(kind,ref,version,config,actor,created) SELECT 'major',id,1,'{"themeId":"thqt-course-cinematic","override":{}}',NULL,(CAST(strftime('%s','now') AS INTEGER)*1000)
 FROM majors WHERE (name LIKE 'THQT%' OR name LIKE '%IC3%' OR name LIKE 'Tin học%') AND NOT EXISTS (SELECT 1 FROM ui_asset_migrations WHERE name='hv-theme-seed-1')
 AND NOT EXISTS (SELECT 1 FROM hv_theme_configs c WHERE c.kind='major' AND c.ref=majors.id);
INSERT INTO hv_theme_configs(kind,ref,version) SELECT v.kind,v.ref,1 FROM hv_theme_versions v WHERE v.version=1 AND NOT EXISTS (SELECT 1 FROM ui_asset_migrations WHERE name='hv-theme-seed-1')
 AND NOT EXISTS (SELECT 1 FROM hv_theme_configs c WHERE c.kind=v.kind AND c.ref=v.ref);
INSERT OR IGNORE INTO ui_asset_migrations VALUES('hv-theme-seed-1');
