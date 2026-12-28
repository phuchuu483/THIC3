type Brush=CanvasRenderingContext2D

function facet(c:Brush,fill:string,edge:string,...points:number[]){
  c.beginPath()
  for(let i=0;i<points.length;i+=2)c.lineTo(points[i],points[i+1])
  c.closePath()
  c.fillStyle=fill;c.fill()
  c.strokeStyle=edge;c.lineWidth=1.4;c.stroke()
}

// A layered energy shield opens from the shoulders, leaving the pet visible.
export function wingGuard(c:Brush,x:number,ground:number,size:number,power:number,time:number,angle:number){
  c.save()
  c.translate(x,ground)
  const scale=size/100
  c.scale(scale,scale)
  c.lineJoin='round'
  c.shadowColor='#802cff';c.shadowBlur=6
  const spread=.54+.46*Math.min(1,power*4)
  for(const side of [-1,1]){
    c.save();c.scale(side,1)
    c.save();c.translate(25,-98);c.scale(spread,spread)
    c.rotate(.034*Math.sin(time*.005))
    for(let i=5;i>=0;i--){
      const reach=112-i*10,tip=-92+i*25
      facet(c,'#4814aaba','#b580ff',0,0,reach*.55,tip*.6-13,reach,tip,reach-16,tip+23,17,27)
      facet(c,'#9b56ffbb','#ebbaff',9,8,reach-6,tip+6,reach-19,tip+18)
    }
    c.restore()
    facet(c,'#4616ac99','#daaaff',0,-142,52,-119,42,-70,31,-48,0,-69)
    for(let i=0;i<3;i++){
      const y=-108+i*14
      facet(c,'#5220a8cc','#cc94ff',21,y,56,y-18,73,y+6,46,y+1,32,y+14)
    }
    for(let i=0;i<3;i++){
      const y=-53+i*13
      facet(c,'#6623b884','#ac7aff',24,y,40,y-6,52,y+19,29,y+10)
    }
    c.restore()
  }
  facet(c,'#6e23c8','#e2adff',0,-158,15,-126,0,-102,-15,-126)
  facet(c,'#edffff','#7eefff',0,-144,6,-126,0,-115,-6,-126)
  c.translate(0,-105);c.rotate(angle)
  const pull=12+power*42
  for(const side of [-1,1]){
    c.save();c.scale(1,side)
    c.beginPath();c.moveTo(-pull,0);c.lineTo(-13,63)
    c.lineWidth=1.5;c.strokeStyle='#edfbff';c.stroke()
    facet(c,'#7432d7','#d5c6ff',12,0,8,27,-19,71,7,52,23,22,20,0)
    facet(c,'#b3ffff','#fff',15,5,12,30,0,48,18,27)
    c.restore()
  }
  c.restore()
}

export function arrow(c:Brush,r:number,time:number){
  c.save()
  c.scale(r/40,r/40)
  c.lineJoin='round'
  facet(c,'#7325ee','#f6dfff',-54,-12,-23,-4,12,-4,2,-19,47,0,2,19,12,4,-23,4,-54,12,-43,0)
  facet(c,'#b6fbff','#fff',-47,0,17,-2,11,-10,40,0,11,10,17,2)
  for(const side of [-1,1]){
    c.beginPath();c.moveTo(-65,0)
    for(let i=1;i<=12;i++)c.lineTo(-65+i*9,side*(i%2?3:12+7*Math.sin(i*7+Math.floor(time/75))))
    c.strokeStyle='#8f55ff';c.lineWidth=4;c.stroke()
    c.strokeStyle='#dfffff';c.lineWidth=1.6;c.stroke()
  }
  c.restore()
}
