const clamp=(x,l,h)=>Math.max(l,Math.min(h,x));
export async function mountRivals(root, enabled, signal, overControl) {
    if (signal.aborted)
        return;
    // Layout is sampled once for all pets, in viewport coordinates.
    function measureTracks() {
        const W=innerWidth,H=innerHeight, main=document.getElementById('main-content');
        const edge=clamp(main?.getBoundingClientRect().left||0,0,Math.max(0,W-280));
        const top=Math.max(68,document.querySelector('.topbar,.ph-head')?.getBoundingClientRect().bottom||0);
        const floor=H-(W<720?84:28);
        const size=Math.min(W<720?75:102,(W-edge)/3,Math.max(40,(floor-top)/5));
        const paths=[];
        const selector='.course-cover,.wh-panel:not(.wh-stats),.wh-stats > [data-metric],.ic3-cards > article,.tile,article,.tp-hero,.ic3-hero,.wh-hero,.student-lessons,.wh-grid > section';
        for(const el of main?.querySelectorAll(selector)??[]){
            const r=el.getBoundingClientRect();
            const left=Math.max(edge,r.left)+size*.46,right=Math.min(W,r.right)-size*.46;
            if(r.height<30||r.top<top+size||r.top>floor-6||right-left<size*.35)continue;
            if(paths.some(a=>Math.abs(a.y-r.top)<3&&Math.abs(a.left-left)<4&&Math.abs(a.right-right)<4))continue;
            paths.push({el,left,right,y:r.top});
        }
        paths.sort((a,b)=>a.y-b.y||a.left-b.left);
        if(!paths.length) paths.push({el:null,left:edge+size*.5,right:W-size*.5,y:floor-8});
        return paths;
    }
    let paths=[],dirty=true,checkAt=0;
    function refresh(time){
        if(dirty||time>=checkAt){
            dirty=false;
            checkAt=time+550;
            paths=measureTracks();
        }
        return paths;
    }
    const invalidate=()=>{dirty=true};
    document.addEventListener('scroll',invalidate,{capture:true,passive:true,signal});
    window.addEventListener('resize',invalidate,{signal});
    const observer=new ResizeObserver(invalidate);
    const main=document.getElementById('main-content');
    if(main)observer.observe(main);
    signal.addEventListener('abort',()=>observer.disconnect(),{once:true});
    // Distinct owners keep a short card from being selected twice.
    const owners=new Map();
    const shared={refresh,owners};
    // Hide all pairs while a dialog covers the home page.
    shared.visible=()=>{
        const covered=!!document.querySelector('dialog[open],[aria-modal=true]:not([hidden])');
        root.style.visibility=covered?'hidden':'visible';
        return !covered;
    };
    await Promise.all(['fusion','classic','ninja'].map(team=>mountPair(root,enabled,signal,overControl,shared,team)));
}

async function mountPair(root,enabled,signal,overControl,shared,team){
    const classic=team==='classic', ninja=team==='ninja', fusion=team==='fusion';
    const lane=fusion?.19:ninja?.51:.83;
    const options = { signal }, canvas = document.createElement('canvas'), ctx = canvas.getContext('2d');
    const names = ninja ? ['Naruto','Sasuke'] : classic ? ['Vegeta','Goku'] : ['Vegeto', 'Black Goku'], tau = 2 * Math.PI, dist = Math.hypot, clamp = (x, l, h) => Math.max(l, Math.min(h, x));
    const [first,second,...runs] = await Promise.all((ninja?names:classic?['Vegeta','Goku','run-v','run-g']:['Vegeto','Rose','run-v']).map(async (name) => {
        const im = new Image();
        im.src = '/assets/duo-' + name + '.webp';
        await im.decode();
        return im;
    }));
    if (signal.aborted || !ctx)
        return;
    const sheets=[first,second];
    // Vegeto uses one row per form. Rosé uses all four rows for poses.
    const cells = sheets.map((image, i) => ({
        columns: ninja ? 6 : classic || i === 0 ? 8 : 4,
        width: image.width / (ninja ? 6 : classic || i === 0 ? 8 : 4),
        height: image.height / (ninja?3:4)
    }));
    const colors = ninja ? [['#00caff','#36e5ff','#ff4120'],['#308aff','#b120fd','#995aff']] : classic ? [['#ffcf17','#ff9827','#fa324b','#b051ff'],['#ffcf17','#ff9827','#fa324b','#a9e7ff']] : [
        ['#ffd65c', '#ff603e', '#3feaff', '#ff425d'],
        ['#ff62b6', '#ac68ff', '#e53393', '#ffc2ef']
    ];
    // Cache palette variants once. Preserve skin, clothing and transparent edges.
    const variants = [sheets[1]];
    function blackForm(form) {
        if (variants[form]) return variants[form];
        const atlas = document.createElement('canvas');
        atlas.width = sheets[1].width;
        atlas.height = sheets[1].height;
        const g = atlas.getContext('2d');
        if (!g) return sheets[1];
        g.drawImage(sheets[1], 0, 0);
        const pixels = g.getImageData(0, 0, atlas.width, atlas.height);
        const rgba = pixels.data;
        for (let i = 0; i < rgba.length; i += 4) {
            const y = Math.floor(i / 4 / atlas.width) % cells[1].height;
            if (y > cells[1].height * .61 || !rgba[i+3]) continue;
            const r = rgba[i], green = rgba[i+1], b = rgba[i+2];
            if (b < green + 6 || r < green + 14 || r < 70) continue;
            if (form === 1) {
                rgba[i] = (green + r) / 2;
                rgba[i+2] = r;
            } else if (form === 2) {
                const shade = 12 + green * .28;
                rgba[i] = shade;
                rgba[i+1] = shade * .79;
                rgba[i+2] = shade * 1.35;
            } else {
                rgba[i] = r;
                rgba[i+1] = green * .4 + r * .56;
                rgba[i+2] = r;
            }
        }
        g.putImageData(pixels, 0, 0);
        variants[form] = atlas;
        return atlas;
    }
    root.append(canvas);
    let W = 0, H = 0, S = 0, edge = 0, top = 0, pets = [], drag = null, fx = [], prev = 0, now = 0, raf = 0;
    function size() {
        const content = document.getElementById('main-content');
        edge = clamp(content?.getBoundingClientRect().left || 0, 0, Math.max(0, innerWidth - 280));
        top = Math.max(68, document.querySelector('.topbar,.ph-head')?.getBoundingClientRect().bottom || 0);
        W = innerWidth - edge;
        H = Math.max(1, innerHeight - top - (innerWidth < 720 ? 84 : 28));
        S = Math.min(innerWidth < 720 ? 75 : 102, W / 3, Math.max(40, H / 5));
        const scale = Math.min(devicePixelRatio || 1, 1.5);
        canvas.width = W * scale;
        canvas.height = H * scale;
        Object.assign(canvas.style, { left: edge + 'px', top: top + 'px', width: W + 'px', height: H + 'px' });
        ctx.setTransform(scale, 0, 0, scale, 0, 0);
        ctx.imageSmoothingEnabled = false;
        canvas.hidden = H < 170;
        pets.forEach(bound);
    }
    function bound(p) { p.x = clamp(p.x, S * .45, W - S * .45); p.y = clamp(p.y, S * .53 + 12, H - S * .49 - 16); }
    function reset() { pets = names.map((name, i) => ({ i, name, x: W * (i ? .76 : .24), y: H * lane, dir: i ? -1 : 1, row: 0, state: 'idle', until: 0, since: 0, vx: 0, vy: 0, tap: -500, tilt: 0, goal: 0 })); pets.forEach(bound); }
    // Fit the opaque sprite, not the transparent cell. Use the same body
    // envelope for equivalent poses and anchor running frames at the soles.
    const boundsCache=new WeakMap();
    function spriteBounds(image,sx,sy,w,h){
        let cache=boundsCache.get(image);
        if(!cache){cache=new Map();boundsCache.set(image,cache)}
        const key=sy*image.width+sx;
        if(cache.has(key))return cache.get(key);
        const scratch=document.createElement('canvas');
        scratch.width=w;scratch.height=h;
        const g=scratch.getContext('2d');
        g.drawImage(image,sx,sy,w,h,0,0,w,h);
        const rgba=g.getImageData(0,0,w,h).data;
        let l=w,r=-1,t=h,b=-1;
        for(let y=0;y<h;y++)for(let x=0;x<w;x++){
            if(rgba[(y*w+x)*4+3]<110)continue;
            l=Math.min(x,l);r=Math.max(x,r);t=Math.min(y,t);b=Math.max(y,b);
        }
        const rect=r<0?[sx,sy,w,h]:[sx+l,sy+t,r-l+1,b-t+1];
        cache.set(key,rect);
        return rect;
    }
    function paintSprite(p,idx,rose){
        const cell=cells[p.i];
        if(ninja){
            // Atlas columns: guard, stride A/B, punch, kick, cast.
            const running=p.stride || p.running && p.state==='idle' && !round && !morph;
            const frame=p.chakra && idx===7 && p.i ? 3 : running ? 1+Math.floor(now/(p.stride?95:110))%2 : [0,3,4,0,1,0,3,5][idx];
            const image=sheets[p.i];
            const [x,y,w,h]=spriteBounds(image,frame*cell.width,p.row*cell.height,cell.width,cell.height);
            const height=S*(running?.85:idx===5?.78:idx===4?.81:.89);
            const width=Math.min(S*1.22,height*w/h);
            const bottom=running||idx===5?S*.445:height/2;
            // Sasuke's guard faces right in the atlas. All other Sasuke frames face left.
            if(idx===3)ctx.rotate(p.i?.23:-.23);
            ctx.save();
            if(p.i===1 && frame===0)ctx.scale(-1,1);
            ctx.drawImage(image,x,y,w,h,-width/2,bottom-height,width,height);
            ctx.restore();
            if(p.chakra)chakra(p,idx===7?3:frame);
            return;
        }
        const row=rose?Math.floor(idx/cell.columns):p.row;
        const image=rose?blackForm(p.row):sheets[p.i];
        const [x,y,w,h]=spriteBounds(image,idx%cell.columns*cell.width,row*cell.height,cell.width,cell.height);
        const running=p.running && p.state==='idle' && !round && !morph;
        const flying=idx===(rose?12:4);
        const height=S*(flying?.82:.89);
        const width=S*(flying?.97:idx===0?.64:clamp(w/h*.91,.62,1.04));
        if(!running){
            ctx.drawImage(image,x,y,w,h,-width/2,-height/2,width,height);
            return;
        }
        const frame=Math.floor(now/100)%4;
        const runner=classic?runs[p.i]:runs[0];
        const [rx,ry,rw,rh]=spriteBounds(runner,frame*96,(classic?p.row:0)*96,96,96);
        const stride=S*(frame%2?.64:.82);
        const rise=frame%2?S*.025:0;
        if(classic){
            ctx.drawImage(runner,rx,ry,rw,rh,-stride/2,-height/2+rise,stride,height-rise);
        }else{
            // Use the navy trouser / white boot stride below the fighter's own belt.
            const waist=height*.16;
            ctx.save();
            if(rose){ctx.scale(-1,1);ctx.filter='grayscale(1) brightness(0.82)'}
            ctx.drawImage(runner,rx,ry+rh*.65,rw,rh*.35,-stride/2,waist,stride,height/2-waist);
            ctx.restore();
            ctx.save();
            ctx.translate(0,waist+rise);
            ctx.rotate(rose?-.12:.12);
            ctx.drawImage(image,x,y,w,h*.69,-width/2,-height*.67,width,height*.69);
            ctx.restore();
        }
    }
    function leavePath(p){
        p.running=false;
        p.path=null;
        p.jump=null;
        shared.owners.delete(p);
    }
    function choosePath(p,paths){
        const index=(classic?2:ninja?4:0)+p.i;
        const occupied=new Set(shared.owners.values());
        let candidates=paths.filter(a=>!occupied.has(a.el));
        if(!candidates.length)candidates=paths;
        const path=candidates[(index+(p.turn||0))%candidates.length];
        const left=path.left-edge,right=path.right-edge;
        p.path=path;
        shared.owners.set(p,path.el);
        p.turn=(p.turn||0)+1;
        const fromLeft=p.x<=(left+right)/2;
        p.dir=fromLeft?1:-1;
        const x=fromLeft?left:right, y=path.y-top-S*.445;
        const distance=dist(p.x-x,p.y-y);
        p.jump={x:p.x,y:p.y,start:now,fromLeft,duration:clamp(distance*1.4,240,880),fly:distance>S*3.5};
        p.laps=0;
    }
    function roam(dt){
        if(round)return;
        const paths=shared.refresh(now);
        for(const p of pets){
            if(p.state!=='idle'||drag?.p===p){leavePath(p);continue}
            delete p.pose;
            let path=p.path&&paths.find(a=>a.el===p.path.el);
            if(!path){
                leavePath(p);
                choosePath(p,paths);
                path=p.path;
            }
            const left=path.left-edge,right=path.right-edge,y=path.y-top-S*.445;
            if(p.jump){
                const j=p.jump,u=unit((now-j.start)/j.duration);
                const x=j.fromLeft?left:right;
                p.running=false;
                p.dir=x>=j.x?1:-1;
                p.pose=j.fly?pose(p,4,12):pose(p,6,4);
                p.x=mix(j.x,x,smooth(u));
                p.y=mix(j.y,y,u)-S*.46*Math.sin(u*Math.PI);
                bound(p);
                if(u>=1){p.jump=null;p.dir=j.fromLeft?1:-1}
                continue;
            }
            p.running=true;
            p.y=y;
            p.x=clamp(p.x+p.dir*dt*S*1.45,left,right);
            if(p.x===left||p.x===right){
                p.dir=p.x===left?1:-1;
                if(++p.laps>=2 && paths.length>1)leavePath(p);
            }
        }
    }
    let grabs = 0;
    function react() {
        const d = drag;
        if (!d?.rival)
            return;
        const p = d.p, q = d.rival, s = (now - d.start) / 1000;
        if (s < .22)
            return;
        if (!d.kind) {
            d.kind = grabs++ % 2 ? 'charge' : 'laugh';
            act(q, d.kind, d.kind === 'laugh' ? 1860 : 2000);
        }
        q.dir = p.x >= q.x ? 1 : -1;
        if (d.kind === 'laugh')
            return;
        let a = s - .22, col = color(q);
        const melee=ninja && q.row===0;
        if (!melee && a < .6) {
            q.x -= q.dir * Math.max(0, 1.6 * S - Math.abs(p.x - q.x)) * .11;
            bound(q);
        }
        if(melee){
            const u=unit((a-.52)/.6);
            if(!d.origin){
                d.origin=[q.x,q.y];
                d.side=q.x<p.x?-1:1;
            }
            if(p.x<S*1.05)d.side=1;
            if(p.x>W-S*1.05)d.side=-1;
            const side=d.side;
            q.dir=-side;
            const back=unit(a/.52)*Math.max(0,S*1.85-Math.abs(d.origin[0]-p.x));
            q.x=mix(d.origin[0]+side*back,p.x+side*S*.6,u*u);
            q.y=mix(d.origin[1],p.y,u*u);
            bound(q);
            rushPose(q,u,unit(a/.45));
            if(u===1)star(p.x+side*S*.14,p.y,S*.2);
        }else{
            let X = q.x + q.dir * S * .31, Y = q.y + S * .012, dx = p.x - X, dy = p.y - Y, L = dist(dx, dy);
            q.aim = Math.atan2(dy * q.dir, dx * q.dir);
            if (a > .87)
                act(q, 'fire', 350);
            ctx.save();
            ctx.translate(X, Y);
            ctx.rotate(Math.atan2(dy, dx));
            ctx.shadowColor = col;
            ctx.shadowBlur = 16;
            let r = S * (.045 + .17 * clamp(a / .85, 0, 1) + .01 * Math.cos(a * 40));
            if (a > .87) {
                let len = L * clamp((a - .87) / .22, 0, 1);
                finisher(q,0,0,len,a);
                star(len, 0, S * .21);
            }
            else
                for (let j = 0; j < 16; j++) {
                    let u = j * 2.4 + a * 3, h = r + S * ((j * .31 + 1 - a) % 1) * .38;
                    ctx.fillStyle = j % 2 ? col : 'white';
                    ctx.fillRect(h * Math.cos(u), h * Math.sin(u), 4, 4);
                }
            for (let [rad, c] of [[r, col], [r * .72, 'white']]) {
                ctx.beginPath();
                ctx.fillStyle = c;
                ctx.arc(0, 0, rad, 0, tau);
                ctx.fill();
            }
            ctx.restore();
        }
        if (a >= 1.27) {
            if(melee){clearRush(q);q.aim=0}
            drag = null;
            canvas.style.cursor = 'grab';
            if (canvas.hasPointerCapture?.(d.id))
                canvas.releasePointerCapture(d.id);
            p.dir = -q.dir;
            p.tilt = 0;
            p.vx = p.vy = 0;
            p.drop = [p.x, p.y, q.dir];
            act(p, 'ko', 3000);
            spray(p, col, 42);
            spray(p, '#ffcb49', 16);
            act(q, 'fire', 180);
            wait = 3;
        }
    }
    function fall(p) {
        let a = (now - p.since) / 1000, [x, y, dir] = p.drop, u = clamp(a / .57, 0, 1);
        p.x = x + dir * S * .75 * (1 - (1 - u) ** 2);
        p.y = y + (H - S * .49 - 16 - y) * u * u - S * .45 * Math.sin(u * Math.PI);
        if (a > .57 && a < .87)
            p.y -= S * .11 * Math.sin((a - .57) * Math.PI / .3);
        bound(p);
        if (a >= 2.99) {
            act(p, 'land', 330);
            spray(p, color(p), 10);
        }
    }
    let round = null, wait = ninja ? 8 : classic ? 15 + Math.random()*15 : 3, number = 0;
    function stopFight() {
        morph=null;
        round = null;
        wait = 3;
        for (let p of pets) {
            clearRush(p);
            if (p.state === 'idle')
                p.tilt = 0;
        }
    }
    // One beat pairs a Vegeto pose with its Black Goku equivalent.
    const strikes = {
        jab: [1, 1], cross: [1, 2], kick: [2, 5], high: [2, 6],
        lift: [6, 3], sweep: [2, 7], rush: [4, 12], palm: [7, 13]
    };
    // Positive and negative sides alternate the initiative every match.
    const combos = [
        ['jab', 'cross', 'lift', 'sweep', 'kick', 'palm'],
        ['rush', 'high', 'lift', 'jab', 'cross', 'kick'],
        ['sweep', 'kick', 'high', 'rush', 'lift', 'palm'],
        ['cross', 'palm', 'rush', 'high', 'sweep', 'lift']
    ];
    const turns = [[0,0,0,1,1,1], [1,0,0,1,1,0], [0,0,1,1,0,1], [1,0,1,0,1,0]];
    const mix = (a,b,t) => a + (b-a)*t;
    const unit = t => clamp(t,0,1);
    const smooth = t => t*t*(3-2*t);
    const pose = (p,v,r) => fusion && p.i ? r : v;
    const hitTime = .25;
    const legDuration = 5.4;

    function damage(index, amount) {
        // Only the final clash can end a match.
        round.hp[index] = Math.max(1, round.hp[index]-amount);
    }
    function health() {
        const width = Math.min(80, Math.round(S*.87));
        const y = Math.max(3, Math.round(round.cy - S*1.08));
        for(let i=0;i<2;i++){
            const x = Math.round(W/2 + (i ? .725 : -1.725)*width);
            ctx.fillStyle='#15243fbc';
            ctx.fillRect(x,y,width,7);
            ctx.fillStyle=i ? '#ffb733' : '#ba99ff';
            ctx.fillRect(x+1,y+1,Math.round(round.hp[i]*(width-2)/100),5);
        }
    }
    function orb(x,y,r,col) {
        ctx.save();
        ctx.shadowBlur=12;
        ctx.shadowColor=col;
        for(const [radius,fill] of [[r,col],[r*.57,'white']]){
            ctx.fillStyle=fill;
            ctx.beginPath();
            ctx.arc(x,y,radius,0,tau);
            ctx.fill();
        }
        ctx.restore();
    }
    // Draw in local space so the same attack can track a dragged opponent.
    function finisher(p,x,y,end,t) {
        const length=Math.abs(end-x), col=color(p);
        if(length<1)return;
        ctx.save();
        ctx.translate(x,y);
        ctx.scale(Math.sign(end-x),1);
        ctx.lineCap='round';
        ctx.lineJoin='round';
        ctx.shadowColor=col;
        ctx.shadowBlur=8;
        function stroke(w,ink=col){
            ctx.strokeStyle=ink;
            ctx.lineWidth=w*S;
            ctx.stroke();
        }
        function ray(w,offset=()=>0,core='white'){
            ctx.beginPath();
            for(let n=0;n<=28;n++){
                const u=n/28;
                ctx.lineTo(length*u,offset(u)*S);
            }
            stroke(w);
            stroke(w*.45,core);
        }
        const phase=(n,count)=>(n/count+t*1.5)%1;
        if(ninja){
            if(!p.i && p.row===1){
                // Rasengan and the four wind blades of Rasenshuriken.
                ray(.065,u=>.045*Math.sin(u*15-t*34));
                ctx.translate(length,0);
                ctx.rotate(t*19);
                orb(0,0,S*.15,col);
                for(let i=0;i<4;i++){
                    ctx.rotate(tau/4);
                    ctx.beginPath();
                    ctx.moveTo(0,-S*.1);
                    ctx.quadraticCurveTo(S*.2,-S*.14,S*.34,S*.04);
                    ctx.quadraticCurveTo(S*.12,-S*.04,0,0);
                    ctx.fillStyle='#ebffff';
                    ctx.fill();
                }
            }else if(!p.i){
                // Baryon chakra tails converge on impact.
                for(let i=-2;i<=2;i++)ray(.052,u=>Math.sin(u*Math.PI)*(.095*i+.04*Math.sin(12*u+t*20+i)),'#ffbf39');
            }else if(p.row===1){
                // Amaterasu
                ray(.14,()=>0,'#170b23');
                for(let i=0;i<14;i++){
                    const x=i*length/14,h=S*(.13+.14*phase(i,14));
                    ctx.beginPath();
                    ctx.moveTo(x,0);
                    ctx.quadraticCurveTo(x-S*.09,-h*.5,x+S*.045,-h);
                    ctx.lineTo(x+S*.075,0);
                    ctx.fillStyle='#12071c';
                    stroke(.025);
                    ctx.fill();
                }
            }else{
                // Susanoo arrow
                ray(.095);
                ctx.beginPath();
                ctx.moveTo(length-S*.23,-S*.14);
                ctx.lineTo(length,0);
                ctx.lineTo(length-S*.23,S*.14);
                stroke(.065);
                stroke(.025,'white');
            }
            ctx.restore();
            return;
        }
        if(classic){
            // Vegeta's golden flash / Goku's blue wave retain their original sides.
            const core=p.i?'#87ecff':'#ffdc46';
            const width=[.13,.19,.22,.17][p.row];
            ray(width,()=>0,core);
            for(let i=0;i<3;i++){
                const u=phase(i,3);
                const r=S*(.04+.055*Math.sin(Math.PI*u));
                if(p.i)orb(length*u,0,r,core);
                else{
                    ctx.beginPath();
                    ctx.ellipse(length*u,0,r*.37,r*1.44,0,0,tau);
                    stroke(.019,core);
                }
            }
            ctx.restore();
            return;
        }
        switch(p.i*4+p.row){
            case 0: // SSJ2: lightning forks
                ray(.09);
                for(const sign of [-1,1])
                    ray(.025,u=>sign*Math.sin(Math.PI*u)*(.10+.06*Math.sin(u*53+Math.floor(t*22))));
                break;
            case 1: // SSJ4: double helix
                for(const sign of [-1,1])
                    ray(.105,u=>sign*.135*Math.sin(u*14-t*17)*Math.sin(Math.PI*u));
                break;
            case 2: // Blue: compressed beam with travelling rings
                ray(.26);
                for(let i=0;i<3;i++){
                    ctx.beginPath();
                    ctx.ellipse(length*phase(i,3),0,S*.045,S*.19,0,0,tau);
                    stroke(.018,'#e2ffff');
                }
                break;
            case 3: // God: three fireballs
                ray(.07);
                for(let i=0;i<3;i++){
                    const u=phase(i,3);
                    orb(length*u,S*.155*Math.sin(tau*u),S*.108,'#ff7020');
                }
                break;
            case 4: // Rosé: crescent blades
                ray(.055);
                for(let i=0;i<3;i++){
                    const u=phase(i,3), r=S*(.12+.11*u);
                    ctx.beginPath();
                    ctx.arc(length*u-r*.58,0,r,-1.12,1.12);
                    stroke(.055);stroke(.017,'white');
                }
                break;
            case 5: // Violet: three converging rays
                for(const sign of [-1,0,1])
                    ray(.057,u=>sign*Math.sin(u*Math.PI)*(.19+.045*Math.sin(t*19)));
                break;
            case 6: // Eclipse: dark core and orbiting shards
                ray(.185,()=>0,'#21102e');
                for(let i=0;i<6;i++){
                    const u=phase(i,6);
                    star(length*u,S*.13*(i%2?1:-1)*Math.sin(u*Math.PI),S*.04);
                }
                break;
            case 7: // Silver rose: petal vortex
                ray(.095);
                for(let i=0;i<8;i++){
                    const u=phase(i,8);
                    ctx.beginPath();
                    ctx.ellipse(length*u,S*.17*Math.sin(u*tau+t*6),S*.075,S*.032,u*tau,0,tau);
                    ctx.fillStyle=i%2?'#ff81c6':'white';
                    ctx.fill();stroke(.012);
                }
                break;
        }
        ctx.restore();
    }
    // Normalised palm anchors for guard, strides A/B and contact.
    // The image is already mirrored by draw(), so paint in sprite space.
    const palms=[
        [[.29,-.055],[.31,.02],[.33,.005],[.41,-.02]],
        [[.265,-.01],[.36,.10],[.32,.015],[.48,-.02]]
    ];
    // All distances below are relative to the radius of the charged palm.
    function halo(radius,stops){
        const fill=ctx.createRadialGradient(0,0,0,0,0,radius);
        for(const [at,c] of stops)fill.addColorStop(at,c);
        ctx.fillStyle=fill;
        ctx.beginPath();
        ctx.arc(0,0,radius,0,tau);
        ctx.fill();
    }
    function traceEnergy(color,width){
        ctx.strokeStyle=color;
        ctx.lineWidth=width;
        ctx.stroke();
    }
    function vortex(t){
        halo(2.1,[[0,'#00eeff'],[.45,'#00bbff88'],[1,'#008cff00']]);
        halo(1,[[0,'#ffffff'],[.21,'#bdffff'],[.48,'#24dfff'],[.84,'#0070ee'],[.96,'#28daff'],[1,'#ccffff']]);
        // Tilt each streamline independently so the shell rolls around the core.
        for(let k=0;k<8;k++){
            const a=k*2.4+t*4,b=t*10+k*1.7;
            ctx.beginPath();
            ctx.ellipse(0,0,.98,.5+.34*Math.sin(a),a,b,b+3.85);
            traceEnergy(k%2?'#e2ffffbd':'#64ffffbd',.038);
        }
        for(let k=0;k<3;k++){
            ctx.rotate(tau/3);
            ctx.beginPath();
            for(let j=0;j<=24;j++){
                const r=.14+j*.052,a=3.9*Math.sqrt(r)-t*9;
                ctx.lineTo(r*Math.cos(a),r*Math.sin(a));
            }
            traceEnergy('#61ffff62',.14);
            traceEnergy('#f0ffff',.052);
        }
        for(let k=0;k<13;k++){
            const a=t*5+k*2.4,r=1.07+.76*((k*.618+t*1.3)%1);
            ctx.beginPath();
            ctx.arc(0,0,r,a,a+.18*(1.9-r));
            traceEnergy(k%2?'#59eaff':'#e6ffff',.045);
        }
    }
    function lightning(t){
        halo(2.3,[[0,'#ffffff'],[.22,'#82efff'],[.5,'#3651ff88'],[1,'#5734ff00']]);
        // Taper the forks to a point, with a slower drift than the fine jitter.
        function fork(points,width){
            ctx.moveTo(points[0],points[1]-width);
            for(let j=2;j<points.length;j+=2)
                ctx.lineTo(points[j],points[j+1]-width*(1-j/(points.length-2)));
            for(let j=points.length-4;j>=0;j-=2)
                ctx.lineTo(points[j],points[j+1]+width*(1-j/(points.length-2)));
            ctx.closePath();
        }
        for(let k=0;k<8;k++){
            const phase=Math.floor(t*12+k*.38),a=k*tau/8+.19*Math.sin(phase*7+k);
            const length=1.8+.51*Math.sin(phase*3+k*19);
            ctx.save();
            ctx.rotate(a);
            const points=[0,0];
            for(let j=1;j<=9;j++){
                const x=length*(j+.32*Math.sin(phase+j*7+k))/9;
                const y=.24*Math.sin(phase*13+k*51+j*4.2)+.08*Math.sin(j*17+k);
                points.push(x,y);
            }
            for(const [width,col] of [[.21,'#5044ff40'],[.125,'#245effaa'],[.079,'#69eaff'],[.041,'#ffffff']]){
                ctx.beginPath();
                fork(points,width);
                const x=points[8],y=points[9],sign=k%2?1:-1;
                fork([x,y,x+.12,y+.31*sign,x+.33,y+.29*sign,x+.41,y+.54*sign,x+.83,y+.78*sign],width*.52);
                ctx.fillStyle=col;
                ctx.fill();
            }
            ctx.restore();
        }
        halo(.85+.07*Math.sin(34*t),[[0,'#ffffff'],[.39,'#ffffff'],[.68,'#b3fbffde'],[1,'#349aff00']]);
    }
    function chakra(p,frame){
        const [x,y]=palms[p.i][frame],r=S*.142*p.chakra;
        ctx.save();
        if(p.i)ctx.scale(-1,1);
        ctx.translate(x*S,y*S);
        ctx.scale(r,r);
        ctx.lineCap=ctx.lineJoin='round';
        if(p.i)lightning(now/1000);
        else vortex(now/1000);
        ctx.restore();
    }
    function shockwave(center,cy,u){
        const wave=1-(1-u)**3;
        ctx.save();
        ctx.translate(center,cy-S*.02);
        ctx.scale(S,S);
        ctx.globalAlpha*=1-u;
        halo(.86,[[0,'#ffffff'],[.28,'#baffff'],[1,'#385aff00']]);
        for(let j=0;j<2;j++){
            ctx.beginPath();
            ctx.ellipse(0,0,.16+wave*(j?.4:.86),.16+wave*.86,j?.32:0,0,tau);
            traceEnergy(j?'#ffffff':'#64f6ff',.016+.026*(1-u));
        }
        for(let k=0;k<20;k++){
            const a=k*2.4,r=.24+wave*(.65+.35*Math.sin(k*7));
            ctx.beginPath();
            ctx.moveTo(r*Math.cos(a),r*Math.sin(a));
            ctx.lineTo((r+.26*(1-u))*Math.cos(a),(r+.26*(1-u))*Math.sin(a));
            traceEnergy(k%2?'#9eeaff':'white',.019);
        }
        ctx.restore();
    }
    function rushPose(p,progress,power){
        p.chakra=power;
        p.stride=progress>0 && progress<.94;
        p.pose=progress>=.94?7:0;
    }
    function clearRush(p){
        p.chakra=0;
        p.stride=false;
        delete p.pose;
    }
    function clash(t,old,center,reach,cy){
        const {pair,hp,leg}=round;
        const hit=4.14, release=4.49;
        const run=unit((t-3.4)/(hit-3.4));
        const retreat=unit((t-release)/.66);
        if(old<hit && t>=hit){
            round.loser=leg===2 && hp[0]!==hp[1] ? Number(hp[1]<hp[0]) : Math.floor(Math.random()*2);
            damage(0,6);
            damage(1,6);
            damage(round.loser,10);
            if(leg===2)hp[round.loser]=0;
            for(const p of pair)spray({x:center,y:cy},color(p),14);
        }
        for(const [j,p] of pair.entries()){
            p.dir=j?-1:1;
            const lost=j===round.loser;
            const contact=S*(palms[p.i][3][0]+.085);
            const knockback=lost?reach:mix(contact,reach,.53);
            const distance=t<release?mix(reach,contact,run*(.36+.64*run)):mix(contact,knockback,1-(1-retreat)**3);
            p.x=center-p.dir*distance;
            p.y=cy-S*(lost?.34:.13)*Math.sin(Math.PI*retreat);
            if(t<release){
                rushPose(p,run,unit((t-2.65)/.62));
                if(run>0 && run<.94){
                    p.y-=S*.034*Math.abs(Math.sin(run*Math.PI*7));
                    if(Math.floor(t*25)!==Math.floor(old*25))spray({x:p.x-p.dir*S*.23,y:cy+S*.4},'#b7d4e5',2);
                }
            }else{
                clearRush(p);
                p.pose=retreat<.65&&lost?3:retreat<1?5:0;
            }
            bound(p);
        }
        if(t>=hit && t<release){
            const u=(t-hit)/(release-hit);
            shockwave(center,cy,u);
        }
    }
    // Each exchange has four attacks per side. A duck avoids the high kick.
    const exchanges=[
        ['jab','cross','high','jab','kick','cross','lift','kick'],
        ['kick','jab','cross','high','lift','kick','jab','cross'],
        ['cross','kick','jab','lift','high','cross','kick','jab']
    ];
    const attackers=[[0,0,0,1,1,0,1,1],[1,0,0,1,1,0,1,0],[0,1,1,0,1,0,0,1]];
    const approach=.42, beatTime=.30, meleeEnd=approach+8*beatTime;
    function taijutsu(t,old,center,reach){
        const {pair,cy,start,leg}=round;
        const beat=Math.min(7,Math.floor((t-approach)/beatTime));
        const move=exchanges[leg][beat];
        const attacker=attackers[leg][Math.max(0,beat)]^(number%2);
        const phase=(t-approach)/beatTime-beat;
        const kick=move==='high'||move==='kick';
        const dodge=move==='high';
        const thrust=smooth(unit((phase-.14)/.24))*(1-smooth(unit((phase-.56)/.44)));
        const stagger=Math.sin(Math.PI*unit((phase-.38)/.62));
        const ready=S*.48;
        const pivot=center+S*.29*Math.sin(tau*unit((t-approach)/(meleeEnd-approach)));
        for(const [j,p] of pair.entries()){
            const side=j?1:-1;
            p.dir=-side;
            p.pose=0;
            p.stride=false;
            p.y=cy;
            if(t<approach){
                const u=smooth(t/approach);
                p.x=mix(start[j].x,center+side*ready,u);
                p.y=mix(start[j].y,cy,u)-S*.12*Math.sin(Math.PI*u);
                p.stride=u<.94;
            }else if(t>=meleeEnd){
                const u=smooth((t-meleeEnd)/.5);
                p.x=center+side*mix(ready,reach,u);
                p.y-=S*.33*Math.sin(u*Math.PI);
                p.pose=5;
            }else if(j===attacker){
                const windup=Math.sin(Math.PI*unit(phase/.22));
                p.x=pivot+side*(ready+S*(.065*windup-(kick?.26:.285)*thrust));
                p.y-=S*(move==='lift'?.19:dodge?.14:kick?.06:0)*thrust;
                p.pose=phase<.25?5:phase<.65?(kick?2:1):0;
            }else{
                p.x=pivot+side*(ready+S*(dodge?.055:kick?.22:.13)*stagger);
                p.y-=S*(move==='lift'?.33:kick?.105:0)*stagger;
                p.pose=dodge && phase>.14 && phase<.79?5:!dodge && stagger>.12?3:0;
            }
            bound(p);
        }
        const hit=approach+(beat+.38)*beatTime;
        if(beat>=0 && old<hit && t>=hit && !dodge){
            const target=pair[1-attacker];
            damage(1-attacker,kick?5:move==='lift'?4:3);
            const x=target.x+target.dir*S*.19,y=pair[attacker].y-S*(kick?.135:.015);
            round.spark={x,y,hit};
            spray({x,y},'#ffb43b',8);
        }
    }
    function faceOpponent(pair){
        const [a,b]=pair;
        a.dir=a.x<=b.x?1:-1;
        b.dir=-a.dir;
    }
    function battle(dt) {
        if(!enabled || drag || document.hidden) return;
        if(!round){
            wait-=dt;
            if(wait>0 || pets.some(p=>p.state!=='idle'))return;
            number++;
            pets.forEach(leavePath);
            const pair=[...pets].sort((a,b)=>classic?a.i-b.i:a.x-b.x);
            round={pair, hp:[100,100], t:0, leg:0,
                cy:clamp(H*lane,S*1.2,H-S*.6),
                start:pair.map(p=>({x:p.x,y:p.y})), loser:0};
        }
        const {pair,hp,cy,leg,start}=round;
        // Preserve the original special-move timeline after the longer ninja melee.
        const offset=ninja?meleeEnd-2.15:0;
        const old=round.t-offset, t=(round.t+=dt)-offset;
        const crossed = at => old<at && t>=at;
        const center=W/2, reach=ninja && pair[0].row===0?Math.min(S*2.75,W/2-S*.53):Math.min(S*1.38,W*.32), close=S*.29;
        const sign = j=>j?1:-1;
        const far = j=>center+sign(j)*reach;
        const kind=pair[0].row;
        if(ninja && t<2.65){
            taijutsu(round.t,round.t-dt,center,reach);
            return;
        }
        if(ninja && kind===0 && t>=2.65){
            clash(t,old,center,reach,cy);
            if(t>=legDuration)finishLeg();
            return;
        }
        const beat=Math.floor((t-.65)/hitTime);
        const phase=(t-.65)/hitTime-beat;
        const attacker=turns[kind][beat] ^ ((number + Number(classic))%2);
        const move=combos[classic?(kind+2)%4:kind][beat];
        const pivot=center+S*.21*Math.sin((t-.65)*tau/1.5);
        const shot=Math.floor((t-2.65)/.24);
        const shooter=(shot+number+leg)%2;
        const progress=(t-2.65)/.24-shot;

        for(const [j,p] of pair.entries()){
            const side=sign(j);
            p.dir=-side;
            p.pose=0;
            p.y=cy;
            if(t<.65){
                const q=smooth(t/.65);
                p.x=mix(start[j].x,center+side*close,q);
                p.y=mix(start[j].y,cy,q)-Math.sin(q*Math.PI)*S*.32;
                p.pose=pose(p,4,12);
                p.dir=Math.sign(center+side*close-start[j].x)||-side;
            }else if(t<2.15){
                const attack=attacker===j;
                const thrust=phase<.28?phase/.28:1-(phase-.28)/.72;
                const height=[.08,.39,.26,.17][kind]*Math.sin(Math.PI*(t-.65)/1.5)**2;
                p.x=pivot+side*(close+S*(attack?-.055:.085)*thrust);
                p.y-=S*(height+(move==='lift'&&!attack?.19*thrust:0));
                if(attack) p.pose=phase<.76?strikes[move][fusion?p.i:0]:0;
                else p.pose=phase<.27?pose(p,5,4):phase<.72?pose(p,3,14):0;
            }else if(t<2.65){
                const q=smooth((t-2.15)/.5);
                p.x=mix(center+side*close,far(j),q);
                p.y-=Math.sin(q*Math.PI)*S*.31;
                p.pose=pose(p,5,4);
            }else{
                p.x=far(j);
                if(t<3.37){
                    p.pose=j===shooter?pose(p,7,10):progress<.8?pose(p,5,4):pose(p,3,14);
                }else if(t<3.95)p.pose=pose(p,5,8);
                else if(t<4.95)p.pose=pose(p,7,9);
                else if(j===round.loser){
                    p.x+=side*S*.14*Math.sin((t-4.95)*Math.PI/.45);
                    p.pose=pose(p,3,14);
                }else p.pose=pose(p,6,11);
            }
            bound(p);
        }
        if(t>=.65 && t<2.15 && crossed(.65+(beat+.27)*hitTime)){
            damage(1-attacker,3+Math.floor(Math.random()*3));
            spray({x:pivot,y:pair[attacker].y-S*.05},color(pair[attacker]),12);
        }
        if(t>=2.65 && t<3.37){
            const p=pair[shooter],target=pair[1-shooter];
            const u=unit(progress/.8);
            const x=mix(p.x+p.dir*S*.3,target.x+target.dir*S*.21,u);
            const y=cy-S*.12*Math.sin(u*Math.PI)*(shot===1?-1:1);
            orb(x,y,S*.093,color(p));
            if(crossed(2.65+(shot+.8)*.24)){
                damage(1-shooter,4);
                spray({x,y},color(p),9);
            }
        }
        if(crossed(3.95)){
            round.loser=leg===2 && hp[0]!==hp[1] ? Number(hp[1]<hp[0]) : Math.floor(Math.random()*2);
        }
        if(t>=3.37 && t<4.95){
            const y=cy+.015*S;
            const mid=center+S*.15*Math.sin(t*15)+sign(round.loser)*(reach-S*.45)*unit((t-4.58)/.37);
            for(const p of pair){
                const x=p.x+p.dir*S*.31;
                if(t>=3.95)finisher(p,x,y,mix(x,mid,unit((t-3.95)/.11)),t);
                orb(x,y,S*(.045+.09*unit((t-3.37)/.58)+.009*Math.sin(t*36)),color(p));
            }
            if(t>4.06)star(mid,y,S*(.14+.035*Math.sin(t*42)));
        }
        if(crossed(4.95)){
            if(round.finalClash || (!fusion && leg===2))hp[round.loser]=0;
            else damage(round.loser,10);
            spray(pair[round.loser],'#ffe889',26);
        }
        if(t>=legDuration)finishLeg();
    }
    function finishLeg(){
        const {leg,pair}=round;
        if(leg<2){
            transformPair();
            round.leg++;
            round.t=0;
            round.start=pair.map(p=>({x:p.x,y:p.y}));
        }else if(fusion && !round.finalClash){
            // One more transformation and a deciding exchange in the third leg.
            round.finalClash=true;
            round.t=3.37;
            transformPair();
        }else{
            const loser=pair[round.loser];
            loser.drop=[loser.x,loser.y,-loser.dir];
            stopFight();
            act(loser,'ko',3000);
            wait=ninja?10:classic?15+Math.random()*15:5;
            if(!fusion)recover=true;
        }
    }
    size();
    reset();
    window.addEventListener('resize', () => { stopFight(); size(); }, options);
    window.addEventListener('lumi-duel', () => { wait = 0; }, options);
    const observer = new ResizeObserver(size);
    const main = document.getElementById('main-content');
    if (main)
        observer.observe(main);
    function color(p) { return colors[p.i][p.row]; }
    // Pause combat while both fighters brace, gather ki, burst and recover.
    let morph=null,recover=false;
    function transformPair() {
        if(morph || pets.some(p=>p.state==='ko'))return;
        morph={t:0,reset:ninja && !round && recover};
        pets.forEach(leavePath);
        for(const p of pets){
            delete p.pose;
            act(p,'idle',Infinity);
            p.tilt=0;
        }
    }
    function transformStep(dt) {
        const prevTime=morph.t;
        const t=morph.t+=dt;
        for(const p of pets){
            if(prevTime<.62 && t>=.62){
                p.row=morph.reset?0:(p.row+1)%colors[p.i].length;
                p.flash=now+520;
                spray(p,color(p),26);
            }
            const u=unit(t/.62), v=unit((t-.62)/.5);
            p.pose=t<.22?pose(p,0,14):t<.62?pose(p,5,8):t<.93?pose(p,6,11):0;
            const col=color(p);
            ctx.save();
            ctx.translate(p.x,p.y);
            if(t<.62){
                for(let i=0;i<16;i++){
                    const angle=i*2.4+t*4;
                    const r=S*(.15+.55*((i/16+1-u)%1));
                    ctx.fillStyle=i%2?col:'white';
                    ctx.fillRect(Math.cos(angle)*r,Math.sin(angle)*r,3,3);
                }
            }else{
                ctx.globalAlpha=1-v;
                ctx.strokeStyle=col;
                ctx.lineWidth=S*.045;
                ctx.beginPath();
                ctx.ellipse(0,S*.24,S*(.2+.75*v),S*(.06+.21*v),0,0,tau);
                ctx.stroke();
                for(let i=0;i<12;i++){
                    const a=i*tau/12;
                    ctx.beginPath();
                    ctx.moveTo(S*.3*Math.cos(a),S*.3*Math.sin(a));
                    ctx.lineTo(S*(.5+.32*v)*Math.cos(a),S*(.5+.32*v)*Math.sin(a));
                    ctx.stroke();
                }
            }
            ctx.restore();
        }
        if(t>=1.12){
            morph=null;
            for(const p of pets)delete p.pose;
        }
    }
    function act(p, state, ms) { p.state = state; p.since = performance.now(); p.until = p.since + ms; }
    function spray(p, col, n = 15) { for (let j = 0; j < n; j++) {
        let u = tau * j / n, v = S * (.6 + Math.random() * 1.4);
        fx.push({ x: p.x, y: p.y, vx: v * Math.cos(u), vy: v * Math.sin(u), t: .48, col: j % 3 ? col : 'white' });
    } }
    function hit(x, y) { return [...pets].reverse().find(p => Math.abs(x - p.x) < S * .4 && Math.abs(y - p.y) < S * .45); }
    function down(e) {
        if (e.defaultPrevented || drag || !e.isPrimary || e.button !== 0 || canvas.hidden || root.hidden || root.style.visibility === 'hidden' || overControl(e.clientX, e.clientY))
            return;
        let x = e.clientX - edge, y = e.clientY - top, p = hit(x, y);
        if (!p)
            return;
        if (p.state === "ko")
            return;
        e.preventDefault();
        e.stopPropagation();
        let rival = round ? pets.find(q => q.i === (p.i ^ 1)) : null;
        stopFight();
        leavePath(p);
        canvas.setPointerCapture(e.pointerId);
        canvas.style.cursor = 'grabbing';
        pets.splice(pets.indexOf(p), 1);
        pets.push(p);
        let t = performance.now();
        drag = { p, rival, id: e.pointerId, dx: p.x - x, dy: p.y - y, x, y, start: t, last: t, path: [[x, y, t]], moved: false, spin: 0, shake: false, turns: [], sign: 0, peak: x };
        delete p.pose;
        act(p, 'held', Infinity);
        p.vx = p.vy = 0;
    }
    function gestures(d, t) {
        let a = d.path, x = a.at(-1)[0], y = a.at(-1)[1], threshold = Math.max(10, S * .11);
        if (!d.sign && Math.abs(x - d.peak) > threshold) {
            d.sign = Math.sign(x - d.peak);
            d.peak = x;
        }
        if (d.sign * (x - d.peak) > 0)
            d.peak = x;
        if (d.sign * (x - d.peak) < -threshold) {
            d.sign *= -1;
            d.peak = x;
            d.turns.push(t);
        }
        d.turns = d.turns.filter(q => t - q < 950);
        if (a.length < 6)
            return;
        let xs = a.map(q => q[0]), ys = a.map(q => q[1]), l = Math.min(...xs), r = Math.max(...xs), u = Math.min(...ys), b = Math.max(...ys), w = r - l, h = b - u;
        if (!d.spin && !d.shake && d.turns.length >= 3 && w > threshold * 2 && h < w * .48) {
            d.shake = true;
            act(d.p, 'angry', Infinity);
            spray(d.p, '#ff643f');
        }
        if (Math.min(w, h) < threshold * 1.8 || Math.min(w, h) < Math.max(w, h) * .43)
            return;
        let sum = 0, abs = 0, last;
        for (let [X, Y] of a) {
            let angle = Math.atan2(Y - (u + b) / 2, X - (l + r) / 2);
            if (last != null) {
                let da = Math.atan2(Math.sin(angle - last), Math.cos(angle - last));
                sum += da;
                abs += Math.abs(da);
            }
            last = angle;
        }
        if (Math.abs(sum) > 5.48 && Math.abs(sum) > abs * .77) {
            // A deliberate spin takes precedence over the opponent's grab reaction.
            if(d.rival){
                act(d.rival,'idle',Infinity);
                d.rival=null;
                d.kind=null;
            }
            d.spin++;
            d.path = [[x, y, t]];
            act(d.p, 'dizzy', Infinity);
            spray(d.p, '#ffdc4c');
        }
    }
    function move(e) {
        let d = drag, x = e.clientX - edge, y = e.clientY - top;
        if (!d) {
            canvas.style.cursor = hit(x, y) ? 'grab' : 'default';
            return;
        }
        if (d.id !== e.pointerId)
            return;
        let p = d.p, t = performance.now(), dt = Math.max(8, t - d.last), dx = x - d.x, dy = y - d.y;
        if (!dx && !dy)
            return;
        p.vx = .42 * p.vx + .58 * dx * 1000 / dt;
        p.vy = .42 * p.vy + .58 * dy * 1000 / dt;
        if (Math.abs(dx) > 2)
            p.dir = Math.sign(dx);
        p.x = x + d.dx;
        p.y = y + d.dy;
        bound(p);
        if (dist(dx, dy) > 1 || dist(x - d.path.at(-1)[0], y - d.path.at(-1)[1]) > 2) {
            d.path.push([x, y, t]);
            d.path = d.path.filter(q => t - q[2] < 2600);
            if (d.path.length > 450)
                d.path.splice(0, 1);
            gestures(d, t);
        }
        if (dist(x - d.path[0][0], y - d.path[0][1]) > 5 || d.spin)
            d.moved = true;
        if (p.state === 'sleep')
            act(p, 'held', Infinity);
        d.x = x;
        d.y = y;
        d.last = t;
    }
    function release(e, cancel = false) {
        let d = drag;
        if (!d || d.id !== e.pointerId)
            return;
        if (d.kind === 'charge') {
            clearRush(d.rival);
            act(d.rival, 'land', 240);
        }
        wait = 3;
        drag = null;
        canvas.style.cursor = 'grab';
        let p = d.p, t = performance.now(), v = dist(p.vx, p.vy);
        if (cancel) {
            act(p, 'idle', 0);
            return;
        }
        if (d.spin)
            act(p, 'dizzy', Math.min(5000, 2200 + d.spin * 550));
        else if (d.shake)
            act(p, 'angry', 1600);
        else if (!d.moved && t - d.start < 330) {
            if (t - p.tap < 360) {
                p.tap = -500;
                transformPair();
                if (!morph) act(p, 'idle', Infinity);
            }
            else {
                p.tap = t;
                act(p, 'punch', 340);
                spray({ ...p, x: p.x + p.dir * S * .3 }, color(p), 9);
            }
        }
        else if (d.moved && t - d.last < 90 && v > 600) {
            let m = Math.min(1, 1750 / v);
            p.vx *= m;
            p.vy *= m;
            p.dir = Math.sign(p.vx) || 1;
            act(p, 'fly', 1350);
        }
        else {
            act(p, 'land', 380);
            spray({ ...p, y: p.y + S * .35 }, '#99ddff', 7);
        }
    }
    document.addEventListener('pointerdown', down, { signal, capture: true });
    document.addEventListener('pointermove', move, options);
    document.addEventListener('pointerup', e => release(e), options);
    canvas.addEventListener('lostpointercapture', e => release(e, true), options);
    window.addEventListener('pointercancel', e => release(e, true), options);
    window.addEventListener('blur', () => { if (drag)
        release({ pointerId: drag.id }, true); }, options);
    function update(p, dt) {
        if (p.state === 'ko')
            fall(p);
        if (now >= p.until && p.state !== 'idle')
            act(p, 'idle', Infinity);
        if (p.state === 'held' && !drag?.rival && drag?.p === p && now - drag.last > 1350) {
            act(p, 'sleep', Infinity);
        }
        if (p.state === 'fly') {
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            let { x, y } = p;
            bound(p);
            if (x !== p.x || y !== p.y) {
                if (x !== p.x)
                    p.vx *= -.68;
                if (y !== p.y)
                    p.vy *= -.68;
                spray(p, color(p));
                p.dir = Math.sign(p.vx) || 1;
            }
            let q = pets.find(q => q.state !== "ko" && q !== p && q !== drag?.p && dist(q.x - p.x, q.y - p.y) < S * .58);
            if (q) {
                act(q, 'dizzy', 1800);
                act(p, 'dizzy', 1800);
                q.x += p.dir * S * .2;
                p.x -= p.dir * S * .2;
                bound(p);
                bound(q);
                spray(p, '#ffdc57');
            }
            else {
                p.vx *= Math.exp(-3 * dt);
                p.vy *= Math.exp(-3 * dt);
                if (dist(p.vx, p.vy) < 85)
                    act(p, 'land', 320);
            }
        }
        p.tilt += ((drag?.p === p ? clamp(p.vx * .00028, -.46, .46) * Math.exp(-(now - drag.last) / 105) : 0) - p.tilt) * Math.min(1, dt * 12);
    }
    function star(x, y, r) { ctx.beginPath(); for (let i = 0; i < 10; i++) {
        let a = i * tau / 10 - 1.57, R = i % 2 ? r * .49 : r;
        ctx.lineTo(x + Math.cos(a) * R, y + Math.sin(a) * R);
    } ctx.closePath(); ctx.strokeStyle = '#943e0d'; ctx.lineWidth = 1.5; ctx.stroke(); ctx.fillStyle = '#ffeb58'; ctx.fill(); }
    function text(s, x, y, size, col = 'white') { ctx.font = 'bold ' + size + 'px system-ui'; ctx.textAlign = 'center'; ctx.lineWidth = 4; ctx.strokeStyle = '#10112d'; ctx.strokeText(s, x, y); ctx.fillStyle = col; ctx.fillText(s, x, y); }
    function draw(p) {
        let t = now / 1000, a = (now - p.since) / 1000, s = p.state, b = fusion && p.i === 1, d = s === 'dizzy', z = s === 'sleep', mad = s === 'angry', fly = s === 'fly', hover = drag?.p === p, col = color(p);
        let pose = b ? { held: 4, dizzy: 3, angry: 11, sleep: 15, power: 8, punch: 2, land: 14, fly: 12 } : { held: 6, dizzy: 3, angry: 1, sleep: 5, power: 6, punch: 1, land: 5, fly: 4 };
        let idx = p.pose ?? pose[s] ?? 0;
        let roll = 0;
        if (s === 'laugh') {
            idx = a < .18 || a > 1.62 ? (b ? 15 : 5) : 3;
            roll = -p.dir * (.075 + .06 * Math.sin(a * 22));
        }
        if (s === 'charge' && !p.chakra && p.pose==null)
            idx = b ? 8 : 5;
        if (s === 'fire') {
            idx = b ? 9 : 7;
            roll = clamp(p.aim, -.65, .65);
        }
        if (s === 'ko') {
            idx = 3;
            roll = -p.dir * 1.54 * Math.min(1, a / .52, (3 - a) / .32);
        }
        if (mad && a * 7 % 2 < 1)
            idx = b ? 2 : 5;
        let dx = d ? Math.sin(a * 10) * S * .07 : mad ? Math.sin(a * 65) * S * .025 : 0, dy = hover ? 0 : s === 'land' ? Math.sin(a * 8) * 6 : s === 'power' ? -S * .08 : Math.sin(t * 3 + p.i) * S * .02;
        ctx.save();
        if (morph) {
            const u=morph.t;
            dx+=u<.62?Math.sin(u*81)*S*.019:0;
            dy+=S*(u<.62?.07*Math.sin(Math.PI*u/.62):-.14*Math.sin(Math.PI*(u-.62)/.5));
        }
        if(p.running || p.chakra || (ninja && round))dy=0;
        ctx.translate(p.x + dx, p.y + dy);
        if (!hover && overControl(p.x + edge, p.y + top)) ctx.globalAlpha = .24;
        if (s === 'laugh')
            ctx.translate(0, -S * .043 * Math.abs(Math.sin(a * 11)));
        if (fly) {
            ctx.strokeStyle = col;
            ctx.lineWidth = 2;
            for (let j = -3; j <= 3; j++) {
                ctx.beginPath();
                ctx.moveTo(0, j * S * .06);
                ctx.lineTo(-p.vx * .1, j * S * .06 - p.vy * .1);
                ctx.stroke();
            }
        }
        if (morph || mad || hover) {
            let rad = S * (.61 + .045 * Math.sin(t * 13)), g = ctx.createRadialGradient(0, 0, 0, 0, 0, rad), c = mad ? '#ff4713' : col;
            g.addColorStop(0, c + '20');
            g.addColorStop(.5, c + (hover ? '65' : 'cc'));
            g.addColorStop(1, c + '00');
            ctx.fillStyle = g;
            ctx.fillRect(-rad, -rad, rad * 2, rad * 2);
            if (mad || morph)
                for (let j = 0; j < 18; j++) {
                    let x = Math.sin(j * 20) * S * .42, y = S * (.41 - (j * .137 + t * 1.25) % 1);
                    ctx.fillStyle = j % 2 ? c : 'white';
                    ctx.fillRect(x, y, 3, 7);
                }
        }
        ctx.save();
        ctx.rotate(roll + p.tilt + (d ? .25 * Math.sin(a * 9) : z ? .19 * Math.sin(a * 2) : 0));
        ctx.scale(p.dir * (p.i === 1 ? -1 : 1), 1);
        if(p.flash>now){ctx.shadowColor=col;ctx.shadowBlur=14}
        paintSprite(p,idx,b);
        ctx.restore();
        if (s === 'laugh' && a < 1.72) {
            for (let j = 0; j < 3; j++) {
                let u = (a * 1.52 + j / 3) % 1;
                ctx.globalAlpha = 1 - u * .77;
                text('HA!', p.dir * S * (.18 + .29 * u), -S * (.24 + .36 * u), S * (.105 + .05 * u), '#ffdf64');
            }
            ctx.globalAlpha = 1;
        }
        if (s === 'ko') {
            if (a < .29)
                star(0, 0, S * (.4 - a));
            else if (a < 2.76) {
                text('×  ×', 0, -S * .32, S * .14, '#ffe472');
                for (let j = 0; j < 3; j++) {
                    let u = a * 4 + j * tau / 3;
                    star(Math.cos(u) * S * .29, -S * .43 + Math.sin(u) * S * .05, S * .047);
                }
            }
        }
        if (d) {
            ctx.strokeStyle = '#ffdf72';
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.ellipse(0, -S * .46, S * .31, S * .065, 0, 0, tau);
            ctx.stroke();
            for (let j = 0; j < 3; j++) {
                let u = a * 5 + j * tau / 3;
                star(Math.cos(u) * S * .31, (-.46 + .065 * Math.sin(u)) * S, S * (.065 + .018 * Math.sin(u)));
            }
        }
        if (z)
            for (let i = 0; i < 3; i++) {
                let v = (a * .68 + i / 3) % 1;
                text('Z', S * (.18 + v * .19), -S * (.2 + v * .36), S * (.09 + v * .07), '#bceaff');
            }
        if (mad)
            text('!!', S * .27, -S * .32, S * .2, '#ff7d64');
        if (s === 'punch')
            star(p.dir * S * .32, -.01 * S, S * .1 * Math.max(.1, 1 - a * 3));
        if (s === 'held')
            text('?', S * .28, -S * .3, S * .18);
        ctx.restore();
    }
    function frame(t) {
        if (signal.aborted || document.hidden)
            return;
        raf = requestAnimationFrame(frame);
        if(!shared.visible() && drag)release({pointerId:drag.id},true);
        if (t - prev < 1000 / 32 || canvas.hidden || root.hidden || root.style.visibility === 'hidden')
            return;
        now = t;
        let dt = clamp((t - prev) / 1000, 0, .035);
        prev = t;
        ctx.clearRect(0, 0, W, H);
        for (let p of pets)
            update(p, dt);
        if(recover && !drag && pets.every(p=>p.state==='idle')){transformPair();recover=false}
        if (morph) transformStep(dt);
        else {
            roam(dt);
            battle(dt);
        }
        react();
        if(ninja && round)faceOpponent(round.pair);
        if(ninja && drag?.rival)faceOpponent([drag.p,drag.rival]);
        for (let p of pets)
            draw(p);
        for (let q of fx) {
            q.x += dt * q.vx;
            q.y += dt * q.vy;
            q.vy += dt * 280;
            q.t -= dt;
            ctx.fillStyle = q.col;
            ctx.fillRect(q.x, q.y, q.t * 10, q.t * 10);
        }
        fx = fx.filter(q => q.t > 0);
        if(round?.spark){
            const {x,y,hit}=round.spark;
            const u=unit((round.t-hit)/.135);
            if(u<1)star(x,y,S*.155*(1-u));
            else delete round.spark;
        }
        if (round) health();
    }
    function visibility() {
        cancelAnimationFrame(raf);
        if (document.hidden) {
            if (drag)
                release({ pointerId: drag.id }, true);
            return;
        }
        raf = requestAnimationFrame(frame);
    }
    signal.addEventListener('abort', () => { cancelAnimationFrame(raf); observer.disconnect(); canvas.remove(); }, { once: true });
    document.addEventListener('visibilitychange', visibility, options);
    visibility();
}
