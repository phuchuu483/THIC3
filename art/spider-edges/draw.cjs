const fs=require('fs'),sharp=require('sharp')

const src=fs.readFileSync(__dirname+'/../spider-v4/classic.svg','utf8')
const defs=src.match(/<defs>.*?<\/defs>/)[0]
const face=src.match(/<g transform="translate\(180 102\).*?<\/g>/)[0]
const logo=src.slice(src.indexOf('<g transform="translate(155 203)'),src.indexOf('<path d="M112 195'))
const ink='#090f24',red='url(#m0)',blue='url(#a0)',web='#74132b',shadow='#090c3569',shine='#ffffff78'
const p=(d,f='none',w=0,s=ink)=>'<path d="'+d+'" fill="'+f+'" stroke="'+s+'" stroke-width="'+w+'"/>'
const l=(d,s=ink,w=2)=>p(d,'none',w,s)
const g=(t,h)=>'<g transform="'+t+'">'+h+'</g>'
const at=(x,y,h,a=0,k=1)=>g('translate('+x+' '+y+') rotate('+a+') scale('+k+')',h)
const head=(x,y,a,k=1)=>at(x,y,at(-180,-102,face),a,k)
const badge=(x,y,a,k)=>at(x,y,at(-155,-203,logo),a,k)
const mark=d=>l(d,web,1.45)
const poses=[]
// The pelvis, ribcage and shoulder share a single side contour; hip is the origin.
function body(x,y,a){
 return at(x,y,p('M-29 -84Q-4 -112 31 -92Q55 -85 53 -57Q52 -44 42 -33Q36 -23 36 -5Q25 22 -6 19Q-41 17 -41 -7Q-36 -19 -34 -36C-37 -59 -40 -76 -29 -84Z',blue,4.5)+
 p('M-44 -72Q-32 -98 -2 -98L30 -93Q53 -82 51 -60Q46 -40 35 -29L27 -5L8 4L-24 -5L-14 -20L-27 -49Z',red)+
 p('M-28 -71Q-14 -51 45 -80L20 -106L-31 -102Z',shadow)+p('M-31 -38L-17 -51L-8 -24L-19 -13L-31 -18Z',shadow)+
 p('M-37 -19Q-17 -11 11 -10L36 -25L35 -9Q12 15 -39 -3Z',red,2)+
 mark('M13 -50L-17 -86M13 -50L10 -85M13 -50L31 -87M13 -50L49 -68M13 -50L43 -39M13 -50L26 -4M13 -50L7 1M13 -50L-10 -8M13 -50L-19 -35M-13 -20Q0 -26 8 -20Q16 -26 26 -23L36 -29M-35 -13L-36 -5M-28 -12L-30 -3M-12 -8L-14 0M-22 -64Q-9 -62 1 -69Q16 -63 26 -72L46 -76')+
 badge(15,-49,-5,.92),a)
}
let count=0
const ruby='#ff3847',rose='#ff9a87',deep='#700e32',glint='#85b7ff'
function shape(d,panels,fill=blue){
 const id='s'+count++
 return '<clipPath id="'+id+'">'+p(d,'white')+'</clipPath>'+p(d,fill)+'<g clip-path="url(#'+id+')">'+panels+'</g>'+l(d,ink,4.5)
}
// Contact fingers: thumb rolls under palm, fingertips press against the right edge.
const fingers='C266 115 266 105 271 94Q275 89 278 95L277 106L284 83Q288 76 292 82L286 105L294 86Q301 82 300 90L293 111L297 105Q303 102 301 111L296 126Q289 139 277 139'
const knuckles=mark('M268 114L277 119L290 115M276 107L277 119L271 132M286 105L277 119L283 132M292 111L287 126M285 94L290 95M293 98L297 100M269 104L276 105M262 121Q272 122 275 130L286 128')+l('M269 111L272 99M286 89L288 85M260 124L266 118',rose,2.4)
const palmLight=p('M292 110Q283 130 264 128L253 141L280 146L304 122L304 98Z',shadow)+knuckles
const bootEnd='Q272 292 277 276Q282 254 294 255Q301 256 301 267L301 281Q297 292 301 304Q302 318 288 318Q276 319 267 310'
const bootDetail=p('M298 254L308 254V320H260L263 311Q285 311 290 296Q295 282 292 273Z',shadow)+l('M298 260Q301 271 297 285Q295 292 298 304Q300 316 287 316',ink,3.6)+mark('M289 257Q286 276 285 290L278 311M279 267Q284 270 288 268L298 270M275 280Q283 284 286 281L298 282M273 291L285 295L298 293M268 302Q278 300 282 304L298 303')+l('M281 275Q284 263 291 261',rose,3)

const svg=(w,h,s)=>'<svg xmlns="http://www.w3.org/2000/svg" width="'+w+'" height="'+h+'" stroke-linecap="round" stroke-linejoin="round">'+defs+s+'</svg>'
const mirror=s=>g('translate(360 0) scale(-1 1)',s)
const both=s=>s+mirror(s)
const rect=(x,y,w,h,r,f)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+r+'" fill="'+f+'"/>'
const text=(x,y,t,size=19,color='#183d39')=>'<text x="'+x+'" y="'+y+'" font-family="Arial" fill="'+color+'" font-size="'+size+'" font-weight="bold">'+t+'</text>'
const hand=at(-302,-119,shape('M252 129Q265 118 266 115'+fingers+'L265 146Z',palmLight,red))
const shoe=at(-302,-290,shape('M260 298Q265 291 271 290'+bootEnd+'Q256 308 260 298Z',bootDetail,red))
const pi=Math.PI,sin=Math.sin
function step(t){
 const v=t-Math.floor(t)
 if(v<.5)return {high:1-2*v,away:0}
 const f=2*v-1
 return {high:f*f*(3-2*f),away:Math.sin(pi*f)**2}
}
function limb(x,y,k,h,a,b,r,m,t){
 const angle=Math.atan2(h-y,k-x),end=Math.atan2(b-h,a-k)
 const unit=(u,v,w,rot,side)=>[u+side*w*Math.sin(rot),v-side*w*Math.cos(rot)].join(' ')
 const d=unit(x,y,r,angle,1),e=unit(x,y,r,angle,-1)
 const j=unit(k,h,m,angle,1),q=unit(k,h,m,angle,-1)
 const u=unit(k,h,m,end,1),v=unit(k,h,m,end,-1)
 const far=unit(a,b,t,end,1),lower=unit(a,b,t,end,-1)
 const turn=Math.sin(end-angle)>0
 const mid=unit((x+k)/2,(y+h)/2,r+3,angle,1)
 const mid2=unit((a+k)/2,(b+h)/2,m+2,end,-1)
 const bisect=angle+Math.atan2(Math.sin(end-angle),Math.cos(end-angle))/2
 const a1=turn?'Q'+mid+' '+j+'A'+m+' '+m+' 0 0 1 '+u:'Q'+mid+' '+unit(k,h,m,bisect,1)
 const a2=!turn?'Q'+mid2+' '+v+'A'+m+' '+m+' 0 0 1 '+q:'Q'+mid2+' '+unit(k,h,m,bisect,-1)
 return 'M'+d+a1+'L'+far+'A'+t+' '+t+' 0 0 1 '+lower+a2+'L'+e+'A'+r+' '+r+' 0 0 1 '+d+'Z'
}
function reach(t,near){
 const {high:h,away}=step(t)
 const x=302-41*away,y=187-93*h
 const sx=near?144:201,sy=183
 const ex=(near?179:220)+(near?45:18)*h-12*away,ey=(near?223:198)-52*h
 const a=x-34,b=y+15
 const d=limb(sx,sy,ex,ey,a,b,19,16,12)
 const angle=Math.atan2(b-ey,a-ex)*180/pi,len=Math.hypot(a-ex,b-ey)
 const detail=at(ex,ey,p('M0 -32L155 -32V30H-5Q6 0 0 -32Z',red,2)+mark('M2 -9L118 -9M1 5L111 5M14 -24Q20 1 13 20M32 -20Q38 0 31 20M50 -20Q56 0 50 20M69 -20Q75 0 69 20')+l('M7 -12L'+Math.max(9,len-8)+' -12',rose,3),angle)
 return shape(d,detail+at(ex,ey,p('M-65 -15Q-28 11 15 4L125 1V33H-60Z',shadow),angle)+at(sx,sy,p('M-12 0Q-9 -18 11 -10L0 -8Z',shine)))+at(x,y,hand)
}
function leg(t,near){
 const {high:h,away}=step(t)
 const x=302-39*away,y=357-93*h
 const a=x-29,b=y+11
 const kx=(near?236:247)+(near?-47:-21)*h-24*away,ky=293-65*h+(near?0:-15)
 const sx=near?147:188,sy=242
 const d=limb(sx,sy,kx,ky,a,b,24,20,14)
 const angle=Math.atan2(b-ky,a-kx)*180/pi,len=Math.hypot(a-kx,b-ky)
 const panels=at(kx,ky,p('M36 -36L173 -36V36H36Q44 0 36 -36Z',red,2)+mark('M42 -8H144M42 6H140M39 -26Q46 1 39 23M58 -26Q65 2 58 23M77 -25Q84 2 77 24M96 -25Q103 2 96 24')+p('M-30 7Q-9 18 27 9L130 3V47H-46Z',shadow)+l('M44 -11L'+Math.max(35,len-8)+' -11',shine,3),angle)
 return shape(d,panels+at(kx,ky,p('M-17 2Q-13 -18 8 -15L-6 -9Z',shine)+l('M-4 19Q-4 1 16 -2',ink,1.7)))+at(x,y,shoe)
}
function pose(t){
 const a=sin(t*2*pi)
 const base=at(4*a,3*sin(4*pi*t),body(173,246,9+4*a))
 const mask=head(173+6*a,109+3*sin(4*pi*t),-29+4*a,.94);return leg(t,false)+reach(t+.5,false)+base+leg(t+.5,true)+reach(t,true)+mask
}
module.exports={pose,svg,defs,face,g,at,p,l,ink}
