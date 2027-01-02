const sin=t=>Math.sin(2*Math.PI*t),cos=t=>Math.cos(2*Math.PI*t)
const clamp=t=>Math.min(1,Math.max(0,t)),smooth=t=>.5-.5*cos(clamp(t)*.5)
function keys(t,k){
 const i=k.findIndex(r=>r[0]>t),a=k[i-1],b=k[i],u=smooth((t-a[0])/(b[0]-a[0]))
 return a.slice(1).map((x,j)=>x+(b[j+1]-x)*u)
}
const hand=p('M-25 8Q-23 -4 -17 -10L-20 -29Q-18 -37 -12 -31L-5 -15L-7 -42Q-3 -49 1 -42L5 -17L7 -46Q12 -52 15 -45L14 -17L18 -36Q23 -41 24 -33L23 4Q20 18 3 21L-15 18Z',red,5)+p('M-20 6Q-1 12 20 -12L20 5Q15 19 -9 16Z',wine)+l('M-16 -7L-4 0L6 -12L15 -6L20 -13M-4 0L-9 14M-4 0L15 7',silk,2)+p('M-17 -5L-9 -3L-15 1Z',light)
function limb(root,d,side){
 const [x,y,X,Y,type]=d
 if(!type)return arm(root,[x,y],[X,Y],side,0)
 return link(root,[x,y],20,17)+at(...root,shoulder,side*12,side*.88,.9)+link([x,y],[X-8,Y+5],18,15,true)+at(X,Y,hand)
}
const line=d=>l(d,'#43637b',8)+l(d,'#fff',4)
function body(x,y,a,L,R,A,B,tilt,wall=false){
 const r=a*Math.PI/180,o=(u,v)=>[x+u*Math.cos(r)-v*Math.sin(r),y+u*Math.sin(r)+v*Math.cos(r)]
 const boot=(d,s)=>leg(o(s*(wall?16:25),0),d.slice(0,2),d.slice(2,4),d[4],s,d[5]??1)
 const near=limb(o(wall?-31:-49,-66),A,1),far=limb(o(46,-71),B,-1)
 return far+at(x,y,p('M-52 -3Q-44 35 0 37Q46 37 51 -5Z',dark,6),a,.81,.85)+boot(R,1)+boot(L,-1)+at(x,y,torso,a,.81,.94)+at(...o(8,-165),head,tilt,.704,.718)+near
}
function run(t){
 const y=309+12*sin(2*t+.09)
 function stride(u){
 const d=keys(u,[[0,261,371,286,406,-16],[.16,246,377,219,406,0],[.32,206,373,152,403,23],[.5,180,362,115,339,112],[.64,220,355,155,319,109],[.82,284,323,256,381,22],[1,261,371,286,406,-16]])
 if(u<.32)d[2]=286-419*u
 return d
 }
 const swing=u=>keys(u,[[0,158,293,110,255],[.23,172,303,194,348],[.5,263,292,337,242],[.75,208,309,228,350],[1,158,293,110,264]])
 const v=(t+.5)%1
 return '<ellipse cx="228" cy="434" rx="'+(125+12*sin(2*t))+'" ry="9" fill="#b0d0c7"/>'+body(212,y,15+2*sin(2*t),stride(t),stride(v),swing(t),swing(v),9+2*sin(2*t))
}
function climb(t){
 const v=(t+.5)%1
 const reach=u=>{let h=u<.5?u*2:2*u-2*smooth(2*u-1),lift=u<.5?0:sin(u-.5)**2
 return [310-26*lift,214+64*h,364-42*lift,135+108*h,1]}
 const step=u=>{let h=u<.5?u*2:2*u-2*smooth(2*u-1),lift=u<.5?0:sin(u-.5)**2
 return [314-43*lift,227+88*h-40*lift,364-38*lift,299+108*h,-90+21*lift]}
 return body(237+7*cos(2*t),302+6*sin(2*t),6,step(v),step(t),reach(t),reach(v),-10,true)
}
function cling(t){
 const [x,y,r,g]=keys(t,[[0,180,333,4,0],[.18,240,284,0,1],[.26,269,307,-1,1],[.44,246,322,-17,1],[.6,249,316,-14,1],[.8,246,321,-16,1],[.88,265,310,-6,1],[1,180,333,4,0]])
 const X=273+91*g
 return body(x,y,r,[x-61,y+13,x-94,y+74,12,-1],[X-53,253+34*(1-g),X,366,-90],[x-88,y-40,x-128,y-77],[X-61,205+32*(1-g),X,148+68*(1-g),1],r*.65,true)
}
function hang(t){
 const [y,rot]=keys(t,[[0,135,0],[.09,136,0],[.37,187,-5],[.47,158,3],[.57,174,1],[.68,168,-2],[.78,171,0],[1,135,0]])
 const x=230-(y-22)*Math.tan(rot*Math.PI/180),dy=6*sin(2*t)
 const d='M230 22L'+x+' '+y
 return at(x,y,body(0,0,0,[-110,31,-22,83+dy,-89,1],[110,31,22,83+dy,89,-1],[-87,-29,-19,-1],[87,-29,19,-1],2*sin(t))+line('M0 0V'+((y-16)/.91)),180+rot,.91)
}
function frame(i,t){
 let bg=p('M0 0H460V460H0Z','#e6f4ef')
 if(i===0){bg+=p('M0 433H460V460H0Z','#d1e8df');for(let j=0;j<7;j++)bg+=l('M'+(j*105-105-(4*t%1)*105)+' 446h45','#a0c9c0',4)}
 if(i===1||i===2){bg+=p('M390 0H460V460H390Z','#c4ded9')+l('M390 0V460','#78aaa6',5)
 for(let j=-1;j<6;j++)bg+=l('M394 '+(108*j+(i===1?t*216%108:0))+'H460','#f7fffc',5)}
 return svg(460,460,bg+[run,climb,cling,hang][i](t)+(i===3?p('M0 0H460V24H0Z','#6fa49b')+p('M208 20H252L242 29H218Z','#315958'):''))
}
function chain(t){
 const u=smooth((t-.32)/.23),v=smooth((t-.55)/.19)
 const phase=Math.min(1,t/.32)
 const x=244-132*u,y=420-108*phase-126*u+121*v+10*sin(5*t)*v
 let hero
 if(t<.32)hero=at(0,y-302,climb(phase))
 else{
 const mix=(a,b)=>a.map((n,i)=>n+(b[i]-n)*u)
 const L=mix([314,315,364,407,-90], [134,333,222,385,-89])
 const R=mix([314,227,364,299,-90],[354,333,266,385,89])
 const A=mix([310,214,364,135],[157,273,225,301])
 const B=mix([310,278,364,243],[331,273,263,301])
 if(u<.14){A.push(1);B.push(1)}
 hero=at(x,y,at(-244,-302,body(244,302,6*(1-u),L,R,A,B,-10*(1-u),u<.5)),-180*u)
 }
 const theta=-Math.PI*u,dx=120*(1-u),dy=-167+166*u
 const thread=t>.315?line('M112 22L'+(x+dx*Math.cos(theta)-dy*Math.sin(theta))+' '+(y+dx*Math.sin(theta)+dy*Math.cos(theta))):''
 return svg(680,640,p('M0 0H680V640H0Z','#e6f4ef')+at(200,0,p('M390 0H480V640H390Z','#c4ded9')+l('M390 0V640','#78aaa6',5)+(u<.8?thread+hero:hero+thread))+p('M0 0H680V24H0Z','#6fa49b'))
}
