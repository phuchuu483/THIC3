const fs=require('fs'),assert=require('assert/strict'),vm=require('vm'),sharp=require('sharp')
const dom={},stub={getContext:()=>new Proxy({},{get:()=>()=>{}}),setAttribute(){},setPointerCapture(){},getBoundingClientRect:()=>({left:0,top:0,width:640,height:300})}
const c={assert,console,window:{},Image:class{decode(){}},requestAnimationFrame(){},matchMedia:()=>({}),document:{querySelector:()=>stub,querySelectorAll:()=>[],getElementById:id=>dom[id]??={...stub}},clearTimeout(){},setTimeout(fn){c.cb=fn}}
vm.runInNewContext(fs.readFileSync('stage.html','utf8').split('<script>')[1].split('</script>')[0]+`
for(mirror of [false,true])for(rate of [1,.5]){
 dark=mirror;start('run');tick(180)
 for(let n=0;n<144/rate;n++){tick(10*rate);draw()}
 assert.equal(a.t,1620);start('run');assert.equal(a.k,'stop');for(let j=0;j<120;j++){tick(10);draw()}assert.equal(a.k,'idle')
 for(let k of ['star','fire','black']){
 let [l,h,end]=timing[k];start(k);hits=0
 if(holding){tick(4000);assert.equal(a.t,609);assert.ok(!a.fired);release()}
 tick(h-a.t+6);draw();tick(30);assert.equal(hits,1);tick(end);assert.equal(a.k,'idle')
 start(k);release();tick(l+2);aim.y-=100;tick(h-l);assert.equal(hits,1);aim.y+=100
 start(k);tick(80);start('hurt');tick(2000);assert.equal(hits,1)
 }
 aim={x:250,y:175};start('combo');hits=0;tick(1200);assert.equal(hits,3);draw();tick(800);start('combo');assert.equal(a.k,'idle');tick(901)
 aim.x=540;start('combo');tick(1150);assert.equal(a.n,1);assert.equal(hits,3);tick(2500);tick(1000)
}
for(let n of [1,2,3]){for(let j=0;j<n;j++){let e={pointerId:1,button:0,clientX:310,clientY:88};cv.onpointerdown(e);cv.onpointerup(e)}if(n<3)cb();assert.equal(a.k,['','star','fire','combo'][n])}
start('idle');auto=true;for(let i=0;i<1600;i++){tick(16);draw()}
console.log('Run / inputs / hit / miss / cancel / chain / auto OK')
`,c)
;(async()=>{
let d=await sharp('run.webp').raw().toBuffer()
for(let i=0;i<24;i++){let count=0;for(let y=0;y<160;y++)for(let x=0;x<160;x++){let a=d[((Math.floor(i/6)*160+y)*960+i%6*160+x)*4+3];if(a>32){count++;assert(x&&x<159&&y&&y<159,'edge '+i)}}assert(count>2000)}
assert.equal((await sharp('cycle.webp',{animated:true}).metadata()).pages,24)
console.log('24 cells OK')
})()

