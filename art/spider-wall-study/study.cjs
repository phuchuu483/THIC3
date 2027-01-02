const fs=require('fs'),sharp=require('sharp')
process.chdir(__dirname)
const src=fs.readFileSync('../spider-v4/classic.svg','utf8')
const defs=src.match(/<defs>.*?<\/defs>/)[0]
const part=(a,b)=>src.slice(src.indexOf(a),src.indexOf(b,src.indexOf(a)))
const face=src.match(/<g transform="translate\(180 102\).*?<\/g>/)[0]
const chest=part('<path d="M125 148','<path d="M112 195')
const fist=part('<path d="M101 220','<g transform="translate(-31')
const thwip=part('<path d="M213 185','<path d="M125 148')
const ink='#080e23',red='url(#m0)',blue='url(#a0)',web='#71152b'
const p=(d,f='none',w=0,s=ink)=>'<path d="'+d+'" fill="'+f+'" stroke="'+s+'" stroke-width="'+w+'"/>'
const l=(d,s=ink,w=2)=>p(d,'none',w,s)
const g=(t,h)=>'<g transform="'+t+'">'+h+'</g>'
const at=(x,y,h,a=0,k=1)=>g('translate('+x+' '+y+') rotate('+a+') scale('+k+')',h)
const head=(x,y,a,k=1)=>at(x,y,at(-180,-102,face),a,k)
const torso=(x,y,a)=>at(x,y,at(-148,-245,chest),a)
const wallHand=p('M-19 8Q-21 -3 -13 -12L-8 -30Q-3 -39 0 -31L-2 -16L4 -42Q9 -48 11 -40L9 -18L14 -36Q21 -40 20 -31L17 -11L21 -22Q26 -26 26 -17L23 5L23 21Q21 29 15 23L10 14Q3 25 -12 18Z',red,4)+l('M-13 -10L2 -1L12 13M-1 -15L2 -1L10 -15M18 -9L2 -1L-15 9M2 -1L-2 19M-6 -7Q2 -9 8 -7Q12 -3 16 -4M-9 5Q-1 4 5 9L13 6M-7 -22L-2 -21M4 -27L10 -26M14 -23L18 -22',web,1.5)+l('M-15 1L-12 -5M7 -38L6 -32','#ffaaa1',2.5)
const boot=p('M-26 16Q-22 5 -14 -2L-8 -27Q-4 -42 8 -43Q16 -43 16 -30L16 14Q15 27 2 25L-19 24Z',red,4)+p('M5 -39L14 -34L14 18L2 23L-17 21L4 9Z','#780f32')+l('M14 -33L14 17',ink,4)+l('M6 -39L1 -8L-9 21M-3 -32Q3 -28 13 -31M-8 -19Q0 -15 14 -19M-12 -5Q-4 -2 13 -7M-20 10Q-9 12 12 7',web,1.6)+l('M-5 -23L-2 -32L2 -35','#ffafa4',3)
function segment([x,y],[u,v],r,t,scarlet=false){
 const len=Math.hypot(u-x,v-y),h=len*.55
 const outline='M0 -'+r+'Q'+h+' -'+(r+5)+' '+len+' -'+t+'A'+t+' '+t+' 0 0 1 '+len+' '+t+'Q'+h+' '+(r+3)+' 0 '+r+'A'+r+' '+r+' 0 0 1 0 -'+r+'Z'
 let paint=p(outline,scarlet?red:blue,4.4)+p('M-9 2Q'+h+' '+(r*.56)+' '+(len+6)+' -3L'+len+' '+(t-2)+'Q'+h+' '+r+' 0 '+(r-2)+'Z','#090e395e')+p('M-7 -6Q-2 -'+r+' '+(len*.77)+' -'+(t*.68)+'L7 -'+(r*.49)+'Z','#ffffff6b')
 if(scarlet){
  paint+=l('M-4 -5Q'+h+' -2 '+len+' -6M0 8Q'+h+' 4 '+len+' 7',web,1.4)
  for(let i=1;i<=3;i++)paint+=at(len*i/4,0,l('M0 -13Q4 -9 1 -4Q5 0 2 6L3 13',web,1.45))
 }
 return at(x,y,paint,Math.atan2(v-y,u-x)*180/Math.PI)
}
function arm(a,e,h,hand=wallHand,angle=0){
 return segment(a,e,16,13)+segment(e,h,14,11,true)+at(...h,hand,angle)
}
const leg=(a,k,f,r=0)=>segment(a,k,21,17)+segment(k,f,16,13)+at(...f,boot,r)
const grip=at(-114,-230,fist,0,1)
const poses=[]
const steps=[
 [[184,284],[192,137],[278,112],[184,240],[278,235],[248,236],[284,297],[213,348],[284,380],-27],
 [[179,253],[181,105],[278,112],[189,212],[251,178],[230,254],[284,297],[193,309],[255,321],-32],
 [[190,221],[166,80],[278,125],[226,166],[278,54],[221,252],[284,297],[179,233],[284,217],-38]
]
for(const [[x,y],[hx,hy],far,elbow,near,knee,foot,knee2,foot2,angle] of steps){
 let art=arm([x+40,y-62],[260,y-107],far)+leg([x+9,y],knee,foot)+torso(x,y,2)+leg([x-18,y-6],knee2,foot2)+head(hx,hy,angle,.91)+arm([x-40,y-60],elbow,near)
 poses.push(art)
}
const silk=l('M180 0L180 169','#213451',5)+l('M180 0L180 169','#fff',2.7)
const mirror=h=>g('translate(360 0) scale(-1 1)',h)
const both=h=>h+mirror(h)
let hang=silk+both(leg([164,150],[95,108],[163,76],-12))+torso(186,151,180)
hang+=both(arm([145,208],[86,186],[166,159],grip,-30))
hang+=l('M161 63Q181 71 199 63M161 69Q180 77 199 69','#304269',4)+l('M161 63Q181 71 199 63M161 69Q180 77 199 69','#fff',2)
hang+=head(180,298,176,1.02)
poses.push(hang)
let grab=arm([204,175],[248,119],[278,54])+leg([219,256],[245,213],[284,284])+torso(207,258,-29)+leg([193,254],[126,257],[163,319],-99)
grab+=arm([139,216],[88,249],[65,220],g('scale(-1 1)',at(-228,-194,thwip)),9)+head(131,128,-23)
poses.push(grab)
const svg=(w,h,s)=>'<svg xmlns="http://www.w3.org/2000/svg" width="'+w+'" height="'+h+'" stroke-linecap="round" stroke-linejoin="round">'+defs+s+'</svg>'
const rect=(x,y,w,h,r,f)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+r+'" fill="'+f+'"/>'
const text=(x,y,t,size=19,color='#183d39')=>'<text x="'+x+'" y="'+y+'" font-family="Arial" fill="'+color+'" font-size="'+size+'" font-weight="bold">'+t+'</text>'
const wall=h=>rect(302,0,14,h,5,'#9abeb8')+l('M302 0V'+h,'#436d69',3)+Array.from({length:Math.floor(h/53)},(_,i)=>l('M304 '+(i*53+28)+'h11','#749e99',2)).join('')
let sheet=rect(0,0,1080,976,0,'#f9f7ef')+text(34,46,'Spider-Man   /   Bản duyệt tư thế',29)+text(877,43,'LUMI ART    •    V4',17,'#367568')
const titles=['01    Bám và lấy đà','02    Co gối, chuyển lực','03    Vươn tay, đổi chân','04    Treo ngược trên tơ','05    Bám tường một tay']
for(let i=0;i<5;i++){
 const x=i<3?26+i*346:26+(i-3)*520,y=i<3?70:518,w=i<3?336:508
 sheet+=rect(x,y,w,431,21,i===3?'#dee9fb':'#dcefe9')+text(x+20,y+34,titles[i],20)
 const a=i<3?x+8:x+70
 sheet+=at(a,y+46,(i===3?'':wall(395))+poses[i],0,i<3?.938:.97)
 fs.writeFileSync(['plant','transfer','reach','hang','cling'][i]+'.svg',svg(360,430,at(8,14,poses[i])))
}
fs.writeFileSync('study.svg',svg(1080,976,sheet))
sharp(Buffer.from(svg(1080,976,sheet))).png().toFile('study.png')
