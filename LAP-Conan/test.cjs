const fs=require('fs'),assert=require('assert/strict'),vm=require('vm'),sharp=require('sharp')
const elements={},stub={getContext:()=>new Proxy({},{get:()=>()=>({addColorStop(){}})}),children:[{setAttribute(){}},{setAttribute(){}},{setAttribute(){}}],setAttribute(){},style:{}}
const c={assert,console,window:{},Image:class{decode(){}},requestAnimationFrame(){},matchMedia:()=>({}),document:{querySelector:()=>stub,getElementById:id=>elements[id]??={...stub}},clearTimeout(){},setTimeout(fn){c.cTimer=fn}}
vm.runInNewContext(fs.readFileSync('stage.html','utf8').split('<script>')[1].split('</script>')[0]+`
for(mirror of [false,true])for(rate of [1,.5]){
 night=mirror
 for(let j=0;j<3;j++){
 let before=total;demo()
 for(let n=0;n<24000;n+=20*rate){tick(20*rate);draw()}
 assert.equal(total,before+9);assert.equal(form,0);assert.equal(action.kind,'idle')
 }
 for(let f=0;f<3;f++)for(let n=0;n<3;n++){
 form=f;target={x:530,y:215};manual(n)
 let [,l,h,e]=skills[f][n],before=total
 if(n===2){tick(8000);assert.equal(action.t,f===0?210:l-1);assert.equal(action.fired,0);release()}
 tick(h-action.t+1);tick(30);assert.equal(action.fired,1);assert.equal(total,before+1)
 manual(n);release();tick(l+1);target.x=325;tick(h-l);assert.equal(action.ok,false);assert.equal(total,before+1)
 manual(n);tick(100);halt();tick(e);assert.equal(total,before+1)
 }
}
console.log('12 demo loops, 9 skills, 2 directions, both speeds: OK')
form=0
canvas.setPointerCapture=()=>{}
for(const width of [360,920])for(mirror of [false,true]){
 canvas.getBoundingClientRect=()=>({left:10,top:40,right:10+width,bottom:40+width/2,width,height:width/2})
 const mouse=(x,y)=>({pointerId:5,button:0,clientX:10+x*width/720,clientY:40+y*width/720})
 for(const [x,y] of [[18,19],[690,320],[550,50],[140,310],[345,208]]){
  halt()
  canvas.onpointerdown(mouse(400,200));cTimer()
  tick(5000);draw()
  assert.equal(action.t,210);assert.equal(action.fired,0)
  canvas.onpointermove(mouse(200,160))
  canvas.onpointerup(mouse(x,y))
  canvas.onpointermove(mouse(600,88))
  const p=action.mark
  assert(Math.abs(p.x-(mirror?720-x:x))<.001&&Math.abs(p.y-y)<.001)
  tick(230);draw();assert.equal(kickPath(action.t,p)[1],Y-13)
  tick(169);assert.equal(action.fired,0)
  tick(1);draw();assert.equal(action.fired,1)
  tick(600);draw();assert.equal(action.fired,1)
  assert(Math.hypot(kickPath(1210,p)[0]-p.x,kickPath(1210,p)[1]-p.y)<.001)
 }
}
console.log('20 pointer releases including the edges and reverse direction: OK')
mirror=false
const rect=canvas.getBoundingClientRect()
const mouse=(x,y)=>({pointerId:6,button:0,clientX:rect.left+x*rect.width/720,clientY:rect.top+y*rect.height/360})
const button=$('hold')
button.setPointerCapture=()=>{}
button.onpointerdown(mouse(200,430))
button.onpointermove(mouse(610,75))
button.onpointerup(mouse(600,90))
assert(Math.hypot(action.mark.x-600,action.mark.y-90)<.001)
tick(610);assert.equal(action.fired,1)
halt()
target={x:562,y:215}
canvas.onpointerdown(mouse(562,215))
canvas.onpointermove(mouse(450,165))
canvas.onpointerup(mouse(450,165))
tick(1200);assert.equal(action.kind,'idle')
assert(Math.hypot(target.x-450,target.y-165)<.001)
canvas.onpointerdown(mouse(450,165));cTimer()
canvas.onpointercancel(mouse(450,165));tick(1300)
assert.equal(action.kind,'idle')
console.log('Button drag, target drag and pointer cancellation: OK')
`,c)
for(let name of ['teen','child'])sharp(name+'.webp').raw().toBuffer().then(d=>{
 for(let i=0;i<16;i++)for(let y=0;y<192;y++)for(let x=0;x<192;x++){
 if(x===0||x===191||y===0||y===191)assert(d[((Math.floor(i/4)*192+y)*768+(i%4)*192+x)*4+3]<100,name+' edge '+i)
 }
 console.log(name,'OK')
})

