import {petScale} from './pet-scale.js'
import {gogetaImpact,gogetaIdle,gogetaAura,gogetaCast,gogetaSkill,gogetaTrail} from './gogeta'
import {aura,awaken} from './ichigo'
import {friezaCast,friezaAura,friezaSkill,friezaAwaken} from './frieza'
import {solarFlare,projectile} from './pet-skills'
export async function mountRivals(root, enabled, signal, overControl, team = 'classic', equipped=[0,0], controls) {
    if (signal.aborted)
        return;
    function visible(){
        const covered=!!document.querySelector('dialog[open],[aria-modal=true]:not([hidden])');
        root.style.visibility=covered?'hidden':'visible';
        return !covered;
    }
    const classic=team==='classic', ninja=team==='ninja', fusion=team==='fusion';
    const options = { signal }, canvas = document.createElement('canvas'), ctx = canvas.getContext('2d');
    const names = ninja ? ['Naruto','Sasuke'] : classic ? controls?.classicNames ?? ['Vegeta','Goku'] : controls?.classicNames?.slice().reverse().map(n=>n==='Rose'?'Black Goku':n)??['Vegeto','Black Goku'], tau = 2 * Math.PI, dist = Math.hypot, clamp = (x, l, h) => Math.max(l, Math.min(h, x));
    // Remember a duel requested while the selected sprite sheets decode.
    let duelRequested=false;
    window.addEventListener('lumi-duel', () => { duelRequested=enabled; }, options);
    const [first,second,...runs] = await Promise.all((ninja?[...names,'run-g']:classic?[...names.map(n=>n==='Frieza'?'frieza-0':n==='Cell'?'cell':n),...names.map(n=>n==='Vegeta'?'run-v':'run-g')]:[...names.map(n=>n==='Gogeta'?'gogeta-0':n==='Black Goku'?'Rose':n),'run-g']).map(async (name) => {
        const im = new Image();
        im.src = '/assets/duo-' + name + '.webp';
        await im.decode();
        return im;
    }));
    if (signal.aborted || !ctx)
        return;
    // Classic rivals occupy reversed roster slots, including both Cell matchups.
    const rosterIndex=i=>classic?1-i:i;
    const choices=names.map((_,i)=>equipped[rosterIndex(i)]);
    const originals=[first,second], originalRuns=runs.slice();
    const visual=choices.map(spriteRow);
    const sheets=[first,second];
    if(classic||fusion){
        await Promise.all(names.map(async(name,i)=>{
            [sheets[i],runs[i]]=await fighterSheets(name,choices[i],sheets[i],runs[i]);
        }));
        if(signal.aborted)return;
    }
    // Vegeto uses one row per form. Rosé uses all four rows for poses.
    const cellFor=(image,i)=>({
        columns: ninja ? 6 : classic || i === 0 ? 8 : 4,
        width: image.width / (ninja ? 6 : classic || i === 0 ? 8 : 4),
        height: classic ? image.width / 8 : image.height / (ninja?3:4)
    });
    const cells=sheets.map(cellFor);
    const colors = ninja ? [['#00caff','#36e5ff','#ff4120'],['#308aff','#b120fd','#995aff']] : classic ? [['#ffcf17','#ff9827','#fa324b','#b051ff'],['#ffcf17','#ff9827','#fa324b','#a9e7ff']] : [
        ['#ffd65c', '#ff603e', '#3feaff', '#ff425d'],
        ['#ff62b6', '#ac68ff', '#e53393', '#ffc2ef']
    ];
    // The choreography, temporary battle form and saved skin are independent.
    // Keep the actual choice: the base and SSJ2 share legacy sprite row zero.
    const shown=choices.slice();
    const saved=sheets.map((sheet,i)=>({choice:choices[i],sheet,runner:runs[i]}));
    const requests=[0,0];
    const unlocked=i=>controls?.forms?.[rosterIndex(i)]??[choices[i]];
    function showForm(i,{choice,sheet,runner}){
        shown[i]=choice;
        visual[i]=spriteRow(choice);
        sheets[i]=sheet;
        runs[i]=runner;
        cells[i]=cellFor(sheet,i);
    }
    async function prepareForm(i,choice){
        if(choice===saved[i].choice)return saved[i];
        const [sheet,runner]=ninja?[originals[i],originalRuns[i]]:
            await fighterSheets(names[i],choice,originals[i],originalRuns[i]);
        return {choice,sheet,runner};
    }
    const blackForm=rosePalette(second);
    root.append(canvas);
    let W = 0, H = 0, S = 0, edge = 0, top = 0, pets = [], drag = null, fx = [], prev = 0, now = 0, raf = 0;
    const taskbar=document.querySelector('.ph-nav');
    let flight=null, nextFlight=9+Math.random()*5, pilot=0;
    function size() {
        const previousWidth=W, previousFloor=floorY();
        const content = document.getElementById('main-content');
        edge = clamp(content?.getBoundingClientRect().left || 0, 0, Math.max(0, innerWidth - 280));
        top = Math.max(68, document.querySelector('.topbar,.ph-head')?.getBoundingClientRect().bottom || 0);
        W = innerWidth - edge;
        const bar=taskbar?.getBoundingClientRect();
        const bottom=bar?.height && bar.top>top ? Math.min(innerHeight,bar.top) : innerHeight;
        H = Math.max(1, bottom-top);
        if(flight && (W!==previousWidth || floorY()!==previousFloor))endFlight();
        S = petScale * Math.min(innerWidth < 720 ? 75 : 102, W / 3, Math.max(40, H / 5));
        const scale = Math.min(devicePixelRatio || 1, 1.5);
        canvas.width = W * scale;
        canvas.height = H * scale;
        Object.assign(canvas.style, { left: edge + 'px', top: top + 'px', width: W + 'px', height: H + 'px' });
        ctx.setTransform(scale, 0, 0, scale, 0, 0);
        ctx.imageSmoothingEnabled = false;
        canvas.hidden = H < 170;
        for(const p of pets){
            if(previousWidth && !round && !drag && p.state==='idle'){
                p.x*=W/previousWidth;
                if(p.y===previousFloor)p.y=floorY();
            }
            bound(p);
        }
    }
    const floorY=()=>H-S*.445-3;
    function bound(p) { p.x = clamp(p.x, S * .45, W - S * .45); p.y = clamp(p.y, S * .53 + 12, floorY()); }
    function reset() { pets = names.map((name, i) => ({ i, name, x: W * (i ? .76 : .24), y: floorY(), dir: i ? -1 : 1, row: 0, state: 'idle', until: 0, since: 0, vx: 0, vy: 0, tap: -500, tilt: 0, goal: 0 })); pets.forEach(bound); }
    const pairedStride=createStride(ctx,fusion,originalRuns[0],sheets,blackForm);
    // Full pose sheets use right-facing, foot-aligned poses. Keep simulation rows
    // independent of artwork so changing form never resets HP or attack timing.
    const usesPoses=p=>poseSheets.has(sheets[p.i]);
    const canCastSpirit=p=>(p.name==='Goku'||p.name==='Frieza'||p.name==='Gogeta')&&usesPoses(p);
    function paintPoses(p,idx){
        const image=sheets[p.i];
        const elapsed=(now-p.since)/1000;
        let frame=[0,13,26,28,9,3,15,18][idx]??0;
        if(morph)frame=!transforming(p)?0:morph.t<.18?0:morph.t<.62?1:morph.t<.93?2:0;
        else if(p.running&&p.state==='idle')frame=4+Math.floor(p.step)%4;
        else if(flight?.p===p){
            const u=flight.time/flight.duration;
            frame=u<.06?8:u>.94?11:u<.48?9:10;
        }else if(p.state!=='idle'){
            frame=({spirit:elapsed<.23?20:elapsed<.88?21:22,throwSpirit:elapsed<.48?23:11,held:29,dizzy:30,angry:12,sleep:31,fly:29,land:11,ko:elapsed<.7?28:30,
                laugh:2,power:2,fire:18,charge:elapsed<.32?16:17,punch:13})[p.state]??frame;
        }else if(round){
            const t=round.t;
            if(t>=.65&&t<2.15){
                const phase=((t-.65)/hitTime)%1;
                if(idx===1||idx===2||idx===4||idx===6||idx===7){
                    frame=phase<.18?12:idx===4?25:idx===7?27:idx===2&&p.sweep?14:frame;
                }
            }else if(t>=2.15&&t<2.65)frame=t<2.36?24:3;
            else if(t>=2.65&&t<3.37&&idx===7)frame=27;
            else if(t>=3.37&&t<3.95)frame=t<3.60?16:17;
            else if(t>=4.95&&idx===6)frame=19;
        }
        if(p.name==='Cell'&&round&&!morph&&p.state==='idle'&&round.t>=2.15&&round.t<2.65){
            const u=(round.t-2.15)*2;
            frame=u<.24?20:u<.72?21:u<.86?22:23;
            if(frame===21)solarFlare(ctx,0,-.16*S,S,(u-.24)/.48);
        }
        if(p.name==='Gogeta'){
            if(p.state==='held'&&drag?.p===p&&!drag.moved)frame=p.lastPose??0;
            else if(p.state==='punch'&&tapShot)frame=tapShot.pose;
            else if(p.state==='spirit')frame=21;
            else if(!morph&&round&&round.t>=3.95&&round.t<4.95)frame=18;
            else if(!morph&&round&&round.t>=2.65&&round.t<3.37&&idx===7)frame=27;
            p.lastPose=frame;
        }
        if(p.name==='Frieza'){
            if(p.state==='held'&&drag?.p===p&&!drag.moved){
                frame=p.lastPose??0;
            }else if(morph&&transforming(p)){
                ctx.save();ctx.translate(0,S*.45);ctx.scale(S,S);
                const row=morph.art[p.i]?.choice??shown[p.i];
                friezaAwaken(ctx,row,morph.t,Math.sin(Math.PI*morph.t/1.12));ctx.restore();
            }else if(!morph&&p.state==='idle'&&!round&&!flight){
                frame=p.running?9:[0,16,17,18,17,16][Math.floor(now/215)%6];
            }else if(p.state==='punch'&&tapShot)frame=tapShot.pose;
            else if(p.state==='spirit')frame=21;
            else if(round&&round.t>=3.95&&round.t<4.95)frame=27;
            else if(frame===16||frame===17||frame===18)frame=27;
            else if(round&&p.state==='idle'&&!morph&&round.t>=2.15&&round.t<2.42)frame=24;
            p.lastPose=frame;
        }
        // The classic finisher uses the same outstretched palm as solo Final Flash.
        if(p.name==='Vegeta'&&(frame===16||frame===17||frame===18))frame=27;
        ctx.save();
        // The back kick is drawn facing the opposite direction.
        ctx.scale((p.i===1?-1:1)*(frame===14&&p.name!=='Gogeta'&&p.name!=='Cell'&&p.name!=='Frieza'?-1:1),1);
        ctx.imageSmoothingEnabled=true;
        if(frame===24&&p.name!=='Frieza'){
            ctx.globalAlpha*=.6+.4*Math.cos((round.t-2.15)*30);
            ctx.fillStyle='#85efff';
            for(let j=0;j<9;j++)ctx.fillRect((j-4)*S*.075,-S*.44+Math.sin(j*7+now*.02)*S*.12,2,S*.56);
        }
        if(p.name==='Gogeta'&&shown[p.i]===1&&frame===0&&!morph)gogetaIdle(ctx,image,-S*.48,-S*.485,S*.96,now);
        else ctx.drawImage(image,frame%4*160,(frame>>2)*160,160,160,-S*.48,-S*.485,S*.96,S*.96);
        if(p.name==='Gogeta'&&(frame===16||frame===17)){
            const skill=gogetaSkill(shown[p.i],'near');
            const power=unit(((round?.t??3.37)-3.37)/.58);
            const hand=gogetaCast(skill,S*.96,1,power,false);
            projectile(ctx,skill,hand.x,hand.y-S*.005,hand.r,now,0);
        }
        if(p.name!=='Gogeta'&&p.name!=='Frieza'&&(frame===16||frame===17)&&p.state!=='charge')orb(-S*.24,S*.18,S*.105,color(p));
        ctx.restore();
    }
    function paintSprite(p,idx,rose){
        if(usesPoses(p)){paintPoses(p,idx);return}
        p={...p,row:visual[p.i]};
        const cell=cells[p.i];
        const fitted=classic&&sheets[p.i].height===cell.height;
        if(fitted)ctx.imageSmoothingEnabled=true;
        if(ninja){
            if(p.running && !p.stride && p.state==='idle' && !round && !morph){
                pairedStride(p.i,p.row,p.step,S,S*.445);
                return;
            }
            // Atlas columns: guard, stride A/B, punch, kick, cast.
            const running=p.stride;
            const frame=p.chakra && idx===7 && p.i ? 3 : running ? 1+Math.floor(now/95)%2 : [0,3,4,0,1,0,3,5][idx];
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
        if(p.running && p.state==='idle' && !morph){
            if(fusion)pairedStride(p.i,p.row,p.step,S,S*.445);
            else{
                const frame=Math.floor(p.step)%4;
                const runner=runs[p.i];
                const [rx,ry,rw,rh,dw,dh]=runFrame(runner,p.row,frame,runner.width/4,runner.width/4,0,4);
                ctx.drawImage(runner,rx,ry,rw,rh,-S*dw/2,S*(.445-dh),S*dw,S*dh);
            }
            return;
        }
        const flying=idx===(rose?12:4);
        const height=S*(flying?.82:.89);
        // Single-row costumes already have the final proportions. Avoid stretching their faces.
        const width=fitted ? Math.min(S*1.08,height*w/h)
            : S*(flying?.97:idx===0?.64:clamp(w/h*.91,.62,1.04));
        ctx.drawImage(image,x,y,w,h,-width/2,-height/2,width,height);
    }
    function stopRunning(p){
        p.running=false;
        p.speed=p.pause=p.step=0;
    }
    function endFlight(){
        if(!flight)return;
        delete flight.p.pose;
        flight=null;
    }
    function flyLoop(dt){
        const f=flight, p=f.p;
        f.time+=dt;
        const u=unit(f.time/f.duration);
        // Two smooth arcs, anchored to the same takeoff and landing point.
        const across=(1-Math.cos(tau*u))*.5;
        const x=mix(f.x,f.far,across);
        const lift=1-(1-across)**2;
        const y=floorY()-lift*(H-S*1.14)*(.74+.25*Math.sin(tau*u));
        if(Math.abs(x-p.x)>.01)p.dir=Math.sign(x-p.x);
        f.bank=clamp((y-p.y)*p.dir/(S*dt*6||1),-.45,.45);
        p.x=x;p.y=y;p.pose=pose(p,4,12);
        f.trail.unshift([x,y]);
        if(f.trail.length>10)f.trail.pop();
        if(u===1){
            p.x=f.x;p.y=floorY();p.dir=f.dir;
            endFlight();
        }
    }
    const contactRadius=()=>S*.41;
    function roam(dt){
        if(round)return;
        // Stay in canvas coordinates even while the course cards scroll.
        if(duelRequested && flight)endFlight();
        if(!ninja && !flight && !drag && nextFlight<=0 && !duelRequested && !recover
            && pets.every(p=>!p.change && p.state==='idle' && p.y===floorY())){
            const p=pets.find(p=>p.i===pilot);
            pilot^=1;
            stopRunning(p);
            flight={p,x:p.x,dir:p.dir,time:0,trail:[],bank:0,
                far:p.x<W/2?W-S*.65:S*.65,duration:clamp(W/310,3.6,6)};
            nextFlight=18+Math.random()*10;
        }
        const home=p=>flight?.p===p?flight.x:p.x;
        const leftPet=home(pets[0])<=home(pets[1])?pets[0]:pets[1];
        const approach=enabled && !flight && !drag && !recover && pets.every(p=>p.state==='idle');
        for(const p of pets){
            if(p.change)continue;
            if(flight?.p===p){flyLoop(dt);continue}
            if(p.state!=='idle'||drag?.p===p){stopRunning(p);continue}
            delete p.pose;
            if(p.y!==floorY()){
                stopRunning(p);
                p.y=Math.min(floorY(),p.y+dt*S*4);
                continue;
            }
            const margin=.62*S;
            const inward=p===leftPet?1:-1;
            const inner=approach ? contactRadius() : margin;
            const left=p===leftPet?margin:W/2+inner;
            const right=p===leftPet?W/2-inner:W-margin;
            const meetingX=W/2-inward*inner;
            if(approach && Math.abs(meetingX-p.x)<.001){
                p.dir=inward;
                stopRunning(p);
                continue;
            }
            // A landing or drag can leave both fighters on the same side.
            const joining=approach && (duelRequested || (p.x-meetingX)*inward>0);
            if(joining){
                p.dir=Math.sign(meetingX-p.x);
                p.pause=0;
            }else if(p.x<left || p.x>right){
                p.dir=p.x<left?1:-1;
                p.pause=0;
            }
            if(p.pause>0){
                p.pause-=dt;
                if(p.pause<=0)p.dir*=-1;
                continue;
            }
            const target=joining?meetingX:p.dir>0?right:left;
            const distance=Math.abs(target-p.x);
            const acceleration=(duelRequested?16:8)*S;
            p.speed=Math.min((duelRequested?3:1.55)*S,(p.speed||0)+acceleration*dt,Math.sqrt(2*acceleration*distance));
            const travel=Math.min(distance,p.speed*dt);
            p.x+=p.dir*travel;
            p.step=((p.step||0)+travel/(S*.155))%4;
            p.running=travel>0;
            if(travel>=distance){
                p.x=target;
                stopRunning(p);
                p.pause=.32;
            }
        }
    }
    let grabs = 0;
    function react() {
        const d = drag;
        if (!d?.rival || d.spirit || (!d.moved&&canCastSpirit(d.p)))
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
        const melee=ninja;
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
            const cupped=usesPoses(q)&&q.name!=='Vegeta'&&a<=.87;
            const palm=usesPoses(q)&&q.name==='Vegeta';
            const X=q.x+q.dir*S*(cupped ? -.24 : palm ? .36 : .31);
            const Y=q.y+S*(cupped ? .18 : palm ? .045 : .012);
            const dx=p.x-X,dy=p.y-Y,L=dist(dx,dy);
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
        }
    }
    function fall(p) {
        let a = (now - p.since) / 1000, [x, y, dir] = p.drop, u = clamp(a / .57, 0, 1);
        p.x = x + dir * S * .75 * (1 - (1 - u) ** 2);
        p.y = y + (floorY() - y) * u * u - S * .45 * Math.sin(u * Math.PI);
        if (a > .57 && a < .87)
            p.y -= S * .11 * Math.sin((a - .57) * Math.PI / .3);
        bound(p);
        if (a >= 2.99) {
            act(p, 'land', 330);
            spray(p, color(p), 10);
        }
    }
    let round = null, number = 0;
    function stopFight(keepForms=false) {
        endFlight();
        morph=null;
        if(!keepForms)saved.forEach((art,i)=>showForm(i,art));
        round = null;
        duelRequested=false;
        for (let p of pets) {
            stopRunning(p);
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
    const pose = (p,v,r) => fusion && p.i && !usesPoses(p) ? r : v;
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
            ctx.fillRect(x+1,y+1,Math.round(round.hp[round.mirrored?1-i:i]*(width-2)/100),5);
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
    function beamOrigin(p){
        const hand=friezaCast(friezaSkill(shown[p.i],'near'),S*.96,p.dir);
        return {x:p.x+hand.x,y:p.y-S*.005+hand.y};
    }
    function finisher(p,x,y,end,t,endY=y) {
        const length=Math.hypot(end-x,endY-y), col=color(p);
        if(length<1)return;
        ctx.save();
        ctx.translate(x,y);
        ctx.scale(Math.sign(end-x),1);
        if(endY!==y)ctx.rotate(Math.atan2(endY-y,Math.abs(end-x)));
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
        if(classic){
            // Vegeta's golden flash / Goku's blue wave retain their original sides.
            const core=p.name==='Frieza'?color(p):p.name==='Vegeta'?'#ffdc46':'#87ecff';
            const width=[.13,.19,.22,.17][p.row];
            ray(width,()=>0,core);
            for(let i=0;i<3;i++){
                const u=phase(i,3);
                const r=S*(.04+.055*Math.sin(Math.PI*u));
                if(p.name!=='Vegeta')orb(length*u,0,r,core);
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
        energy(p.i,p.row,now/1000,r,x*S,y*S);
        ctx.restore();
    }
    function shockwave(center,cy,u,S){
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
    function blackFire(t,level){
     halo(2.25,[[0,'#fff'],[.37,'#e797ff'],[.55,'#9225ff80'],[1,'#6b23ff00']])
     for(let k=0;k<20;k++){
      ctx.save()
      ctx.rotate(k*tau/20+.13*Math.sin(t*6+k))
      const len=1.18+(.28+.15*level)*(1+Math.sin(t*9+k*37)),b=.35*Math.cos(t*7+k*3)
      ctx.beginPath();ctx.moveTo(.54,-.3)
      ctx.bezierCurveTo(.94,-.4,len*.71,b+.14,len,b-.33)
      ctx.bezierCurveTo(len*.79,b+.35,1,.09,.6,.35)
      ctx.fillStyle='#080316';traceEnergy(k%2?'#ac5cff':'#ffcaff',.065);ctx.fill()
      ctx.restore()
     }
     halo(1,[[0,'#02020a'],[.74,'#09021b'],[1,'#10052200']])
     for(let j=0;j<3;j++){
      ctx.beginPath();ctx.arc(0,0,.33+j*.19,t*4+j*3,t*4+j*3+1.8)
      traceEnergy(['#ffffff','#ac71ff','#5824ab'][j],.039)
     }
     if(level===2){ctx.globalAlpha*=.68;ctx.scale(.58,.58);lightning(t)}
    }
    function energy(right,level,t,r,x,y){
     ctx.save();ctx.translate(x,y);ctx.scale(right?-r:r,r)
     if(right){if(level)blackFire(t,level);else lightning(t)}
     else{
      if(level){
       ctx.save();ctx.rotate(-t*5)
       for(let j=0;j<4+level;j++){
        ctx.rotate(tau/(4+level));ctx.beginPath();ctx.moveTo(.38,-.4)
        ctx.quadraticCurveTo(1.24,-.42,1.82,.48);ctx.quadraticCurveTo(1.28,.04,.5,.39)
        ctx.fillStyle=level===2?'#ffe996a0':'#79ffff94';ctx.fill();traceEnergy(level===2?'#ffe4a0':'#caffff',.025)
       }
       ctx.restore()
      }
      vortex(t)
      if(level===2)for(let j=0;j<7;j++){
        ctx.beginPath();ctx.arc(0,0,1.25+.14*Math.sin(j+t*5),j*tau/7+t*3,j*tau/7+t*3+.64);traceEnergy('#ffde83',.055)
      }
     }
     ctx.restore()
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
    const ninjaMoves=[
     [[0,'jab','guard'],[0,'cross','slip'],[1,'cross','hit'],[1,'sweep','jump'],[0,'spin','guard'],[1,'high','duck']],
     [[1,'jab','slip'],[0,'cross','guard'],[0,'spin','duck'],[1,'high','hit'],[1,'sweep','jump'],[0,'cross','hit']],
     [[0,'jab','guard'],[0,'cross','hit'],[1,'high','duck'],[0,'spin','slip'],[1,'cross','guard'],[1,'sweep','jump']]
    ]
    function line(a,b,c,w){ctx.beginPath();ctx.moveTo(...a);ctx.lineTo(...b);traceEnergy(c,w)}
    function drawNinja(form,side,x,jump,action,q,clock,run,cast,hit){
     const kick=['spin','high','sweep'].includes(action),strike=kick||action==='jab'||action==='cross'
     const facing=side?-1:1
     let pose=run>.12?1+(Math.floor(clock*11)%2):0
     if(strike&&q>.36)pose=kick?4:3
     if(cast&&!pose)pose=hit>=-.07?3:5
     if(action==='jump'&&jump>10)pose=2
     const low=(action==='duck'?.33:action==='land'?.19:action==='guard'?.065:0)*q
     const lean=({hit:-.23,slip:-.27,guard:.045,high:-.10,sweep:.45,duck:.24,cross:.065}[action]||0)*q
     const size=pose===0?170:182
     const y=285-jump-2*Math.sin(clock*5)*(pose===0?1:0)-Math.abs(Math.sin(clock*17))*4*run
     ctx.save();ctx.translate(x,285);ctx.scale(1,.105)
     halo(95,[[0,side?'#c875ff9a':'#ffab3e95'],[1,'#00000000']]);ctx.restore()
     ctx.save();ctx.translate(x,y-76);ctx.scale(facing,1);ctx.rotate(lean)
     if(action==='spin'&&q>.05){
      ctx.save();ctx.globalAlpha=q*.82
      for(let i=0;i<3;i++){
       ctx.beginPath();ctx.ellipse(10,-9+i*6,99,31,-.25,Math.PI*.85,Math.PI*(.85+q*1.23));traceEnergy(i?'#9beaff':'#ffffff',3-i)
      }ctx.restore()
     }
     if(action==='sweep'&&q>.2)ctx.translate(0,24*q)
     if(side&&pose!==0)ctx.scale(-1,1)
     const h=size*(1-low)
     const paint=()=>run>.12 && !cast && (pose===1 || pose===2)
        ? pairedStride(side,visual[side],clock*4,170,76)
        : ctx.drawImage(sheets[side],pose*128,visual[side]*128,128,128,-size/2,76-h*.93,size,h)
     if(strike && q>.25){
      ctx.save()
      ctx.globalAlpha*=q*.78
      const tint=side?'#9eabff':'#ffb43e'
      if(side)ctx.scale(-1,1)
      if(kick){
       ctx.beginPath();ctx.arc(12,5,83,-1.25,.7);traceEnergy(tint,4)
       ctx.beginPath();ctx.arc(12,5,78,-.93,.5);traceEnergy('#fff',2)
      }else{
       for(let i=-1;i<=1;i++)line([-64,12*i],[51-12*Math.abs(i),9*i],i?tint:'#fff',i?2:3)
      }
      ctx.restore()
      ctx.save();ctx.globalAlpha*=.22*q;ctx.translate(side?23:-23,0);paint();ctx.restore()
     }
     if(run>.28){
      ctx.save();for(let j=2;j>0;j--){ctx.save();ctx.translate((side?1:-1)*j*22*run,0);ctx.globalAlpha=.13*run/j;paint();ctx.restore()}ctx.restore()
     }
     paint();ctx.restore()
     return [x+facing*(pose===5?80:pose===3?79:49),y-(pose===5?82:pose===3?78:72)]
    }

    // Speed up only the six melee beats. Keep the V6 casting clock at 2.5x.
    // Map world positions back to the same canvas for dragging and KO states.
    function ninjaBattle(dt){
     const {pair,leg:form,cy,start,hp}=round
     const old=round.t
     const meleeTime=clamp(dt-Math.max(0,.82-old)/2.5,0,Math.max(0,5.5-Math.max(old,.82))/3.4)
     const clock=round.t+=dt*2.5+meleeTime*.9
     const ease=x=>smooth(unit(x))
     const scale=Math.min(S/170,W/690,H/360)
     const ox=W/2-400*scale,oy=cy-207*scale
     ctx.save()
     if(round.mirrored){ctx.translate(W,0);ctx.scale(-1,1)}
     ctx.translate(ox,oy)
     ctx.scale(scale,scale)
     ctx.lineCap=ctx.lineJoin='round'
     const t=clock-5.5,enter=ease(clock/.82)
     const idx=Math.floor((clock-.82)/.78),u=(clock-.82)/.78-idx
     const beat=ninjaMoves[form][idx],q=beat?ease(u/.36)*(1-ease((u-.47)/.53)):0
     const back=ease(t/.82),charge=ease((t-.6)/1.65),rush=unit((t-2.45)/.86),hit=t-3.31,away=unit((hit-.33)/.86)
     const dist=82+165*back-(247-102-form*4)*rush**2+(128-form*4)*(1-(1-away)**3)
     const r=(21+charge*(26+form*7))*(1-.27*rush)*(1-ease(away*2))*ease((t-.48)/.6)

     const bursts=[]
     const contact=.82+(idx+.4)*.78
     if(beat&&old<contact&&clock>=contact&&['hit','guard'].includes(beat[2])){
      damage(1-beat[0],beat[2]==='guard'?2:5)
     }
     if(old<8.81&&clock>=8.81){
      round.loser=form===2&&hp[0]!==hp[1]?Number(hp[1]<hp[0]):Math.floor(Math.random()*2)
      damage(0,6)
      damage(1,6)
      damage(round.loser,10)
      if(form===2)hp[round.loser]=0
     }
     for(let side=0;side<2;side++){
      const sign=side?1:-1,attack=beat&&beat[0]===side
      let action=beat?(attack?beat[1]:beat[2]):'idle',power=q
      if(away>.8){action='land';power=Math.sin((away-.8)*Math.PI*5)}
      const run=(form?Math.sin(Math.PI*enter):0)+Math.sin(Math.PI*rush)
      const baseJump=action==='jump'?57*Math.sin(Math.PI*u):32*Math.sin(Math.PI*back)+59*Math.sin(Math.PI*away)
      const targetX=400+sign*(dist+(attack?-38:action==='hit'?22:action==='slip'?16:0)*q)
      const p=pair[side]
      const sx=round.mirrored?W-start[side].x:start[side].x
      const x=mix((sx-ox)/scale,targetX,enter)
      const jump=baseJump+(cy-start[side].y)*(1-enter)/scale
      p.x=round.mirrored?W-(ox+x*scale):ox+x*scale
      p.y=cy-jump*scale
      p.row=form
      ctx.save()
      if(overControl(p.x+edge,p.y+top))ctx.globalAlpha=.24
      const hand=drawNinja(form,side,x,jump,action,power,clock,run,r>.1,hit)
      ctx.restore()
      if(r>.1)bursts.push([side,form,clock*.76,r*(.66-.09*form+(.34+.09*form)*rush),...hand])
     }
     for(const args of bursts)energy(...args)
     if(beat&&['hit','guard'].includes(beat[2])&&u>=.4&&u<.72){
      const f=(u-.4)/.32
      ctx.save();ctx.translate(400+(beat[0]?-1:1)*(beat[2]==='guard'?18:45),beat[1]==='high'?180:205)
      ctx.globalAlpha=1-f;halo(32,[[0,'#fff'],[1,'#ffc45000']])
      for(let i=0;i<9;i++){ctx.rotate(tau/9);line([5+f*14,0],[17+22*f,0],'#ffe4b1',2)}
      ctx.restore()
     }
     if(hit>=0&&hit<.72)shockwave(400,207,hit/.72,198)

     ctx.restore()
     if(clock>=10.5){
      const overflow=clock-10.5
      finishLeg()
      if(round)round.t=overflow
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
            if(flight || recover || pets.some(p=>p.state!=='idle' || p.y!==floorY()))return;
            const [left,right]=[...pets].sort((a,b)=>a.x-b.x);
            if(left.dir!==1 || right.dir!==-1 || right.x-left.x>2*contactRadius()+.01)return;
            duelRequested=false;
            number++;
            pets.forEach(stopRunning);
            // Ninja effects are indexed by identity; mirror the arena if dragged across.
            const pair=ninja && left.i===1?[right,left]:[left,right];
            round={pair, hp:[100,100], t:0, leg:0, mirrored:pair[0]!==left,
                cy:floorY(),
                start:pair.map(p=>({x:p.x,y:p.y})), loser:0};
        }
        const {pair,hp,cy,leg,start}=round;
        if(ninja){
            ninjaBattle(dt);
            return true; // Both sprites already drawn in arena coordinates.
        }
        const old=round.t, t=round.t+=dt;
        const crossed = at => old<at && t>=at;
        const center=W/2, reach=Math.min(S*1.38,W*.32), close=S*.29;
        const sign = j=>j?1:-1;
        const far = j=>center+sign(j)*reach;
        const kind=pair[0].row;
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
            p.running=false;
            p.y=cy;
            if(t<.65){
                const q=smooth(t/.65);
                const x=mix(start[j].x,center+side*close,q);
                p.running=leg>0 && q>.01 && q<.99;
                p.step=Math.abs(x-start[j].x)/(S*.155);
                p.x=x;
            }else if(t<2.15){
                const attack=attacker===j;
                if(usesPoses(p))p.sweep=move==='sweep';
                const thrust=phase<.28?phase/.28:1-(phase-.28)/.72;
                p.x=pivot+side*(close+S*(attack?-.055:.085)*thrust);
                if(move==='lift'&&!attack)p.y-=S*.19*thrust;
                if(attack) p.pose=phase<.76?strikes[move][fusion&&!usesPoses(p)?p.i:0]:0;
                else p.pose=phase<.27?pose(p,5,4):phase<.72?pose(p,3,14):0;
            }else if(t<2.65){
                const q=smooth((t-2.15)/.5);
                p.x=mix(center+side*close,far(j),q);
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
            const skill=p.name==='Gogeta'?gogetaSkill(shown[p.i],'far'):null;
            const palm=skill&&gogetaCast(skill,S*.96,p.dir);
            const hand=palm?{x:p.x+palm.x,y:p.y-S*.005+palm.y}:p.name==='Frieza'?beamOrigin(p):null;
            const x=mix(hand?.x??p.x+p.dir*S*.3,target.x+target.dir*S*.21,u);
            const y=hand?mix(hand.y,cy,u):cy-S*.12*Math.sin(u*Math.PI)*(shot===1?-1:1);
            if(skill){
                gogetaTrail(ctx,skill,hand.x,hand.y,x,y,palm.r,now);
                projectile(ctx,skill,x,y,palm.r,now,0);
            }else if(p.name==='Cell'||p.name==='Frieza'){
                const beam=p.name==='Frieza'?color(p):'#e42888';
                ctx.save();
                ctx.strokeStyle=beam;ctx.lineWidth=S*.044;
                ctx.beginPath();ctx.moveTo(hand?.x??p.x+p.dir*S*.31,hand?.y??cy);ctx.lineTo(x,y);ctx.stroke();
                ctx.strokeStyle='#fff';ctx.lineWidth=S*.014;ctx.stroke();ctx.restore();
                orb(x,y,S*.039,beam);
            }else orb(x,y,S*.093,color(p));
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
                if(p.name==='Gogeta'){
                    if(t<3.95)continue;
                    const skill=gogetaSkill(shown[p.i],'near');
                    const hand=gogetaCast(skill,S*.96,p.dir);
                    const x=p.x+hand.x,h=p.y+hand.y-S*.005,u=unit((t-3.95)/.11);
                    gogetaTrail(ctx,skill,x,h,mix(x,mid,u),mix(h,y,u),hand.r,now);
                    projectile(ctx,skill,x,h,hand.r,now,0);
                    continue;
                }
                if(p.name==='Frieza'){
                    const hand=beamOrigin(p),u=unit((t-3.95)/.11);
                    if(t>=3.95)finisher(p,hand.x,hand.y,mix(hand.x,mid,u),t,mix(hand.y,y,u));
                    orb(hand.x,hand.y,S*(.02+.045*unit((t-3.37)/.58)),color(p));
                    continue;
                }
                if(usesPoses(p)&&p.name!=='Vegeta'&&t<3.95)continue;
                const x=p.x+p.dir*S*(usesPoses(p)&&p.name==='Vegeta' ? .36 : .31);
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
            stopFight(true);
            act(loser,'ko',3000);
            // Separate after a KO. The next bout needs a fresh approach.
            for(const p of pair)p.dir=p.x<W/2?-1:1;
            recover=true;
        }
    }
    size();
    reset();
    window.addEventListener('resize', () => { stopFight(); size(); }, options);
    const observer = new ResizeObserver(size);
    const main = document.getElementById('main-content');
    if (main) observer.observe(main);
    if (taskbar) observer.observe(taskbar);
    function color(p) { return usesPoses(p)?sheets[p.i].dataset.aura:colors[p.i][p.row]; }
    // Pause combat while both fighters brace, gather ki, burst and recover.
    let morph=null,recover=false;
    function transforming(p){
        return morph?.active[p.i]&&morph.versions[p.i]===requests[p.i];
    }
    function transformPair() {
        if(morph || pets.some(p=>p.state==='ko'))return;
        const reset=!round&&recover;
        const targets=shown.map((current,i)=>{
            const path=unlocked(i);
            return reset?choices[i]:path[(path.indexOf(current)+1)%path.length];
        });
        const active=targets.map((choice,i)=>choice!==shown[i]);
        if(!active.some(Boolean))return;
        const transition=morph={t:0,reset,active,ready:false,art:[],versions:requests.slice()};
        // Decode both costumes during the wind-up. A late response from an
        // interrupted duel must never replace a manually selected skin.
        Promise.all(targets.map((choice,i)=>active[i]?prepareForm(i,choice).catch(()=>null):null))
            .then(art=>{
                if(signal.aborted||morph!==transition)return;
                transition.art=art;
                transition.active=art.map(Boolean);
                transition.ready=true;
            });
        pets.forEach(stopRunning);
        for(const p of pets){
            delete p.pose;
            act(p,'idle',Infinity);
            p.tilt=0;
        }
    }
    function transformStep(dt) {
        const prevTime=morph.t;
        const t=morph.t=Math.min(morph.t+dt,morph.ready?1.12:.61);
        for(const p of pets){
            if(!transforming(p)){delete p.pose;continue}
            if(prevTime<.62 && t>=.62){
                const i=p.i,art=morph.art[i];
                if(!unlocked(i).includes(art.choice)){morph.active[i]=false;delete p.pose;continue}
                showForm(i,art);
                // Vegeto's stored effect rows are SSJ2, SSJ4, Blue, God.
                if(p.name==='Vegeto')p.row=[1,3,0,2][p.row];
                else p.row=morph.reset?0:(p.row+1)%colors[p.i].length;
                p.flash=now+520;
                spray(p,color(p),26);
            }
            const u=unit(t/.62), v=unit((t-.62)/.5);
            // Return to guard at the burst. Pose 6 maps to a ninja punch.
            p.pose=t<.22?pose(p,0,14):t<.62?pose(p,5,8):!ninja && t<.93?pose(p,3,11):0;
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
    if(controls){
        // Swap only the requested artwork. Keep the current round, HP and positions.
        async function swap(i,choice){
            const request=++requests[i];
            choices[i]=choice;
            const prepared=await prepareForm(i,choice);
            if(signal.aborted||requests[i]!==request)return;
            const p=pets.find(p=>p.i===i);
            const sheet=names[i]==='Black Goku'?'Rose':names[i];
            const art=(image,row)=>formStances(sheet,sheet==='Rose'&&!poseSheets.has(image)?blackForm(row):image,row);
            const next=spriteRow(choice);
            p.change=formChange(sheet,choice,art(sheets[i],visual[i]),art(prepared.sheet,next),()=>{
                if(requests[i]!==request)return;
                saved[i]=prepared;
                showForm(i,prepared);
            });
        }
        const update=()=>names.forEach((_,i)=>{
            const next=controls.rows[rosterIndex(i)];
            if(next!==choices[i]||!unlocked(i).includes(shown[i]))void swap(i,next);
        });
        controls.update=update;
        signal.addEventListener('abort',()=>{if(controls.update===update)delete controls.update},{once:true});
        update();
        document.addEventListener('contextmenu',e=>{
            if(e.defaultPrevented||e.button!==2||e.pointerType==='touch'||drag||canvas.hidden||
                root.hidden||!visible()||overControl(e.clientX,e.clientY))return;
            const pet=hit(e.clientX-edge,e.clientY-top);
            if(!pet)return;
            const i=pet.i,path=unlocked(i);
            if(path.length<2)return;
            // Cycling back to the equipped skin does not change the wallet.
            const next=path[(path.indexOf(shown[i])+1)%path.length];
            if(next===choices[i])void swap(i,next);
            else controls.cycle(rosterIndex(i),shown[i]);
            e.preventDefault();
        },{signal,capture:true});
    }
    function down(e) {
        if (e.defaultPrevented || drag || !e.isPrimary || e.button !== 0 || canvas.hidden || root.hidden || root.style.visibility === 'hidden' || overControl(e.clientX, e.clientY))
            return;
        let x = e.clientX - edge, y = e.clientY - top, p = hit(x, y);
        if (!p)
            return;
        if (p.change || p.state === "ko")
            return;
        e.preventDefault();
        e.stopPropagation();
        let rival = round ? pets.find(q => q.i === (p.i ^ 1)) : null;
        stopFight(p.name==='Frieza'||p.name==='Gogeta');
        if(p.name==='Frieza'||p.name==='Gogeta')tapShot=null;
        stopRunning(p);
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
        if(d.spirit){d.x=x;d.y=y;return}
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
        duelRequested=false;
        drag = null;
        canvas.style.cursor = 'grab';
        let p = d.p, t = performance.now(), v = dist(p.vx, p.vy);
        if(d.spirit){
            if(!cancel){
                const ball=spiritBall(p);
                spiritShot={...ball,tx:d.x,ty:d.y,start:now};
                p.dir=d.x>=p.x?1:-1;
            }
            p.releaseY=p.y;
            act(p,'throwSpirit',700);
            return;
        }
        if (cancel) {
            act(p, 'idle', 0);
            return;
        }
        if (d.spin)
            act(p, 'dizzy', Math.min(5000, 2200 + d.spin * 550));
        else if (d.shake)
            act(p, 'angry', 1600);
        else if (!d.moved && t - d.start < 330) {
            if(p.name==='Frieza'||p.name==='Gogeta'){
                const double=t-p.tap<360;
                p.tap=double?-500:t;
                const target=pets.find(q=>q!==p);
                p.dir=target.x>p.x?1:-1;
                const skill=(p.name==='Gogeta'?gogetaSkill:friezaSkill)(shown[p.i],double?'far':'near');
                const {pose,x,y,r}=(skill.gogeta?gogetaCast:friezaCast)(skill,S*.96,p.dir);
                tapShot={x:p.x+x,y:p.y+(p.hoverY||0)-S*.005+y,r,tx:target.x,ty:target.y,skill,pose,start:now};
                act(p,'punch',skill.gogeta?415:540);
            }else if (t - p.tap < 360) {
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
    // A stationary hold casts Genki Dama. Moving before the threshold
    // still drags the fighter and preserves the existing gesture controls.
    let spiritShot=null,tapShot=null;
    function spiritBall(p){
        const r=S*(.19+.49*clamp((now-p.since)/2100,0,1));
        if(p.name==='Gogeta'){
            const skill=gogetaSkill(shown[p.i],'hold');
            const hand=gogetaCast(skill,S*.96,p.dir,clamp((now-p.since)/2100,0,1));
            return {x:p.x+hand.x,y:p.y-S*.005+hand.y,r:hand.r,skill};
        }
        const form=p.name==='Frieza'?shown[p.i]:undefined;
        if(form!==undefined){
            const hand=friezaCast(friezaSkill(form,'hold'),S*.96,p.dir,clamp((now-p.since)/2100,0,1));
            return {x:p.x+hand.x,y:p.y-S*.005+hand.y,r:hand.r,form};
        }
        return {x:clamp(p.x,r,W-r),y:p.y-S*.53-r,r,form};
    }
    function drawBomb(x,y,r,form,skill){
        if(skill)return projectile(ctx,skill,x,y,r,now,0);
        if(form!==undefined)return projectile(ctx,friezaSkill(form,'hold'),x,y,r,now,0);
        if(controls?.spirit)controls.spirit(ctx,x,y,r,now);
        else orb(x,y,r,'#3d9fff');
    }
    function drawSpirit(){
        if(tapShot){
            const {x,y,tx,ty,skill,start,r}=tapShot;
            const u=clamp((now-start)/415,0,1);
            const X=mix(x,tx,u),Y=mix(y,ty,u);
            const beam=skill.shape==='death'||skill.shape==='barrage';
            if(skill.gogeta)gogetaTrail(ctx,skill,x,y,X,Y,r,now);
            if(beam){
                ctx.save();ctx.strokeStyle=skill.color;ctx.lineWidth=3;
                const spread=skill.shape==='barrage'?2:0;
                for(let i=-spread;i<=spread;i++){
                    ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(X,Y+i*S*.115*Math.sin(u*Math.PI));ctx.stroke();
                }
                ctx.restore();
            }
            projectile(ctx,skill,X,Y,r,now,Math.atan2(ty-y,tx-x));
            if(u>=1){spray({x:tx,y:ty},skill.color);tapShot=null}
        }
        if(drag?.spirit){
            const {x,y,r,form,skill}=spiritBall(drag.p);
            drawBomb(x,y,r,form,skill);
            ctx.save();
            ctx.strokeStyle=skill?.color??'#35bcff';ctx.lineWidth=2;
            ctx.beginPath();ctx.arc(drag.x,drag.y,11,0,tau);ctx.stroke();
            ctx.restore();
        }
        if(spiritShot){
            const {x,y,tx,ty,r,start,form,skill}=spiritShot;
            const u=clamp((now-start)/460,0,1);
            if(u<1)drawBomb(mix(x,tx,u),mix(y,ty,u),r,form,skill);
            else{
                if(!spiritShot.hit)spray({x:tx,y:ty},skill?.color??friezaAura[form]??'#3d9fff');
                spiritShot.hit=true;
                const phase=(now-start-460)/480;
                if(skill&&phase<1)gogetaImpact(ctx,skill,tx,ty,r,phase);
                else spiritShot=null;
            }
        }
    }
    function update(p, dt) {
        if(drag?.p===p&&!drag.moved&&!drag.spirit&&canCastSpirit(p)&&now-drag.start>=340){
            if(drag.kind==='charge'){clearRush(drag.rival);act(drag.rival,'land',240)}
            drag.kind=null;
            drag.spirit=true;
            drag.origin=p.y+(p.hoverY||0);
            p.vx=p.vy=0;
            act(p,'spirit',Infinity);
        }
        if(p.state==='spirit'&&drag?.p===p){
            const goal=Math.min(floorY(),Math.max(1.94*S,innerHeight*.5-top));
            p.y=mix(drag.origin,goal,smooth(clamp((now-p.since)/760,0,1)));
            if(Math.abs(drag.x-p.x)>S*.3)p.dir=Math.sign(drag.x-p.x);
        }
        if(p.state==='throwSpirit'){
            p.y=mix(p.releaseY,floorY(),smooth(clamp((now-p.since-180)/520,0,1)));
        }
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
        if(p.change){
            ctx.save();
            ctx.translate(p.x,p.y+S*.445);
            ctx.scale(p.dir,1);
            p.change.draw(ctx,S);
            ctx.restore();
            return;
        }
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
            roll = usesPoses(p)?0:-p.dir * 1.54 * Math.min(1, a / .52, (3 - a) / .32);
        }
        if (mad && a * 7 % 2 < 1)
            idx = b ? 2 : 5;
        let dx = d ? Math.sin(a * 10) * S * .07 : mad ? Math.sin(a * 65) * S * .025 : 0, dy = hover ? 0 : s === 'land' ? Math.sin(a * 8) * 6 : s === 'power' ? -S * .08 : Math.sin(t * 3 + p.i) * S * .02;
        ctx.save();
        if (transforming(p)) {
            const u=morph.t;
            dx+=u<.62?Math.sin(u*81)*S*.019:0;
            dy+=S*(u<.62?.07*Math.sin(Math.PI*u/.62):-.14*Math.sin(Math.PI*(u-.62)/.5));
        }
        if((s==='idle' && !round && !morph) || p.chakra)dy=0;
        if(flight?.p===p){
            roll+=flight.bank;
            ctx.save();
            ctx.lineCap='round';
            for(let j=1;j<flight.trail.length;j++){
                ctx.globalAlpha=.38*(1-j/flight.trail.length);
                ctx.strokeStyle=col;ctx.lineWidth=S*.12*(1-j/flight.trail.length);
                ctx.beginPath();ctx.moveTo(...flight.trail[j-1]);ctx.lineTo(...flight.trail[j]);ctx.stroke();
            }
            ctx.restore();
        }
        if(p.name==='Gogeta'&&(round||s==='spirit'||s==='punch'||s==='held'))dy=0;
        if(p.name==='Frieza'&&!morph){
            if(s==='idle'&&!round&&!flight)dy=-S*(.13+.04*Math.sin(now*.004));
            else if((s==='held'&&!drag?.moved)||(s==='punch'&&tapShot))dy=p.hoverY||0;
            else if(round||s==='spirit')dy=0;
            p.hoverY=dy;
        }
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
        if (transforming(p) || mad || (hover&&(!['Gogeta','Frieza'].includes(p.name)||drag.moved))) {
            let rad = S * (.61 + .045 * Math.sin(t * 13)), g = ctx.createRadialGradient(0, 0, 0, 0, 0, rad), c = mad ? '#ff4713' : col;
            g.addColorStop(0, c + '20');
            g.addColorStop(.5, c + (hover ? '65' : 'cc'));
            g.addColorStop(1, c + '00');
            ctx.fillStyle = g;
            ctx.fillRect(-rad, -rad, rad * 2, rad * 2);
            if (mad || transforming(p))
                for (let j = 0; j < 18; j++) {
                    let x = Math.sin(j * 20) * S * .42, y = S * (.41 - (j * .137 + t * 1.25) % 1);
                    ctx.fillStyle = j % 2 ? c : 'white';
                    ctx.fillRect(x, y, 3, 7);
                }
        }
        ctx.save();
        if(p.name!=='Frieza'&&p.running && s==='idle' && !round && !morph){
            // Pivot at the soles, with continuous weight transfer between strides.
            const phase=p.step*Math.PI;
            const weight=Math.min(1,p.speed/(1.55*S));
            const push=(1-Math.cos(phase))*.5*weight;
            ctx.fillStyle='rgba(24,40,80,.18)';
            ctx.beginPath();ctx.ellipse(0,S*.445,S*(.32-.05*push),S*.027,0,0,tau);ctx.fill();
            for(let k=0;k<3;k++){
                const age=(p.step*.5+k/3)%1;
                ctx.fillStyle='rgba(181,195,211,'+(.55*(1-age)*weight)+')';
                ctx.beginPath();ctx.arc(-p.dir*S*(.21+.4*age),S*(.42-.10*age),S*(.017+.023*age),0,tau);ctx.fill();
            }
            ctx.translate(0,S*.445);
            ctx.transform(1,0,-p.dir*weight*(.074+.029*Math.sin(phase)),1-.023*push,0,0);
            ctx.translate(0,-S*.445);
        }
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
        if (s === 'punch'&&p.name!=='Gogeta'&&p.name!=='Frieza')
            star(p.dir * S * .32, -.01 * S, S * .1 * Math.max(.1, 1 - a * 3));
        if (s === 'held'&&(!['Gogeta','Frieza'].includes(p.name)||drag?.moved))
            text('?', S * .28, -S * .3, S * .18);
        ctx.restore();
    }
    function frame(t) {
        if (signal.aborted || document.hidden)
            return;
        raf = requestAnimationFrame(frame);
        if(!visible() && drag)release({pointerId:drag.id},true);
        if (t - prev < 1000 / 60 - .6 || canvas.hidden || root.hidden || root.style.visibility === 'hidden')
            return;
        now = t;
        let dt = clamp((t - prev) / 1000, 0, .05);
        prev = t;
        if(!ninja && !flight)nextFlight-=dt;
        if(round){round.cy=floorY();duelRequested=false}
        ctx.clearRect(0, 0, W, H);
        for(const p of pets){
            if(p.change?.advance(dt))p.change=null;
            if(!p.change)update(p,dt);
        }
        const changing=pets.some(p=>p.change);
        if(!changing && recover && !drag && pets.every(p=>p.state==='idle')){transformPair();recover=false}
        let drawnInArena=false;
        if (morph){if(!changing)transformStep(dt)}
        else {
            roam(dt);
            if(!changing)drawnInArena=battle(dt);
        }
        react();
        if(ninja && round)faceOpponent(round.pair);
        if(ninja && drag?.rival)faceOpponent([drag.p,drag.rival]);
        if(!drawnInArena)for (let p of pets)draw(p);
        for (let q of fx) {
            q.x += dt * q.vx;
            q.y += dt * q.vy;
            q.vy += dt * 280;
            q.t -= dt;
            ctx.fillStyle = q.col;
            ctx.fillRect(q.x, q.y, q.t * 10, q.t * 10);
        }
        fx = fx.filter(q => q.t > 0);
        if(classic||fusion)drawSpirit();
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
    window.addEventListener('pageshow', visibility, options);
    window.addEventListener('focus', visibility, options);
    visibility();
}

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
    // Keep one scale per form so a bent knee never stretches the torso.
    const runRows=new WeakMap();
    function runFrame(image,row,frame,w,h,first,count){
        let rows=runRows.get(image);
        if(!rows){rows=[];runRows.set(image,rows)}
        if(!rows[row]){
            const frames=Array.from({length:count},(_,i)=>spriteBounds(image,(first+i)*w,row*h,w,h));
            const scale=Math.min(.87/Math.max(...frames.map(f=>f[3])),1.2/Math.max(...frames.map(f=>f[2])));
            rows[row]=frames.map(([x,y,w,h])=>[x,y,w,h,w*scale,h*scale]);
        }
        return rows[row][frame];
    }

function createStride(ctx,fusion,runner,sheets,blackForm){
    // Reuse the four Goku footfalls, with a palette matched to each outfit.
    const strideSheets=new Map();
    function strideSheet(side,row){
        const palette=fusion?(side?'black':'navy'):side?'indigo':row===1?'gold':'orange';
        if(strideSheets.has(palette))return strideSheets.get(palette);
        const atlas=document.createElement('canvas');
        atlas.width=384;atlas.height=96;
        const g=atlas.getContext('2d');
        g.drawImage(runner,0,0,384,96,0,0,384,96);
        // Remove the original swinging fist above the leading knee.
        g.clearRect(0,0,42,67);
        g.clearRect(96,0,45,63);
        g.clearRect(192,0,42,68);
        g.clearRect(288,0,39,61);
        const pixels=g.getImageData(0,0,384,96), data=pixels.data;
        const shade=fusion?(side?[.39,.36,.45]:[.16,.37,.73]):side?[.49,.44,.74]:row===1?[1.45,1.02,.24]:[.68,.61,.78];
        for(let i=0;i<data.length;i+=4){
            if(!data[i+3])continue;
            const r=data[i], green=data[i+1], b=data[i+2];
            const light=.4*r+.45*green+.15*b;
            if(fusion && b>r && b>green){
                const boot=light*2.2;
                data[i]=boot;data[i+1]=boot;data[i+2]=boot*1.1;
                continue;
            }
            if(palette==='orange' && r>green*1.32 && green>b)continue;
            for(let j=0;j<3;j++)data[i+j]=light*shade[j];
        }
        g.putImageData(pixels,0,0);
        strideSheets.set(palette,atlas);
        return atlas;
    }
    function pairedStride(side,row,step,size,sole){
        const frame=Math.floor(step)%4;
        // Belt and foot anchors in the 96px stride cells.
        const belt=[64,60,64,57][frame], hip=[49,54,49,51][frame];
        const scale=1.35, waist=[82,79,82,77][frame];
        ctx.save();
        ctx.translate(0,sole);
        ctx.scale(size/126,size/126);
        ctx.save();
        if(!side)ctx.scale(-1,1);
        ctx.drawImage(strideSheet(side,row),96*frame,belt,96,88-belt,
            -hip*scale,waist-115,96*scale,115-waist);
        ctx.restore();
        if(fusion){
            const image=side?blackForm(row):sheets[0];
            const [x,y,w,h]=spriteBounds(image,0,side?0:row*128,128,128);
            ctx.translate(0,waist-115);
            ctx.rotate(side?-.19:.19);
            ctx.drawImage(image,x,y,w,h*.69,-39,-73,78,78);
            ctx.restore();
            return;
        }
        // Clip along the character's own belt and cloak, retaining the wings.
        ctx.translate(side?-63:-59,waist-115);
        ctx.translate(0,-80);
        const hem=side
            ? [[0,80],[43,80],[61,91],[81,88],[97,80],[101,84],[128,105]]
            : [
                [[0,92],[32,83],[51,96],[74,76],[93,76],[128,76]],
                [[0,97],[40,89],[51,80],[58,92],[75,73],[128,73]],
                [[0,104],[22,104],[30,90],[59,87],[76,76],[128,76]]
            ][row];
        ctx.beginPath();ctx.moveTo(0,0);
        for(const point of hem)ctx.lineTo(...point);
        ctx.lineTo(128,0);ctx.closePath();ctx.clip();
        ctx.drawImage(sheets[side],128,row*128,128,128,0,0,128,128);
        ctx.restore();
    }
    return pairedStride;
}

// Adapt the existing duel frames to the single-pet controller's 4 x 4 pose order.
export async function soloAtlas(team,sheet,choice=0){
    if(team==='classic'||team==='fusion'||sheet==='Ichigo'){
        const atlas=await loadPoses(sheet,choice);
        if(atlas)return atlas;
    }
    const row=spriteRow(choice);
    const ninja=team==='ninja', fusion=team==='fusion', rose=sheet==='Rose';
    const side=Number(['Goku','Sasuke','Rose'].includes(sheet));
    let [image,runner]=await Promise.all([sheet,sheet==='Vegeta'?'run-v':'run-g'].map(async name=>{
        const im=new Image();
        im.src='/assets/duo-'+name+'.webp';
        await im.decode();
        return im;
    }));
    const atlas=document.createElement('canvas');
    atlas.width=atlas.height=512;
    const g=atlas.getContext('2d');
    g.imageSmoothingEnabled=false;
    let skin;
    if(team==='classic'){
        [image,runner,skin]=await classicSheets(sheet,choice,image,runner);
        if(skin)g.imageSmoothingEnabled=true;
    }
    if(rose)image=rosePalette(image)(row);
    const stride=createStride(g,fusion,runner,[image,image],()=>image);
    const columns=ninja?6:rose?4:8;
    const cell=image.width/columns;
    const poses=ninja?[0,0,0,0,0,0,0,0,0,3,5,0,1,2,0,0]:
      rose?[0,0,3,10,0,0,0,0,4,8,9,0,4,12,14,0]:
      [0,0,3,0,0,0,0,0,6,6,7,0,6,4,5,0];
    poses.forEach((pose,i)=>{
        g.save();
        g.translate(i%4*128+64,Math.floor(i/4)*128+120);
        if(side&&!(ninja&&pose===0&&!(i>=4&&i<8)))g.scale(-1,1);
        if(i>=4&&i<8){
            if(ninja||fusion)stride(side,row,i-4,120,0);
            else{
                const [x,y,w,h,dw,dh]=runFrame(runner,row,i-4,runner.width/4,runner.width/4,0,4);
                g.drawImage(runner,x,y,w,h,-60*dw,-120*dh,120*dw,120*dh);
            }
        }else{
            const [x,y,w,h]=spriteBounds(image,pose%columns*cell,(rose?Math.floor(pose/columns):row)*cell,cell,cell);
            const scale=Math.min(110/h,124/w);
            g.drawImage(image,x,y,w,h,-w*scale/2,-h*scale,w*scale,h*scale);
        }
        g.restore();
    });
    // Slot 3 holds the open-palm pose for both Big Bang variants.
    if(sheet==='Vegeta'){
        const palm=new Image();
        palm.src='/assets/pet-vegeta-bang.webp';
        await palm.decode();
        g.clearRect(384,0,128,128);
        if(skin){
            g.save();g.translate(384,0);
            drawCostume(g,palm,0,0,128,skin,bigBang);
            g.restore();
        }else g.drawImage(palm,384,0);
    }
    if(sheet==='Goku'||sheet==='Vegeto'){
        // Right-facing charge frames. Slot 3 is reserved for the overhead spirit bomb.
        const charge=new Image();
        charge.src='/assets/pet-poses.webp';
        await charge.decode();
        const put=(slot,row)=>{
            const x=slot%4*128,y=Math.floor(slot/4)*128;
            g.clearRect(x,y,128,128);
            if(skin){
                g.save();g.translate(x,y);
                drawCostume(g,charge,0,row,128,skin,row===1?raisedHands:waveCharge);
                g.restore();
            }else g.drawImage(charge,0,row*128,128,128,x,y,128,128);
        };
        put(9,sheet==='Goku'?0:2);
        if(sheet==='Goku')put(3,1);
    }
    // The custom hand poses use the same hair color as the selected row.
    const tone=sheet==='Vegeto'?[null,'dark','blue','red'][row]:
        team==='classic'?(hairTone(choice)??[null,null,'dark',sheet==='Goku'?'silver':'purple'][row]):null;
    if(!skin&&tone){
        for(const slot of sheet==='Goku'?[3,9]:sheet==='Vegeta'?[3]:[9]){
            const x=slot%4*128,y=Math.floor(slot/4)*128;
            const frame=document.createElement('canvas');
            frame.width=frame.height=128;
            frame.getContext('2d').drawImage(atlas,x,y,128,128,0,0,128,128);
            g.clearRect(x,y,128,128);
            g.drawImage(hairPalette(frame,tone,[sheet==='Vegeta'?palmHair:slot===3?overheadHair:chargeHair]),x,y);
        }
    }
    stances.set(atlas,formStances(sheet,image,row));
    return atlas;
}

function rosePalette(source){
    const variants = [source];
    function blackForm(form) {
        if (variants[form]) return variants[form];
        const atlas = document.createElement('canvas');
        atlas.width = source.width;
        atlas.height = source.height;
        const g = atlas.getContext('2d');
        if (!g) return source;
        g.drawImage(source, 0, 0);
        const pixels = g.getImageData(0, 0, atlas.width, atlas.height);
        const rgba = pixels.data;
        for (let i = 0; i < rgba.length; i += 4) {
            const y = Math.floor(i / 4 / atlas.width) % 128;
            if (y > 128 * .61 || !rgba[i+3]) continue;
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
    return blackForm;
}

// Hair boundaries in the original cells. Follow the fringe, ears and hands in
// each pose so warm skin highlights never become part of the hair palette.
const palmHair=[35,54,51,55,55,45,60,46,63,39,68,35,73,38,78,44,81,45,86,49,94,35];
const overheadHair=[29,24,35,26,45,26,49,36,53,48,59,51,64,40,69,38,74,41,78,51,82,45,83,36,89,29];
const chargeHair=[36,56,55,56,58,53,65,56,69,49,74,46,82,49,86,57,92,62,103,54];

function hairPalette(image,tone,edges){
    const out=document.createElement('canvas');
    out.width=image.width;out.height=image.height;
    const g=out.getContext('2d');
    g.drawImage(image,0,0);
    const cell=out.width/edges.length;
    const pixels=g.getImageData(0,0,out.width,cell),d=pixels.data;
    const rgb={dark:[.19,.17,.24],silver:[.91,.97,1.1],blue:[.15,.8,1.22],red:[1.05,.17,.22],purple:[.71,.23,1.1]}[tone];
    edges.forEach((edge,col)=>{
        for(let k=2;k<edge.length;k+=2){
            const [left,top,right,bottom]=edge.slice(k-2,k+2);
            for(let x=left;x<right;x++){
                const limit=Math.round(top+(bottom-top)*(x-left)/(right-left));
                // The raised hand splits the left edge into two separate locks.
                const behindArm=edge===overheadHair&&x<42;
                const end=behindArm?Math.round(54+(x-35)*.7):limit;
                for(let y=0;y<end;y++){
                    if(behindArm&&y>=limit&&y<40)continue;
                    const i=(y*out.width+cell*col+x)*4;
                    const r=d[i],green=d[i+1],b=d[i+2];
                    if(!d[i+3]||r<65||green>r+6||green<b+12||green-b<(r-b)*.41)continue;
                    const level=green*.7+r*.3;
                    for(let j=0;j<3;j++)d[i+j]=level*rgb[j];
                }
            }
        }
    });
    g.putImageData(pixels,0,0);
    return out;
}

function spriteRow(choice){return choice>=0&&choice<4?choice:0}
function hairTone(choice){return choice===-1?'dark':choice===4?'red':choice===5?'blue':null}
// The pose sheets face in opposite directions. Each entry gives the neck
// anchor, pitch in degrees, body silhouette and optional foreground limbs.
// Body coordinates use 96px cells. Special attacks use 128px cells.
const gokuMotion=[
    null,
    [51,46,3,'M0 44H37L48 50 60 43 67 47H96'],
    [54,47,7,'M0 50H43L59 44 68 49H96'],
    [52,40,24,'M0 35H30L42 39 56 40 68 47H96'],
    [36,51,-11,'M0 47H18L34 52 46 47 58 50H96'],
    [46,47,0,'M0 40H31L52 46 60 42H96','M27 47L33 39 40 41 48 48 55 44 64 48 62 63 29 64Z'],
    [51,44,-4,'M0 21H34L45 42 58 42 72 47H96','M17 22H30L44 41 42 48 18 36Z'],
    [45,50,-3,'M0 42H23L36 50 51 47 58 47 65 53H96','M10 42H21L27 50 49 50 53 55 49 62H10Z']
];
const vegetaMotion=[
    null,
    [46,45,-2,'M0 45H28L37 43 49 47 60 42H96'],
    [37,45,4,'M0 46H22L31 43 42 46 50 39H96'],
    [45,35,-22,'M0 42H36L42 35 54 34 64 40H96'],
    [66,53,12,'M0 41H42L59 48 69 60 78 65H96'],
    [49,43,2,'M0 42H36L48 44 59 37H96','M36 43L42 41 49 44 57 38 62 44 59 52 37 52Z'],
    [52,45,4,'M0 41H40L50 44 61 48H96'],
    [45,45,-3,'M0 44H34L48 46 57 44 64 38H96','M35 47L51 47 57 45 63 45 66 39 79 39 80 55 36 56Z']
];
const gokuStride=[
    [39,51,-7,'M0 53H32L47 47 55 46 63 47H96'],
    [42,46,-9,'M0 53H38L48 43 56 41 66 45H96'],
    [39,51,-7,'M0 51H32L47 47 56 46 63 47H96'],
    [43,46,-9,'M0 47H40L49 43 57 40 66 43H96']
];
const vegetaStride=[
    [55,45,5,'M0 41H46L58 47 66 49 70 43H96'],
    [51,41,8,'M0 38H41L53 43 60 48H96'],
    [54,45,5,'M0 42H44L57 47 65 48 69 45H96'],
    [51,41,8,'M0 37H42L53 43 61 46 64 40H96']
];
const raisedHands=[62,60,-5,'M0 64H45L58 57 75 59 83 61H128','M28 36L36 26 42 27 45 31 50 32 50 37 49 46 55 58 53 69 46 66 41 47 40 41 32 39Z M75 61L83 45 82 34 84 26 100 26 101 40 90 44 82 65Z'];
const waveCharge=[66,67,8,'M0 61H46L56 58 69 69 78 70 87 81H128'];
const bigBang=[64,59,-3,'M0 62H58L67 59 81 56 89 57 95 46H128'];
const headOutline={
    Goku:new Path2D('M63 0H210V113L178 116 166 117 158 128 149 131 132 124 124 117 110 114 64 115Z'),
    Blue:new Path2D('M60 0H208V110L168 115 158 126 149 130 132 126 120 117 107 116 60 115Z'),
    Vegeta:new Path2D('M60 0H185V110L155 115 146 128 136 130 119 123 112 116 99 116 60 115Z')
};

// Compose once at load time, keeping the original feet, hand contacts and
// facing direction. Foreground arms must occlude the face during blocks.
function drawCostume(g,source,col,row,cell,skin,pose){
    const [x,y,angle,body,front]=pose;
    function layer(path){
        g.save();
        g.clip(new Path2D(path));
        g.drawImage(source,col*cell,row*cell,cell,cell,0,0,cell,cell);
        g.restore();
    }
    layer(body+'V'+cell+'H0Z');
    g.save();
    g.translate(x,y);
    g.rotate(angle*Math.PI/180);
    const scale=cell===128 ? .45 : .342;
    g.scale(skin.goku&&cell===96?-scale:scale,scale);
    g.translate(skin.goku?-135:-128,-121);
    g.clip(skin.outline);
    g.imageSmoothingEnabled=true;
    g.imageSmoothingQuality='high';
    g.drawImage(skin.portrait,0,0,256,256);
    g.restore();
    if(front)layer(front);
}

function costumeStrip(source,skin,poses){
    const strip=document.createElement('canvas');
    strip.width=poses.length*192;
    strip.height=192;
    const g=strip.getContext('2d');
    g.scale(2,2);
    g.imageSmoothingEnabled=false;
    poses.forEach((pose,col)=>{
        g.save();
        g.translate(col*96,0);
        g.beginPath();g.rect(0,0,96,96);g.clip();
        if(pose)drawCostume(g,source,col,0,96,skin,pose);
        else{
            if(skin.goku){g.translate(96,0);g.scale(-1,1)}
            g.imageSmoothingEnabled=true;
            g.imageSmoothingQuality='high';
            g.drawImage(skin.portrait,4,4,88,88);
        }
        g.restore();
    });
    return strip;
}

// 32 full poses, four columns of 160px. Decoded lazily, with the previous
// costume as a fallback for clients that have not yet received the new file.
const poseSheets=new WeakSet();
// The roster uses row 3 for Ultra Instinct even though it unlocks last.
const gokuForms={
    '-1':['base',0,'#70bcff'],0:['ssj2',1,'#ffcf17'],1:['ssj3',2,'#ff9827'],
    2:['ssj4',3,'#fa324b'],3:['ui',6,'#c5eaff'],4:['god',4,'#ff354e'],5:['blue',5,'#21cfff']
};
// Keys are equipped sprite rows from pixel-pets.mjs, independent of duel phases.
const extraForms={
    Gogeta:gogetaAura.map((color,row)=>['gogeta-'+row,row?'skin-gogeta-'+row:'pet-gogeta',color]),
    Frieza:friezaAura.map((color,row)=>['frieza-'+row,row?'skin-frieza-'+row:'pet-frieza',color]),
    Ichigo:aura.map((color,row)=>['ichigo-'+row,row?'skin-ichigo-'+row:'pet-ichigo',color]),
    Cell:[
        ['cell','pet-cell','#91d939'],
        ['cell2','skin-cell-1','#58d836'],
        ['cell-super','skin-cell-2','#ccf929']
    ],
    Vegeta:{
        '-1':['vegeta-base','pet-vegeta','#ffbc29'],
        0:['vegeta-ssj2','skin-vegeta-1','#ffce23'],
        1:['vegeta-ssj3','skin-vegeta-2','#ff9a12'],
        2:['vegeta-ssj4','skin-vegeta-3','#ff394a'],
        4:['vegeta-god','skin-vegeta-5','#ff354e'],
        5:['vegeta-blue','skin-vegeta-6','#21cfff'],
        3:['vegeta-ego','skin-vegeta-4','#bb57ff']
    },
    Vegeto:{
        0:['vegeto-gold','pet-vegeto','#ffd65c'],
        1:['vegeto-ssj4','skin-vegeto-1','#fc354c'],
        2:['vegeto-blue','skin-vegeto-2','#3feaff'],
        3:['vegeto-god','skin-vegeto-3','#ff2542']
    },
    Rose:{
        0:['rose-base','pet-black-goku','#ff409d'],
        1:['rose-purple','skin-black-goku-1','#ab52ff'],
        2:['rose-dark','skin-black-goku-2','#883ab9'],
        3:['rose-platinum','skin-black-goku-3','#e2dfff']
    }
};
const poseAssets=new Map();
function loadPoses(sheet,choice){
    const goku=sheet==='Goku';
    const entry=goku?gokuForms[choice]:extraForms[sheet==='Black Goku'?'Rose':sheet]?.[choice];
    if(!entry)return null;
    const [form,id,aura]=entry;
    const key=goku?'goku-'+form:form;
    if(poseAssets.has(key))return poseAssets.get(key);
    const pending=(async()=>{
        const image=new Image();
        image.src='/assets/duo-'+key+'.webp?v='+(sheet==='Gogeta'?'gogeta32-2':goku?(id===5?'510cd857263c':'goku32-1'):'fighters32-1');
        await image.decode();
        if(image.width!==640||image.height!==1280)throw Error('Invalid fighter atlas');
        const atlas=document.createElement('canvas');
        atlas.width=640;atlas.height=1280;
        atlas.getContext('2d').drawImage(image,0,0);
        atlas.dataset.skin=goku?(id?'skin-goku-'+id:'pet-goku'):id;
        atlas.dataset.poses=goku?'goku':'fighter';
        atlas.dataset.aura=aura;
        poseSheets.add(atlas);
        const strip=document.createElement('canvas');
        strip.width=384;strip.height=128;
        const g=strip.getContext('2d');
        // Guard, brace, power-up. Do not substitute the uppercut.
        g.drawImage(atlas,0,0,480,160,0,0,384,128);
        stances.set(atlas,strip);
        return atlas;
    })().catch(()=>{poseAssets.delete(key);return null});
    poseAssets.set(key,pending);
    return pending;
}
async function fighterSheets(name,choice,image,runner){
    const atlas=await loadPoses(name,choice);
    if(atlas)return [atlas,runner];
    if(name==='Goku'||name==='Vegeta')return classicSheets(name,choice,image,runner);
    return [image,runner];
}
async function classicSheets(name,choice,image,runner){
    if(choice!==-1&&choice!==4&&choice!==5)return [image,runner];
    const goku=name==='Goku';
    const id=goku?(choice===4?'skin-goku-4':choice===5?'skin-goku-5':'pet-goku'):extraForms.Vegeta[choice][1];
    const portrait=new Image();
    portrait.src='/assets/'+id+'.webp?v=ff7d692';
    try{await portrait.decode()}catch{return [image,runner]}
    const skin={portrait,goku,outline:headOutline[goku&&choice===5?'Blue':name]};
    return [costumeStrip(image,skin,goku?gokuMotion:vegetaMotion),
            costumeStrip(runner,skin,goku?gokuStride:vegetaStride),skin];
}

// Solo and paired pets use the same three postures, anchored at the feet.
// Keep these separate from attack poses, especially the ninja punch.
// Fold both forearms toward a two-finger seal. The elbows have different
// positions on the cloak, chakra and winged guard frames.
function seal(g,sheet,row){
    const naruto=sheet==='Naruto';
    const [left,ly,right,ry,x,y,sleeve]=naruto?[
        [51,74,97,66,76,70,'#a12527'],[47,75,94,71,72,70,'#ffaf20'],
        [58,81,99,70,78,75,'#bc2c19']
    ][row]:[
        [46,86,88,75,72,73,'#80618e'],
        [39,80,92,72,68,69,'#a689c8'],
        [47,88,92,81,71,79,'#9473be'] // Susanoo's armor places Sasuke lower in the frame.
    ][row];
    const dark='#20152e',shade='#bd6847',skin='#ffd198';
    g.save();
    g.translate(128,0);
    g.lineCap='round';
    for(const [a,b,dir] of [[left,ly,-1],[right,ry,1]]){
        for(const [width,color] of [[15,dark],[11,sleeve]]){
            g.strokeStyle=color;g.lineWidth=width;
            g.beginPath();g.moveTo(a,b);g.lineTo(a,y+9);g.lineTo(x+dir*6,y+7);g.stroke();
        }
        g.fillStyle=dark;g.fillRect(x+dir*9-4,y+2,8,11);
    }
    g.translate(x,y);
    g.fillStyle=dark;g.fillRect(-9,-1,18,13);g.fillRect(-4,-9,8,13);
    g.fillStyle=shade;g.fillRect(-7,1,14,9);
    g.fillStyle=skin;g.fillRect(-3,-7,2,12);g.fillRect(1,-7,2,12);
    g.fillRect(-7,2,5,5);g.fillRect(0,5,7,3);
    g.fillStyle=dark;g.fillRect(-3,4,9,1);
    g.restore();
}
const stances=new WeakMap();
function formStances(sheet,image,row){
    if(poseSheets.has(image))return stances.get(image);
    const ninja=sheet==='Naruto'||sheet==='Sasuke',rose=sheet==='Rose';
    const columns=ninja?6:rose?4:8;
    const cell=image.width/columns;
    const strip=document.createElement('canvas');
    strip.width=384;strip.height=128;
    const g=strip.getContext('2d');
    const poses=ninja?[0,0,0]:rose?[0,15,11]:[0,5,3];
    poses.forEach((pose,index)=>{
        const y=rose?Math.floor(pose/columns):row;
        const [sx,sy,w,h]=spriteBounds(image,pose%columns*cell,y*cell,cell,cell);
        const scale=Math.min(112/h,124/w);
        g.save();
        g.translate(index*128+64,124);
        if(rose||sheet==='Goku'||(sheet==='Sasuke'&&pose!==0))g.scale(-1,1);
        g.drawImage(image,sx,sy,w,h,-w*scale/2,-h*scale,w*scale,h*scale);
        g.restore();
    });
    if(ninja)seal(g,sheet,row);
    return strip;
}
const formColors={
    Gogeta:gogetaAura,
    Frieza:friezaAura,
    Ichigo:aura,
    Cell:extraForms.Cell.map(entry=>entry[2]),
    Goku:['#ffce23','#ff9a12','#ff394a','#a3dfff','#fa3349','#21cfff'],
    Vegeta:['#ffce23','#ff9a12','#ff394a','#bb57ff','#ff354e','#21cfff'],
    Vegeto:['#ffcf32','#fc354c','#19daff','#ff2542'],
    Rose:['#ff5ca3','#ab52ff','#883ab9','#e2dfff'],
    Naruto:['#ff942e','#ffd11c','#ff431c'],
    Sasuke:['#af52ff','#509bff','#995aff']
};

// Time advances only on visible frames. The old artwork stays until the burst.
function formChange(sheet,choice,before,after,commit){
    const ink=formColors[sheet][choice]??'#70baff';
    const ninja=sheet==='Naruto'||sheet==='Sasuke';
    let time=0,switched=false;
    return {
        advance(dt){
            time=Math.min(1.12,time+dt);
            if(!switched&&time>=.62){switched=true;commit()}
            return time>=1.12;
        },
        draw(g,size){
            const t=time,turn=2*Math.PI;
            const charge=Math.min(1,t/.62),release=Math.max(0,(t-.62)/.5);
            const power=switched?Math.max(0,1-release):charge;
            const duck=switched?0:Math.sin(charge*Math.PI*.82);
            const lift=Math.sin(Math.PI*release);
            g.save();
            g.scale(size,size);
            if(sheet==='Frieza')friezaAwaken(g,choice,t,power);
            if(sheet==='Ichigo')awaken(g,choice,t,power);
            const halo=g.createRadialGradient(0,-.47,.08,0,-.47,.83);
            halo.addColorStop(0,'#ffffff');halo.addColorStop(.54,ink);halo.addColorStop(1,ink+'00');
            g.globalAlpha*=power*(sheet==='Ichigo' ? .34 : .78);
            g.fillStyle=halo;g.fillRect(-.85,-1.33,1.7,1.75);
            // Inward sparks become an expanding ring and outward rays.
            for(let k=0;k<20;k++){
                const a=turn*k/20+t*(ninja?4:1.3);
                const r=switched ? .29+release*(.54+(k%3)*.1) : .23+.53*((1+k*.37-charge)%1);
                const x=Math.cos(a)*r,y=Math.sin(a)*r-.48;
                g.strokeStyle=k%3?ink:'#fff';g.lineWidth=.027;
                g.beginPath();g.moveTo(x,y);
                g.lineTo(x+Math.cos(a)*(.045+.13*release),y+Math.sin(a)*(.045+.13*release));g.stroke();
            }
            if(ninja){
                for(let k=0;k<3;k++){
                    g.beginPath();
                    const start=t*10+k*turn/3;
                    g.ellipse(0,-.46,.56,.24,-.45,start,start+1.72);
                    g.strokeStyle=k?'#fff':ink;g.lineWidth=.022;
                    g.stroke();
                }
            }
            g.strokeStyle=ink;g.lineWidth=.035;
            g.beginPath();g.ellipse(0,-.06,.31+.18*charge+.44*release,.065+.11*release,0,0,turn);g.stroke();
            if(switched){
                g.strokeStyle='#fff';g.lineWidth=.04*(1-release);
                g.beginPath();g.arc(0,-.48,.27+.68*release,0,turn);g.stroke();
            }
            g.restore();
            g.save();
            g.translate(size*.017*duck*Math.sin(t*81),-size*.15*lift);
            g.scale(1+.055*duck,1-.15*duck+.04*lift);
            const pose=t<.18?0:!switched?1:t<.93?2:0;
            g.shadowColor=ink;g.shadowBlur=power*16;
            g.drawImage(switched?after:before,pose*128,0,128,128,-size/2,-size*124/128,size,size);
            g.restore();
        }
    };
}
export function soloChange(sheet,choice,from,to,commit){
    return formChange(sheet,choice,stances.get(from),stances.get(to),commit);
}
