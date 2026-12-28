type Brush=CanvasRenderingContext2D

function facet(c:Brush,fill:string|CanvasGradient,edge:string,...points:number[]){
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
  c.shadowColor='#7735ff';c.shadowBlur=4
  const spread=.55+.45*Math.min(1,power*3)
  const armor=c.createLinearGradient(0,-177,0,-34)
  armor.addColorStop(0,'#ba7eff');armor.addColorStop(.52,'#5122ae');armor.addColorStop(1,'#230948')
  // Halo and inset facets sit above the bow so the crest stays readable.
  c.beginPath();c.arc(0,-166,40,0,Math.PI*2)
  c.strokeStyle='#fac9ff';c.lineWidth=2;c.stroke()
  for(const side of [-1,1]){
    c.save();c.scale(side,1)
    c.save();c.translate(36,-113);c.scale(spread,spread)
    c.rotate(.045*Math.sin(time*.005))
    for(let i=5;i>=0;i--){
      const u=112-i*9,v=-110+i*28
      facet(c,'#361575ed','#a880ff',0,0,u*.58,v*.6-10,u,v,u-7,v+25,u*.68,v*.7+23,8,37)
      facet(c,'#7543d9','#ac8aff',8,14,u*.67,v*.72+2,u-3,v+6,u-18,v+25)
      facet(c,'#edd7ff','#c38aff',u-3,v+5,u-14,v+22,u-25,v+26)
    }
    c.restore()
    facet(c,armor,'#deaaff',0,-151,43,-135,39,-83,0,-93)
    // Overlapping shoulder and hip plates.
    for(let i=2;i>=0;i--){
      const y=-133+i*14
      facet(c,armor,'#c397ff',24,y,55,y-14,80,y+12,49,y+5,32,y+17)
      facet(c,'#a473ff','#d6aaff',29,y+2,56,y-9,70,y+5,53,y-4)
      const k=-71+i*15
      facet(c,armor,'#a780fa',33,k,54,k-4,67,k+22,40,k+14)
    }
    facet(c,armor,'#d19cff',0,-198,24,-177,27,-159,16,-135,0,-127)
    facet(c,'#421475','#e2abff',4,-173,24,-186,46,-208,33,-174,13,-154)
    facet(c,'#1c0b42','#b874ff',1,-161,23,-169,17,-145,0,-133)
    facet(c,'#fff8be','#ffb445',5,-157,19,-162,13,-155,6,-154)
    facet(c,'#8544d5','#daaeff',1,-146,18,-151,9,-139,0,-132)
    c.restore()
  }
  facet(c,'#ffd67d','#ffefc5',0,-194,6,-173,0,-163,-6,-173)
  c.translate(0,-115);c.rotate(angle)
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
  c.scale(r/49,r/49)
  c.lineJoin='round'
  facet(c,'#7325ee','#f6dfff',-54,-12,-23,-4,12,-4,2,-19,47,0,2,19,12,4,-23,4,-54,12,-43,0)
  facet(c,'#b6fbff','#fff',-47,0,17,-2,11,-10,40,0,11,10,17,2)
  for(const side of [-1,1]){
    c.beginPath();c.moveTo(-65,0)
    for(let i=1;i<=12;i++)c.lineTo(-65+i*9,side*(i%2?2:7+4*Math.sin(i*7+Math.floor(time/75))))
    c.strokeStyle='#8f55ff';c.lineWidth=4;c.stroke()
    c.strokeStyle='#dfffff';c.lineWidth=1.6;c.stroke()
  }
  c.restore()
}
