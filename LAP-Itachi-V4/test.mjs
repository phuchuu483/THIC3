import {canDuel,fighters} from '../pixel-pets.mjs'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import vm from 'node:vm'
const itachi={sheet:'Itachi',team:'ninja'}
for(const rival of fighters){
 const ok=['Sasuke','Naruto'].includes(rival.sheet)
 assert.equal(canDuel(itachi,rival),ok)
 assert.equal(canDuel(rival,itachi),ok)
}
const stub={getContext:()=>({}),setAttribute(){}}
const dom={}
const env={canDuel,fighters,atlases:[],assert,console,launchMs:610,contact:1210,end:1990,ninjaSkill:()=>({name:'test'}),Image:class{},window:{},matchMedia:()=>({}),document:{querySelector:()=>({...stub}),querySelectorAll:()=>[],getElementById:id=>dom[id]??={...stub}},clearTimeout(){}}
vm.runInNewContext(readFileSync(new URL('arena.js',import.meta.url),'utf8').replace(/^import .*$/gm,'').split('Promise.all([base.decode()')[0]+`
for(const name of ['Naruto','Sasuke'])for(let i=0;i<3;i++)for(const dt of [10,20,87]){
 select(i);reset(name,true)
 for(let j=0;j<60000/dt&&!winner;j++)tick(dt)
 console.log(name,i,dt,winner,hp,enemyHP)
 assert(winner);assert(hp===0||enemyHP===0);assert(hp<100&&enemyHP<100)
 const endHP=[hp,enemyHP];tick(2000);assert.deepEqual(endHP,[hp,enemyHP])
 reset(name);assert.equal(hp+enemyHP,200);assert(!shot&&!winner&&!holding)
 started=true;enemyReady=time
 for(let j=0;j<2000&&!winner;j++)tick(20)
 assert.equal(winner,name)
}
select(2);reset('Sasuke');started=true;enemyReady=time;tick(1000);start('star');tick(220);assert.equal(hp,100)
reset('Naruto');started=true;enemyReady=time;tick(850);start('jump');tick(350);tick(20);assert.equal(hp,100)
reset('Sasuke',true);tick(1250);assert(shot);reset('Naruto');assert(!shot&&!started&&!auto&&enemy==='Naruto'&&hp===100&&enemyHP===100);assert.throws(()=>reset('Minato'))
`,env)

