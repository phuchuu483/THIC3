import {themeStudio} from './theme-studio.mjs';
import { inflateSync } from 'node:zlib';

const featureKeys = [
  'points',
  'wallet',
  'shop',
  'games',
  'arena',
  'contest',
  'duel',
  'teams',
  'ranking',
  'badges',
  'daily',
  'streak',
  'calendar',
  'training',
  'testing',
  'mock',
  'review',
  'stats',
  'assistant',
];
const widgetKeys = ['stats', 'lessons', 'extras', 'ranking'];

export const librarySQL = `SELECT id,name, CASE WHEN url LIKE 'kv:%' THEN 'KV' ELSE 'D1' END AS storage,
        CASE WHEN url LIKE 'kv:%' THEN CAST(substr(url,4) AS INTEGER)
        ELSE (length(rtrim(url,'='))-22)*3/4 END AS bytes
        FROM ui_assets WHERE url LIKE 'kv:%' OR url LIKE 'data:image/png;base64,%' ORDER BY id DESC`;
export function imageLibrary(items,kv) {
  return {kv,items:items.map(item=>({...item,url:'/api/ui-image/'+item.id}))};
}

export function imageName(name,fail) {
  if (typeof name !== 'string' || !name.trim() || name.length > 100) fail(400,'Tên ảnh không hợp lệ.');
  return name.trim();
}
// Uploads arrive as canvas-encoded PNG. Retain only image-critical chunks.
export function checkedPng(text, fail) {
  const bad = () => fail(400, 'Ảnh PNG không hợp lệ hoặc vượt giới hạn.');
  if (typeof text !== 'string' || text.length > 96000 || !/^[A-Za-z0-9+/]+={0,2}$/.test(text)) bad();
  const b = Buffer.from(text, 'base64');
  if (b.length < 45 || b.subarray(0, 8).toString('hex') !== '89504e470d0a1a0a') bad();
  const chunks = [b.subarray(0, 8)],
    compressed = [];
  let expected = 0,
    stride = 0,
    ended = false;
  for (let i = 8; i < b.length; ) {
    if (i + 12 > b.length) bad();
    const len = b.readUInt32BE(i),
      end = i + len + 12,
      tag = b.toString('ascii', i + 4, i + 8);
    if (end > b.length) bad();
    const data = b.subarray(i + 8, end - 4);
    if (i === 8 && tag !== 'IHDR') bad();
    if (tag === 'IHDR') {
      if (i !== 8 || len !== 13) bad();
      const w = data.readUInt32BE(),
        h = data.readUInt32BE(4);
      if (
        !w ||
        !h ||
        w > 1600 ||
        h > 1600 ||
        data[8] !== 8 ||
        ![2, 6].includes(data[9]) ||
        data[10] ||
        data[11] ||
        data[12]
      )
        bad();
      stride = 1 + w * (data[9] === 6 ? 4 : 3);
      expected = h * stride;
    } else if (tag === 'IDAT') compressed.push(data);
    else if (tag === 'IEND') {
      if (len || end !== b.length) bad();
      ended = true;
    } else if (!/^[a-z]/.test(tag)) bad();
    if (['IHDR', 'IDAT', 'IEND'].includes(tag)) {
      let crc = 0xffffffff;
      for (const byte of b.subarray(i + 4, end - 4)) {
        crc ^= byte;
        for (let k = 0; k < 8; k++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
      }
      if ((crc ^ 0xffffffff) >>> 0 !== b.readUInt32BE(end - 4)) bad();
      chunks.push(b.subarray(i, end));
    }
    i = end;
  }
  if (!ended || !compressed.length) bad();
  let pixels;
  try {
    pixels = inflateSync(Buffer.concat(compressed), { maxOutputLength: expected });
  } catch {
    bad();
  }
  if (pixels.length !== expected) bad();
  for (let i = 0; i < expected; i += stride) if (pixels[i] > 4) bad();
  return Buffer.concat(chunks).toString('base64');
}
export function subjectStudio({ get, query, run, transact, fail, kv=false }) {
  const themes=themeStudio({get,query,run,transact,fail});
  const base = () => ({
    courseIcon: '',
    illustration: '',
    badge: '',
    ...JSON.parse(get('SELECT layout_config FROM ui_templates WHERE id=1').layout_config),
  });
  const assets = () =>
    query(
      'SELECT id,name,CASE WHEN url LIKE ? OR url LIKE ? THEN ? || id ELSE url END AS url FROM ui_assets ORDER BY id',
      'data:%','kv:%',
      '/api/ui-image/'
    );
  const packs = () =>
    query('SELECT * FROM ui_theme_packs ORDER BY id').map((p) => ({
      ...p,
      config: JSON.parse(p.config),
    }));
  const validAsset = (v) => typeof v === 'string' && (v === '' || assets().some((a) => a.url === v));
  const check = (ok, msg) => {
    if (!ok) fail(400, msg);
  };
  function validate(c) {
    check(c && typeof c === 'object' && !Array.isArray(c), 'Thiếu cấu hình.');
    const defaults = base();
    check(
      Object.keys(c).every((k) => Object.hasOwn(defaults, k)),
      'Thuộc tính không hợp lệ.'
    );
    check(
      Number.isSafeInteger(c.pack) && get('SELECT id FROM ui_theme_packs WHERE id=?', c.pack),
      'Gói chủ đề không tồn tại.'
    );
    check(
      typeof c.enabled === 'boolean' &&
        typeof c.sidebar === 'boolean' &&
        /^#[0-9a-f]{6}$/i.test(c.color),
      'Màu hoặc trạng thái không hợp lệ.'
    );
    for (const k of ['banner', 'background', 'mobile', 'mascot'])
      check(validAsset(c[k]), 'Ảnh không thuộc thư viện.');
    for (const k of ['courseIcon', 'illustration', 'badge'])
      if (c[k] !== undefined) check(validAsset(c[k]), 'Minh họa không thuộc thư viện.');
    for (const [k, min, max] of [
      ['position', 0, 100],
      ['brightness', 20, 150],
      ['opacity', 0, 100],
      ['overlay', 0, 90],
      ['columns', 0, 5],
    ])
      check(Number.isInteger(c[k]) && c[k] >= min && c[k] <= max, 'Giá trị bố cục không hợp lệ.');
    check(
      ['airy', 'balanced', 'compact'].includes(c.density) &&
        typeof c.greeting === 'string' &&
        c.greeting.length <= 160,
      'Nội dung cấu hình không hợp lệ.'
    );
    check(
      c.flags &&
        typeof c.flags === 'object' &&
        !Array.isArray(c.flags) &&
        Object.entries(c.flags).every(([k, v]) => featureKeys.includes(k) && typeof v === 'boolean'),
      'Module không hợp lệ.'
    );
    check(
      Array.isArray(c.widgets) &&
        new Set(c.widgets).size === c.widgets.length &&
        c.widgets.every((k) => widgetKeys.includes(k)),
      'Widget không hợp lệ.'
    );
    return c;
  }
  function published(id) {
    const config = publishedLayout(id);
    const theme = themes.active(id);
    return theme ? { ...(config ?? base()), theme } : config;
  }
  function publishedLayout(id) {
    const row = get(`SELECT COALESCE(m.published, s.published) AS published FROM courses c LEFT JOIN major_ui_configs m ON m.major=c.major LEFT JOIN subject_ui_configs s ON s.course=c.id WHERE c.id=?`, id);
    if (!row?.published) return null;
    try {
      const c = JSON.parse(row.published);
      if (
        c?.enabled !== true ||
        !Array.isArray(c.widgets) ||
        !c.flags ||
        typeof c.flags !== 'object' ||
        typeof c.color !== 'string'
      )
        return null;
      return c;
    } catch {
      return null;
    }
  }
  function record(id, scope) {
    const r = get(`SELECT * FROM ${scope.table}_configs WHERE ${scope.key}=?`, id);
    return {
      [scope.key]: id,
      revision: r?.revision || 0,
      version: r?.version || 0,
      draft: JSON.parse(r?.draft || 'null'),
      published: JSON.parse(r?.published || 'null'),
      history: query(
        `SELECT version,created FROM ${scope.table}_config_versions WHERE ${scope.key}=? ORDER BY version DESC`,
        id
      ),
    };
  }
  function route(path, method, data, user) {
    if (path === '/api/admin/ui/themes') return themes.route(method,data);
    const majorScope = path === '/api/admin/ui/majors' || path.startsWith('/api/admin/ui/majors/');
    const scope = majorScope ? {table:'major_ui',key:'major',parent:'majors'} : {table:'subject_ui',key:'course',parent:'courses'};
    if ((path === '/api/admin/ui' || path === '/api/admin/ui/majors') && method === 'GET')
      return {
        base: base(),
        packs: packs(),
        assets: assets(),
        records: query(`SELECT ${scope.key} FROM ${scope.table}_configs`).map(r=>record(r[scope.key],scope)),
      };
    if (path === '/api/admin/ui/assets' && method === 'GET') {
      return imageLibrary(query(librarySQL),kv);
    }
    if (path === '/api/admin/ui/assets' && method === 'PATCH') {
      const name = imageName(data.name,fail);
      if (!Number.isSafeInteger(data.id) || !get("SELECT id FROM ui_assets WHERE id=? AND (url LIKE 'kv:%' OR url LIKE 'data:image/png;base64,%')",data.id))
        fail(404,'Không tìm thấy ảnh.');
      run('UPDATE ui_assets SET name=? WHERE id=?',name,data.id);
      return {ok:true};
    }
    if (path === '/api/admin/ui/assets' && method === 'POST') {
      const bytes = checkedPng(data.image, fail),
        url = 'data:image/png;base64,' + bytes;
      const name = imageName(data.name,fail);
      const duplicate = !!get('SELECT id FROM ui_assets WHERE url=?',url);
      run('INSERT OR IGNORE INTO ui_assets(name,url) VALUES(?,?)', name, url);
      const row = get('SELECT id,name FROM ui_assets WHERE url=?', url);
      return { ...row, duplicate, url: '/api/ui-image/' + row.id };
    }
    if (path === '/api/admin/ui/packs' && method === 'POST') {
      const c = validate(data.config);
      check(
        typeof data.name === 'string' &&
          data.name.trim() &&
          data.name.length <= 100 &&
          typeof data.description === 'string' &&
          data.description.length <= 300 &&
          data.thumbnail &&
          validAsset(data.thumbnail),
        'Thông tin gói không hợp lệ.'
      );
      const { pack, enabled, ...settings } = c;
      const args = [data.name.trim(), data.description, data.thumbnail, JSON.stringify(settings)];
      if (data.id) {
        check(
          Number.isSafeInteger(data.id) && get('SELECT id FROM ui_theme_packs WHERE id=?', data.id),
          'Gói không tồn tại.'
        );
        run(
          'UPDATE ui_theme_packs SET name=?,description=?,thumbnail=?,config=? WHERE id=?',
          ...args,
          data.id
        );
      } else
        run(
          'INSERT INTO ui_theme_packs(name,description,thumbnail,config,template) VALUES(?,?,?,?,1)',
          ...args
        );
      return packs();
    }
    const m = /^\/api\/admin\/ui\/(?:majors\/)?(\d+)\/(draft|publish|rollback)$/.exec(path);
    if (!m || method !== 'POST') fail(404, 'Không tìm thấy chức năng.');
    const id = Number(m[1]);
    if (!get(`SELECT id FROM ${scope.parent} WHERE id=?`, id)) fail(404, majorScope?'Ngành học không tồn tại.':'Môn học không tồn tại.');
    return transact(() => {
      const prev = record(id, scope);
      if (data.revision !== prev.revision) fail(409, 'Cấu hình đã thay đổi. Hãy tải lại trước khi lưu.');
      let c = data.config;
      if (m[2] === 'rollback') {
        const old = get(
          `SELECT snapshot FROM ${scope.table}_config_versions WHERE ${scope.key}=? AND version=?`,
          id,
          Number(data.version) || 0
        );
        if (!old) fail(404, 'Không tìm thấy phiên bản.');
        c = JSON.parse(old.snapshot);
      }
      const snapshot = JSON.stringify(validate(c));
      run(`INSERT OR IGNORE INTO ${scope.table}_configs(${scope.key}) VALUES(?)`, id);
      if (m[2] === 'draft')
        run(`UPDATE ${scope.table}_configs SET draft=?,revision=revision+1 WHERE ${scope.key}=?`, snapshot, id);
      else {
        run(
          `UPDATE ${scope.table}_configs SET draft=NULL,published=?,version=version+1,revision=revision+1 WHERE ${scope.key}=?`,
          snapshot,
          id
        );
        run(
          `INSERT INTO ${scope.table}_config_versions VALUES(?,?,?,?,?)`,
          id,
          prev.version + 1,
          snapshot,
          user.id,
          Date.now()
        );
      }
      return record(id, scope);
    });
  }
  return {
    route,
    published,
    requireFeature(id, key) {
      if (published(id)?.flags?.[key] === false) fail(403, 'Module này đã tắt cho môn học.');
    },
  };
}
