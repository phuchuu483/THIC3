// A separate visual layer keeps module permissions and the existing editor's drafts intact.
export function localDay(now = Date.now()) {
  return new Date(now + 7 * 3600000).toISOString().slice(0, 10);
}
export function resolveTheme(settings, day = localDay()) {
  if (!settings) return null;
  const { regular, event } = settings;
  const chosen = event && event.start <= day && day <= event.end ? event : regular;
  if (!chosen) return null;
  const month = Number(day.slice(5, 7));
  return { ...chosen, scene: chosen.auto ? Math.floor(((month + 9) % 12) / 3) : chosen.scene };
}
const validDate = s => typeof s === 'string' && /^\d{4}-\d\d-\d\d$/.test(s) &&
  Number.isFinite(Date.parse(s)) && new Date(s).toISOString().startsWith(s);

export function themeStudio({query,get,run,transact,fail}) {
  const revision = () => get('SELECT revision FROM theme_revision WHERE id=1').revision;
  function catalog() {
    return {
      revision: revision(), day:localDay(),
      art: query('SELECT id,kind,name,asset FROM theme_art ORDER BY id'),
      choices: query('SELECT major,course,settings FROM theme_choices').map(r=>({...r,settings:JSON.parse(r.settings)}))
    };
  }
  function active(id) {
    const rows = query(`SELECT t.settings FROM courses c JOIN theme_choices t
      ON t.course=c.id OR t.major=c.major WHERE c.id=? ORDER BY t.course IS NULL`,id);
    for (const row of rows) {
      const settings = JSON.parse(row.settings);
      const active = resolveTheme(settings);
      if (active || settings.original) return active;
    }
    return null;
  }
  function restore({majors,course}) {
    if (!Array.isArray(majors) || !majors.length ||
        majors.some(id=>!Number.isSafeInteger(id) || !get('SELECT id FROM majors WHERE id=?',id)))
      fail(400,'Ngành học không hợp lệ.');
    if (course!==null) {
      if (majors.length!==1 || !Number.isSafeInteger(course) ||
          !get('SELECT id FROM courses WHERE id=? AND major=?',course,majors[0]))
        fail(400,'Môn học không thuộc ngành đã chọn.');
      // Removing a course choice alone would re-enable the parent theme and calendar.
      run('INSERT INTO theme_choices(course,settings) VALUES(?,?) ON CONFLICT(course) DO UPDATE SET settings=excluded.settings',
        course,JSON.stringify({original:true}));
      return;
    }
    for (const id of majors) {
      run('DELETE FROM theme_choices WHERE course IN (SELECT id FROM courses WHERE major=?)',id);
      run('DELETE FROM theme_choices WHERE major=?',id);
    }
  }
  function route(method,d) {
    if (method==='GET') return catalog();
    if (method!=='POST') fail(405,'Phương thức không hợp lệ.');
    return transact(()=>{
      if (revision()!==d.revision) fail(409,'Có thay đổi từ phiên khác. Tải lại trang trước khi lưu.');
      if (d.action==='restore') {
        restore(d);
      } else if (d.action==='add') {
        if (!['animal','character','season','event','special'].includes(d.kind) ||
          typeof d.name!=='string' || !d.name.trim() || d.name.length>40 ||
          !Number.isSafeInteger(d.asset) || !get("SELECT id FROM ui_assets WHERE id=? AND (url LIKE 'data:%' OR url LIKE 'kv:%')",d.asset))
          fail(400,'Tên hoặc ảnh không hợp lệ.');
        if (get('SELECT id FROM theme_art WHERE kind=? AND name=?',d.kind,d.name.trim()))
          fail(400,'Tên này đã có trong nhóm.');
        run('INSERT INTO theme_art(kind,name,asset) VALUES(?,?,?)',d.kind,d.name.trim(),d.asset);
      } else {
        if (!['apply','reset','cancel'].includes(d.action) || typeof d.all!=='boolean' ||
          !Number.isSafeInteger(d.major) || !get('SELECT id FROM majors WHERE id=?',d.major) ||
          (d.course!==null && (!Number.isSafeInteger(d.course) ||
           !get('SELECT id FROM courses WHERE id=? AND major=?',d.course,d.major))))
          fail(400,'Phạm vi không hợp lệ.');
        const {scene,mascot,auto,color,start,end}=d;
        if (d.action==='apply') {
          // Built-in sprite indices are zero-based. Uploaded assets use their authenticated URL.
          const valid=(v,n,kinds)=>Number.isInteger(v) && v>=0 && v<n ||
            typeof v==='string' && /^\/api\/ui-image\/\d+$/.test(v) &&
            query('SELECT kind FROM theme_art WHERE asset=?',Number(v.split('/').pop())).some(a=>kinds.includes(a.kind));
          if (!valid(scene,12,['season','event','special']) || !valid(mascot,14,['animal','character']) ||
            typeof color!=='string'|| !/^#[0-9a-f]{6}$/i.test(color) || typeof auto!=='boolean' ||
            !(start==='' && end==='' || !auto && validDate(start) && validDate(end) && start<=end))
            fail(400,'Kiểm tra lại chủ đề, linh vật, màu và thời gian.');
        }
        const targets=d.all ? query('SELECT id FROM majors').map(m=>[m.id,null]) : [[d.major,d.course]];
        for (const [major,course] of targets) {
          const key=course===null?'major':'course', id=course??major;
          const old=get('SELECT settings FROM theme_choices WHERE '+key+'=?',id);

          const previous=JSON.parse(old?.settings||'{}');
          const choice={scene,mascot,color,auto};
          const normal=previous.original?{original:true}:{regular:previous.regular};
          const settings=d.action==='reset'?{}:d.action==='cancel'?normal:
            start?{...normal,event:{...choice,start,end}}:{regular:choice,event:previous.event};
          if (!settings.original && !settings.regular && !settings.event) run('DELETE FROM theme_choices WHERE '+key+'=?',id);
          else run('INSERT INTO theme_choices('+key+',settings) VALUES(?,?) ON CONFLICT('+key+') DO UPDATE SET settings=excluded.settings',id,JSON.stringify(settings));
          if (d.all) {
            // A global event must not erase individual course settings after it ends.
            if (start && d.action==='apply' || d.action==='cancel') {
              for (const row of query('SELECT course,settings FROM theme_choices WHERE course IN (SELECT id FROM courses WHERE major=?)',major)) {
                const {regular,original}=JSON.parse(row.settings);
                if (!regular && !original) run('DELETE FROM theme_choices WHERE course=?',row.course);
                else run('UPDATE theme_choices SET settings=? WHERE course=?',JSON.stringify({regular,original,event:settings.event}),row.course);
              }
            } else run('DELETE FROM theme_choices WHERE course IN (SELECT id FROM courses WHERE major=?)',major);
          }
        }
      }
      run('UPDATE theme_revision SET revision=revision+1 WHERE id=1');
      return catalog();
    });
  }
  return {active,route};
}
