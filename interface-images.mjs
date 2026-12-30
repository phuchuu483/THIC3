import sharp from 'sharp';
import {createHash} from 'node:crypto';
import {readdirSync,statSync} from 'node:fs';
import {fileURLToPath} from 'node:url';

// Keep original portraits and sprite sheets intact. Use reduced copies only in lists.
export function portraitThumbnails(){
 const folder=new URL('./public/assets/',import.meta.url);
 const assets=new Map(),urls={};
 return {
  name:'lumi-portrait-thumbnails',
  async config(){
   for(const name of readdirSync(folder).sort()){
    if(!/^(?:(?:pet|skin)-[a-z0-9-]+|kurama-pet|susanoo-chibi)\.webp$/.test(name)||name.includes('-motion'))continue;
    const file=fileURLToPath(new URL(name,folder));
    const image=sharp(file);
    const {pages,width,height}=await image.metadata();
    if(pages>1||Math.max(width,height)<=240)continue;
    const bytes=await image.resize(240,240,{fit:'inside',withoutEnlargement:true}).webp({quality:86}).toBuffer();
    if(bytes.length>=statSync(file).size)continue;
    const hash=createHash('sha256').update(bytes).digest('hex').slice(0,12);
    const fileName='assets/opt-thumb-'+name.slice(0,-5)+'-'+hash+'.webp';
    assets.set(fileName,bytes);
    urls['/assets/'+name]='/'+fileName;
   }
   return {define:{__PORTRAIT_THUMBS__:JSON.stringify(urls)}};
  },
  generateBundle(){
   for(const [fileName,source] of assets)this.emitFile({type:'asset',fileName,source});
  }
 };
}
