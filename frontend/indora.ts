type Brush=CanvasRenderingContext2D

function facet(c:Brush,fill:string|CanvasGradient,edge:string,...points:number[]){
  c.beginPath()
  for(let i=0;i<points.length;i+=2)c.lineTo(points[i],points[i+1])
  c.closePath()
  c.fillStyle=fill;c.fill()
  c.strokeStyle=edge;c.lineWidth=1.4;c.stroke()
}

// Draw the full avatar behind the pet. Fit the outer wings independently
// on narrow screens so the helmet and armor retain their proportions.
export function guardian(c:Brush,image:HTMLImageElement,x:number,ground:number,size:number,width:number,alpha:number,time:number){
  if(!image.naturalWidth||alpha<=0)return
  const h=size*2.32
  const body=h*.96
  const wing=Math.min((width-body)/2,h*1.02)
  const y=ground-h
  const w=image.naturalWidth
  c.save()
  c.globalAlpha=.92*alpha
  c.imageSmoothingEnabled=true
  c.shadowColor='#983cff'
  c.shadowBlur=7
  c.drawImage(image,w*.34,0,w*.32,image.naturalHeight,x-body/2,y,body,h)
  for(const side of [-1,1]){
    const offset=side<0?-body/2-wing:body/2
    c.drawImage(image,side<0?0:w*.66,0,w*.34,image.naturalHeight,x+offset,y,wing,h)
    for(let j=0;j<12;j++){
      const p=(j*.37+time*.00049)%1
      c.fillStyle=j%2?'#fff':'#d8aeff'
      c.fillRect(x+side*(.21+1.55*((j*7)%13)/13)*size,ground-h*p,2,2)
    }
  }
  c.restore()
}

export function energyBow(c:Brush,x:number,ground:number,size:number,power:number,angle:number){
  c.save()
  c.translate(x,ground)
  c.scale(size/100,size/100)
  c.lineJoin='round'
  c.shadowColor='#7735ff';c.shadowBlur=4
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
