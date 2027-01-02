import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { deflateSync } from 'node:zlib';
import { crc32 } from 'node:zlib';

test('SQLite, API và các phiên bản giao diện độc lập theo môn', async () => {
  process.env.STUDY_DB = ':memory:';
  process.env.HOST = '127.0.0.1';
  delete process.env.STUDY_ADMIN_PASSWORD;
  const { handleRequest } = await import('./server.mjs');
  const server = createServer(handleRequest);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const origin = 'http://127.0.0.1:' + server.address().port;
  const login = async (username, password) => {
    const r = await fetch(origin + '/api/login', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ username, password }),
    });
    assert.equal(r.status, 200);
    return r.headers.get('set-cookie').split(';')[0];
  };
  const request = async (cookie, path, body, status = 200, method = body ? 'POST' : 'GET') => {
    const r = await fetch(origin + '/api' + path, {
      method,
      headers: { cookie, 'content-type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined,
    });
    const result = await r.json();
    assert.equal(r.status, status, JSON.stringify(result));
    return result;
  };
  try {
    const admin = await login('admin', '1'),
      user = await login('user', 'UserLocal2026!');
    const owner = (await request(admin, '/admin/chats')).find(row => row.username === 'user').id;
    const thread = '/admin/chats/' + owner;
    const other = await request(admin, '/admin/users', {
      username: 'chat-test', first: 'Chat', last: 'Test', role: 'user', grants: [],
      password: 'UserLocal2026!', confirm: 'UserLocal2026!'
    });
    const otherUser = await login('chat-test', 'UserLocal2026!');
    const firstMessage = await request(user, '/chat', {body:'Tin một'});
    await request(user, '/chat', {body:'Tin hai'});
    await request(otherUser, '/chat', {body:'Tin ba'});
    assert.equal((await request(admin, '/admin/chat-unread')).unread, 3);
    const inbox = await request(admin, '/admin/chats');
    assert.equal(inbox.find(row => row.id === owner).unread, 2);
    assert.equal(inbox.find(row => row.id === other.id).unread, 1);
    assert.equal((await request(user, '/chat/unread')).unread, 0);
    await request(admin, thread + '?read=1', {through:firstMessage.id});
    assert.equal((await request(admin, '/admin/chat-unread')).unread, 2);
    const reply = await request(admin, thread, {body:'Đã nhận'});
    assert.equal((await request(user, '/chat/unread')).unread, 1);
    await request(admin, thread + '?read=1', {through:reply.id});
    assert.equal((await request(admin, '/admin/chats')).find(row => row.id === owner).unread, 0);
    assert.equal((await request(admin, '/admin/chat-unread')).unread, 1);
    await request(user, '/chat?read=1', {through:reply.id});
    assert.equal((await request(user, '/chat/unread')).unread, 0);
    await request(user, '/admin/chats/' + other.id + '?read=1', {through:reply.id}, 403);
    const catalog = await request(admin, '/admin/ui'),
      { courses } = await request(admin, '/admin/data');
    const first = courses[0].id,
      second = (
        await request(admin, '/admin/courses', {
          name: 'Môn kiểm thử',
          size: 20,
          major: courses[0].major,
        })
      ).id;
    const pathMajor='/admin/majors/'+courses[0].major;
    await request(user,pathMajor,{active:false},403,'PATCH');
    await request(admin,pathMajor,{active:0},400,'PATCH');
    await request(admin,'/admin/courses/'+second,{active:false},200,'PATCH');
    await request(admin,pathMajor,{active:false},200,'PATCH');
    assert.equal((await request(admin,'/admin/data')).majors.find(m=>m.id===courses[0].major).active,0);
    assert.ok(!(await request(user,'/courses')).some(c=>c.id===first));
    await request(user,'/courses/'+first,null,404);
    await request(admin,pathMajor,{active:true},200,'PATCH');
    assert.ok((await request(user,'/courses')).some(c=>c.id===first));
    await request(admin,'/courses/'+second,null,404);
    await request(admin,'/admin/courses/'+second,{active:true},200,'PATCH');
    const save = (id, action, revision, config) =>
      request(admin, '/admin/ui/' + id + '/' + action, { revision, config });
    const send = (scope, recipient, status = 200) => request(admin, '/admin/notices', {scope,recipient,body:scope}, status);
    await request(user, '/admin/notices', {scope:'all',body:'test'}, 403);
    await send('unknown', first, 400);
    await send('all');
    await send('course', first);
    await send('major', courses[0].major);
    await send('user', other.id);
    await send('course', second, 400);
    await request(user, '/admin/notices', null, 403);
    const sentHistory = await request(admin, '/admin/notices');
    assert.equal(sentHistory.length, 4);
    assert.equal(sentHistory.find(n => n.body==='all').delivered, 2);
    assert.deepEqual((await request(user, '/notices?list=1')).items.map(n => n.body).sort(), ['all','course','major']);
    assert.deepEqual((await request(otherUser, '/notices?list=1')).items.map(n => n.body).sort(), ['all','user']);
    assert.equal((await request(admin, '/notices')).unread, 0);
    const batch=sentHistory.find(n=>n.body==='all');
    const route='/admin/notices/'+batch.id;
    const edit={previous:batch.body,sent:batch.sent,body:'Đã sửa'};
    const delivery=(await request(user,'/notices?list=1')).items.find(n=>n.body==='all');
    await request(user,'/notices/read',{id:delivery.id});
    await request(user,route,edit,403,'PATCH');
    await request(admin,route,edit,200,'PATCH');
    assert.equal((await request(user,'/notices?list=1')).items.find(n=>n.body===edit.body).seen,1);
    assert.equal((await request(otherUser,'/notices?list=1')).items.find(n=>n.body===edit.body).seen,0);
    await request(admin,route,edit,409,'DELETE');
    await request(admin,route,{...edit,previous:edit.body},200,'DELETE');
    assert.equal((await request(admin,'/admin/notices')).length,3);
    assert.equal((await request(user,'/notices?list=1')).items.length,2);
    assert.equal((await request(otherUser,'/notices?list=1')).items.length,1);
    assert.equal(catalog.packs.length, 4);
    assert.equal((await request(admin, '/courses/' + second)).ui, null);
    const config = {
      ...catalog.base,
      ...catalog.packs[0].config,
      enabled: true,
      flags: { training: false, review: false },
    };
    await request(user, '/admin/ui', null, 403);
    await request(user, '/admin/ui/' + first + '/publish', { config, revision: 0 }, 403);
    await request(admin, '/admin/ui/assets', { name: 'invalid', image: 'PHN2Zz4=' }, 400);
    const chunk = (tag, data) => {
      const t = Buffer.from(tag),
        b = Buffer.alloc(12 + data.length);
      b.writeUInt32BE(data.length);
      t.copy(b, 4);
      data.copy(b, 8);
      b.writeUInt32BE(crc32(Buffer.concat([t, data])), 8 + data.length);
      return b;
    };
    const hdr = Buffer.from('00000001000000010806000000', 'hex');
    const png = Buffer.concat([
      Buffer.from('89504e470d0a1a0a', 'hex'),
      chunk('IHDR', hdr),
      chunk('IDAT', deflateSync(Buffer.alloc(5))),
      chunk('IEND', Buffer.alloc(0)),
    ]);
    const asset = await request(admin, '/admin/ui/assets', {
      name: 'Ảnh',
      image: png.toString('base64'),
    });
    const file = await fetch(origin + asset.url, { headers: { cookie: user } });
    assert.equal(file.headers.get('Content-Type'), 'image/png');
    assert.deepEqual(Buffer.from(await file.arrayBuffer()), png);
    await save(first, 'draft', 0, config);
    assert.equal((await request(user, '/courses/' + first)).ui, null);
    await request(admin, '/admin/ui/' + first + '/publish', { config, revision: 0 }, 409);
    await save(first, 'publish', 1, config);
    assert.deepEqual((await request(user, '/courses/' + first)).ui, config);
    await request(user, '/attempts', { mode: 'training', course: first, lesson: 1 }, 403);
    await request(user, '/courses/' + first + '/review', null, 403);
    const testing = await request(user, '/attempts', { mode: 'testing', course: first, lesson: 1 });
    assert.ok(testing.id);
    const submissions='/admin/submissions';
    const online='/admin/online-students';
    const pulse=attempt=>request(user,'/session/activity',{tab:'test-student-tab',attempt});
    const activity=async()=> (await request(admin,online)).filter(row=>row.id===owner);
    await request(user,online,null,403);
    await pulse(null);
    await request(otherUser,'/session/activity',{tab:'second-student-tab',attempt:null});
    await request(otherUser,'/logout',{});
    const roster=await request(admin,online);
    assert.equal(roster.find(s=>s.id===owner).online,1);
    assert.equal(roster.find(s=>s.id===other.id).online,0);
    assert.ok(roster.findIndex(s=>s.id===owner)<roster.findIndex(s=>s.id===other.id));
    assert.ok(!roster.some(s=>s.username==='admin'));
    assert.equal((await activity())[0].attempt,null);
    await pulse(testing.id);
    assert.equal((await activity())[0].attempt,testing.id);
    const position=Math.min(1,testing.questions.length-1);
    await request(user,'/attempts/'+testing.id,{index:0,choice:0,position},200,'PATCH');
    const [progress]=await activity();
    assert.equal(progress.size,testing.questions.length);
    assert.equal(progress.answered,1);
    assert.equal(progress.position,position);
    assert.equal(progress.interrupted,0);
    assert.ok(!('answers' in progress || 'questions' in progress));
    await pulse(null);
    assert.equal((await activity())[0].attempt,null);
    await pulse(testing.id);
    const extra=await login('user','UserLocal2026!');
    const tab='second-device-tab';
    await request(extra,'/session/activity',{tab,attempt:testing.id});
    await pulse(null);
    assert.equal((await activity())[0].attempt,testing.id);
    await request(extra,'/logout',{});
    assert.equal((await activity())[0].online,1);
    assert.equal((await activity())[0].attempt,null);
    await request(user,'/session/activity',{tab:'test-student-tab',attempt:null,closed:true});
    await pulse(testing.id);
    assert.equal((await activity())[0].online,0);
    await request(user,'/session/activity',{tab:'test-new-student-tab',attempt:testing.id});
    assert.equal((await activity())[0].attempt,testing.id);
    await request(user,submissions,null,403);
    await request(user,submissions+'/'+testing.id,null,403);
    assert.ok((await request(admin,submissions+'?status=active&mode=testing&search=user&course='+first)).rows.some(r=>r.id===testing.id));
    assert.equal((await request(admin,submissions+'/'+testing.id)).ended,null);
    await request(user, '/attempts/' + testing.id + '/submit', {});
    assert.ok((await request(admin,submissions+'?status=done')).rows.some(r=>r.id===testing.id));
    assert.ok(Number.isInteger((await request(admin,submissions+'/'+testing.id)).questions[0].answer));
    assert.ok((await request(user, '/courses/' + first + '/history?lesson=1')).length);
    assert.equal((await activity())[0].attempt,null);
    for (const limit of [10,20,50]) assert.equal((await request(admin,submissions+'?limit='+limit)).pageSize,limit);
    const target=submissions+'/'+testing.id;
    await request(user,target,{started:testing.started},403,'DELETE');
    await request(admin,target,{started:testing.started+1},404,'DELETE');
    await request(admin,target,{started:testing.started},200,'DELETE');
    await request(admin,target,null,404);
    await request(user,'/attempts',{mode:'testing',course:first,lesson:1});
    await request(admin,submissions,{},400,'DELETE');
    assert.ok((await request(admin,submissions,{confirm:'all'},200,'DELETE')).deleted>0);
    assert.equal((await request(admin,submissions)).total,0);
    const copy = { ...config, pack: catalog.packs[1].id, ...catalog.packs[1].config, mascot: asset.url };
    await save(second, 'publish', 0, copy);
    assert.equal((await request(admin, '/courses/' + second)).ui.pack, copy.pack);
    await save(first, 'publish', 2, { ...config, enabled: false });
    assert.equal((await request(user, '/courses/' + first)).ui, null);
    await request(admin, '/admin/ui/' + first + '/rollback', { revision: 3, version: 1 });
    assert.deepEqual((await request(user, '/courses/' + first)).ui, config);
    await request(
      admin,
      '/admin/ui/' + first + '/draft',
      { revision: 4, config: { ...config, banner: 'https://invalid.example/image' } },
      400
    );
    const majorPath='/admin/ui/majors/'+courses[0].major;
    await request(admin,majorPath+'/draft',{revision:0,config:copy});
    assert.deepEqual((await request(user,'/courses/'+first)).ui,config);
    await request(admin,majorPath+'/publish',{revision:1,config:copy});
    assert.deepEqual((await request(user,'/courses/'+first)).ui,copy);
    assert.deepEqual((await request(admin,'/courses/'+second)).ui,copy);
    await request(admin,majorPath+'/publish',{revision:2,config:{...copy,enabled:false}});
    assert.equal((await request(user,'/courses/'+first)).ui,null);
    await request(admin,majorPath+'/rollback',{revision:3,version:1});
    assert.deepEqual((await request(user,'/courses/'+first)).ui,copy);
    const packs = await request(admin, '/admin/ui/packs', {
      name: 'Gói mới',
      description: 'Bản sao',
      thumbnail: catalog.packs[0].thumbnail,
      config: copy,
    });
    assert.equal(packs.length, 5);
    await request(admin, '/admin/ui/packs', {
      id: packs.at(-1).id,
      name: 'Đã sửa',
      description: 'Mô tả',
      thumbnail: catalog.packs[0].thumbnail,
      config: copy,
    });
    assert.equal((await request(admin, '/admin/ui')).packs.at(-1).name, 'Đã sửa');
  } finally {
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
  }
});
