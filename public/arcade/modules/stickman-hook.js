// Stickman Hook — Physics pendulum swinging game with bounce pads, trails & 6 handcrafted levels
const LEVELS = [
  {
    name: 'Màn 1: Khởi Động',
    finishX: 2150,
    anchors: [
      { x: 340, y: 150 },
      { x: 640, y: 130 },
      { x: 960, y: 165 },
      { x: 1290, y: 130 },
      { x: 1620, y: 155 },
      { x: 1920, y: 135 },
    ],
    pads: [
      { x: 480, y: 445, w: 120, angle: -0.15 },
      { x: 1120, y: 455, w: 125, angle: 0.1 },
      { x: 1760, y: 445, w: 125, angle: -0.12 },
    ],
  },
  {
    name: 'Màn 2: Cú Bật Lò Xo',
    finishX: 2550,
    anchors: [
      { x: 320, y: 140 },
      { x: 690, y: 120 },
      { x: 1090, y: 160 },
      { x: 1490, y: 115 },
      { x: 1860, y: 150 },
      { x: 2240, y: 125 },
    ],
    pads: [
      { x: 500, y: 430, w: 130, angle: -0.22 },
      { x: 880, y: 460, w: 115, angle: -0.18 },
      { x: 1300, y: 430, w: 120, angle: -0.2 },
      { x: 2050, y: 445, w: 130, angle: -0.22 },
    ],
  },
  {
    name: 'Màn 3: Đu Dây Cao Tốc',
    finishX: 2900,
    anchors: [
      { x: 330, y: 160 },
      { x: 680, y: 110 },
      { x: 1030, y: 175 },
      { x: 1400, y: 110 },
      { x: 1780, y: 170 },
      { x: 2150, y: 115 },
      { x: 2530, y: 150 },
    ],
    pads: [
      { x: 850, y: 470, w: 110, angle: -0.12 },
      { x: 1580, y: 465, w: 110, angle: -0.15 },
      { x: 2340, y: 460, w: 115, angle: -0.18 },
    ],
  },
  {
    name: 'Màn 4: Hẻm Núi Gió',
    finishX: 3250,
    anchors: [
      { x: 340, y: 130 },
      { x: 740, y: 150 },
      { x: 1160, y: 110 },
      { x: 1580, y: 165 },
      { x: 2020, y: 115 },
      { x: 2440, y: 160 },
      { x: 2880, y: 125 },
    ],
    pads: [
      { x: 540, y: 455, w: 105, angle: -0.2 },
      { x: 1360, y: 465, w: 105, angle: -0.18 },
      { x: 2220, y: 455, w: 110, angle: -0.2 },
    ],
  },
  {
    name: 'Màn 5: Nhào Lộn Trên Không',
    finishX: 3600,
    anchors: [
      { x: 320, y: 150 },
      { x: 750, y: 110 },
      { x: 1200, y: 155 },
      { x: 1660, y: 105 },
      { x: 2140, y: 160 },
      { x: 2620, y: 110 },
      { x: 3120, y: 145 },
    ],
    pads: [
      { x: 520, y: 440, w: 100, angle: -0.25 },
      { x: 960, y: 470, w: 100, angle: -0.22 },
      { x: 1880, y: 455, w: 100, angle: -0.22 },
      { x: 2860, y: 450, w: 110, angle: -0.22 },
    ],
  },
  {
    name: 'Màn 6: Siêu Nhân Đu Dây',
    finishX: 4050,
    anchors: [
      { x: 330, y: 140 },
      { x: 800, y: 115 },
      { x: 1280, y: 165 },
      { x: 1780, y: 105 },
      { x: 2280, y: 155 },
      { x: 2790, y: 110 },
      { x: 3300, y: 150 },
      { x: 3720, y: 120 },
    ],
    pads: [
      { x: 560, y: 465, w: 95, angle: -0.25 },
      { x: 1520, y: 465, w: 95, angle: -0.22 },
      { x: 2540, y: 460, w: 95, angle: -0.24 },
      { x: 3500, y: 450, w: 105, angle: -0.25 },
    ],
  },
];

export function mount(container, api) {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  container.appendChild(canvas);

  // Kenney New Platformer Pack (CC0), https://kenney.nl/assets/new-platformer-pack
  // Decode asynchronously. Drawing falls back to canvas shapes during loading.
  const tiles = {};
  for (const key of ['star','spring','spring-out','rope','flag-yellow-a','flag-yellow-b']) {
    const img = new Image();
    img.onload = () => { tiles[key] = img; };
    img.src = '/assets/hook-' + key + '.png';
  }
  const visited = new Set();
  const springs = new Map();
  const hud = document.createElement('div');
  hud.className = 'hud-overlay';
  hud.innerHTML = `
    <div class="hud-top">
      <div class="hud-pill" id="shLevel">Màn 1 / ${LEVELS.length}</div>
      <div class="hud-pill" id="shProgress">0%</div>
      <div class="hud-pill" id="shStars"></div>
      <button type="button" class="hud-pill" id="shPause" style="cursor:pointer;min-width:40px;min-height:38px" aria-label="Tạm dừng"><span aria-hidden="true" style="display:inline-block;width:11px;height:14px;border-left:4px solid white;border-right:4px solid white;vertical-align:middle"></span></button>
    </div>
    <div id="shHint" role="status" style="align-self:center;margin-bottom:5%;padding:12px 20px;border-radius:18px;background:#092852ed;color:white;text-align:center;box-shadow:0 5px 16px #04316938">
      <strong>Giữ chuột, chạm hoặc giữ Space để đu</strong><br>
      <span style="color:#ffe598">Thả để bay đến vòng tiếp theo</span>
    </div>
  `;
  container.appendChild(hud);

  const levelEl = hud.querySelector('#shLevel');
  const progressEl = hud.querySelector('#shProgress');

  const hint=hud.querySelector('#shHint');
  const stars=hud.querySelector('#shStars');
  const pause=hud.querySelector('#shPause');
  const progress=document.createElement('progress');
  progress.max=100;
  progress.setAttribute('aria-label','Tiến độ màn chơi');
  progress.style.cssText='width:clamp(45px,16vw,210px);height:9px;accent-color:#ffca32;margin-right:8px;vertical-align:middle';
  const percent=document.createElement('span');
  progressEl.replaceChildren(progress,percent);
  const starCount=document.createElement('span');
  const starIcon=new Image(26,26);
  starIcon.alt='Sao';
  starIcon.src='/assets/hook-star.png';
  stars.style.cssText='display:flex;align-items:center;gap:2px;padding:4px 9px';
  stars.replaceChildren(starIcon,starCount);
  const updateStars=()=>{ starCount.textContent=visited.size+' / '+LEVELS[levelIndex].anchors.length; };
  function togglePause(){
    if(state==='playing'){
      state='paused';
      holding=false;
      hookedAnchor=null;
      showModal('Tạm dừng',LEVELS[levelIndex].name,[
        {label:'Tiếp tục',action:togglePause},
        {label:'Chơi lại',secondary:true,action:()=>resetLevel()}
      ]);
    }else if(state==='paused'){
      clearModal();
      lastTime=performance.now();
      state='playing';
    }
  }
  pause.onclick=()=>{pause.blur();togglePause()};
  function onBlur(){if(state==='playing')togglePause()}
  function onVisibility(){if(document.hidden)onBlur()}
  let modal = null;
  let rafId = 0;
  let lastTime = performance.now();
  let width = 960;
  let height = 560;

  let levelIndex = Math.min(api.storage.getBest('stickman-hook', 1) - 1, LEVELS.length - 1);
  if (levelIndex < 0) levelIndex = 0;

  let state = 'ready';
  let holding = false;
  let hookedAnchor = null;
  let ropeLen = 0;
  let camX = 0;
  let camZoom = 1;
  let time = 0;

  const player = {
    x: 130,
    y: 230,
    vx: 270,
    vy: -140,
    r: 17,
    angle: 0,
    angVel: 0,
    trail: [],
  };

  let particles = [];

  function resize() {
    const rect = container.getBoundingClientRect();
    width = Math.max(320, rect.width);
    height = Math.max(320, rect.height);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function clearModal() {
    if (modal) {
      modal.remove();
      modal = null;
    }
  }

  function showModal(title, desc, buttons) {
    clearModal();
    modal = document.createElement('div');
    modal.className = 'modal-overlay';
    modal.innerHTML = `
      <div class="modal-box">
        <h2>${title}</h2>
        <p>${desc}</p>
        <div class="btn-row">
          ${buttons
            .map(
              (b, i) =>
                `<button class="game-btn ${b.secondary ? 'secondary' : ''}" data-idx="${i}">${b.label}</button>`
            )
            .join('')}
        </div>
      </div>
    `;
    container.appendChild(modal);
    modal.querySelectorAll('button').forEach((btn) => {
      btn.addEventListener('click', () => {
        api.sfx.click();
        buttons[Number(btn.dataset.idx)].action();
      });
    });
  }

  function resetLevel(idx = levelIndex) {
    clearModal();
    levelIndex = ((idx % LEVELS.length) + LEVELS.length) % LEVELS.length;
    const lv = LEVELS[levelIndex];
    state = 'ready';
    visited.clear();
    springs.clear();
    updateStars();
    hint.hidden=false;
    pause.hidden=true;
    progress.value=0;
    percent.textContent='0%';
    holding = false;
    hookedAnchor = null;
    ropeLen = 0;
    player.x = 120;
    player.y = 220;
    player.vx = 290;
    player.vy = -120;
    player.angle = 0;
    player.angVel = 5;
    player.trail = [];
    particles = [];
    camX = 0;
    camZoom = 1;
    levelEl.textContent = `${lv.name} (${levelIndex + 1}/${LEVELS.length})`;
  }

  function spawnParticles(x, y, color, count = 16) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 80 + Math.random() * 240;
      particles.push({
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        life: 0.45 + Math.random() * 0.35,
        maxLife: 0.8,
        r: 3 + Math.random() * 4,
        color,
      });
    }
  }

  function findBestAnchor() {
    const lv = LEVELS[levelIndex];
    let best = null;
    let bestScore = Infinity;
    for (const a of lv.anchors) {
      const dx = a.x - player.x;
      const dy = a.y - player.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 440) continue;
      if (dx < -90) continue;
      // Prefer anchors slightly ahead of the player
      const score = dist - (dx > 0 ? 70 : 0);
      if (score < bestScore) {
        bestScore = score;
        best = a;
      }
    }
    return best;
  }

  function startHold() {
    if (state==='ready'){
      state='playing';
      hint.hidden=true;
      pause.hidden=false;
      lastTime=performance.now();
    }
    if (state !== 'playing' || holding) return;
    holding = true;
    attach(270);
  }

  function attach(limit){
    const a=findBestAnchor();
    if(!a)return;
    hookedAnchor=a;
    ropeLen=Math.max(70,Math.min(limit,Math.hypot(player.x-a.x,player.y-a.y)));
    api.sfx.hook();
    const fresh=!visited.has(a);
    visited.add(a);
    updateStars();
    spawnParticles(a.x,a.y,fresh?'#ffd334':'#ffffff',fresh?12:5);
  }

  function endHold() {
    if (hookedAnchor) {
      // Slight launch boost on release for juicy Poki feel
      player.vx *= 1.07;
      player.vy -= 45;
    }
    holding = false;
    hookedAnchor = null;
  }

  function update(dt) {
    time += dt;
    const lv = LEVELS[levelIndex];

    // Particles
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 420 * dt;
      p.life -= dt;
      if (p.life <= 0) particles.splice(i, 1);
    }

    if (state !== 'playing') return;

    // Auto-hook if user is holding and enters anchor range
    if (holding && !hookedAnchor) attach(265);

    const gravity = 980;
    player.vy += gravity * dt;

    // Air drag
    player.vx *= 1 - 0.08 * dt;
    player.vy *= 1 - 0.04 * dt;

    player.x += player.vx * dt;
    player.y += player.vy * dt;

    if (hookedAnchor) {
      const dx = player.x - hookedAnchor.x;
      const dy = player.y - hookedAnchor.y;
      const dist = Math.hypot(dx, dy) || 1;
      if (dist > ropeLen) {
        const nx = dx / dist;
        const ny = dy / dist;
        player.x = hookedAnchor.x + nx * ropeLen;
        player.y = hookedAnchor.y + ny * ropeLen;

        // Remove outward radial velocity
        const radialVel = player.vx * nx + player.vy * ny;
        if (radialVel > 0) {
          player.vx -= radialVel * nx;
          player.vy -= radialVel * ny;
        }

        // Subtle forward pump while swinging forward
        if (dy > 0 && player.vx > -40) {
          const tx = ny;
          const ty = -nx;
          player.vx += tx * 210 * dt;
          player.vy += ty * 210 * dt;
        }
      }
      player.angle = Math.atan2(player.y - hookedAnchor.y, player.x - hookedAnchor.x) - Math.PI / 2;
      player.angVel = player.vx * 0.018;
    } else {
      player.angle += player.angVel * dt;
    }

    // Bounce pads collision
    for (const pad of lv.pads) {
      const px = player.x - pad.x;
      const py = player.y - pad.y;
      const cos = Math.cos(-pad.angle);
      const sin = Math.sin(-pad.angle);
      const lx = px * cos - py * sin;
      const ly = px * sin + py * cos;
      if (Math.abs(lx) < pad.w / 2 + player.r && ly > -player.r - 8 && ly < 16 && player.vy > -100) {
        const nx = Math.sin(pad.angle);
        const ny = -Math.cos(pad.angle);
        player.vx = Math.max(player.vx * 0.9, 260) + nx * 360;
        player.vy = ny * 720;
        player.angVel = 10;
        springs.set(pad,time);
        api.sfx.bounce();
        spawnParticles(player.x, player.y + player.r, '#06d6a0', 14);
      }
    }

    // Trail
    player.trail.push({ x: player.x, y: player.y });
    if (player.trail.length > 22) player.trail.shift();

    // Camera follow
    const speed = Math.hypot(player.vx, player.vy);
    const targetZoom = Math.max(0.76, Math.min(1.0, 1.04 - speed / 2200));
    camZoom += (targetZoom - camZoom) * Math.min(1, dt * 4);
    const targetCamX = Math.max(0, player.x - width * 0.32 / camZoom);
    camX += (targetCamX - camX) * Math.min(1, dt * 6);

    const pct = Math.max(0, Math.min(100, Math.floor((player.x / lv.finishX) * 100)));
    progress.value=pct;
    percent.textContent = `${pct}%`;

    // Win check
    if (player.x >= lv.finishX) {
      state = 'won';
      pause.hidden=true;
      hookedAnchor = null;
      api.sfx.win();
      api.updateBest(levelIndex + 1);
      spawnParticles(player.x, player.y, '#ffd166', 35);
      spawnParticles(player.x, player.y, '#06d6a0', 25);
      const recordKey='stickman-stars-'+levelIndex;
      api.storage.setBest(recordKey,visited.size);
      const score=' • ⭐ '+visited.size+'/'+lv.anchors.length+' · Kỷ lục '+api.storage.getBest(recordKey);
      const isLast = levelIndex === LEVELS.length - 1;
      showModal(
        isLast ? '🏆 Phá Đảo Stickman Hook!' : '🎉 Qua Màn Thành Công!',
        isLast
          ? 'Bạn đã hoàn thành tất cả 6 màn đu dây vật lý!'+score
          : `Bạn đã vượt qua ${lv.name} cực mượt!`+score,
        [
          {
            label: isLast ? 'Chơi lại từ Màn 1' : 'Màn tiếp theo ▶',
            action: () => resetLevel(isLast ? 0 : levelIndex + 1),
          },
          { label: 'Chơi lại màn này', secondary: true, action: () => resetLevel(levelIndex) },
        ]
      );
    }

    // Lose check (fell into pit)
    if (state==='playing' && player.y > 670) {
      state = 'lost';
      pause.hidden=true;
      hookedAnchor = null;
      api.sfx.crash();
      showModal('💥 Rơi Xuống Vực!', `Tiến độ đạt ${pct}% ở ${lv.name}. Thử lại nhé!`, [
        { label: 'Chơi lại ngay (R)', action: () => resetLevel(levelIndex) },
      ]);
    }
  }

  function draw() {
    const lv = LEVELS[levelIndex];

    ctx.save();
    const bgWidth=Math.max(width*1.12,height*1.45);
    const bgHeight=Math.max(height,bgWidth*.5);
    ctx.translate((width-bgWidth)*.5+width*.055*Math.cos(camX/700),(height-bgHeight)*.5);
    api.art.scene(ctx,bgWidth,bgHeight);
    ctx.restore();
    ctx.save();
    const zoom=camZoom*Math.min(1,height/560,width/600);
    ctx.scale(zoom,zoom);
    ctx.translate(-camX, (height / zoom - 560) * 0.5);

    // Finish line checkered ribbon
    const fx = lv.finishX;
    for (let y = -120; y < 700; y += 28) {
      ctx.fillStyle = (Math.floor(y / 28) % 2 === 0) ? '#ffffff' : '#1d2433';
      ctx.fillRect(fx, y, 16, 28);
      ctx.fillStyle = (Math.floor(y / 28) % 2 === 0) ? '#1d2433' : '#ffffff';
      ctx.fillRect(fx + 16, y, 16, 28);
    }

    const flag=tiles[Math.sin(time*10)>0?'flag-yellow-a':'flag-yellow-b'];
    if(flag)ctx.drawImage(flag,fx+30,84,90,90);

    // Bounce pads
    for (const pad of lv.pads) {
      ctx.save();
      ctx.translate(pad.x, pad.y);
      ctx.rotate(pad.angle);
      const age=time-(springs.get(pad)??-1);
      const spring=tiles[age<.22?'spring-out':'spring'];
      if(spring){
        const lift=age<.22?Math.sin(age*Math.PI/.22)*9:0;
        for(const side of [-1,1]){
          ctx.drawImage(spring,side*pad.w*.24-24,-15-lift,48,47+lift);
        }
      }
      const padLight=ctx.createLinearGradient(0,-10,0,10);
      padLight.addColorStop(0,'#eeffff');padLight.addColorStop(.38,'#00ecff');padLight.addColorStop(.5,'#0065ac');padLight.addColorStop(1,'#05245f');
      ctx.fillStyle = padLight;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(-pad.w / 2, -10, pad.w, 20, 10);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Highlight nearest anchor
    const nearest = findBestAnchor();
    for (const a of lv.anchors) {
      const isHooked = hookedAnchor === a;
      const isTarget = !hookedAnchor && nearest === a;

      if (isTarget || isHooked) {
        ctx.save();
        ctx.shadowColor='#0064c7';ctx.shadowBlur=9;
        ctx.fillStyle=isHooked?'#0aa878':'#0063bd';
        ctx.beginPath();ctx.arc(a.x,a.y,23,0,Math.PI*2);ctx.fill();
        ctx.restore();
        ctx.beginPath();
        ctx.arc(a.x, a.y, isHooked ? 22 : 20 + Math.sin(time * 8) * 3, 0, Math.PI * 2);
        ctx.strokeStyle = isHooked ? '#9effd9' : '#ffffff';
        ctx.lineWidth = 3;
        ctx.stroke();
      }

      ctx.beginPath();
      ctx.arc(a.x,a.y,14,0,Math.PI*2);
      ctx.lineWidth=7;ctx.strokeStyle='#bd5c00';ctx.stroke();
      ctx.lineWidth=5;ctx.strokeStyle='#ffcd29';ctx.stroke();
      ctx.beginPath();ctx.arc(a.x,a.y,14,3.5,5.4);
      ctx.lineWidth=2;ctx.strokeStyle='white';ctx.stroke();
      if(visited.has(a)){
        ctx.strokeStyle='white';ctx.lineWidth=3;
        ctx.beginPath();ctx.moveTo(a.x-6,a.y);ctx.lineTo(a.x-1,a.y+5);ctx.lineTo(a.x+7,a.y-5);ctx.stroke();
      }else if(tiles.star){
        ctx.drawImage(tiles.star,a.x-14,a.y-14,28,28);
      }
    }
    const tilt=hookedAnchor?Math.atan2(hookedAnchor.y-player.y,hookedAnchor.x-player.x)+1.08:Math.sin(player.angle)*.55;
    if(hookedAnchor){
      ctx.save();
      const handX=player.x+17*Math.cos(tilt)+30*Math.sin(tilt);
      const handY=player.y+17*Math.sin(tilt)-30*Math.cos(tilt);
      const dx=hookedAnchor.x-handX,dy=hookedAnchor.y-handY;
      const length=Math.max(0,Math.hypot(dx,dy)-15);
      ctx.translate(handX,handY);
      ctx.rotate(Math.atan2(dy,dx)-Math.PI/2);
      ctx.fillStyle='#824216';ctx.fillRect(-4,0,8,length);
      if(tiles.rope){
        const steps=Math.ceil(length/24);
        for(let i=0;i<steps;i++)ctx.drawImage(tiles.rope,24,0,16,64,-3,i*length/steps,6,length/steps+.4);
      }
      ctx.restore();
    }

    // Scarf / speed trail
    if (player.trail.length > 2) {
      ctx.beginPath();
      ctx.moveTo(player.trail[0].x, player.trail[0].y);
      for (let i = 1; i < player.trail.length; i++) {
        ctx.lineTo(player.trail[i].x, player.trail[i].y);
      }
      ctx.strokeStyle = 'rgba(255, 201, 20, 0.65)';
      ctx.lineWidth = 7;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.stroke();
    }

    // Stickman character
    ctx.save();
    ctx.translate(player.x, player.y);
    if(state==='ready')ctx.translate(0,Math.sin(time*3)*5);
    ctx.rotate(tilt);
    ctx.shadowColor='white';ctx.shadowBlur=5;
    api.art.sprite(ctx,0,0,0,76,74);
    ctx.restore();

    // Particles
    for (const p of particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      if(tiles.star&&p.color==='#ffd334'){
        ctx.drawImage(tiles.star,p.x-12,p.y-12,24,24);
        continue;
      }
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    ctx.restore();
  }

  function loop(now) {
    const dt = Math.min(0.033, (now - lastTime) / 1000);
    lastTime = now;
    if(state!=='paused')update(Math.max(0,dt));
    draw();
    rafId = requestAnimationFrame(loop);
  }

  const onMouseDown = (e) => {
    if (e.target.closest('button')) return;
    startHold();
  };
  const onMouseUp = () => endHold();
  const onTouchStart = (e) => {
    if (e.target.closest('button')) return;
    e.preventDefault();
    startHold();
  };
  const onTouchEnd = () => endHold();
  const onKeyDown = (e) => {
    if(e.code==='KeyP'&&!e.repeat){togglePause();return}
    if(e.target.closest?.('button')&&e.code==='Space')return;
    if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
      e.preventDefault();
      if (!e.repeat) startHold();
    } else if (e.code === 'KeyR') {
      resetLevel(levelIndex);
    }
  };
  const onKeyUp = (e) => {
    if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
      endHold();
    }
  };

  container.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mouseup', onMouseUp);
  container.addEventListener('touchstart', onTouchStart, { passive: false });
  window.addEventListener('touchend', onTouchEnd);
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur',onBlur);
  document.addEventListener('visibilitychange',onVisibility);
  window.addEventListener('touchcancel',onTouchEnd);
  window.addEventListener('resize',resize);

  resize();
  resetLevel(levelIndex);
  rafId = requestAnimationFrame(loop);

  return () => {
    cancelAnimationFrame(rafId);
    container.removeEventListener('mousedown', onMouseDown);
    window.removeEventListener('mouseup', onMouseUp);
    container.removeEventListener('touchstart', onTouchStart);
    window.removeEventListener('touchend', onTouchEnd);
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    window.removeEventListener('blur',onBlur);
    document.removeEventListener('visibilitychange',onVisibility);
    window.removeEventListener('touchcancel',onTouchEnd);
    window.removeEventListener('resize',resize);
  };
}
