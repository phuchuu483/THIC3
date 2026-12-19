import {createHash} from 'node:crypto';
import {checkedPng, imageName, librarySQL, imageLibrary} from '../subject-ui.mjs';
import {fail} from '../api.mjs';

const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const prefix = 'data:image/png;base64,';
const path = '/api/admin/ui/assets';

async function readImage({DB, MEDIA}, id, key, request, headers) {
  // Fetch the reference and authorize the viewer in one D1 round trip, including 304s.
  const row = await DB.prepare(`SELECT a.url FROM sessions s JOIN users u ON u.id=s.user
    LEFT JOIN ui_assets a ON a.id=? WHERE s.key=? AND s.expires>? AND u.active=1`)
    .bind(id,key,Date.now()).first();
  if (!row) fail(401,'Phiên đăng nhập đã kết thúc.');
  const ref = /^kv:(\d+):([a-f0-9]{64})$/.exec(row?.url);
  if (!ref && !row?.url.startsWith(prefix)) fail(404,'Không tìm thấy ảnh.');
  const digest = ref ? ref[2] : hash(row.url);
  headers.set('Cache-Control','private, max-age=86400');
  headers.set('Vary','Cookie');
  headers.set('ETag','"'+digest+'"');
  if (request.headers.get('If-None-Match') === headers.get('ETag'))
    return new Response(null,{status:304,headers});
  const bytes = ref ? await MEDIA?.get('ui/'+digest,'arrayBuffer') : Buffer.from(row.url.slice(prefix.length),'base64');
  if (!bytes || (ref && hash(Buffer.from(bytes)) !== digest)) {
    headers.set('Cache-Control','no-store');
    fail(503,'Ảnh chưa đồng bộ. Vui lòng thử lại sau.');
  }
  headers.set('Content-Type','image/png');
  return new Response(bytes,{headers});
}

async function storeImage({DB, MEDIA}, data, migrate) {
  if (!MEDIA) fail(503,'Chưa kết nối kho ảnh KV.');
  const old = migrate && Number.isSafeInteger(data.id)
    ? await DB.prepare('SELECT id,name,url FROM ui_assets WHERE id=?').bind(data.id).first() : null;
  if (migrate && !old?.url.startsWith(prefix)) fail(409,'Ảnh đã thay đổi. Hãy tải lại thư viện.');
  const name = imageName(old ? old.name : data.name,fail);
  const png = checkedPng(old ? old.url.slice(prefix.length) : data.image,fail);
  const bytes = Buffer.from(png,'base64');
  const digest = hash(bytes), key = 'ui/'+digest, ref = 'kv:'+bytes.length+':'+digest;
  const find = url => DB.prepare('SELECT id,name FROM ui_assets WHERE url=?').bind(url).first();
  const result = (row,duplicate) => ({...row,url:'/api/ui-image/'+row.id,duplicate});
  const existing = await find(ref);
  if (existing && migrate) fail(409,'Ảnh đã có trong KV. Bản cũ vẫn được giữ lại.');
  if (existing) return result(existing,true);
  if (!old) {
    const legacy = await find(prefix+png);
    if (legacy) return result(legacy,true);
  }
  // Preserve the original reference until a migration has been read back intact.
  try {
    await MEDIA.put(key,bytes);
    if (old) {
      const copy = await MEDIA.get(key,'arrayBuffer');
      if (!copy || hash(Buffer.from(copy)) !== digest) throw Error('KV verification');
    }
  } catch {
    fail(503,'Không ghi hoặc xác minh được ảnh KV. Vui lòng thử lại sau.');
  }
  if (old) {
    const update = await DB.prepare('UPDATE ui_assets SET url=? WHERE id=? AND url=?')
      .bind(ref,old.id,old.url).run();
    if (!update.meta.changes) fail(409,'Ảnh đã thay đổi.');
    return result({id:old.id,name},false);
  }
  const insert = await DB.prepare('INSERT OR IGNORE INTO ui_assets(name,url) VALUES(?,?)').bind(name,ref).run();
  return result(await find(ref),!insert.meta.changes);
}

export async function mediaRoute(env,request,token,bodyOf,headers) {
  const pathname = new URL(request.url).pathname;
  const image = request.method==='GET' && /^\/api\/ui-image\/([1-9]\d*)$/.exec(pathname);
  const library = pathname===path && ['GET','POST','PATCH'].includes(request.method);
  if (!image && !library && !(request.method==='POST' && pathname===path+'/migrate')) return;
  if (image) return readImage(env,Number(image[1]),hash(token),request,headers);
  const user = await env.DB.prepare('SELECT u.role FROM sessions s JOIN users u ON u.id=s.user WHERE s.key=? AND s.expires>? AND u.active=1')
    .bind(hash(token),Date.now()).first();
  if (!user) fail(401,'Phiên đăng nhập đã kết thúc.');
  if (user.role!=='admin') fail(403,'Trang này dành cho Admin.');
  if (request.method==='GET') {
    const {results} = await env.DB.prepare(librarySQL).all();
    return Response.json(imageLibrary(results,!!env.MEDIA),{headers});
  }
  const data = await bodyOf(request);
  if (request.method==='PATCH') {
    const name = imageName(data.name,fail);
    if (!Number.isSafeInteger(data.id)) fail(400,'Mã ảnh không hợp lệ.');
    const result = await env.DB.prepare("UPDATE ui_assets SET name=? WHERE id=? AND (url LIKE 'kv:%' OR url LIKE 'data:image/png;base64,%')")
      .bind(name,data.id).run();
    if (!result.meta.changes) fail(404,'Không tìm thấy ảnh.');
    return Response.json({ok:true},{headers});
  }
  return Response.json(await storeImage(env,data,pathname!==path),{headers});
}
