import {games} from './registry.js';
import {sfx} from './audio.js';
import {createStorage} from './storage.js';

const stage=document.getElementById('stage');
const mute=document.getElementById('mute');
const game=games.find(g=>g.id===new URLSearchParams(location.search).get('game'));
function sound(){mute.textContent=sfx.muted?'Bật tiếng':'Tắt tiếng';}
sound();
mute.onclick=()=>{sfx.toggleMute();sound();mute.blur();};
async function launch(){
 if(!game){stage.textContent='Không tìm thấy trò chơi.';return;}
 document.title=game.title;
 document.getElementById('controls').textContent=game.controls;
 const {mount,owner}=await import('./modules/'+game.id+'.js');
 const storage=createStorage(owner);
 function updateBest(score){
  if(Number.isFinite(score))storage.setBest(game.id,score);
  document.getElementById('best').textContent=game.score+': '+storage.getBest(game.id);
 }
 updateBest();
 stage.replaceChildren();
 const cleanup=mount(stage,{sfx,storage,updateBest});
 window.addEventListener('pagehide',()=>cleanup?.(),{once:true});
 window.focus();
}
launch().catch(error=>{
 console.error(error);
 stage.textContent='Không mở được trò chơi. Hãy kiểm tra quyền sở hữu, kết nối và hỗ trợ đồ họa của trình duyệt.';
});
