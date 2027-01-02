const fs=require('fs'),sharp=require('sharp')
process.chdir(__dirname)
const old=fs.readFileSync('guard-v5b.svg','utf8')
const section=(a,b)=>old.slice(old.indexOf(a),old.indexOf(b,old.indexOf(a)))
const start=old.slice(0,old.indexOf('<!-- Legs')).replace('height="460" viewBox="0 40 450 460"','height="480" viewBox="0 20 450 480"')
const legs='<g transform="translate(16 0) scale(.93 1)">'+section('<!-- Legs','<!-- Far arm')+'</g>'
const mask='<g transform="translate(-5 -19)">'+section('<g transform="translate(224 246)','</svg>')+'</g>'
const far=`
<path d="M257 221C293 209 312 240 316 265L328 248L366 265C360 294 344 321 323 321Q299 324 270 295Z" fill="url(#b)" stroke="#0c0d20" stroke-width="7"/>
<path d="M289 259Q295 290 320 305L342 308Q318 332 281 298Z" fill="#0e235a"/>
<path d="M305 280Q309 267 326 251L367 267Q363 297 343 312Q336 297 305 290Z" fill="url(#r)" stroke="#100e20" stroke-width="4"/>
<path d="M312 274L325 253Q349 250 364 267L359 282Q340 270 312 274Z" fill="#fff" stroke="#100e20" stroke-width="4"/>
<path d="M326 275L338 300M341 275L352 301M311 286Q326 282 335 288L348 286L358 291" fill="none" stroke="#761029" stroke-width="2"/>
<use xlink:href="#glove" transform="translate(344 240) scale(-.78 .78) rotate(11)"/>
`
const chest=`
<path d="M139 215Q164 202 184 204L259 205Q286 207 299 234C309 256 299 275 287 295L278 320L282 341Q256 367 198 354L141 339L149 310L127 270Q110 237 139 215Z" fill="url(#r)" stroke="#0d0e20" stroke-width="7"/>
<path d="M145 217Q218 244 279 217L259 204L156 200Z" fill="#85112e"/>
<path d="M125 250L162 255Q165 285 196 301L205 334L144 325L149 309ZM299 260L282 301L271 323L258 328L267 300Z" fill="url(#b)" stroke="#101630" stroke-width="3"/>
<path d="M154 282L182 311L201 322L170 314L154 300ZM201 286Q223 300 238 295L279 279L262 314L236 331L211 324Z" fill="#241032" opacity=".46"/>
<path d="M149 318Q216 345 278 321L281 341Q249 363 204 354L142 339Z" fill="url(#r)" stroke="#190f23" stroke-width="4"/>
<path d="M185 229L237 271L212 331M215 226L237 271L240 355M251 226L237 271L263 345M277 228L237 271L282 300M174 238L237 271L298 253M190 290L219 309L239 312L264 307M200 312L217 321L239 325L265 317M171 327L167 345M190 331L187 350M212 334L209 353M279 243L296 249" fill="none" stroke="#771027" stroke-width="2"/>
<path d="M191 318L214 324L203 307ZM276 308L266 321L268 309Z" fill="#428be7"/>
`+section('<g transform="translate(241 287)','<!-- Near shoulder').replace('241 287','234 269').replace('1.24 1.43','1.34 1.55')
const arm=`
<path d="M157 219C133 201 107 215 99 240L83 282Q71 308 91 325C111 344 141 328 153 304L155 280Q165 262 168 247" fill="url(#b)" stroke="#0d1023" stroke-width="7"/>
<path d="M90 279Q101 303 128 293L110 316L116 330Q80 328 84 298ZM142 247L164 240L154 269L131 292Z" fill="#0d2355"/>
<path d="M96 266Q106 236 123 237L117 245L104 257Z" fill="#639ffb"/>
<path d="M98 248Q100 220 123 213Q146 206 163 223L170 246Q146 234 124 239L112 247Z" fill="url(#r)" stroke="#190d21" stroke-width="4"/>
<path d="M104 236Q114 212 140 217L122 222Z" fill="#ff936e"/>
<path d="M113 222L125 238M133 215L144 237M103 232Q118 233 129 227L147 227L163 231" fill="none" stroke="#761629" stroke-width="2"/>
<path d="M88 299Q98 282 113 277L135 263L163 290L138 320Q124 338 102 330Q87 324 88 299Z" fill="url(#r)" stroke="#0b0e21" stroke-width="5"/>
<path d="M93 308Q106 319 121 310L144 292L150 299L132 323Q106 341 93 308Z" fill="#8c1230"/>
<path d="M97 291L113 302L126 324M110 282L121 295L140 310M91 307L109 304L118 293M97 321L116 315L134 311" stroke="#681328" stroke-width="2" fill="none"/>
<path d="M108 279L124 267L157 288L142 308Q128 289 108 279Z" fill="#fff" stroke="#141126" stroke-width="4"/>
<path d="M125 299L142 290L151 294L138 310Z" fill="#adc8ed"/>
<use xlink:href="#glove" transform="translate(146 267) rotate(-13) scale(.82)"/>
`
const source=start+legs+far+chest+arm+mask+'</svg>'
fs.writeFileSync('guard-v5c.svg',source)
async function render(){
 for(const height of [480,78,104,1500])await sharp(Buffer.from(source),{density:270}).resize({height}).png().toFile('guard-v5c-'+height+'.png')
 await sharp({create:{width:920,height:502,channels:3,background:'#e4f1ed'}}).composite([{input:'guard-v5b-460.png',left:4,top:30},{input:'guard-v5c-480.png',left:464,top:10}]).png().toFile('balance.png')
}
render()
