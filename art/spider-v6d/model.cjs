const fs=require('fs'),sharp=require('sharp')
process.chdir(__dirname)
const old=fs.readFileSync('../spider-guard/guard-v5c.svg','utf8')
const defs=old.match(/<defs>.*?<\/defs>/s)[0]
const mask=old.slice(old.indexOf('<g stroke="none" clip-path="url(#mask)">'),old.lastIndexOf('</g></g></svg>'))
const spider=old.match(/<g transform="translate\(234 269\).*?<\/g>/s)[0]
const ink='#0c0e20',blue='url(#b)',red='url(#r)',dark='#102457',wine='#86102c',ice='#7bb3ff',light='#ff927d',silk='#76132a'
const p=(d,c='none',w=0,s=ink)=>'<path d="'+d+'" fill="'+c+'" stroke="'+s+'" stroke-width="'+w+'"/>'
const l=(d,s=ink,w=2)=>p(d,'none',w,s)
const at=(x,y,s,a=0,k=1,h=k)=>'<g transform="translate('+x+' '+y+') rotate('+a+') scale('+k+' '+h+')">'+s+'</g>'
const svg=(w,h,s)=>'<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="'+w+'" height="'+h+'" stroke-linejoin="round" stroke-linecap="round">'+defs+s+'</svg>'
const head=at(-230,-133,mask)
const torso=p('M-53 -97Q-31 -115 22 -109L59 -99Q85 -89 74 -57L57 -25L58 7Q17 28 -54 11L-59 -25L-82 -63Q-90 -88 -53 -97Z',blue,7)+
p('M-72 -85Q-28 -114 48 -101Q82 -91 75 -68L54 -51L40 -9L12 0L-14 -11L-38 -51L-67 -57Z',red,3)+
p('M-77 -78Q-34 -61 8 -70Q47 -68 72 -80L57 -103L-52 -105Z',wine)+
p('M-39 -50L-26 -24L-47 -39L-30 -16L-55 -24L-17 -4L-56 -6L-60 -28L-77 -63ZM65 -50L44 -8L58 -14Z',dark)+
p('M-18 -31L14 -19L47 -32L39 -9L17 -1L-9 -9Z',wine)+
p('M-56 -12L13 -5L57 -14L58 5Q11 23 -55 7Z',red,3)+
l('M-44 -84L14 -50L-4 -6M14 -88L14 12M43 -85L14 -50L36 -8M69 -76L14 -50L54 -35M-39 -10L-39 9M-16 -7L-16 11M38 -9L38 8M-25 -34L14 -26L46 -33',silk,1.7)+
p('M-60 -49L-40 -39L-57 -43ZM-46 -9L5 -2L-34 -3Z',ice)+
at(13,-50,at(-234,-269,spider),-6,.86,.9)
const shoulder=p('M-30 12Q-36 -22 -6 -29Q19 -34 30 -11L21 6L-5 4L-24 17Z',red,5)+p('M-26 -3Q-19 -27 6 -23L-10 -18Z',light)+l('M-20 -18L-9 -10L0 -27M-10 -10L-4 2M-10 -10L12 -12L20 -4',silk,1.7)
function link(a,b,r,t,gauntlet=false){
 const dx=b[0]-a[0],dy=b[1]-a[1],d=Math.hypot(dx,dy)
 const shape='M0 -'+r+'Q'+d*.6+' -'+(r+3)+' '+d+' -'+t+'A'+t+' '+t+' 0 0 1 '+d+' '+t+'Q'+d*.42+' '+(r+2)+' 0 '+r+'A'+r+' '+r+' 0 0 1 0 -'+r+'Z'
 let s=p(shape,gauntlet?red:blue,6)+p('M-12 4Q'+d*.4+' '+r*.51+' '+d+' 0L'+d+' '+(t-1)+'L0 '+(r-1)+'Z',gauntlet?wine:dark)+p('M-9 -9Q0 -'+r+' '+(d*.75)+' -'+(t*.63)+'L4 -'+(r*.52)+'Z',gauntlet?light:ice)
 if(gauntlet)s+=l('M0 -6H'+d+'M0 7H'+d+'M8 -17Q16 0 8 17M22 -17Q30 0 22 17',silk,1.6)+at(d-17,0,p('M-6 -19L6 -18L6 18L-6 19Q1 0 -6 -19Z','#f8ffff',2))
 return at(...a,s,Math.atan2(dy,dx)*180/Math.PI)
}
function leg(hip,knee,ankle,angle,flip,footSide=flip){
 const vector=(a,b)=>Math.atan2(b[1]-a[1],b[0]-a[0])
 const thigh=vector(hip,knee),shin=vector(knee,ankle)
 const bend=Math.atan2(Math.sin(shin-thigh),Math.cos(shin-thigh))
 const offset=(origin,r,normal,t)=>[origin[0]+r*Math.cos(t)-normal*Math.sin(t),origin[1]+r*Math.sin(t)+normal*Math.cos(t)]
 const h=(r,n)=>offset(hip,r,n,thigh)
 const k=(r,n)=>offset(knee,r,n,thigh+bend/2)
 const low=(r,n)=>offset(knee,r,n,shin)
 const a=(r,n)=>offset(ankle,r,n,shin)
 const q=(r,n)=>offset(knee,r,n,thigh)
 const profile=side=>{
  const inside=side*bend>0
  const width=inside?16+3*(1-Math.cos(bend)):20
  return [h(0,side*23),h(17,side*26),q(-18,side*20),k(0,side*width),
    low(11,side*21),a(-23,side*19),a(-15,side*17)]
 }
 const [b,c,d,e,f,g,j]=profile(-1),[B,C,D,E,F,G,J]=profile(1)
 // Round both sides through the knee without drawing a seam.
 const mid=(u,v)=>u.map((x,i)=>x*.52+v[i]*.48)
 // The cuff follows the calf. The toes rotate around the ankle.
 const footAngle=angle*Math.PI/180
 const toe=(x,y)=>offset(ankle,x*footSide,y,footAngle)
 const cuff=(r,n)=>a(r,-footSide*n)
 const front='C'+cuff(-4,15)+' '+toe(15,2)+' '+toe(24,4)+'Q'+toe(42,7)+' '+toe(42,19)+'L'+toe(39,24)+'L'+toe(-19,24)+'Q'+toe(-20,17)+' '+toe(-19,10)+'Q'+cuff(0,-14)+' '+cuff(-15,-17)
 const reverse='Q'+cuff(0,-14)+' '+toe(-19,10)+'Q'+toe(-23,19)+' '+toe(-19,24)+'L'+toe(39,24)+'L'+toe(42,19)+'Q'+toe(42,7)+' '+toe(24,4)+'C'+toe(15,2)+' '+cuff(-4,15)+' '+cuff(-15,17)
 const seam='Q'+cuff(-9,0)+' '+cuff(-15,17)
 const shoe='M'+cuff(-15,-17)+seam+front+'Z'
 const details=p(shoe,red)+p('M'+cuff(-14,-16)+'L'+toe(-4,6)+'L'+toe(16,6)+'L'+toe(4,11)+'L'+toe(12,18)+'L'+toe(-23,20)+'Z',wine)+
 at(...ankle,p('M-23 16Q5 19 44 16V26H-23Z',ink)+l('M-14 20H25','#56536c',2)+p('M15 6Q27 4 36 13L24 9Z',light),angle,footSide,1)+
 l('M'+cuff(-15,-17)+seam,ink,3)+l('M'+cuff(-13,-6)+'L'+toe(-6,5)+'L'+toe(-11,16)+'M'+cuff(-13,6)+'L'+toe(6,5)+'L'+toe(12,16)+'M'+toe(20,3)+'L'+toe(28,17)+'M'+cuff(-5,-18)+'Q'+toe(-3,9)+' '+toe(18,1),silk,1.6)
 const outline='M'+b+'C'+c+' '+d+' '+mid(e,d)+'Q'+e+' '+mid(e,f)+'C'+f+' '+g+' '+j+(footSide===1?front:reverse)+'C'+G+' '+F+' '+mid(E,F)+'Q'+E+' '+mid(E,D)+'C'+D+' '+C+' '+B+'Q'+h(-38,0)+' '+b+'Z'
 const id=flip===1?'frontLeg':'backLeg'
 const shade='M'+h(-6,21)+'Q'+q(-13,5)+' '+k(0,8)+'Q'+low(20,6)+' '+a(4,-3)+'L'+a(14,32)+'L'+k(0,52)+'L'+h(-8,42)+'Z'
 const gleam='M'+h(2,-18)+'Q'+h(19,-27)+' '+q(-6,-11)+'L'+h(17,-13)+'Z'
 const crease='M'+k(0,-19)+'Q'+low(1,-11)+' '+low(7,-7)
 return '<clipPath id="'+id+'">'+p(outline,'white')+'</clipPath>'+p(outline,blue)+
 '<g clip-path="url(#'+id+')">'+p(shade,dark)+p(gleam,ice)+l(crease,'#142e68',2)+
 p('M'+low(8,-17)+'Q'+low(14,-18)+' '+a(-15,-10)+'L'+low(12,-10)+'Z','#4986e7')+details+'</g>'+
 l(outline,ink,6)
}
// Back of the closed glove, with the thumb tucked along the inner edge.
const fist=p('M-21 19Q-30 10 -31 -6L-30 -18Q-29 -26 -20 -26Q-15 -34 -6 -31Q2 -37 10 -30Q21 -31 25 -21L28 -9Q35 -3 30 7L21 20Q18 27 14 30Q-4 35 -19 28Z',red,6)+
 p('M-28 -10Q-20 7 -9 11Q11 13 24 -9L29 -3L26 8L15 26Q0 33 -17 26Z',wine)+
 p('M-17 21Q1 26 18 16L13 27Q0 31 -16 26Z','#640d28')+
 l('M-20 -26L-17 -16M-6 -31L-5 -19M10 -30L10 -19M27 -10Q20 -7 22 6L17 13',ink,2.6)+
 l('M-29 -9Q-22 -15 -16 -13Q-11 -19 -4 -15Q2 -20 11 -14Q18 -18 25 -11M-25 5Q-14 1 -10 -3Q-2 2 4 -4Q11 0 21 -4M-16 -13L-10 -3L-6 12L-10 27M-4 -15L4 -4L6 12L8 27M11 -14L15 -1L14 12M-20 16L-6 12L6 12L16 8',silk,2)+
 p('M-26 -17Q-25 -24 -20 -23L-19 -19ZM-16 -21Q-14 -28 -8 -27L-8 -23ZM-2 -23Q1 -31 7 -26L6 -23ZM-23 -7L-15 -10L-19 -3Z',light)
function arm(a,e,f,flip,angle,open=false){
 let s=link(a,e,23,19)+at(...a,shoulder,flip*12,flip*.88,.9)+link(e,f,19,16,true)
 const hand=open?at(-234,-194,fs.readFileSync('../spider-v4/classic.svg','utf8').match(/<path d="M227 182.*?(?=<path d="M125 148)/s)[0].replaceAll("#m0","#r")):fist
 const wrist=Math.atan2(f[1]-e[1],f[0]-e[0])*180/Math.PI+90
 return s+at(...f,hand,open?angle:wrist*.83,flip*(open?1.2:.79),open?1.2:.79)
}
const poses=[
 [[207,297,0],[162,345,136,386,0],[286,347,294,386,0],[126,269,168,237,-17],[305,264,334,225,23]],
 [[204,315,8],[150,349,136,386,0],[285,337,313,386,0],[130,290,157,262,-27],[314,280,334,248,21]],
 [[226,305,8],[160,350,136,386,0],[295,344,321,386,0],[148,284,182,257,-22],[327,230,378,208,0]],
 [[225,281,12],[183,343,118,330,115,1],[303,297,344,350,-28],[144,280,105,243,14],[352,245,389,203,18]],
 [[216,294,-10],[164,341,136,386,0],[310,274,380,247,-84],[121,257,146,220,-18],[292,226,326,192,25]]
]
function model(data,open=false){
 const [[x,y,a],L,R,A,B]=data
 const pivot=(dx,dy)=>[x+dx*Math.cos(a*.01745)-dy*Math.sin(a*.01745),y+dx*Math.sin(a*.01745)+dy*Math.cos(a*.01745)]
 return at(x,y,p("M-52 -3Q-44 35 0 37Q46 37 51 -5Z",dark,6),a,.81,.85)+leg(pivot(25,0),R.slice(0,2),R.slice(2,4),R[4],1)+leg(pivot(-25,0),L.slice(0,2),L.slice(2,4),L[4],-1,L[5])+
 arm(pivot(46,-71),B.slice(0,2),B.slice(2,4),open?1:-1,B[4],open)+at(x,y,torso,a,.81,.94)+
 at(...pivot(8,-165),head,a*.59,.704,.718)+arm(pivot(-49,-66),A.slice(0,2),A.slice(2,4),1,A[4])
}
let sheet=''
for(const [i,pose] of poses.entries()){
 const s=model(pose,i===2)
 fs.writeFileSync('pose-'+i+'.svg',svg(460,440,s))
 sheet+=at(10+i*342,15,s.replaceAll('frontLeg','frontLeg'+i).replaceAll('backLeg','backLeg'+i),0,.74)
}
sharp(Buffer.from(svg(1720,345,sheet))).flatten({background:'#e0f0ec'}).resize(1230).png().toFile('poses.png')
sharp(Buffer.from(svg(460,440,model(poses[0]))),{density:240}).png().toFile('spider.png')
async function animate(){
 const kneeUp=[[193,308,-5],[150,350,136,386,0],[295,261,286,346,-20],[116,285,147,243,-14],[292,234,317,194,20]]
 const track=[[0,poses[0]],[9,poses[0]],[17,poses[1]],[24,poses[2]],[33,poses[2]],[41,poses[0]],[49,kneeUp],[55,poses[4]],[59,poses[4]],[65,kneeUp],[75,poses[0]]]
 const frames=[]
 for(let i=0;i<75;i++){
  const next=track.findIndex(([t])=>t>i)
  const [a,from]=track[next-1],[b,to]=track[next]
  const u=.5-.5*Math.cos(Math.PI*(i-a)/(b-a))
  const pose=from.map((arr,n)=>arr.map((x,k)=>x+(to[n][k]-x)*u))
  const frame=svg(460,440,'<ellipse cx="217" cy="414" rx="167" ry="10" fill="#c1d7d3"/>'+model(pose,i>=22&&i<36))
  frames.push(await sharp(Buffer.from(frame)).flatten({background:'#e0f0ec'}).ensureAlpha().raw().toBuffer())
 }
 for(const n of [1,.5]){
  await sharp(Buffer.concat(frames),{raw:{width:460,height:440*frames.length,pageHeight:440,channels:4}}).gif({delay:frames.map(()=>40/n),loop:0,dither:0}).toFile('guard-'+n+'.gif')
 }
}
animate()



