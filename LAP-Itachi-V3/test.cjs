const fs=require('fs'),assert=require('assert/strict'),vm=require('vm')
const dom={},stub={getContext:()=>new Proxy({},{get:()=>()=>({addColorStop(){}})}),setAttribute(){},setPointerCapture(){},getBoundingClientRect:()=>({left:0,top:0,width:640,height:300})}
const c={assert,console,window:{},Image:class{decode(){}},requestAnimationFrame(){},matchMedia:()=>({}),document:{querySelector:()=>({...stub}),querySelectorAll:()=>[],getElementById:id=>dom[id]??={...stub}},clearTimeout(){},setTimeout(fn){c.cb=fn}}
vm.runInNewContext(fs.readFileSync('stage.html','utf8').split('<script>')[1].split('</script>')[0]+`
function play(ms){for(let t=0;t<ms;t+=20*rate){tick(Math.min(ms-t,20*rate));draw()}}
for(mirror of [false,true])for(rate of [1,.5]){
 dark=mirror
 for(let dest of [2,0,1,0,2,1,2,0]){
 change(dest);play(2250);assert.equal(form,dest);assert.equal(a.k,'idle')
 }
 for(let i=0;i<3;i++){
 select(i)
 start('run');play(1620);start('run');play(1200);assert.equal(a.k,'idle')
 for(let k of keys){
 let [l,h,end]=timing[k];start(k);hits=0
 if(holding){play(4000);assert.equal(a.t,609);assert.ok(!a.fired);release()}
 play(h-a.t+6);play(30);assert.equal(hits,1);play(end);assert.equal(a.k,'idle')
 start(k);release();tick(l+2);aim.y-=100;play(h-l);assert.equal(hits,1);aim.y+=100
 start(k);tick(80);start('hurt');play(1000);assert.equal(hits,1)
 start(k);release();tick(h+35);draw();assert.equal(hits,2);tick(end)
 }
 aim={x:250,y:175};start('combo');hits=0;play(1200);assert.equal(hits,3);play(800);start('combo');assert.equal(a.k,'idle');tick(901)
 aim.x=540;start('combo');play(1150);assert.equal(a.n,1);assert.equal(hits,3);tick(2500);tick(1000)
 start('idle');auto=true;play(14000);start('idle')
 }
}
console.log('All forms / 9 skills / loops / cancel / hold / hit / miss / chain / auto passed')
`,c)

