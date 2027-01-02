import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {mkdtempSync,rmSync,existsSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {randomUUID} from 'node:crypto';
import {logos,suggestedLogo} from './course-logos.mjs';

test('Gợi ý ảnh IC3 theo cấp độ, có ảnh dự phòng và đủ tệp',()=>{
  assert.equal(new Set([1,2,3].map(n=>suggestedLogo('IC3 Spark Level '+n))).size,3);
  assert.equal(suggestedLogo('Quản trị kho hàng và tồn kho'),'studio-bieu-tuong-kho-van');
  assert.equal(suggestedLogo('Môn mới'),'hv-book');
  for(const [key] of logos)assert.ok(existsSync('public/assets/'+key+'.png'),key);
});

test('Logo theo ID giữ nguyên sau đổi tên, sao chép, thêm môn và mở lại SQLite',async()=>{
  const dir=mkdtempSync(join(tmpdir(),'hv-logos-'));
  process.env.STUDY_DB=join(dir,'test.db');
  process.env.HOST='127.0.0.1';
  process.env.STUDY_ADMIN_PASSWORD=randomUUID();
  let server,db,origin,cookie;
  async function start(){
    db=await import('./server.mjs?run='+randomUUID());
    server=createServer(db.handleRequest);
    await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
    origin='http://127.0.0.1:'+server.address().port;
    const response=await fetch(origin+'/api/login',{method:'POST',headers:{'content-type':'application/json'},
      body:JSON.stringify({username:'admin',password:process.env.STUDY_ADMIN_PASSWORD})});
    assert.equal(response.status,200);
    cookie=response.headers.get('set-cookie').split(';')[0];
  }
  async function stop(){
    await new Promise(resolve=>server.close(resolve));
    db.closeDatabase();
    server=null;
  }
  async function request(path,data,method=data?'POST':'GET',status=200){
    const response=await fetch(origin+'/api/'+path,{method,headers:{cookie,'content-type':'application/json'},body:JSON.stringify(data)});
    assert.equal(response.status,status,path);
    return response.json();
  }
  try{
    await start();
    const [original]=await request('courses');
    const base={major:original.major,name:'IC3 Spark Level 2',size:20,testingSeconds:90};
    const {id}=await request('admin/courses',base);
    const key=suggestedLogo(base.name);
    const route='admin/courses/'+id;
    await request(route,{...base,name:'Tên khác'},'PUT');
    assert.equal((await request('courses/'+id)).course.logo,key);
    await request(route,{...base,logo:'/api/ui-image/999999'},'PUT',400);
    await request(route,{...base,logo:'https://example.org/logo.png'},'PUT',400);
    const image='iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGNgYGBgAAAABQABpfZFQAAAAABJRU5ErkJggg==';
    const {url}=await request('admin/ui/assets',{name:'Mẫu',image});
    const majors='admin/majors';
    await request(majors,{name:'Ngoài',banner:'https://example.org/banner.jpg'},'POST',400);
    const {id:major}=await request(majors,{name:'Ngành mới',banner:url});
    const majorRoute=majors+'/'+major;
    await request(majorRoute,{name:'Ngành đổi tên'},'PUT');
    await request(majors+'/'+original.major,{},'DELETE',409);
    await request(route,{...base,logo:url},'PUT');
    const clone=await request('admin/courses',{...base,name:'Bản sao',logo:url});
    await request('admin/courses',{...base,name:'Môn mới'});
    await request(route,{...base,name:'Đổi tên lần nữa'},'PUT');
    await stop();
    await start();
    const current=async()=> (await request('admin/data')).majors.find(m=>m.id===major);
    assert.equal((await current()).banner,url);
    await request(majorRoute,{name:'Ngành đổi tên',banner:''},'PUT');
    assert.equal((await current()).banner,null);
    await request(majorRoute,{},'DELETE');
    assert.equal(await current(),undefined);
    const list=(await request('admin/data')).courses;
    assert.equal(list.find(c=>c.id===id).logo,url);
    assert.equal((await request('courses')).find(c=>c.id===id).logo,url);
    assert.equal((await request('courses/'+id)).course.logo,url);
    assert.equal((await fetch(origin+url,{headers:{cookie}})).headers.get('content-type'),'image/png');
    await request(route,{...base,logo:key},'PUT');
    assert.equal((await request('courses/'+clone.id)).course.logo,url);
    await request(route,{active:false},'PATCH');
    assert.ok(!(await request('courses')).some(c=>c.id===id));
    await request(route,{active:true},'PATCH');
    assert.equal((await request('courses/'+id)).course.logo,key);
  }finally{
    if(server)await stop();
    rmSync(dir,{recursive:true,force:true});
  }
});

test('Trang quản trị, chọn khóa và trang học dùng cùng biểu tượng của môn',async()=>{
  const {createServer}=await import('vite');
  const {createElement}=await import('react');
  const {renderToStaticMarkup}=await import('react-dom/server');
  const server=await createServer({configFile:false,esbuild:{jsx:'automatic'},server:{middlewareMode:true,hmr:false,ws:false},optimizeDeps:{noDiscovery:true}});
  globalThis.location={pathname:'/study'};
  globalThis.window=globalThis.document={addEventListener(){}};
  globalThis.matchMedia=()=>({matches:false});
  try{
    const {CourseDirectory}=await server.ssrLoadModule('/frontend/course-directory.tsx');
    const {LogoPicker}=await server.ssrLoadModule('/frontend/course-logo.tsx');
    const {Catalog}=await server.ssrLoadModule('/frontend/course-pages.tsx');
    const {Home}=await server.ssrLoadModule('/frontend/student.tsx');
    const {state}=await server.ssrLoadModule('/frontend/shared.tsx');
    const course={id:22,major:1,majorName:'Tin học Quốc tế',name:'IC3 Spark Level 2',size:20,active:1,logo:'/api/ui-image/456'};
    const home={course,stats:{count:0,completionPercent:0,studyHours:0},lessons:[],bank:0,wrong:[]};
    state.user={first:'Hữu',last:'Phúc'};
    state.courses=[course];state.course=course;state.home=home;state.tablePage=0;
    const render=(component,props)=>renderToStaticMarkup(createElement(component,props));
    const {MajorDirectory,MajorEditor}=await server.ssrLoadModule('/frontend/major-directory.tsx');
    const majors=[{id:1,name:course.majorName,total:1,active:1},{id:2,name:'Mới',total:0,active:1,banner:'/api/ui-image/123'}];
    const locked=render(MajorDirectory,{data:{majors:[{...majors[1],active:0}],courses:[]}});
    assert.doesNotMatch(locked,/data-major="2"/);
    assert.match(locked,/Mở ngành/);
    const cards=render(MajorDirectory,{data:{majors,courses:[course]}});
    for(const part of ['hv-laptop.png','/api/ui-image/123','data-major="2"','Dạng bảng','IC3 Spark Level 2','0 môn học'])
      assert.ok(cards.includes(part),part);
    assert.ok(render(MajorEditor,{}).includes('hv-lab.webp'));
    assert.ok(existsSync('public/assets/hv-english.webp'));
    for(const name of ['Tiếng Anh','tieng   anh','English']){
      assert.ok(render(MajorEditor,{major:{name}}).includes('hv-english.webp'));
      assert.ok(render(MajorEditor,{major:{name,banner:'/api/ui-image/987'}}).includes('src="/api/ui-image/987"'));
    }
    const directory=render(CourseDirectory,{data:{courses:[course],majors}});
    assert.match(directory,/data-tab="packs" data-course="22"/);
    assert.match(directory,/data-action="course-questions" data-id="22"/);
    assert.doesNotMatch(directory+cards,/Thi thử/i);
    assert.doesNotMatch(directory+cards,/>ID:?\s*\d/);
    assert.match(directory,/Testing/);
    for(const action of ['toggle-status','course-questions','copy-course','edit-item','delete-item'])
      assert.ok(directory.includes('data-action="'+action+'"'));
    for(const view of [directory,render(LogoPicker,{course}),render(Catalog,{details:[home],levels:true}),render(Home,{home})])
      assert.ok(view.includes('src="'+course.logo+'"'));
  }finally{
    await server.close();
    for(const key of ['location','window','document','matchMedia'])delete globalThis[key];
  }
});
