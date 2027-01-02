import {MediaPicker} from './media-picker';
import {useRef,useState} from 'react';
import {logos,suggestedLogo} from '../course-logos.mjs';
import type {Course} from './types';
import {uploadImage,type Api} from './studio-model';
import {icon} from './shared';

type Identity=Pick<Course,'logo'|'name'>;
export function CourseLogo({course}:{course:Identity}){
  const key=course.logo||suggestedLogo(course.name);
  const src=/^\/api\/ui-image\/\d+$/.test(key)||/^\/assets\/[a-zA-Z0-9-]+\.(png|webp|jpg)$/.test(key)?key:logos.some(([k])=>k===key)?'/assets/'+key+'.png':'/assets/hv-book.png';
  const [broken,setBroken]=useState('');
  return <span className="course-logo" data-art={key}>
    {broken===src?icon('book'):<img key={src} src={src} alt="" onError={()=>setBroken(src)}/>}
  </span>;
}

export function LogoPicker({course,draft,api,editing}:{course?:Identity;draft?:FormData;api:Api;editing?:boolean}){
  const [name,setName]=useState(String(draft?.get('name')??course?.name??''));
  const [manual,choose]=useState(String(draft?.get('logoChoice')??(course?course.logo||suggestedLogo(course.name):'')));
  const [busy,wait]=useState(false);
  const [error,report]=useState('');
  const file=useRef<HTMLInputElement>(null);
  const logo=manual||suggestedLogo(name);
  async function upload(image:File){
    wait(true);report('');
    try{choose((await uploadImage(image,api)).url);}
    catch(e){report((e as Error).message);}
    finally{wait(false);}
  }
  return <>
    <label>Tên môn học<input required name="name" value={name} onChange={e=>setName(e.target.value)}/></label>
    <fieldset className="logo-picker">
      <legend>Biểu tượng môn học</legend>
      <input type="hidden" name="logo" value={logo}/>
      <input type="hidden" name="logoChoice" value={manual}/>
      <div className="logo-preview"><CourseLogo course={{name,logo}}/>
        <div><strong>{busy?'Đang tải ảnh…':manual?'Ảnh đã chọn':'Gợi ý theo tên môn'}</strong>
          <small>PNG, JPG, WebP hoặc GIF · Tối đa 5 MB</small></div>
      </div>
      <div className="logo-library">{logos.map(([key,label])=>
        <button key={key} type="button" title={label} aria-label={label} disabled={busy} aria-pressed={key===logo}
          onClick={()=>{choose(key);report('')}}><CourseLogo course={{name,logo:key}}/></button>)}</div>
      <input hidden ref={file} type="file" accept="image/png,image/jpeg,image/webp,image/gif" onChange={e=>{
        const image=e.target.files?.[0];e.target.value='';if(image)void upload(image);
      }}/>
      <div className="logo-actions">
        <MediaPicker api={api} disabled={busy} pick={a=>{choose(a.url);report('')}}>
          {editing&&<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 4h18v16H3zM3 17l6-6 4 4 3-3 5 5M16 8h1"/></svg>}
        </MediaPicker>
        <button type="button" className="button" disabled={busy} onClick={()=>file.current?.click()}>{editing&&icon('upload')}Tải ảnh lên</button>
        <button type="button" className="button" disabled={busy} onClick={()=>{choose('');report('')}}>
          {editing&&<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 4v6h6M3 10a9 9 0 1 1 2 8"/></svg>}Khôi phục mặc định
        </button>
      </div>
      {error&&<p role="alert">{error}</p>}
      {busy&&<input type="hidden" name="logoBusy" value="1"/>}
    </fieldset>
  </>;
}
