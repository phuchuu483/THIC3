import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';

test('Quản lý bài làm · lọc ngày, sắp xếp, xuất và xóa theo bộ lọc', async () => {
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
    const path='/admin/submissions';
    const ids=[];
    for(let i=1;i<=8;i++){
      const a=await request(user,'/attempts',{mode:'testing',course,lesson:1});
      ids.push(a.id);
      for(let j=0;j<i;j++)await request(user,'/attempts/'+a.id,{index:j,choice:0},200,'PATCH');
      if(i<8)await request(user,'/attempts/'+a.id+'/submit',{});
    }
    await request(user,path+'?export=1',null,403);
    const majorPath='/admin/majors/'+(await request(admin,'/admin/data')).courses[0].major;
    await request(admin,majorPath,{active:false},200,'PATCH');
    const hidden=await request(admin,path+'?monitor=1&course='+course);
    assert.equal(hidden.total,0);
    assert.deepEqual(hidden.lessons,[]);
    assert.deepEqual(await request(admin,path+'?export=1'),[]);
    await request(admin,majorPath,{active:true},200,'PATCH');
    const page=await request(admin,path+'?limit=6&sort=progress&direction=asc');
    assert.equal(page.total,8);
    assert.deepEqual(page.rows.map(r=>r.answered),[1,2,3,4,5,6]);
    const next=await request(admin,path+'?limit=6&sort=progress&direction=asc&page=1');
    assert.deepEqual(next.rows.map(r=>r.answered),[7,8]);
    const scores=await request(admin,path+'?sort=score&direction=desc&export=1&limit=6');
    assert.equal(scores.length,8);
    assert.equal(scores.at(-1).percent,null);
    assert.ok(scores.slice(1,-1).every((r,i)=>scores[i].percent>=r.percent));
    assert.ok(scores.every(r=>!('answers' in r||'questions' in r)));
    const date=ms=>new Date(ms+7*3600000).toISOString().slice(0,10);
    const start=date(page.rows[0].started),end=date(next.rows[1].started);
    const range='?from='+start+'&to='+end+'&status=done&sort=time&direction=asc';
    const done=await request(admin,path+range+'&export=1');
    assert.deepEqual(done.map(r=>r.id),ids.slice(0,7));
    const future='?from='+date(next.rows[1].started+86400000);
    assert.equal((await request(admin,path+future)).total,0);
    await request(admin,path+'?from=2026-02-30',null,400);
    await request(admin,path+'?from=2026-04-10&to=2026-04-01',null,400);
    const selection=path+'/selection';
    const items=await request(admin,selection+range);
    assert.equal(items.length,7);
    await request(admin,selection+future,{items},409,'DELETE');
    assert.equal((await request(admin,path)).total,8);
    assert.equal((await request(admin,selection+range,{items},200,'DELETE')).deleted,7);
    assert.deepEqual((await request(admin,path)).rows.map(r=>r.id),ids.slice(-1));
  }finally{server.close();}
});
