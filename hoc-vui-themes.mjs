// Cấu hình giao diện Học vui lưu trong database THIC3 (bảng hv_theme_configs / hv_theme_versions, xem cloud/hoc-vui-themes.sql).
// kind 'course' = theme môn, 'major' = theme trang Khóa học của ngành. Nội dung cấu hình do UI Học vui kiểm tra
// (validateThemeConfig / validateProgramThemeConfig); máy chủ chỉ nhận object JSON nhỏ, giữ phiên bản và quyền.
const MAX = 40_000;
const json = JSON.stringify;
const parse = JSON.parse;
const STRIP = ['version', 'publishedAt', 'publishedBy', 'subjectId', 'programId'];

export function hocVuiThemes({ query, get, run, transact, fail }) {
 const table = kind => kind === 'course' ? 'courses' : 'majors';
 const exists = (kind, ref) => get('SELECT id FROM ' + table(kind) + ' WHERE id=?', ref);
 function body(config) {
  if (!config || typeof config !== 'object' || Array.isArray(config)) fail(400, 'Cấu hình giao diện không hợp lệ.');
  const clean = Object.fromEntries(Object.entries(config).filter(([k]) => !STRIP.includes(k)));
  const text = json(clean);
  if (text.length > MAX) fail(413, 'Cấu hình giao diện quá lớn.');
  return clean;
 }
 const author = id => id == null ? 'seed' : (get('SELECT username FROM users WHERE id=?', id)?.username ?? 'admin');
 const published = row => row && { ...parse(row.config), version: row.version, publishedAt: new Date(row.created).toISOString(), publishedBy: author(row.actor) };
 const latest = (kind, ref) => published(get('SELECT v.* FROM hv_theme_configs c JOIN hv_theme_versions v ON v.kind=c.kind AND v.ref=c.ref AND v.version=c.version WHERE c.kind=? AND c.ref=?', kind, ref));
 const state = (kind, ref) => get('SELECT * FROM hv_theme_configs WHERE kind=? AND ref=?', kind, ref);
 const draftOf = row => row?.draft ? parse(row.draft) : null;
 const current = (kind, ref) => state(kind, ref)?.version ?? 0;

 /** Bản xuất bản cho học viên (đã kiểm quyền môn/ngành ở api.mjs). */
 const publishedFor = (kind, ref) => latest(kind, ref);

 function all() {
  const rows = query('SELECT c.kind,c.ref,c.draft,v.config,v.version,v.created,v.actor FROM hv_theme_configs c LEFT JOIN hv_theme_versions v ON v.kind=c.kind AND v.ref=c.ref AND v.version=c.version');
  return rows.map(r => ({ kind: r.kind, ref: r.ref, published: r.config ? published(r) : null, draft: r.draft ? parse(r.draft) : null }));
 }

 function saveDraft(kind, ref, data, user) {
  const config = body(data.config);
  const expected = data.expectedRevision ?? null;
  return transact(() => {
   const row = state(kind, ref);
   const cur = draftOf(row);
   if ((cur?.revision ?? null) !== expected) fail(409, 'Bản nháp đã được lưu bởi phiên khác. Tải lại để xem bản mới nhất.');
   const draft = { config: { ...config, version: 0, publishedAt: null }, revision: (cur?.revision ?? 0) + 1, baseVersion: row?.version ?? 0, savedAt: new Date().toISOString(), savedBy: user.username };
   if (row) run('UPDATE hv_theme_configs SET draft=? WHERE kind=? AND ref=?', json(draft), kind, ref);
   else run('INSERT INTO hv_theme_configs(kind,ref,draft,version) VALUES (?,?,?,0)', kind, ref, json(draft));
   return draft;
  });
 }

 function publish(kind, ref, config, expected, user, note) {
  const cur = current(kind, ref);
  if (expected !== undefined && expected !== null && expected !== cur) fail(409, `Đã có phiên bản v${cur} mới hơn. Tải lại để xem thay đổi trước khi áp dụng.`);
  const next = cur + 1;
  run('INSERT INTO hv_theme_versions(kind,ref,version,config,actor,created) VALUES (?,?,?,?,?,?)', kind, ref, next, json(note ? { ...config, note } : config), user.id, Date.now());
  if (state(kind, ref)) run('UPDATE hv_theme_configs SET version=?,draft=CASE WHEN ? THEN draft END WHERE kind=? AND ref=?', next, note ? 1 : 0, kind, ref);
  else run('INSERT INTO hv_theme_configs(kind,ref,version) VALUES (?,?,?)', kind, ref, next);
  return latest(kind, ref);
 }

 /** /api/admin/ui-themes[/(course|major)/<id>[/draft|/publish|/rollback|/versions]] */
 function route(path, method, data, user) {
  if (path === '/api/admin/ui-themes' && method === 'GET') return all();
  const m = /^\/api\/admin\/ui-themes\/(course|major)\/(\d+)(?:\/(draft|publish|rollback|versions))?$/.exec(path);
  if (!m) fail(404, 'Không tìm thấy chức năng.');
  const [, kind, id, action] = m, ref = Number(id);
  if (!exists(kind, ref)) fail(404, kind === 'course' ? 'Không tìm thấy môn học.' : 'Không tìm thấy ngành.');
  if (!action && method === 'GET') return { published: latest(kind, ref), draft: draftOf(state(kind, ref)) };
  if (action === 'versions' && method === 'GET')
   return query('SELECT * FROM hv_theme_versions WHERE kind=? AND ref=? ORDER BY version DESC LIMIT 200', kind, ref).map(published);
  if (action === 'draft' && method === 'PUT') return saveDraft(kind, ref, data, user);
  if (action === 'draft' && method === 'DELETE') { run('UPDATE hv_theme_configs SET draft=NULL WHERE kind=? AND ref=?', kind, ref); return {}; }
  if (action === 'publish' && method === 'POST') { const config = body(data.config); return transact(() => publish(kind, ref, config, data.expectedVersion, user)); }
  if (action === 'rollback' && method === 'POST') return transact(() => {
   const to = get('SELECT config FROM hv_theme_versions WHERE kind=? AND ref=? AND version=?', kind, ref, data.toVersion);
   if (!to) fail(404, `Không có phiên bản v${data.toVersion}.`);
   const { note: _note, ...config } = parse(to.config);
   return publish(kind, ref, config, data.expectedVersion ?? -1, user, `Khôi phục từ v${data.toVersion}`);
  });
  fail(405, 'Phương thức không hỗ trợ.');
 }
 return { route, publishedFor };
}
