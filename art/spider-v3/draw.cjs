const fs=require('fs'),sharp=require('sharp')
process.chdir(__dirname)
const ink='#080e23',w='#fff',glow='#ffffff75',shade='#08092e77'
const p=(d,f='none',n=0,s=ink)=>'<path d="'+d+'" fill="'+f+'" stroke="'+s+'" stroke-width="'+n+'"/>'
const l=(d,c=ink,n=2)=>p(d,'none',n,c)
const g=(t,c)=>'<g transform="'+t+'">'+c+'</g>'
const at=(x,y,c,a=0,k=1)=>g('translate('+x+' '+y+') rotate('+a+') scale('+k+')',c)
const dot=(x,y,r,c,n=0)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+c+'" stroke="'+ink+'" stroke-width="'+n+'"/>'
const svg=(x,y,c)=>'<svg xmlns="http://www.w3.org/2000/svg" width="'+x+'" height="'+y+'" stroke-linecap="round" stroke-linejoin="round">'+c+'</svg>'
let board=''
for(let [i,name] of ['classic','symbiote','iron','cosmic'].entries()){
 const src=fs.readFileSync('../spider-v2/'+name+'.svg','utf8'),defs=src.match(/<defs>.*?<\/defs>/)[0]
 const head=src.match(/<g transform="translate\(180 102\).*?<\/g>/)[0]
 const b=i===1,j=i===2,c=i===3,m='url(#m'+i+')',a='url(#a'+i+')',accent=j?a:w
 const shine=j?'#fff58a':b?'#879bd1':c?'#a4efff':'#ffaba0'
 const sides=fn=>fn(1)+g('translate(360 0) scale(-1 1)',fn(-1))
 let back='',front=''
 if(b) back=sides(d=>at(0,d===1?0:13,
 p('M154 232C40 240 124 63 19 87C83 92 4 256 144 261Z',m,5)+p('M39 88C88 96 54 195 116 221C74 186 99 95 39 88','#53699b')+
 p('M137 237C51 259 64 167 10 183C55 195 11 295 147 253Z',m,5)+p('M25 186C56 189 51 249 103 247C63 242 63 183 25 186','#53699b')))
 if(j)back=sides(()=>p('M146 198L62 90L27 144L15 151L37 81L59 57L113 105L159 180Z',a,5)+p('M22 139L54 78L42 84Z M69 79L113 120L145 179Z','#fff6a4')+l('M87 118L104 104M91 124L110 110',ink,3)+p('M135 243L65 219L35 289L19 322L31 225L45 195L145 207Z',a,5)+p('M27 289L38 228L51 226Z M60 204L124 212L120 220Z','#fff9b4')+l('M79 201L72 220M86 202L79 224',ink,3)+[[59,79],[51,211]].map(([x,y])=>dot(x,y,17,a,4)+dot(x,y,10,'#092041')+dot(x,y,6,'#44ebff')+dot(x-2,y-2,2,w)).join(''))
 if(c){
 back=l('M29 262C12 219 308 135 331 176','#685cff',6)+l('M29 262C12 219 308 135 331 176','#9bffff',2)
 front=l('M29 262C46 305 350 223 331 176','#7662fa',7)+l('M29 262C46 305 350 223 331 176','#adffff',3)+p('M92 256L96 273L113 277L97 280L92 299L88 281L70 277L88 273Z',w)
 }
 const boot=p('M-21 -34Q-1 -42 18 -32L15 -12Q19 0 18 14Q9 21 -31 18Q-43 16 -37 5Q-34 -1 -23 -5Z',m,5)+p('M-15 -32Q-5 -17 10 -19L14 -29L12 -8L15 10L-31 13Q-20 1 -7 1Z',shade)+p('M-36 10Q-7 14 16 9L17 15Q-9 20 -36 15Z',j?a:ink)+p('M-32 6Q-28 -3 -12 -2L-18 2Z',glow)+
 (j?p('M-22 -34L-4 -23L18 -31L16 -18L-6 -11L-22 -23Z',a,2):!i?l('M-20 -24Q-8 -20 1 -24Q7 -20 16 -22M-21 -12Q-9 -8 2 -13L14 -10M-11 -35L-10 -10L-19 8M3 -34L2 -13L4 7','#780f29',1.4):p('M-21 -30L-10 -20L14 -31L-11 -13Z',b?'#bbccef':'#83cfff'))
 const leg=p('M161 220Q136 226 116 254Q104 262 107 277L99 300L134 302L148 277Q169 273 187 250L185 232Z',j?m:a,5)+p('M113 269Q116 253 145 239L138 253L121 265Z',glow)+p('M133 267L170 239L176 249L146 276L134 290L122 285Z',shade)+l('M124 262Q135 264 140 274',ink,2)+at(117,310,boot)
 let legs=sides(d=>d===1?leg:g('translate(-13 0) skewX(3)',leg))
 if(b)legs=p("M137 228L209 237L230 270L180 280L130 270Z",ink)+sides(()=>p('M180 244C126 207 78 235 91 267L95 295L126 292L126 265L180 280Z',m,5)+p('M101 254Q108 231 141 237Q118 240 101 254','#768eb9')+at(107,310,boot))
 if(c)legs=p('M149 224Q119 230 109 249Q104 260 120 273L199 310L215 279L157 256L192 248Z',m,5)+p('M116 256Q114 244 144 235L127 249L140 253Z',glow)+at(207,297,g("scale(-1 1)",boot),-28,.83)+p('M211 227Q259 233 256 257Q253 277 177 295L149 270L206 252L173 248Z',m,5)+p('M215 236Q250 239 247 255L236 247Z',glow)+at(153,288,boot,22,.83)
 const badge=at(185,198,p('M0 -13L5 -9L4 -5Q12 3 0 21Q-12 3 -4 -5L-5 -9Z',accent)+[1,-1].map(d=>g('scale('+d+' 1)',p('M3 -5L15 -17L31 -22L18 -13L11 -5L30 -13L38 -9L29 -9L4 1L28 -3L34 9L26 2L8 5L23 10L21 26L17 14L3 8Z',accent))).join(''),0,b?1.14:1)
 let chest=p('M150 152Q161 144 201 150L222 162Q239 178 220 202L211 230L216 244Q188 263 145 243L148 223L133 197Q119 169 150 152Z',m,5)+p('M135 179L152 202L173 222L175 236L148 226L149 216Z M220 190L210 221L210 227L195 235L198 217Z',j?a:a)+p('M142 162Q177 200 223 164L214 153L152 146Z',shade)+l('M148 227L179 237L211 227M167 218L181 223L201 216',j?'#ffca44':shade,3)+p('M148 235L181 244L211 235L212 243L182 250L148 242Z',j?a:shade)+badge
 if(b)chest=at(0,17,chest,0)+p("M145 256Q184 278 211 255L210 271L180 280L151 270Z",m,2)

 const fist=p('M-20 7Q-23 -8 -17 -11Q-17 -18 -9 -17Q-5 -23 2 -19Q8 -21 13 -15Q21 -13 19 -4L16 8L8 16Q-7 23 -20 7Z',m,4)+p('M-16 -8Q-5 -13 4 -4Q8 0 -1 4L-10 8Q-19 5 -16 -8Z',m,2.3)+l('M-9 -16L-8 -10M2 -18L1 -10M12 -14L10 -6M-1 4L3 10L12 8',ink,2)+l('M-13 -12L-10 -14M-5 -16L-2 -17M5 -16L8 -15',shine,2.5)
 const palm=p('M-14 10L-26 -1Q-29 -8 -23 -8L-13 -4L-18 -23Q-17 -30 -11 -26L-5 -12L-5 -30Q0 -36 4 -30L5 -12L10 -26Q16 -30 18 -23L14 -6L21 -15Q28 -17 27 -10L17 10Q4 26 -14 10Z',m,4)+l('M-14 -4Q-1 -5 2 7M-3 -9L4 -5L12 -8',ink,2)
 const arm=p('M154 158Q133 145 117 166Q97 182 95 206Q86 228 105 236Q120 245 141 230L131 201L142 192Q152 188 154 158Z',a,5)+p('M105 186Q105 154 135 154L152 164L139 182Q119 172 105 186Z',m,3)+p('M112 174Q119 157 137 160Q121 165 112 174Z',shine)+p('M114 184Q125 178 134 186L126 188L111 206Z',glow)+p('M96 211Q110 196 133 198L142 229Q124 242 105 236Q92 229 96 211Z',m,4)+l('M106 205L117 236M111 202L123 234',j?goldColor():b?w:shade,3)+at(138,210,fist,13)
 function goldColor(){return '#ffcf48'}
 let near=arm,far=g('translate(360 0) scale(-1 1)',arm)
 if(!i)far=p('M210 161Q237 156 250 188L270 181L279 204Q248 231 232 217L208 196Z',a,5)+p('M242 189Q258 190 273 174L285 198Q276 211 251 218Z',m,3)+l('M248 191L256 214M258 186L268 209M246 201L276 189','#7e122a',1.6)+p('M269 178L281 160Q287 154 290 161L288 170L310 158Q318 156 317 164L298 178L298 189L317 192Q324 197 317 201L286 203L274 198Z',m,4)+p('M283 178Q291 170 298 178L296 185L288 185L298 187L295 195L282 192Z',m,2)+l('M275 178L284 166M302 166L311 161',shine,2)
 if(j){near=at(136,168,at(-136,-168,arm),35);far=g('translate(360 0) scale(-1 1)',at(136,168,at(-136,-168,arm),12))}
 if(b){
 near=p('M151 177Q122 163 120 204L127 238Q116 263 135 301L165 297Q174 268 155 229Q167 208 151 177Z',m,5)+p('M127 208Q121 182 144 181L133 192Z M134 272Q122 246 142 236Z','#748ab7')+p('M130 272L148 278L164 271L165 283L150 280L134 285Z',w)+at(157,302,palm,170,.91)
 far=p('M202 173Q242 158 257 214Q290 217 302 250L281 273Q256 251 236 245L208 209Z',m,5)+p('M245 220Q265 210 286 239L264 226Z','#748ab7')+at(296,264,palm,142,.9)
 }
 if(c){
 near=p('M151 157Q126 149 111 193L86 169L66 188Q80 225 110 232Q134 233 153 181Z',m,5)+p('M75 204L99 182L106 189L84 213Z','#a4efff')+p('M116 199Q117 173 136 167Z',glow)+at(68,172,palm,-47,.9)
 far=g('translate(360 0) scale(-1 1)',near)
 }
 const art=defs+back+legs+far+chest+near+g(['rotate(7 180 210)','translate(0 12) rotate(13 180 210)','rotate(-6 180 210)','translate(0 3)'][i],head)+front
 fs.writeFileSync(name+'.svg',svg(360,350,art))
 board+=at(i%2*360,Math.floor(i/2)*350,art)
}
let img=Buffer.from(svg(720,700,board))
for(let [size,file] of [[1440,'preview'],[720,'review'],[182,'mobile'],[242,'desktop']])sharp(img,{density:144}).resize(size).flatten({background:'#dcecff'}).png().toFile(file+'.png')


