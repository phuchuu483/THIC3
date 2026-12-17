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

  const hud = document.createElement('div');
  hud.className = 'hud-overlay';
  hud.innerHTML = `
    <div class="hud-top">
      <div class="hud-pill" id="shLevel">Màn 1 / ${LEVELS.length}</div>
      <div class="hud-pill" id="shProgress">0%</div>
      <div class="hud-pill" id="shHint">Giữ Chuột / Space để đu dây</div>
    </div>
  `;
  container.appendChild(hud);

  const levelEl = hud.querySelector('#shLevel');
  const progressEl = hud.querySelector('#shProgress');

  let modal = null;
  let rafId = 0;
  let lastTime = performance.now();
  let width = 960;
  let height = 560;

  let levelIndex = Math.min(api.storage.getBest('stickman-hook', 1) - 1, LEVELS.length - 1);
  if (levelIndex < 0) levelIndex = 0;

  let state = 'playing'; // playing | won | lost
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
    state = 'playing';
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
    if (state !== 'playing') return;
    holding = true;
    const a = findBestAnchor();
    if (a) {
      hookedAnchor = a;
      ropeLen = Math.max(70, Math.min(270, Math.hypot(player.x - a.x, player.y - a.y)));
      api.sfx.hook();
      spawnParticles(a.x, a.y, '#ffffff', 8);
    }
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
    if (holding && !hookedAnchor) {
      const a = findBestAnchor();
      if (a) {
        hookedAnchor = a;
        ropeLen = Math.max(70, Math.min(265, Math.hypot(player.x - a.x, player.y - a.y)));
        api.sfx.hook();
      }
    }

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
    progressEl.textContent = `${pct}%`;

    // Win check
    if (player.x >= lv.finishX) {
      state = 'won';
      hookedAnchor = null;
      api.sfx.win();
      api.updateBest(levelIndex + 1);
      spawnParticles(player.x, player.y, '#ffd166', 35);
      spawnParticles(player.x, player.y, '#06d6a0', 25);
      const isLast = levelIndex === LEVELS.length - 1;
      showModal(
        isLast ? '🏆 Phá Đảo Stickman Hook!' : '🎉 Qua Màn Thành Công!',
        isLast
          ? 'Bạn đã hoàn thành tất cả 6 màn đu dây vật lý!'
          : `Bạn đã vượt qua ${lv.name} cực mượt!`,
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
    if (player.y > 670) {
      state = 'lost';
      hookedAnchor = null;
      api.sfx.crash();
      showModal('💥 Rơi Xuống Vực!', `Tiến độ đạt ${pct}% ở ${lv.name}. Thử lại nhé!`, [
        { label: 'Chơi lại ngay (R)', action: () => resetLevel(levelIndex) },
      ]);
    }
  }

  function draw() {
    const lv = LEVELS[levelIndex];

    // Sky gradient
    const grad = ctx.createLinearGradient(0, 0, 0, height);
    grad.addColorStop(0, '#ff8c42');
    grad.addColorStop(0.55, '#ffd166');
    grad.addColorStop(1, '#fff3b0');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    // Parallax hills
    ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
    for (let i = 0; i < 6; i++) {
      const hx = ((i * 380 - camX * 0.25) % (width + 500)) - 150;
      ctx.beginPath();
      ctx.arc(hx, height + 60, 220, Math.PI, 0);
      ctx.fill();
    }

    ctx.save();
    ctx.scale(camZoom, camZoom);
    ctx.translate(-camX, (height / camZoom - 560) * 0.5);

    // Finish line checkered ribbon
    const fx = lv.finishX;
    for (let y = -120; y < 700; y += 28) {
      ctx.fillStyle = (Math.floor(y / 28) % 2 === 0) ? '#ffffff' : '#1d2433';
      ctx.fillRect(fx, y, 16, 28);
      ctx.fillStyle = (Math.floor(y / 28) % 2 === 0) ? '#1d2433' : '#ffffff';
      ctx.fillRect(fx + 16, y, 16, 28);
    }

    // Bounce pads
    for (const pad of lv.pads) {
      ctx.save();
      ctx.translate(pad.x, pad.y);
      ctx.rotate(pad.angle);
      ctx.fillStyle = '#06d6a0';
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
        ctx.beginPath();
        ctx.arc(a.x, a.y, isHooked ? 22 : 20 + Math.sin(time * 8) * 3, 0, Math.PI * 2);
        ctx.strokeStyle = isHooked ? '#ff2a5f' : 'rgba(255,255,255,0.85)';
        ctx.lineWidth = 3;
        ctx.stroke();
      }

      ctx.beginPath();
      ctx.arc(a.x, a.y, 11, 0, Math.PI * 2);
      ctx.fillStyle = isHooked ? '#ff2a5f' : '#ffffff';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(a.x, a.y, 5, 0, Math.PI * 2);
      ctx.fillStyle = '#1d2433';
      ctx.fill();
    }

    // Grapple rope
    if (hookedAnchor) {
      ctx.beginPath();
      ctx.moveTo(player.x, player.y);
      ctx.lineTo(hookedAnchor.x, hookedAnchor.y);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 4;
      ctx.stroke();
    }

    // Scarf / speed trail
    if (player.trail.length > 2) {
      ctx.beginPath();
      ctx.moveTo(player.trail[0].x, player.trail[0].y);
      for (let i = 1; i < player.trail.length; i++) {
        ctx.lineTo(player.trail[i].x, player.trail[i].y);
      }
      ctx.strokeStyle = 'rgba(255, 42, 95, 0.72)';
      ctx.lineWidth = 7;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.stroke();
    }

    // Stickman character
    ctx.save();
    ctx.translate(player.x, player.y);
    ctx.rotate(player.angle);
    // Body circle / curled or extended
    ctx.fillStyle = '#1d2433';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, player.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Eyes
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(5, -4, 3.2, 0, Math.PI * 2);
    ctx.arc(11, -4, 3.2, 0, Math.PI * 2);
    ctx.fill();

    // Headband
    ctx.fillStyle = '#ff2a5f';
    ctx.fillRect(-player.r + 1, -11, player.r * 2 - 2, 5);
    ctx.restore();

    // Particles
    for (const p of particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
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
    update(dt);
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
  window.addEventListener('resize', resize);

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
    window.removeEventListener('resize', resize);
  };
}
