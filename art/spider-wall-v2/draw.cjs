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
const palm= p('M-21 9Q-18 0 -13 -5L-11 -21Q-10 -27 -6 -24L-4 -13L1 -32Q5 -40 8 -34L6 -17L11 -37Q16 -42 17 -35L15 -15L19 -29Q24 -32 24 -25L22 -8L25 -16Q29 -20 29 -12L27 7Q24 17 13 19L-9 20',red,3.8)+p('M-10 16Q8 9 12 1L22 -3L26 -9L24 7Q21 15 13 16Z',shadow)+mark('M-12 -4Q0 5 9 1L14 14M-5 -12L3 1L-6 14M6 -16L8 1L17 -12M23 -7L8 1L22 9M-2 -7Q4 -5 7 -9Q11 -6 17 -8M-6 6Q3 5 7 10L15 6M1 -23L7 -22M11 -25L16 -25M18 -19L23 -18')+l('M-9 1L-5 -3M13 -31L13 -28',shine,2.6)
const hand=(x,y,a=0)=>at(x,y,palm,a)
const boot=p('M-20 14Q-20 9 -17 3L-11 -14L-5 -34Q-2 -44 6 -44Q15 -43 15 -31L15 13Q14 24 5 24L-17 23',red,4)+p('M3 -39Q9 -42 12 -32L12 18L-18 23L-8 14L4 8Z',shadow)+l('M12 -35V17L6 21',ink,3)+mark('M1 -38L-2 -13L-6 5L-16 22M-5 -31Q2 -27 12 -30M-10 -18Q-4 -15 -2 -17L11 -16M-13 -5L-4 -3L11 -6M-18 8L-6 10L12 7')+l('M-8 -16L-3 -31L1 -36',shine,3)
const foot=(x,y,a=0)=>at(x,y,boot,a)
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
// Far arm and leg keep the same contact points across all three drawings.
const backs=[
 ['M192 209Q205 175 235 164Q245 138 265 125L286 139Q274 162 262 184Q246 206 213 229Z','M189 273Q213 234 241 225Q263 222 267 247L283 298L259 311Q242 292 235 267Q215 299 192 294Z'],
 ['M185 184Q205 159 232 152L265 125L284 140Q271 167 250 178Q230 201 204 210Z','M181 241Q207 213 241 216Q259 218 264 241L282 298L258 311Q239 287 232 255Q202 282 181 263Z'],
 ['M176 162Q202 139 235 138L265 125L286 139Q258 161 244 164Q224 183 197 188Z','M178 212Q218 200 244 221Q260 231 261 254L282 298L260 312Q235 294 228 259Q194 253 178 242Z']
]
function rear(i){
 const [a,b]=backs[i]
 return p(a,blue,4)+p('M243 149L267 124L284 139L262 165Q250 163 243 149Z',red,2)+hand(272,118)+
 p(b,blue,4)+p(['M206 292Q224 273 236 260L258 294L250 295L235 269Q222 293 206 292','M192 262Q211 262 236 241L254 279L244 279L232 255Q206 277 192 262','M206 240L235 249L257 290L250 295L228 259L202 250Z'][i],shadow)+p(['M220 244Q238 218 252 232L239 233Z','M209 230Q232 213 246 223L233 224Z','M222 215Q245 217 251 236L239 226Z'][i],shine)+p('M244 264L265 251L283 298L262 316Q252 300 247 287Z',red,2)+mark('M255 259L265 295M251 271L273 264M253 282L276 275')+foot(285,290)
}
const legs=[
 p('M151 257Q123 258 126 285Q130 316 172 347Q183 358 200 361L271 389L278 357Q258 339 207 328Q192 294 176 284',blue,4.5)+p('M131 279Q135 311 176 342L205 353L249 370L247 350L202 337L186 336Q149 307 131 279',shadow)+p('M136 276Q147 264 160 281L176 305L151 286Z',shine)+l('M185 342Q189 331 201 329',ink,2)+p('M226 336Q246 340 270 352L275 384L220 364Q220 348 226 336Z',red,2.4)+mark('M225 343L267 362M222 355L263 375M239 341Q231 350 234 368M250 347L247 374')+foot(285,361),
 p('M144 231Q110 228 117 263Q121 287 155 312Q168 325 192 326L245 327L246 299Q233 291 192 290L170 255',blue,4.5)+p('M122 254Q127 289 166 314Q185 326 232 319L230 306L175 304Z',shadow)+p('M124 243Q141 233 155 262L160 273L138 252Z',shine)+l('M165 310Q171 294 188 290',ink,2)+p('M199 290Q221 286 246 296L245 324L198 326Q206 309 199 290Z',red,2.4)+mark('M203 300L237 304M204 313L235 317M217 293L215 323M229 294L227 323')+foot(260,304,-13),
 p('M148 201Q127 189 113 203Q98 224 125 243Q149 260 176 253L271 227L266 195Q238 188 182 213Q168 202 148 201Z',blue,4.5)+p('M113 217Q115 252 175 246L249 222L239 207Q154 243 113 217',shadow)+p('M118 210Q129 196 153 214L163 223L139 216Z',shine)+l('M145 249Q151 227 181 215',ink,2)+p('M207 205Q232 191 270 196L273 226L212 241Q219 218 207 205Z',red,2.4)+mark('M214 214L263 205M216 228L265 218M224 199L229 234M242 196L249 230')+foot(285,201)
]

const arms=[
 p('M157 202C129 197 113 225 127 251Q141 278 169 272L232 252L273 252L270 223Q236 218 198 229L167 235Q178 217 157 202Z',blue,4)+p('M128 231Q141 256 164 257L204 242L209 257L161 272Q130 270 128 231',shadow)+p('M134 218Q141 207 155 215L145 217L134 231Z',shine)+p('M157 240Q185 229 211 228L263 223L272 251Q230 249 195 261L166 268Q153 260 157 240Z',red,2.6)+mark('M160 247Q207 232 261 232M163 258L221 243L262 242M179 233L184 262M198 230L204 257M219 229L225 251M242 227L245 250')+hand(272,226),
 p('M145 176C118 171 103 199 121 227Q136 249 164 243Q185 241 210 217L246 189L228 165L162 203Q167 183 145 176Z',blue,4)+p('M119 202Q136 233 169 225L179 235Q132 256 119 202',shadow)+p('M123 191Q136 177 148 188Q130 188 123 202Z',shine)+p('M153 210Q176 192 197 185L232 166L249 191L202 226L171 240Q151 232 153 210Z',red,2.6)+mark('M157 219L232 175M166 230L237 185M174 197L189 230M191 188L208 220M211 179L226 202')+hand(245,167,-17),
 p('M131 157C112 176 140 204 180 192Q219 182 240 149Q260 127 282 67L259 55Q240 79 216 117Q199 132 160 141Z',blue,4.5)+p('M125 165Q141 184 177 177Q202 173 232 140L239 147Q203 195 157 193Q132 190 128 165',shadow)+p('M141 158Q151 142 193 144Q168 150 141 165Z',shine)+p('M205 133Q211 113 239 82L262 54L284 68Q262 126 235 153Q218 155 205 133Z',red,2.5)+mark('M212 136L263 69M225 145L273 74M213 117L242 143M225 100L254 124M240 82L267 104')+hand(272,49)
]
for(const [i,[x,y,hx,hy,a]] of [[167,272,184,141,-24],[155,244,171,111,-30],[161,217,149,79,-35]].entries()){
 poses.push(rear(i)+body(x,y,i===2?-2:7)+legs[i]+arms[i]+head(hx,hy,a,.94))
}
const hang=fs.readFileSync('../spider-wall-study/hang.svg','utf8')
poses.push(hang.split('</defs>')[1].split('</svg>')[0])
let cling=p('M170 186Q188 152 214 134Q229 98 267 60L286 70Q271 116 248 148Q235 172 207 205Z',blue,4.5)+p('M214 134Q222 107 266 57L285 72Q273 112 247 144Q228 147 214 134Z',red,3)+mark('M221 135L269 67M235 140L276 78M225 112L255 130M238 93L266 111M253 76L276 93')+hand(272,50)
cling+=p('M194 232Q221 180 246 194C268 203 265 230 281 272L257 288L229 240Q219 269 199 267Z',blue,4.5)+p('M232 207Q249 195 254 222L244 212Z',shine)+p('M240 246L266 231L283 275L258 287Z',red,2.5)+mark('M250 243L268 275M248 258L271 247M255 269L275 259')+foot(285,263)
cling+=body(194,253,-27)+p('M175 233Q146 216 113 236Q93 248 106 272L151 323L177 301L150 267Q181 282 210 260',blue,4.5)+p('M112 264Q125 249 150 259Q171 274 198 261L157 272L144 268L161 299Z',shadow)+p('M112 251Q121 233 153 239L135 243Z',shine)+p('M121 293Q126 276 157 277L184 311L152 326Z',red,2.5)+mark('M129 286L155 317M143 279L166 312M129 304L162 285')+foot(163,324,-93)
const shooter=src.slice(src.indexOf('<path d="M227 182'),src.indexOf('<path d="M125 148'))
cling+=p('M146 198Q132 185 112 200Q94 213 88 228L55 210L39 231Q78 273 99 265Q118 259 145 227',blue,4.5)+p('M106 217Q118 195 135 203Q117 207 106 217',shine)+p('M97 242Q120 224 139 223L121 245L99 259Z',shadow)+p('M92 230L56 209L40 232Q61 260 95 264Q104 252 92 230Z',red,2.5)+mark('M86 229L78 259M71 221L59 245M49 221L94 246M47 232L92 256')+at(55,223,g('scale(-1 1)',at(-234,-194,shooter)),16,.88)+head(129,129,-17)
poses.push(cling)
const svg=(w,h,s)=>'<svg xmlns="http://www.w3.org/2000/svg" width="'+w+'" height="'+h+'" stroke-linecap="round" stroke-linejoin="round">'+defs+s+'</svg>'
const rect=(x,y,w,h,r,f)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+r+'" fill="'+f+'"/>'
const text=(x,y,t,size=19,color='#183d39')=>'<text x="'+x+'" y="'+y+'" font-family="Arial" fill="'+color+'" font-size="'+size+'" font-weight="bold">'+t+'</text>'
const wall=rect(302,0,14,396,6,'#9abeb8')+l('M302 0V396','#436d69',3)
let sheet=rect(0,0,1080,976,0,'#f9f7ef')+text(34,46,'Spider-Man   /   Tư thế bám tường',29)+text(876,43,'LUMI ART    •    V4',17,'#367568')
const titles=['01    Bám và lấy đà','02    Co gối, chuyển lực','03    Vươn tay, đổi chân','04    Treo ngược trên tơ','05    Bám tường một tay']
for(let i=0;i<5;i++){
 const x=i<3?26+i*346:26+(i-3)*520,y=i<3?70:518,w=i<3?336:508
 sheet+=rect(x,y,w,431,21,i===3?'#dee9fb':'#dcefe9')+text(x+20,y+34,titles[i],20)
 sheet+=at(x+(i<3?10:75),y+46,(i===3?'':wall)+poses[i],0,i<3?.94:.95)
 fs.writeFileSync(['plant','transfer','reach','hang','cling'][i]+'.svg',i===3?hang:svg(360,430,at(12,16,poses[i])))
}
fs.writeFileSync('study.svg',svg(1080,976,sheet))
sharp(Buffer.from(svg(1080,976,sheet))).png().toFile('study.png')
