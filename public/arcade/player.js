import {games} from './registry.js';
import {sfx} from './audio.js';
import {createStorage} from './storage.js';

const stage=document.getElementById('stage');
const mute=document.getElementById('mute');
const game=games.find(g=>g.id===new URLSearchParams(location.search).get('game'));
function sound(){mute.textContent=sfx.muted?'Bật tiếng':'Tắt tiếng';}
sound();
mute.onclick=()=>{sfx.toggleMute();sound();mute.blur();};
// Atlas rectangles are in source pixels. Keep world art separate from collision coordinates.
async function loadArt(id){
 const rects=[[48,58,329,319],[425,54,415,283],[898,76,300,294],[26,473,374,341],[534,438,200,390],[911,500,250,250],[48,914,330,257],[457,914,335,257],[872,914,330,257]];
 const scene={'stickman-hook':0,'geometry-dash':1,'drive-mad':2,'arena-survivor':3}[id];
 const image=async name=>{
  const img=new Image();
  img.src='/assets/lumi-'+name+'.webp';
  await img.decode();
  return img;
 };
 const [sky,actors]=await Promise.all([
  scene!==undefined&&image('worlds'),
  !['geometry-dash','block-blast'].includes(id)&&image('actors')
 ]);
 return {
  scene(ctx,w,h){
   ctx.drawImage(sky,3+836*(scene%2),3+470*Math.floor(scene/2),830,464,0,0,w,h);
  },
  sprite(ctx,i,x,y,w,h){ctx.drawImage(actors,...rects[i],x-w/2,y-h/2,w,h)},
  texture(i){
   const c=document.createElement('canvas');
   c.width=rects[i][2];c.height=rects[i][3];
   this.sprite(c.getContext('2d'),i,c.width/2,c.height/2,c.width,c.height);
   return c;
  },
  gloss(ctx,x,y,w,h){
   ctx.save();
   const g=ctx.createLinearGradient(x,y,x+w*.25,y+h);
   g.addColorStop(0,'#ffffffaa');g.addColorStop(.32,'#ffffff10');
   g.addColorStop(.8,'#00003611');g.addColorStop(1,'#06023390');
   ctx.fillStyle=g;ctx.fill();
   ctx.strokeStyle='#ffffff80';ctx.lineWidth=1.5;ctx.stroke();
   ctx.fillStyle='#ffffffad';ctx.beginPath();
   ctx.ellipse(x+w*.23,y+h*.14,w*.12,h*.04,-.26,0,Math.PI*2);ctx.fill();
   ctx.restore();
  }
 };
}
async function launch(){
 if(!game){stage.textContent='Không tìm thấy trò chơi.';return;}
 document.title=game.title;
 document.getElementById('controls').textContent=game.controls;
 const {mount,owner}=await import('./modules/'+game.id+'.js');
 const art=await loadArt(game.id);
 const storage=createStorage(owner);
 function updateBest(score){
  if(Number.isFinite(score))storage.setBest(game.id,score);
  document.getElementById('best').textContent=game.score+': '+storage.getBest(game.id);
 }
 updateBest();
 stage.replaceChildren();
 const cleanup=mount(stage,{sfx,storage,updateBest,art});
 window.addEventListener('pagehide',()=>cleanup?.(),{once:true});
 window.focus();
}
launch().catch(error=>{
 console.error(error);
 stage.textContent='Không mở được trò chơi. Hãy kiểm tra quyền sở hữu, kết nối và hỗ trợ đồ họa của trình duyệt.';
});
