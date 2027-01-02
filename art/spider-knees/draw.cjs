const fs=require('fs'),sharp=require('sharp')
process.chdir(__dirname)
const src=fs.readFileSync('../spider-v4/classic.svg','utf8')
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
function tween(a,b,u){
 const values=b.match(/-?\d+(?:\.\d+)?/g).map(Number)
 let i=0
 const d=a.replace(/-?\d+(?:\.\d+)?/g,x=>(+x+(values[i++]-x)*u).toFixed(2))
 if(i!==values.length)throw Error(a)
 return d
}
const white='#fff';const mask=shape('M108 109C108 12 253 14 253 110Q253 174 181 181Q107 175 108 109Z',
 p('M102 83Q135 175 254 116V191H105Z',shadow)+
 both(mark('M180 36Q130 62 115 135M180 36Q154 83 154 176M180 36Q140 42 110 95M110 106Q118 109 124 98Q139 102 159 88Q166 95 180 93M112 136Q121 140 133 129Q143 132 154 122Q165 127 180 122M123 157Q138 160 154 149Q165 155 180 151M129 63Q137 67 149 59Q158 64 167 55Q172 59 180 56'))+
 mark('M180 38V180')+p('M121 92Q130 47 186 47Q145 56 121 92',shine)+l('M131 66L144 56','#fff8e8',3.5),red)
const backPanel=shape('M147 158Q180 144 213 158L238 176Q242 200 220 221L215 244Q221 254 209 263Q179 272 151 263Q140 258 145 242L137 217Q117 196 122 174Z',
 p('M108 167Q181 225 253 158L208 134H126Z',shadow)+both(p('M126 172L141 209L158 222L150 213L145 185Z',shine))+p('M139 225Q180 241 221 225V243Q180 258 139 243Z',red,2)+mark('M154 232L153 247M168 235V248M181 235V250M194 234V249M207 232V245')+
 both(p('M180 175L171 181L153 164L146 182L154 171L177 194L154 179L143 194L155 185L180 202L157 192L148 215L160 199L178 210L166 208L164 232L172 212L180 216Z',white))+p('M180 175Q166 191 180 223Q194 191 180 175Z',white))
const palm=shape('M-13 13Q-16 5 -19 -2L-28 -15Q-28 -22 -22 -19L-13 -10L-20 -28Q-20 -35 -14 -32L-6 -15L-10 -36Q-8 -43 -3 -38L3 -17L3 -33Q6 -40 11 -34L12 -10L20 -17Q29 -20 26 -11L14 5L10 14Z',p('M-19 -8Q-1 5 19 -10L12 21H-14Z',shadow)+mark('M-14 -9L-3 -3L11 -9M-6 -15L-3 -3L0 11M2 -16L-3 -3L-13 4M-16 -22L-10 -24M-6 -27L0 -28M4 -24H11')+l('M-12 -4L-7 -1',shine,2.6),red)
function armPose(u){
 const blend=(a,b)=>tween(a,b,u)
 const sleeve=shape(blend('M140 167C121 151 102 185 77 179Q71 161 78 145L48 138Q31 189 57 207C81 223 111 204 134 199Q153 188 140 167Z','M140 166C119 144 96 151 84 117Q78 88 92 58L65 50Q36 95 57 143C68 173 105 191 136 198Q150 184 140 166Z'),
 p(blend('M23 163Q49 179 85 181L79 130L32 95Z','M29 108Q54 123 91 117L103 45L42 32Z'),red,2)+
 p(blend('M38 139Q46 214 121 182L143 206L43 234Z','M50 49Q46 142 121 170L143 206L31 170Z'),shadow)+
 mark(blend('M45 145L78 153M43 159L74 168M57 142L59 173M66 145L69 176','M56 72L87 82M52 92L82 101M70 54L60 114M81 60L72 114'))+
 p(blend('M75 192Q106 175 124 175L98 190Z','M78 128Q103 156 125 159L101 159Z'),shine))
 return sleeve+at(63+15*u,139-86*u,palm,-20+5*u,.92)
}
// Knee opens laterally as the thigh rises. The heel travels inward below the knee.
function legPose(u){
 const blend=(a,b)=>tween(a,b,u)
 const leg=shape(blend('M165 243C151 221 135 238 116 266Q99 286 115 309L137 349Q113 369 132 378Q163 381 165 366L165 342Q162 316 145 295Q169 274 176 255Z','M165 243C145 225 106 207 78 214Q51 224 73 252L126 285Q130 310 153 311Q171 312 157 291L146 262Q125 243 115 245Q151 265 176 255Z'),
 p(blend('M126 334Q156 319 172 330L187 397H111Z','M88 262Q109 235 143 252L198 328H119Z'),red,2.6)+
 p(blend('M116 261Q102 301 139 312L158 355L126 351L94 294Z','M83 206Q60 232 101 245L151 289L109 276L47 238Z'),shadow)+
 p(blend('M123 272Q131 247 151 243L137 257Z','M74 227Q92 210 121 229L100 225Z'),glint)+
 l(blend('M114 302Q122 287 142 294','M82 248Q85 231 113 245'),ink,2)+
 mark(blend('M134 349L164 345M136 360L166 357M149 338L151 378M159 339L163 370','M114 277L129 254M127 287L142 264M117 263L157 300M125 256L165 291'))+
 p(blend('M121 361Q142 350 147 357L145 382L115 377Z','M130 288Q140 284 153 307L146 320L120 304Z'),deep))
 return leg+l(blend('M126 369Q138 356 150 365','M131 294Q138 290 148 305'),ink,2.1)+l(blend('M148 341L155 349','M123 264L129 259'),rose,2.4)
}
function climb(t){
 const a=Math.sin(t*Math.PI*2),q=(1+a)/2
 const stride=Math.sin(t*Math.PI*2-.4), knee=.5+.5*Math.sin(t*Math.PI*2-.17)
 const s=at(a*5,3*Math.cos(4*Math.PI*t),legPose(1-knee)+mirror(legPose(knee))+armPose(q)+mirror(armPose(1-q))+at(180,211,at(-180,-211,backPanel),stride*5)+at(180,129,at(-180,-129,mask),a*7))
 return s
}
const rect=(x,y,w,h,r,f)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+r+'" fill="'+f+'"/>'
const text=(x,y,t,size=19,color='#183d39')=>'<text x="'+x+'" y="'+y+'" font-family="Arial" fill="'+color+'" font-size="'+size+'" font-weight="bold">'+t+'</text>'
function wall(t){
 let a=rect(0,0,360,410,0,'#e5f2ee')
 for(let j=-3;j<6;j++){
 const y=j*80+160*t,x=j%2?71:273
 a+=l('M0 '+y+'H360M'+x+' '+y+'v80','#c1ded8',2)
 }
 const id='wall'+count++;return '<clipPath id="'+id+'">'+rect(0,0,360,410,0,'white')+'</clipPath><g clip-path="url(#'+id+')">'+a+'</g>'
}

let sheet=rect(0,0,1120,526,0,'#faf8ef')+text(21,38,'Spider-Man   /   Nhịp leo tường',26)
const labels=['Tay trái vươn · Gối phải nâng','Chuyển chân trụ','Tay phải vươn · Gối trái nâng']
for(const [i,t] of [.25,.5,.75].entries()){
 const s=climb(t)
 sheet+=at(10+i*370,59,wall(t)+s+text(26,444,labels[i],18))
 fs.writeFileSync('pose-'+i+'.svg',svg(360,410,s))
}
fs.writeFileSync('knees.svg',svg(1120,526,sheet))
sharp(Buffer.from(svg(1120,526,sheet))).png().toFile('knees.png')


let cling=shape('M166 176Q190 146 211 131Q224 95 251 67L266 49'+fingers.slice(0).replace(/(\d+) (\d+)/g,(_,x,y)=>x+' '+(+y-66))+'Q264 111 246 145Q232 170 208 201Z',
 p('M208 112Q233 133 256 127L310 79V5H224Z',red,2.3)+p('M184 186Q239 134 284 39L306 73L222 194Z',shadow)+mark('M220 114L262 56M234 125L274 64M222 101L254 119M233 87L262 104M245 72L270 88')+at(0,-66,palmLight)+l('M221 112L239 85',rose,3))
cling+=shape('M188 232Q217 166 247 196C257 207 260 239 271 258'+bootEnd.replace(/(\d+) (\d+)/g,(_,x,y)=>x+' '+(+y-32))+'Q243 263 232 235Q227 257 206 268Z',p('M228 224Q213 246 201 240L196 268L224 257L232 239L259 273Z',shadow)+p('M221 203Q237 186 247 208L237 201Z',shine)+p('M227 245Q243 228 263 227L309 217V298H241Z',red,2.5)+mark('M248 232L265 266M233 249L263 238M243 258L272 248')+at(0,-32,bootDetail))
cling+=body(189,251,-28)
cling+=at(-9,20,shape('M201 246Q177 218 137 206Q98 187 89 213Q78 229 97 245L149 282L162 301Q166 319 185 320Q202 318 190 299L176 275Q165 250 137 236Q187 278 201 246Z',
 p('M83 222Q102 217 124 225L170 263L152 286L85 233Z',shadow)+p('M92 220Q96 202 125 210L111 211Z',glint)+l('M100 244Q101 223 131 234',ink,2)+p('M114 264Q124 238 148 237L203 304L198 336L153 315Z',red,2)+mark('M124 251L170 291L183 314M137 245L177 275M131 272L155 251M147 281L169 267M163 294L181 286M165 306L190 300')+p('M162 300Q180 293 190 311L184 322H163Z',deep)), -4)
cling+=at(-18,-11,shape('M146 194Q125 185 103 213L90 228L65 215Q58 205 56 195L51 183Q44 177 42 186L44 202L21 185Q11 182 15 192L34 212L13 217Q6 223 16 226L47 225Q69 256 89 261Q115 266 150 225Z',
 p('M98 244Q119 233 148 204L157 237L108 266L92 260Z',shadow)+p('M107 218Q119 194 139 202L120 209Z',glint)+p('M98 224Q104 239 84 265L1 234V174L64 170Z',red,2)+p('M17 219L54 216Q78 248 98 243L87 268L3 230Z',shadow)+mark('M60 209L46 227M72 216L61 242M86 223L74 253M58 220L98 241M50 226L89 252M23 200L30 193M43 193L54 189M23 215L24 225')+p('M35 204Q46 199 48 211Q53 217 46 221L35 216Q27 215 35 204Z',red,2.4)+l('M33 209L45 214M41 203L39 208',web,2)+l('M18 190L24 195M64 220L79 227',rose,3)), -6)
cling+=head(124,129,-16)
fs.writeFileSync('cling.svg',svg(360,430,at(15,22,cling)))
sharp(Buffer.from(svg(360,410,rect(0,0,360,410,0,'#e5f2ee')+rect(317,30,10,348,4,'#548378')+at(15,22,cling)))).png().toFile('cling.png')
async function render(){
 const frames=[]
 for(let i=0;i<32;i++){
  const t=i/32
  frames.push(await sharp(Buffer.from(svg(360,410,wall(t)+climb(t)))).ensureAlpha().raw().toBuffer())
 }
 for(const speed of [1,.5]){
  const delay=frames.map((_,i)=>speed===1?i%2?30:20:50)
  await sharp(Buffer.concat(frames),{raw:{width:360,height:410*32,channels:4,pageHeight:410}}).gif({loop:0,delay,dither:0}).toFile('climb-'+speed+'.gif')
 }
}
render()
