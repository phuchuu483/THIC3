import {blackMoon,gatherMoon} from './mugetsu'
import {petScale} from './pet-scale.js'
import {paintKaiju,isCrystalPair} from './kaiju'
import {paintByakuya,byakuyaMorph} from './byakuya'
import {paintKid,kidEnd,kidMorph} from './kid'
import {paintConan,conanEnd,aptxDuration} from './conan'
import {meal} from './meal'
import {impact,wake,strip,shockwave,core} from './pet-effects'
import {travel} from './friend-motion'
import {paintFriend,dress,swapTime} from './friend-art'
import {susanooPose,magatama,awakening,spiritSprite,travelFrame} from './spirit-motion'
import {paintFounder} from './founder-art'
import {formSkill,skillCount} from './fighter-kits'
import {combat,combatMove} from './majin-combat'
import {bladeTrail,awaken} from './ichigo'
import type {Fighter} from '../pixel-pets.mjs'
import {skillFor,projectile,type Skill} from './pet-skills'
import {gogetaCast,gogetaIdle,gogetaTrail,gogetaImpact} from './gogeta'
import {friezaCast,friezaAwaken} from './frieza'
import {burst} from './shinobi'
import {unit} from './yokai'
import {contact,release,end} from './ninjaSkills'
import type {Point} from './fighter-motion'

type C=CanvasRenderingContext2D
const tau=2*Math.PI,{cos,sin}=Math
const holdRadius=29
const forms=['ssj2','ssj3','ssj4','ui','god','blue']
export const base=(f:Fighter)=>['Goku','Vegeta'].includes(f.sheet)?-1:0
const formName=(row:number)=>forms[row]??'base'
function atlas(sheet:string,row:number){
 switch(sheet){
 case 'Goku':return 'duo-goku-'+formName(row)
 case 'Vegeta':return 'duo-vegeta-'+(row===3?'ego':formName(row))
 case 'Rose':return 'duo-rose-'+['base','purple','dark','platinum'][row]
 case 'Vegeto':return 'duo-vegeto-'+['gold','ssj4','blue','god'][row]
 case 'Cell':return ['duo-cell','duo-cell2','duo-cell-super'][row]
 case 'Kurama':return row===1?'skin-kurama-1-motion':'kurama-motion'
 case 'Susanoo':return row===1?'skin-susanoo-1-motion':'susanoo-poses'
 default:return 'duo-'+sheet.toLowerCase()+'-'+row
 }
}
const loaded=new Map<string,Promise<HTMLImageElement>>()
function image(name:string){
 const cached=loaded.get(name)
 if(cached)return cached
 const im=new Image();im.src='/assets/'+name+'.webp'+(name==='friends-closet'?'?v=closet2':name==='combat-buu-4'?'?v=pink1':'')
 const load=im.decode().then(()=>im).catch(e=>{loaded.delete(name);throw e})
 loaded.set(name,load)
 return load
}
export async function loadForm(f:Fighter,row:number,art:HTMLImageElement[]){
 if(f.sheet==='Byakuya'){
  const atlas=await image('byakuya-motion')
  art.splice(0,art.length,atlas,atlas,atlas,atlas)
  return
 }
 if(f.sheet==='Kid'){
  const body=await image('kid-motion')
  art[0]=art[1]=body
  return
 }
 if(f.sheet==='Conan'){
  const [child,teen,stride]=await Promise.all([image('conan-child'),image('conan-teen'),image('conan-stride')])
  art.splice(0,art.length,child,teen,stride)
  return
 }
 if(f.team==='kaiju'){
  const name=atlas(f.sheet,row)
  if(isCrystalPair(f.sheet)){
   const [body,run]=await Promise.all([image(name),image('duo-'+f.sheet.toLowerCase()+'-run')])
   art[20]=run
   art[row]=body
   return
  }
  const [body,actions]=await Promise.all([image(name),image(name+'-actions')])
  art[20+row]=actions
  art[row]=body
  return
 }
 if(f.team==='friends'){
  const sheets=await Promise.all(['friends-closet','friends-actions','friends-motion','friends-air'].map(image))
  art.splice(0,art.length,...sheets)
  return
 }
 if(f.sheet==='Kurama'&&row===0){
  // Optional layers must never block the base atlas on a slow connection.
  for(const [i,key] of ['footsteps','claws','bijudama'].entries()){
   void image('kurama-'+key).then(im=>{art[12+i]=im}).catch(()=>{})
  }
 }
 const [body,fx,extra,spirit]=await Promise.all([image(atlas(f.sheet,row)),image(f.team==='founders'?'founder-effects':'action-fx'),
  f.team==='founders'?image('motion-'+f.sheet.toLowerCase()):base(f)===-1?image('action-'+formName(row)):
  f.sheet==='Buu'||f.sheet==='Broly'?image('combat-'+f.sheet.toLowerCase()+'-'+row):undefined,
  (f.sheet==='Kurama'||f.sheet==='Susanoo'&&row===1)?image('spirit-forms').catch(()=>undefined):undefined])
 if(spirit)art[11]=spirit
 art[10]=fx
 if(extra)art[20+row]=extra
 art[row]=body
}
export const moveFor=(f:Fighter,row:number,slot:number)=>slot===3?formSkill(f.sheet,row,slot)!:skillFor(f,slot===2?'hold':slot?'far':'near',row)
export function fighterSize(f:Fighter){
 if(f.team==='kaiju')return 1.92
 return f.sheet==='Susanoo'?1.58:f.sheet==='Kurama'?1.22:1
}
// Leave room for a stride, knockback, and the second fighter on narrow stages.
export function stageSize(f:Fighter,baseSize:number,width:number,floor:number,pair:boolean){
 const desired=baseSize*fighterSize(f)
 const fitted=f.team==='kaiju'?Math.max(1,Math.min(desired,width*(pair ? .21:.41),(floor-10)/2.28)):desired
 return fitted*petScale
}
function line(c:C,ink:string,width:number,...coords:number[]){
 c.beginPath();c.moveTo(coords[0],coords[1])
 for(let i=2;i<coords.length;i+=2)c.lineTo(coords[i],coords[i+1])
 c.strokeStyle=ink;c.lineWidth=width;c.stroke()
}
function ray(c:C,x:number,y:number,X:number,Y:number,color:string,w:number){
 line(c,color,w,x,y,X,Y);line(c,'#fff',w*.48,x,y,X,Y)
}
function loop(c:C,x:number,y:number,r:number,color:string,w:number,ratio=1){
 c.beginPath();c.ellipse(x,y,r,r*ratio,0,0,tau);c.lineWidth=w;c.strokeStyle=color;c.stroke()
}
function stamp(c:C,fx:HTMLImageElement,i:number,x:number,y:number,w:number,h:number){
 c.drawImage(fx,(i%2)*320,Math.floor(i/2)*320,320,320,x-w/2,y-h,w,h)
}
function draw(c:C,art:HTMLImageElement[],sheet:string,row:number,pose:number,time:number){
 if(sheet==='Buu'||sheet==='Broly'){
  const im=art[row]
  if(!im)return
  const run=pose>=4&&pose<=9,down=pose===31,hurt=pose===28||pose===30
  const index=run?1:pose===2||pose===12||pose===16||pose===17||hurt?2:pose>=13&&!down?3:0
  const lift=run?5+4*sin(time*.028):index===0&&!down?1.4*sin(time*.005):0
  c.save()
  if(down){c.translate(-38,-45);c.rotate(-Math.PI/2)}
  if(hurt){c.rotate(-.19);c.globalAlpha*=.72}
  c.drawImage(im,index*im.height,0,im.height,im.height,-51,-100-lift,102,102)
  c.restore()
  return
 }
 if(row===1&&(sheet==='Kurama'||sheet==='Susanoo')){
  const im=art[row]
  if(!im)return
  const cell=im.width/3
  const run=pose>=4&&pose<=9
  const index=run?1+(pose===9?Math.floor(time/106):pose)%2:
   pose===30?7:pose===31||pose===28?6:pose===27||pose===2?8:
   pose===16?3:pose===18?4:pose>=12?5:0
  const lift=run?3+3*sin(time*.03):index===0?1.6*sin(time*.004):0
  c.drawImage(im,index%3*cell,Math.floor(index/3)*cell,cell,cell,-53,-99-lift,106,106)
  return
 }
 const extra=pose>=32,im=art[extra?20+row:row]
 if(!im)return
 const columns=extra?6:4,cell=im.width/columns
 const frame=extra?pose-32+(sheet==='Vegeta'?18:0):pose
 if(sheet==='Gogeta'&&row===1&&!pose)gogetaIdle(c,im,-50,-97,100,time)
 else c.drawImage(im,frame%columns*cell,Math.floor(frame/columns)*cell,cell,cell,-50,-97,100,100)
}
export type Action={landingX?:number;power?:number;charged?:boolean;age:number;slot:number;target:Point;clash?:boolean;special?:Skill}
export type Params={remaining?:number;duelClose?:number;width?:number;kaijuPose?:number;kaijuSpin?:number;kaijuBolt?:boolean;fighter:Fighter;art:HTMLImageElement[];row:number;pos:Point;dir:number;size:number;time:number;quality:number;frame:number;shot?:Action;morph?:number;hp?:number;rest?:boolean;restAge?:number;melee?:boolean;reverse?:boolean;travel?:number;distance?:number}
export function paintFighter(c:C,o:Params&{from?:number;to?:number}){
 if(o.fighter.sheet==='Byakuya')return paintByakuya(c,o)
 if(o.fighter.sheet==='Kid')return paintKid(c,o)
 if(o.fighter.sheet==='Conan')return paintConan(c,o)
 if(o.fighter.team==='kaiju')return paintKaiju(c,o)
 if(o.fighter.team==='founders')return paintFounder(c,o)
 if(o.fighter.team==='friends')return paintFriend(c,o)
 const {fighter,art,row,pos,dir,size,time:t,quality,shot,morph=-1,hp=100}=o
 const n=fighter.sheet,fox=n==='Kurama',armor=n==='Susanoo',saiyan=base(fighter)===-1
 const evolved=(fox||armor)&&row===1
 const slot=shot?.slot??0,skill=shot?.special??moveFor(fighter,row,slot),{color,kind,shape}=skill
 const age=shot?.age??0,charge=unit(age/release),u=unit((age-release)/(contact-release))
 const after=unit((age-contact)/(end-contact))
 const power=charge*(1-(shot?.clash?unit((age-contact-100)/315):unit((after-.34)*1.8)))
 const fire=age>=release,fx=art[10]
 const dx=shot?(shot.target.x-pos.x)*dir*100/size:0,dy=shot?(shot.target.y-pos.y)*100/size:0
 const hovering=!o.melee&&n==='Frieza'&&o.frame!==30&&o.frame!==31
 const high=kind==='nova'&&!fox||shape==='spirit'&&!!(skill.frieza!==undefined||skill.gogeta)
 const rush=kind==='rush'||kind==='meteor'||kind==='flash'||shape==='breaker'||skill.name==='Meteor Explosion'
 const advance=rush?power*(kind==='flash'||shape==='breaker'?unit((u-.65)*8):u):0
 let x=(dx-42)*advance,y=hovering?-13-4*sin(t*.004):0
 if(high)y-=Math.min(Math.max(0,pos.y*100/size-(kind==='nova'?258:skill.gogeta?226:206)),pos.y*47/size)*power
 if(rush)y+=(dy+49)*advance-(kind==='meteor'?94:15)*sin(Math.PI*u)
 let frame=o.frame,ax=32,ay=-48,r=slot===2?holdRadius:13
 if(armor&&shot)frame=susanooPose(evolved,slot,age-release)
 else if(shot&&after<.65){
  frame=fire?18:age<270?16:17
  if(evolved)frame=slot===2?fire?18:16:fire?(kind==='sword'||kind==='claw'?13:18):2
  else if(fox)frame=fire?10:9
  else if(skill.name==='Meteor Explosion'&&fire)frame=13
  else if(skill.gogeta||skill.frieza!==undefined){
   const h=skill.gogeta?gogetaCast({...skill,gogeta:{row,slot}},100,1,charge,fire):friezaCast(skill,100,1,charge)
   frame=fire&&high?23:h.pose;ax=h.x;ay=h.y-47;r=h.r
  }else if(skill.blade){
   frame=slot===2?(fire?age<830?22:23:age<300?20:21):slot===1?(fire?27:age<265?12:25):fire?18:age<250?16:17
   ax=row===2&&slot===2?12:fire?37:-14;ay=row===2&&slot===2?-74:fire?-47:-68
  }else if(high){frame=fire?23:age<160?20:21;ax=0;ay=-95-charge*52;r=52}
  else if(kind==='dragon')frame=fire?41:40
  else if(rush)frame=!fire?(saiyan?34:12):kind==='meteor'&&saiyan?47:[10,13,14,13][Math.min(3,Math.floor(u*4))]
  else if(kind==='blast'||kind==='bind'||kind==='hakai'||shape==='blackfire')frame=saiyan&&kind==='hakai'?42:27
  else if(kind==='pulse'||n==='Vegeta'&&skill.name.includes('Final Flash'))frame=saiyan?fire?39:38:fire?22:21
  else if(kind==='sword'||kind==='rift'||kind==='lasso')frame=fire?13:12
  else if(kind==='volley')frame=fire?13:27
  else if(kind==='beam'&&n==='Cell'&&row===1)frame=27
  else if(!fire){ax=-19;ay=-38}
 }
 if(shot&&n==='Cell'&&after<.65){
  if(row===1){
   if(slot===0){
    frame=fire?18:age<200?1:age<405?16:17
    ax=fire?36:-17;ay=fire?-48:-39
   }else if(slot===1){
    frame=age<155?3:age<310?12:27
    ax=46;ay=-54;r=5
   }else{
    frame=age<260?1:age<460?2:fire?28:21
    ax=0;ay=-45
   }
  }else if(row===0){
   if(slot===0)frame=fire?24:age<270?1:2
   if(slot===2)frame=fire?18:age<270?19:16
  }
 }
 if(shot&&n==='Frieza'&&high){
  // Leave clearance for the corona above the fingertip, even in the 360px preview.
  const top=pos.y*100/size-10
  const margin=row===2?1.41:1.12
  y=Math.max(y,Math.min(0,r*margin-ay-top))
  const maxRadius=Math.max(1,(top+y+ay+r)/(1+margin))
  if(r>maxRadius){ay+=r-maxRadius;r=maxRadius}
 }
 if(shot&&n==='Vegeta'&&skill.name.includes('Final Flash')){
  x-=11*sin(Math.PI*unit(u*2.4))
 }
 if(morph>=0)frame=morph<.27?1:morph<.74?2:0
 const pause=(o.restAge??t)%8700
 if(o.rest&&!shot&&morph<0&&frame===0){
  if(n==='Goku'){
   // Pose 33 is the bowl on action-base. Pose 13 on the body sheet is a punch.
   if(pause>=180&&pause<1580&&art[20+row])frame=33
  }
  if(n==='Vegeta')frame=32
  if(n==='Vegeto')frame=t%7000<2300?12:0
  if(n==='Frieza')frame=t%6500<900?2:0
  if(n==='Ichigo')frame=t%7400<2400?12:0
  if(fox&&!evolved)frame=t%8500<3200?15:0
 }
 if(armor&&!evolved&&!shot)frame=[0,0,5,0,1,2,3,2,4,5,4,0,7,8,8,8,7,0,8,0,4,5,4,0,1,2,3,4,0,0,6,0][frame]??0
 if(fox&&!evolved&&!shot&&frame>=16)frame=frame>=30?15:frame===27?10:2
 c.save();c.translate(pos.x,pos.y);c.scale(dir*size/100,size/100)
 c.lineCap='round';c.lineJoin='round'
 c.save();c.translate(x,y)
 if(quality&&morph>=0){
  burst(c,0,-45,95,fox&&o.reverse?1-morph:morph,fox?'#ffb623':color)
  c.save();c.scale(100,100)
  if(n==='Frieza')friezaAwaken(c,row,morph,Math.sin(morph*Math.PI))
  if(n==='Ichigo')awaken(c,row,morph,Math.sin(morph*Math.PI))
  c.restore()
 }
 if(n==='Broly'&&quality){
  const anger=1-hp/100
  c.save();c.globalAlpha=.32+anger*.55
  for(let i=0;i<quality*(5+row*2+anger*10);i++){
   const h=(i*.618+t*(.0008+anger*.0007))%1
   const x=(i%2?-1:1)*(33+sin(i+t*.009)*9)
   line(c,i%3?'#72ef26':'#d4ff51',2+anger*2,x,-96*h,x+4,-96*h-7-anger*10,x-1,-96*h-12-anger*11)
  }
  c.restore()
 }
 if(quality&&saiyan&&row>=0){
  const ink=['#ffca14','#ffae21','#ff2935',n==='Vegeta'?'#b330ff':'#c1ebff','#ff4724','#0acfff'][row]
  const strength=row===3&&n==='Vegeta'?(100-hp)*.007:0
  c.save();c.globalAlpha=.32+strength
  c.shadowColor=ink;c.shadowBlur=quality*6
  if(row===1&&frame===0){
   for(let j=0;j<5;j++)line(c,ink,2,-13,-72,-29-j*2,-55,-35+sin(t*.01+j)*5,-35-j*2)
  }
  for(let j=0;j<quality*9;j++){
   const k=(j*.61+t*.0009)%1
   const xx=sin(j*5)*43+sin(k*13)*3
   line(c,ink,row===4?5:2,xx,-k*92,xx+cos(k*17)*6,-k*92-(row===4?16:4))
  }
  c.restore()
 }

 if(evolved&&quality){
  for(let i=0;i<quality*5;i++){
   const k=(i*.618+t*.00085)%1,X=cos(i*4)*45-k*15,Y=-k*96
   if(fox){c.fillStyle=i%2?'#ff9225':'#ffe887';c.fillRect(X,Y,2,4)}
   else line(c,'#5ceaff',1.4,X,Y,X+sin(k*30)*6,Y-6,X-3,Y-13)
  }
 }
 if(fox&&frame===15){c.font='bold 12px sans-serif';c.fillStyle='#564aca';c.fillText('z Z',18,-46+sin(t*.003)*4)}
 if(!shot&&morph<0&&quality&&frame>=4&&frame<=9){
  const distance=o.distance??t*.002
  if(n==='Broly'||n==='Buu')wake(c,n,row,distance,frame===9)
  if(fox&&!evolved&&art[12])strip(c,art[12],distance*15%36,-112,-50,128)
 }
 // All Frieza forms and both early Cell sheets already include the tail.
 if(n==='Cell'&&kind==='tail'&&shot&&fire&&after<.65||saiyan&&row===2){
  const tail=n==='Cell'?'#578e28':'#9e2623'
  const k=shot&&kind==='tail'?u*power:0
  for(const [w,ink] of [[9,'#281f3a'],[6,tail]] as const){
   c.strokeStyle=ink;c.lineWidth=w;c.beginPath();c.moveTo(-11,-32)
   c.bezierCurveTo(-53,2,-65,-38+18*sin(t*.006),-43+14*sin(t*.004)+k*(dx+43),-48+k*(dy+48));c.stroke()
  }
 }
 if(shot&&(n==='Buu'||n==='Broly')&&combatMove(skill.name)){
  c.restore()
  const state=combat(c,art[row],art[20+row],skill,age,dx,dy,t,!!shot.clash)
  if(quality&&!shot.clash)impact(c,n==='Broly',row,dx,dy,(age-contact)/460,color)
  if(!shot.clash&&fire)burst(c,dx,dy,slot===2?87:47,(age-contact)/550,color)
  c.restore()
  return {frame:state.frame,x:pos.x+dir*state.x*size/100,y:pos.y+state.y*size/100}
 }
 if(quality&&(rush&&advance>0||n==='Goku'&&row===3&&frame===35)){
  c.save();c.globalAlpha=.28
  for(let i=1;i<=quality;i++){c.translate(n==='Goku'&&row===3?-28:-21,0)
   c.globalAlpha=.32/i
   if(n==='Goku'&&row===3)line(c,'#bafaff',2,-36,-30-i*9,22,-36-i*9)
   draw(c,art,n,row,frame,t)}
  c.restore()
 }
 if(fox&&morph>=0&&o.reverse!==undefined&&art[11]){
  spiritSprite(c,art[11],awakening(morph,o.reverse),o.reverse?1-morph:morph,quality)
 }else if(evolved&&art[11]&&morph<0&&!shot&&o.travel!==undefined){
  spiritSprite(c,art[11],o.travel)
 }else if(n==='Goku'&&row===-1&&frame===33&&o.rest&&!shot&&morph<0){
  meal(c,art[19],pause-180)
 }else draw(c,art,n,row,frame,t)
 if(n==='Cell'&&(morph>=0||frame===30)){
  for(let j=0;j<24;j++){
   const d=(j*.61+t*.001)%1
   c.fillStyle=j%2?'#a7ff12':'#478a21';c.fillRect(cos(j*5)*d*54,-43+d*sin(j*5)*67,4,4)
  }
 }
 if(quality&&n==='Rose'){
  for(let j=0;j<quality*3;j++){
   const k=(j*.37+t*.0004)%1;c.fillStyle='#ff76bd'
   c.beginPath();c.ellipse(-24-26*k,-k*99+sin(k*9+j)*8,3,1.6,t*.003+j,0,tau);c.fill()
  }
 }
 if(n==='Ichigo'&&row===3&&shot){
  c.save();c.globalAlpha=.46*power
  for(let i=0;i<9;i++)line(c,'#190e25',5,-8,-46,-51,-30+sin(i+t*.007)*24,-75,-i*8)
  c.restore()
 }
 if(n==='Ichigo'&&row===5){
  for(let j=0;j<25;j++)loop(c,cos(j*.25)*37,-46+sin(j*.25+t*.004)*16,3,'#c01135',1.8,j%2?.45:1)
 }
 if(kind==='rift'&&shot){
  c.save();c.translate(21,-43);c.rotate(-.9+1.3*u);stamp(c,fx,1,53,0,108,106);c.restore()
 }
 if(!armor&&shot&&kind==='sword')ray(c,22,-45,36+u*77,-88+u*50,color,7)
 c.restore()
 if(shot){
  if(rush){ax=33;ay=-44}
  if(armor){
   ax=kind==='rings'?35:kind==='bow'?42:40
   ay=evolved?-52:kind==='bow'?-51:kind==='rings'?-55:-44
  }
  if(fox){ax=evolved?37:slot===2?52:37;ay=evolved?-49:-34}
  const a=x+ax,b=y+ay
  // Match Final Flash for both charge and release across all slots.
  const kamehameha=skill.name.includes('Kamehameha')
  if(kamehameha)r=holdRadius
  if(skill.blade?.pattern==='void'){
   if(fire)blackMoon(c,dx,dy,u,after,t,quality,!!shot.clash)
   else gatherMoon(c,charge,t,quality)
  }else if(fox&&!evolved&&slot===2&&!fire&&art[14]){
   strip(c,art[14],charge*18,a-40,b-64,256)
  }else if(fox&&!evolved&&!fire&&slot!==2){
   loop(c,a,b,4+charge*9,color,2,.7)
  }else if(n==='Cell'&&row===1&&slot===2){
   const phase=fire?u:charge
   c.save();c.globalAlpha*=1-unit(after*2)
   for(let j=0;j<4;j++){
    const radius=fire?32+u*(65+j*16):9+charge*(18+j*4)
    loop(c,0,-45,radius,j%2?'#ffec66':color,2,1)
   }
   if(fire){
    burst(c,0,-45,155,phase,color)
    if(!shot.clash)burst(c,dx,dy,87,(age-contact)/550,color)
   }
   c.restore()
  }else if(armor&&kind==='rings'){
   const progress=fire?u:0
   const scale=fire?1-unit(after*2):.22+.78*charge
   magatama(c,a+(dx-a)*progress,b+(dy-b)*progress,t,color,scale)
   if(fire&&!shot.clash)burst(c,dx,dy,47,(age-contact)/550,color)
  }else if(armor&&kind==='bow'&&!fire){
   c.save();c.globalAlpha=charge*.8
   c.shadowColor=color;c.shadowBlur=quality*5
   loop(c,a,b,3+charge*7,color,1.8)
   loop(c,a,b,3+charge*4,'#fff',1.2)
   c.restore()
  }else if(kind==='twin'){
   const spread=33*(1-u)+sin(u*Math.PI)*26
   c.save();c.globalAlpha*=1-unit(after*2)
   for(const side of [-1,1]){
    const X=dx*u+side*spread*cos(u*Math.PI),Y=-78+(dy+78)*u+side*spread*sin(u*Math.PI)
    c.save();c.translate(X,Y);c.rotate(side*t*.012)
    const radius=8+charge*12
    for(let i=0;i<4;i++){
     c.rotate(Math.PI/2)
     line(c,side>0?'#d5c3ff':'#fff7ba',3,0,0,radius,-radius*.5,radius*1.35,0)
    }
    projectile(c,{name:'Asura',shape:'ki',color:side>0?'#6723aa':'#ffbf19'},0,0,radius*.72,t,0)
    c.restore()
   }
   c.restore()
   if(!shot.clash)burst(c,dx,dy,98,(age-contact)/550,color)
  }else if(!fire){
   if(skill.name==='Genkidama'&&quality){
    for(let i=0;i<quality*9;i++){
     const q=(t*.0016+i*.618)%1,theta=i*2.4
     const d=35*charge+58*(1-q)
     ray(c,a+cos(theta)*d,b+sin(theta)*d*.72,a+cos(theta)*(d+7),b+sin(theta)*(d+7)*.72,color,2)
    }
   }
   if(n==='Vegeta'&&skill.name.includes('Final Flash')){
    for(const side of [-1,1]){
     const d=30*(1-charge)
     ray(c,a-12,b+side*d,a,b,color,2+charge*3)
     loop(c,a-12,b+side*d,3+charge*6,'#fff9bf',2)
    }
   }
   if(n==='Vegeta'&&skill.name.includes('Big Bang Attack'))loop(c,a,b,r*charge+4,'#72eaff',2+charge,.84)
   if(armor&&kind==='bow'){
    const draw=charge*22
    line(c,'#e5faff',1.4,a,b-29,a-draw,b,a,b+29)
    ray(c,a-draw,b,a+11,b,color,3)
   }
   if(skill.name==='God Bind'){
    for(const side of [-1,1])loop(c,a,b+side*charge*9,5+charge*16,'#ffb242',2,.32)
   }else if((!rush||kamehameha)&&kind!=='tail'&&kind!=='dragon'&&kind!=='rift'&&kind!=='sword')projectile(c,skill,a,b,Math.max(1,r*charge),t,0)
  }else{
   effects(c,o,skill,dx,dy,a,b,r,u,after)
   if(!shot.clash)burst(c,dx,dy,slot===2?87:47,(age-contact)/550,color)
  }
 }
 c.restore()
 return {frame,x:pos.x+dir*x*size/100,y:pos.y+y*size/100}
}

function effects(c:C,o:Params,m:Skill,dx:number,dy:number,a:number,b:number,r:number,u:number,after:number){
 const {fighter,art,time:t,row,quality}=o,{color,kind,blade,shape,name}=m
 const n=fighter.sheet
 const x=a+(dx-a)*u,y=b+(dy-b)*u,angle=Math.atan2(dy-b,dx-a)
 const count=quality===2?120:quality===1?40:10
 c.save();c.globalAlpha=1-unit((after-.22)*2.2)
 if(quality){c.shadowBlur=quality*3;c.shadowColor=color}
 if(n==='Kurama'&&row===0&&kind==='claw'&&art[13]){
  c.translate(x,y);c.rotate(angle-.48)
  for(let i=-1;i<=1;i++)strip(c,art[13],u*23+after*25,-91,-44+i*9,128)
 }else if(n==='Kurama'&&row===0&&kind==='roar'){
  shockwave(c,a,b,angle,Math.hypot(dx-a,dy-b),u)
 }else if(n==='Kurama'&&row===0&&kind==='nova'){
  core(c,x,y,24+u*5,t)
 }else if(blade){
  if(blade.pattern==='cut')for(let j=0;j<3;j++){
   c.save();c.globalAlpha*=.28;c.translate(x-j*26,y+42);draw(c,art,n,row,13+j%2,t);c.restore()
  }
  for(let j=0;j<blade.count;j++){
   const q=unit(u-j*.045+after)
   const X=a+(dx-a)*q,Y=b+(dy-b)*q+sin(q*Math.PI)*(j-(blade.count-1)/2)*30
   bladeTrail(c,m,X,Y,angle,r,Math.hypot(X-a,Y-b),t)
   projectile(c,m,X,Y,r,t,angle+j*.65)
  }
  if(blade.pattern==='chain')for(let j=0;j<18;j++){
   const k=j/18;loop(c,a+(x-a)*k,b+(y-b)*k+9*sin(t*.007+j*.5),8,color,2,j%2?.42:1)
  }
 }else if(kind==='dragon'){
  c.translate(x,y);c.rotate(angle)
  stamp(c,art[10],0,-78,75+sin(t*.02)*6,180,170)
 }else if(kind==='rift'||kind==='split'){
  const cell=n==='Cell'
  if(!cell){
   c.fillStyle='#1d072b';c.beginPath();c.ellipse(57,-64,14,72,.2,0,tau);c.fill()
   c.strokeStyle=color;c.lineWidth=4;c.stroke()
  }
  for(let j=-1;j<=1;j++){
   c.save();c.translate(55+(dx-75)*u,dy+32+sin(Math.PI*u)*(j*55-56))
   if(cell)c.filter='hue-rotate(125deg)'
   else c.globalAlpha*=.78
   c.scale(.68,.68);draw(c,art,n,row,u>.77?13:10,t);c.restore()
  }
 }else if(kind==='bow'){
  // Keep the trail attached to the arrow instead of drawing a second weapon.
  const trail=Math.min(44,Math.hypot(x-a,y-b))
  if(trail>0)ray(c,x-trail*cos(angle),y-trail*sin(angle),x,y,color,3)
  projectile(c,m,x,y,26,t,angle)
 }else if(kind==='sword'||kind==='claw'){
  for(let j=0;j<(kind==='claw'?3:2);j++)
   projectile(c,m,x,y+(j-1)*10,24,t,angle+(j-1)*.58)
 }else if(kind==='rings'){
  for(let i=0;i<3;i++){
   const an=i*tau/3+t*.008
   loop(c,x+cos(an)*21,y+sin(an)*21,8,color,6)
   line(c,color,5,x+cos(an)*29,y+sin(an)*29,x+cos(an+.67)*29,y+sin(an+.67)*29)
  }
 }else if(kind==='roar'||kind==='pulse'){
  for(let i=0;i<4;i++){
   const q=unit(u-i*.14)
   loop(c,a+(dx-a)*q,b+(dy-b)*q,12+q*39,color,4,.89)
  }
  if(n==='Cell')burst(c,0,-52,145,u,color)
  else ray(c,a,b,x,y,color,12)
 }else if(name==='God Shot'){
  ray(c,x-38*u*cos(angle),y-38*u*sin(angle),x,y,'#ff6c18',9)
  projectile(c,m,x,y,10,t,angle)
 }else if(kind==='bind'||kind==='lasso'||kind==='drain'){
  for(let j=0;j<3;j++){
   const d=sin(t*.008+j*2.094)
   line(c,color,4,a,b,(x+a)/2,(b+y)/2+d*39,x,y)
   loop(c,x,y+16*d,31,color,3,.28)
  }
  if(kind==='drain')for(let j=0;j<8;j++){
   const k=(j/8+t*.002)%1;projectile(c,m,x+(a-x)*k,y+(b-y)*k,6,t,0)
  }
 }else if(kind==='volley'||shape==='barrage'||name==='Stardust Fall'||name==='Lightning Volley'){
  for(let j=0;j<8;j++){
   const q=unit(u-j*.06+after*1.5),fall=name==='Stardust Fall'
   const X=fall?dx+(j-4)*18+42*(1-q):a+(dx-a)*q,Y=fall?dy-Math.min(235,Math.max(0,o.shot!.target.y*100/o.size-54))*(1-q):b+(dy-b)*q+sin(q*Math.PI)*(j-4)*12
   if(fall){
    if(!q)continue
    ray(c,X+12,Y-41,X,Y,j%2?'#ffc744':color,5)
    if(q===1)loop(c,X,Y,7+after*24,'#fff6bd',2,.38)
   }
   projectile(c,m,X,Y,8,t,angle)
  }
 }else if(kind==='beam'||kind==='fuse'||shape==='death'||shape==='beam'||kind==='flash'){
  const w=shape==='death'||name==='Death Beam'?4:r*.85
  // Gogeta's slot-zero trail draws at 1.5 times the supplied width.
  if(m.gogeta)gogetaTrail(c,m,a,b,x,y,w/1.5,t)
  else ray(c,a,b,x,y,color,w)
  if(kind==='fuse')for(let i=0;i<20;i++){
   const k=i/20
   line(c,'#ffc718',3,a+(x-a)*k,b+(y-b)*k+sin(t*.016+i)*12,a+(x-a)*(k+.05),b+(y-b)*(k+.05)+sin(t*.016+i+1)*12)
  }
  if(name.includes('100x'))for(let i=0;i<6;i++)loop(c,a+(x-a)*i/6,b+(y-b)*i/6,24,color,3)
  projectile(c,m,x,y,w*.71,t,angle)
 }else if(kind==='meteor'||kind==='rush'||shape==='breaker'||name==='Meteor Explosion'){
  for(let i=0;i<4;i++)line(c,color,2,a-73,b+i*9,a-12,b+i*6)
  if(name==='Meteor Explosion'&&u>.7){
   const spread=unit((u-.7)*.8+after*1.6)
   for(let j=0;j<8;j++){
    const theta=j*tau/8+.2
    ray(c,dx+cos(theta)*23,dy+sin(theta)*23,dx+cos(theta)*(23+56*spread),dy+sin(theta)*(23+56*spread),j%2?'#ff9345':color,4)
   }
   loop(c,dx,dy,20+spread*72,'#fff7bf',3,.38)
  }
  if(!o.shot?.clash&&u>.8)burst(c,dx,dy,64,(u-.8)*2+after,color)
 }else if(kind!=='tail'){
  const k=shape==='saucer'?1-unit(after*2):1
  projectile(c,m,a+(x-a)*k,b+(y-b)*k,r,t,angle)
 }
 if(name==='Super Big Bang Attack')for(let i=0;i<3;i++)loop(c,x,y,r*(1.1+(t/300+i/3)%1),'#ffda56',2)
 if(name==='Soul Punisher'){
  for(let i=0;i<count;i++){
   const a=i*2.4,d=26+after*155*(1+i%4*.26)
   c.fillStyle='hsl('+(i*49+t*.4)+' 94% 60%)';c.fillRect(x+cos(a)*d,y+sin(a)*d,4,4)
  }
 }
 if(u===1&&m.gogeta)gogetaImpact(c,m,x,y,27,after)
 c.restore()
}
export async function preview(c:C,fighter:Fighter,row:number,mode:string){
 if(fighter.sheet==='Yyy')return (await import('./yyy-art')).yyyPreview(c,row,mode)
 if(fighter.sheet==='Zzz')return (await import('./shadow-art')).shadowPreview(c,row,mode)
 const art:HTMLImageElement[]=[]
 await loadForm(fighter,row,art)
 if(mode==='Biến hình'&&row!==base(fighter))await loadForm(fighter,base(fighter),art)
 return (time:number)=>{
  if(fighter.team==='friends'&&mode==='Đổi đồ'){
   const cat=fighter.sheet==='Doraemon',age=time%(swapTime+900)
   c.clearRect(0,0,640,360);c.save();c.translate(cat?320:224,320);c.scale(1.86*petScale,1.86*petScale)
   dress(c,art,cat,(row+4)%5,row,age)
   c.restore();return
  }
  const age=time%2600,slot=Math.floor(time/2600)%skillCount(fighter.sheet,row)
  const running=mode==='Di chuyển',cast=mode==='Kỹ năng'
  if(running&&fighter.team==='friends'){
   const fly=time%4000<2600
   const phase=fly?time%4000/2600:(time%4000-2600)/1400
   const point=travel(fly?105:535,fly?535:105,phase,fly?122:0)
   c.clearRect(0,0,640,360)
   paintFriend(c,{fighter,art,row,pos:{x:point.x,y:315-point.lift},dir:fly?1:-1,
    size:148*petScale,quality:2,time,frame:fly?10:4})
   return
  }
  const byakuya=fighter.sheet==='Byakuya'
  const previous=byakuya?Math.max(0,row-1):base(fighter)
  const isKid=fighter.sheet==='Kid'
  const reverse=(isKid||fighter.sheet==='Conan'||(fighter.sheet==='Kurama'||fighter.team==='founders')&&row===1)&&mode==='Biến hình'&&Math.floor(time/2600)%2===1
  const aptx=fighter.sheet==='Conan'&&row===2&&mode==='Biến hình'
  const duration=byakuya?byakuyaMorph(previous,row):isKid?kidMorph:aptx?aptxDuration:1000
  const morph=mode==='Biến hình'&&age<duration?age/duration:-1
  const castDuration=isKid?kidEnd(row,slot):fighter.sheet==='Conan'?conanEnd(row,slot):end
  const form=(morph>=0&&morph<.5)!==reverse?(aptx?1:previous):row
  const pos={x:running?147+350*(1-Math.abs(age/1300-1)):cast?128:320,y:311}
  const motion=running&&row===1&&(fighter.sheet==='Kurama'||fighter.sheet==='Susanoo')
   ?travelFrame(fighter.sheet==='Kurama',age%1300/360,(1300-age%1300)/360):undefined
  if(motion)pos.y-=motion.lift*59
  c.clearRect(0,0,640,360)
  const size=petScale*(isKid?(cast?107:row?126:148):fighter.team==='kaiju'?(cast?116:138):(cast?107:fighter.sheet==='Susanoo'?121:148)*fighterSize(fighter))
  const travelPhase=age%1300/1300
  if(running&&fighter.sheet==='Conan'){
   const progress=(1-Math.cos(Math.PI*travelPhase))/2
   pos.x=age<1300?147+350*progress:497-350*progress
  }
  paintFighter(c,{fighter,art,row:form,pos,dir:running&&age>1300?-1:1,size,from:reverse?row:aptx?1:byakuya?previous:0,to:reverse?(aptx?1:0):row,
   quality:2,time,distance:fighter.sheet==='Conan'?Math.abs(pos.x-(age<1300?147:497))/size:age/1300*350/148,remaining:Math.abs(pos.x-(age<1300?497:147))/size,travel:motion?.index,reverse:row===1?reverse:undefined,frame:running?4+Math.floor(time/96)%4:0,morph,shot:cast&&age<castDuration?{age,slot,target:{x:493,y:221}}:undefined})
  if(cast){
   c.font='bold 21px sans-serif';c.textAlign='center';c.fillStyle='#1b2354'
   c.fillText(moveFor(fighter,row,slot).name,320,347)
  }
 }
}
