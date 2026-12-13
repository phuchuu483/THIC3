import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';

test('Ghi chú Training theo học sinh và bài, phân quyền trả lời và thông báo', async () => {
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
    const course=(await request(admin,'/admin/data')).courses[0].id;
    const path='/training-notes/'+course+'/1';
    const inbox='/admin/training-notes';
    await request(user,path,{body:'Chưa mở Training'},400);
    const attempt=await request(user,'/attempts',{mode:'training',course,lesson:1});
    await request(user,path,{body:'  '},400);
    const body='Câu 1: Nội dung thứ nhất\nCâu 2: Nội dung thứ hai';
    const [note]=await request(user,path,{body});
    assert.equal(note.body,body);
    assert.deepEqual(await request(admin,path),[]);
    assert.deepEqual(await request(user,'/training-notes/'+course+'/2'),[]);
    await request(user,'/attempts/'+attempt.id+'/submit',{});
    const replyPath=inbox+'/'+note.id;
    await request(user,inbox,undefined,403);
    await request(user,replyPath,{reply:'Không được phép'},403);
    assert.equal((await request(admin,inbox+'?count=1')).pending,1);
    assert.equal((await request(admin,inbox))[0].body,body);
    await request(admin,replyPath,{reply:' '},400);
    await request(admin,replyPath,{reply:'Đã giải thích.'});
    await request(admin,replyPath,{reply:'Ghi đè'},409);
    assert.equal((await request(admin,inbox+'?count=1')).pending,0);
    assert.equal((await request(user,path))[0].reply,'Đã giải thích.');
    assert.ok((await request(user,'/notices?list=1')).items.some(n=>n.body.includes('Bài 1')));
    const history=await request(user,path,{body:'Câu 3'});
    assert.equal(history.length,2);
    assert.equal(history[1].reply,'Đã giải thích.');
    assert.equal(history[0].reply,null);
    await request(admin,inbox+'/'+history[0].id,{reply:'Phản hồi thứ hai'});
    const notices=(await request(user,'/notices?list=1')).items;
    assert.deepEqual(notices.map(n=>n.trainingNote),[history[0].id,note.id]);
    const link='/training-notes/'+notices[1].trainingNote;
    const original=await request(user,link);
    assert.equal(original.body,body);
    assert.equal(original.reply,'Đã giải thích.');
    assert.equal(original.lesson,1);
    assert.equal(original.course,course);
    await request(admin,link,undefined,404);
    await request(user,'/notices/read',{id:notices[1].id});
    assert.equal((await request(user,'/notices')).unread,1);
    assert.deepEqual(await request(user,link),original);
  } finally {
    server.closeAllConnections();
    await new Promise(resolve=>server.close(resolve));
  }
});
