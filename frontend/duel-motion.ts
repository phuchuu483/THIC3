// One clock drives both actors. Times are relative to the start of the first wind-up.
const strikes=[
 {duration:380,contact:172,kick:false},
 {duration:410,contact:182,kick:true},
 {duration:350,contact:154,kick:false},
 {duration:425,contact:192,kick:false},
 {duration:465,contact:218,kick:true},
 {duration:550,contact:240,kick:true}
]
export const approachTime=270
const duration=strikes.reduce((sum,s)=>sum+s.duration,0)
export const comboEnd=duration+approachTime
const smooth=(t:number)=>{const v=Math.max(0,Math.min(1,t));return v*v*(3-2*v)}
export function exchange(age:number,leader:number){
 let elapsed=age,index=0
 while(index<strikes.length-1&&elapsed>=strikes[index].duration)elapsed-=strikes[index++].duration
 const strike=strikes[index],since=elapsed-strike.contact
 const active=age>=0&&age<duration
 const contact=active&&since>=0
 const close=smooth(1+age/approachTime)*(1-smooth((age-duration)/approachTime))
 const recoil=smooth(since/82)*(1-smooth((since-90)/(strike.duration-strike.contact-90)))
 const thrust=smooth(1+since/122)*(1-smooth((since-64)/(strike.duration-strike.contact-64)))
 return {index,attacker:(leader+index)%2,active,contact,since,close,recoil,thrust,kick:strike.kick,
  flash:contact&&since<145?since/145:-1}
}
type Actor={sheet:string;row:number;dir:number;x:number;y:number}
export const evades=(p:Actor)=>p.sheet==='Goku'&&p.row===3
export function meleePose(p:Actor,size:number,center:number,attacking:boolean,ninja:boolean,beat:ReturnType<typeof exchange>){
 const {close,active,since,thrust,kick,index,recoil}=beat
 const dodge=!attacking&&evades(p)
 const giant=['Godzilla','Ghidorah','SpaceGodzilla','Destoroyah'].includes(p.sheet)
 const reach=giant ? .47:ninja?(kick ? .39:.35):p.sheet==='Susanoo' ? .43:p.sheet==='Kurama' ? .41:kick ? .425:.39
 const guard=giant ? .37:p.sheet==='Susanoo'||p.sheet==='Kurama' ? .26:.19
 const back=dodge ? .34*thrust:(index===5 ? .26:.13)*recoil
 const shift=attacking?(.42-reach+.165)*thrust:((.42-guard-.165)*thrust-back)
 const x=p.x+(center-p.dir*(giant ? .5:.42)*size-p.x)*close+p.dir*size*shift
 const y=p.y-size*(attacking?(index===4 ? .085:0)*thrust:dodge ? .18*thrust:(index===5 ? .13:.045)*recoil)
 const guardPose=1
 let frame=guardPose
 if(!active)frame=close>.92?guardPose:4+Math.floor(close*4)%4
 else if(attacking){
  if(since< -72)frame=ninja?2:1
  else if(since<90)frame=kick?14:13
  else if(recoil>.2)frame=ninja?5:0
 }else if(dodge&&thrust>.15)frame=35+index%2
 else if(since>=0&&since<156)frame=ninja?17:28
 return {x,y,frame,hitX:x+p.dir*reach*size,hitY:y-size*(kick ? .43:.52)}
}
