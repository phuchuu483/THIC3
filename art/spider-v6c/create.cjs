const fs=require('fs')
let s=fs.readFileSync('../spider-v6b/model.cjs','utf8')
s=s.slice(0,s.indexOf('const boot='))+s.slice(s.indexOf('const shoulder='))
s=s.replace('19+4*(1-Math.cos(bend)):23','16+3*(1-Math.cos(bend)):20').replace('side*27','side*23').replace('side*31','side*26').replace('side*23),k','side*20),k').replace('low(12,side*24),a(-18,side*23),a(2,side*16)','low(11,side*21),a(-23,side*19),a(-15,side*17)')
s=s.replace(' const outline=',` // The cuff follows the calf. The toes rotate around the ankle.
 const footAngle=angle*Math.PI/180
 const toe=(x,y)=>offset(ankle,x*flip,y,footAngle)
 const cuff=(r,n)=>a(r,-flip*n)
 const front='C'+cuff(-4,15)+' '+toe(15,2)+' '+toe(24,4)+'Q'+toe(42,7)+' '+toe(42,19)+'L'+toe(39,24)+'L'+toe(-19,24)+'Q'+toe(-23,19)+' '+toe(-19,10)+'Q'+cuff(0,-14)+' '+cuff(-15,-17)
 const reverse='Q'+cuff(0,-14)+' '+toe(-19,10)+'Q'+toe(-23,19)+' '+toe(-19,24)+'L'+toe(39,24)+'L'+toe(42,19)+'Q'+toe(42,7)+' '+toe(24,4)+'C'+toe(15,2)+' '+cuff(-4,15)+' '+cuff(-15,17)
 const seam='Q'+cuff(-9,0)+' '+cuff(-15,17)
 const shoe='M'+cuff(-15,-17)+seam+front+'Z'
 const details=p(shoe,red)+p('M'+cuff(-14,-16)+'L'+toe(-4,6)+'L'+toe(16,6)+'L'+toe(4,11)+'L'+toe(12,18)+'L'+toe(-23,20)+'Z',wine)+
 at(...ankle,p('M-23 16Q5 19 44 16V26H-23Z',ink)+l('M-14 20H25','#56536c',2)+p('M15 6Q27 4 36 13L24 9Z',light),angle,flip,1)+
 l('M'+cuff(-15,-17)+seam,ink,3)+l('M'+cuff(-13,-6)+'L'+toe(-6,5)+'L'+toe(-11,16)+'M'+cuff(-13,6)+'L'+toe(6,5)+'L'+toe(12,16)+'M'+toe(20,3)+'L'+toe(28,17)+'M'+cuff(-5,-18)+'Q'+toe(-3,9)+' '+toe(18,1),silk,1.6)
 const outline=`).replace("+'Q'+a(20,0)+' '+J","+(flip===1?front:reverse)").replace("+'</g>'+\n l(outline,ink,6)+at(...ankle,at(0,27,boot),angle,flip*.9,.9)","+details+'</g>'+\n l(outline,ink,6)")
s=s.replace('torso,a)','torso,a,.81,.94)').replace('10,-179','8,-165').replace('.816,.813','.704,.718').replace('dark,6),a)','dark,6),a,.81,.85)').replace('pivot(31','pivot(25').replace('pivot(-31','pivot(-25').replace('55,-76','46,-71').replace('-60,-70','-49,-66').replace('23,19','20,17').replace('flip*12,flip,1','flip*12,flip*.88,.9').replace('21,18,true','19,16,true').replaceAll('1.28:.78','1.2:.71').replace('247,-67','247,-84').replace('330,39','330,72')
fs.writeFileSync('model.cjs',s)
