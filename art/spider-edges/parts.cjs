const hand=at(-302,-119,shape('M252 129Q265 118 266 115'+fingers+'L265 146Z',palmLight,red))
const shoe=at(-302,-290,shape('M260 298Q265 291 271 290'+bootEnd+'Q256 308 260 298Z',bootDetail,red))
const pi=Math.PI
function step(t){
 const v=t-Math.floor(t)
 if(v<.5)return {high:1-2*v,away:0}
 const f=2*v-1
 return {high:f*f*(3-2*f),away:Math.sin(pi*f)**2}
}
function limb(x,y,k,h,a,b,r,m,t){
 const angle=Math.atan2(h-y,k-x),end=Math.atan2(b-h,a-k)
 const unit=(u,v,w,rot,side)=>[u+side*w*Math.sin(rot),v-side*w*Math.cos(rot)].join(' ')
 const d=unit(x,y,r,angle,1),e=unit(x,y,r,angle,-1)
 const j=unit(k,h,m,angle,1),q=unit(k,h,m,angle,-1)
 const u=unit(k,h,m,end,1),v=unit(k,h,m,end,-1)
 const far=unit(a,b,t,end,1),lower=unit(a,b,t,end,-1)
 const turn=Math.sin(end-angle)>0
 const mid=unit((x+k)/2,(y+h)/2,r+3,angle,1)
 const mid2=unit((a+k)/2,(b+h)/2,m+2,end,-1)
 const bisect=angle+Math.atan2(Math.sin(end-angle),Math.cos(end-angle))/2
 const a1=turn?'Q'+mid+' '+j+'A'+m+' '+m+' 0 0 1 '+u:'Q'+mid+' '+unit(k,h,m,bisect,1)
 const a2=!turn?'Q'+mid2+' '+v+'A'+m+' '+m+' 0 0 1 '+q:'Q'+mid2+' '+unit(k,h,m,bisect,-1)
 return 'M'+d+a1+'L'+far+'A'+t+' '+t+' 0 0 1 '+lower+a2+'L'+e+'A'+r+' '+r+' 0 0 1 '+d+'Z'
}
function reach(t,near){
 const {high:h,away}=step(t)
 const x=302-41*away,y=187-93*h
 const sx=near?144:201,sy=183
 const ex=(near?179:220)+(near?45:18)*h-12*away,ey=(near?225:201)-52*h
 const a=x-34,b=y+15
