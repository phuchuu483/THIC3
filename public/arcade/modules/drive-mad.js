// Drive Mad — 2D Monster Truck suspension & bridge physics game (5 handcrafted levels)
const LEVELS = [
  {
    name: 'Màn 1: Đồi Nhấp Nhô',
    finishX: 2100,
    waterY: 500,
    terrain: [
      { x: -200, y: 390 },
      { x: 350, y: 390 },
      { x: 540, y: 355 },
      { x: 740, y: 395 },
      { x: 960, y: 345 },
      { x: 1180, y: 395 },
      { x: 1460, y: 350 },
      { x: 1700, y: 390 },
      { x: 2400, y: 390 },
    ],
    bridges: [],
  },
  {
    name: 'Màn 2: Cầu Gỗ Lắc Lư',
    finishX: 2350,
    waterY: 470,
    terrain: [
      { x: -200, y: 370 },
      { x: 480, y: 370 },
      { x: 520, y: 540 },
      { x: 1080, y: 540 },
      { x: 1120, y: 370 },
      { x: 1480, y: 350 },
      { x: 1720, y: 385 },
      { x: 2600, y: 385 },
    ],
    bridges: [
      { x1: 480, x2: 1120, y: 370, sag: 42, planks: 8 },
    ],
  },
  {
    name: 'Màn 3: Dốc Nhảy Vực',
    finishX: 2550,
    waterY: 485,
    terrain: [
      { x: -200, y: 385 },
      { x: 460, y: 385 },
      { x: 760, y: 310 },
      { x: 800, y: 550 },
      { x: 1020, y: 550 },
      { x: 1060, y: 345 },
      { x: 1380, y: 385 },
      { x: 1680, y: 325 },
      { x: 1960, y: 385 },
      { x: 2800, y: 385 },
    ],
    bridges: [],
  },
  {
    name: 'Màn 4: Cầu Đôi Nguy Hiểm',
    finishX: 2750,
    waterY: 475,
    terrain: [
      { x: -200, y: 365 },
      { x: 420, y: 365 },
      { x: 460, y: 540 },
      { x: 960, y: 540 },
      { x: 1000, y: 365 },
      { x: 1320, y: 340 },
      { x: 1520, y: 365 },
      { x: 1560, y: 540 },
      { x: 2120, y: 540 },
      { x: 2160, y: 365 },
      { x: 3000, y: 365 },
    ],
    bridges: [
      { x1: 420, x2: 1000, y: 365, sag: 48, planks: 7 },
      { x1: 1520, x2: 2160, y: 365, sag: 56, planks: 8 },
    ],
  },
  {
    name: 'Màn 5: Đường Đua Monster',
    finishX: 3050,
    waterY: 485,
    terrain: [
      { x: -200, y: 380 },
      { x: 380, y: 380 },
      { x: 580, y: 325 },
      { x: 760, y: 385 },
      { x: 800, y: 550 },
      { x: 1340, y: 550 },
      { x: 1380, y: 365 },
      { x: 1680, y: 305 },
      { x: 1720, y: 550 },
      { x: 1940, y: 550 },
      { x: 1980, y: 345 },
      { x: 2300, y: 385 },
      { x: 2560, y: 335 },
      { x: 2800, y: 380 },
      { x: 3300, y: 380 },
    ],
    bridges: [
      { x1: 760, x2: 1380, y: 375, sag: 52, planks: 8 },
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
      <div class="hud-pill" id="dmLevel">Màn 1 / ${LEVELS.length}</div>
      <div class="hud-pill" id="dmSpeed">0 km/h</div>
      <div class="hud-pill">D / → Ga • A / ← Phanh / Thăng bằng</div>
    </div>
  `;
  container.appendChild(hud);

  const levelEl = hud.querySelector('#dmLevel');
  const speedEl = hud.querySelector('#dmSpeed');

  let modal = null;
  let rafId = 0;
  let lastTime = performance.now();
  let width = 960;
  let height = 560;
  let levelIndex = Math.min(Math.max(0, api.storage.getBest('drive-mad', 0)), LEVELS.length - 1);

  let state = 'playing'; // playing | won | crashed
  let camX = 0;
  let keys = { left: false, right: false };
  let particles = [];
  let bridgeSagState = [];

  // Monster truck rigid chassis + 2 spring wheels
  const truck = {
    x: 140,
    y: 310,
    vx: 0,
    vy: 0,
    angle: 0,
    angVel: 0,
    wheelBase: 76,
    wheelRadius: 23,
    wheelSpin: 0,
    rearComp: 0,
    frontComp: 0,
    flipTimer: 0,
  };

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
    truck.x = 130;
    truck.y = getSurfaceY(lv, 130) - 52;
    truck.vx = 0;
    truck.vy = 0;
    truck.angle = 0;
    truck.angVel = 0;
    truck.wheelSpin = 0;
    truck.rearComp = 0;
    truck.frontComp = 0;
    truck.flipTimer = 0;
    camX = 0;
    particles = [];
    bridgeSagState = lv.bridges.map(() => 0);
    levelEl.textContent = `${lv.name} (${levelIndex + 1}/${LEVELS.length})`;
  }

  function getTerrainY(lv, x) {
    const pts = lv.terrain;
    if (x <= pts[0].x) return pts[0].y;
    for (let i = 0; i < pts.length - 1; i++) {
      if (x >= pts[i].x && x <= pts[i + 1].x) {
        const t = (x - pts[i].x) / (pts[i + 1].x - pts[i].x);
        return pts[i].y + (pts[i + 1].y - pts[i].y) * t;
      }
    }
    return pts[pts.length - 1].y;
  }

  function getSurfaceY(lv, x) {
    let y = getTerrainY(lv, x);
    for (let i = 0; i < lv.bridges.length; i++) {
      const b = lv.bridges[i];
      if (x >= b.x1 && x <= b.x2) {
        const t = (x - b.x1) / (b.x2 - b.x1);
        const arch = Math.sin(t * Math.PI);
        const dynamicSag = (bridgeSagState[i] || 0) * arch;
        const by = b.y + arch * b.sag * 0.45 + dynamicSag;
        if (by < y) y = by;
      }
    }
    return y;
  }

  function spawnParticles(x, y, color, count = 12) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 60 + Math.random() * 200;
      particles.push({
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 40,
        life: 0.4 + Math.random() * 0.4,
        maxLife: 0.8,
        r: 3 + Math.random() * 5,
        color,
      });
    }
  }

  function triggerCrash(reason) {
    if (state !== 'playing') return;
    state = 'crashed';
    api.sfx.crash();
    spawnParticles(truck.x, truck.y, '#ef233c', 24);
    spawnParticles(truck.x, truck.y, '#ffb703', 18);
    showModal('💥 Xe Lật Rồi!', reason, [
      { label: 'Chơi lại ngay (R)', action: () => resetLevel(levelIndex) },
    ]);
  }

  function update(dt) {
    const lv = LEVELS[levelIndex];

    // Particles
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 450 * dt;
      p.life -= dt;
      if (p.life <= 0) particles.splice(i, 1);
    }

    if (state !== 'playing') return;

    // Update dynamic bridge sag under truck weight
    for (let i = 0; i < lv.bridges.length; i++) {
      const b = lv.bridges[i];
      const onBridge = truck.x >= b.x1 && truck.x <= b.x2 && truck.y < b.y + 80;
      const targetSag = onBridge ? 36 : 0;
      bridgeSagState[i] += (targetSag - bridgeSagState[i]) * Math.min(1, dt * 6);
    }

    const subSteps = 3;
    const h = dt / subSteps;

    let groundedCount = 0;

    for (let s = 0; s < subSteps; s++) {
      const cos = Math.cos(truck.angle);
      const sin = Math.sin(truck.angle);
      const halfWB = truck.wheelBase / 2;

      // Wheel world positions relative to chassis
      const wheels = [
        { side: -1, lx: -halfWB, ly: 22 },
        { side: 1, lx: halfWB, ly: 22 },
      ];

      let fx = 0;
      let fy = 980; // gravity
      let torque = 0;
      groundedCount = 0;

      for (const w of wheels) {
        const wx = truck.x + w.lx * cos - w.ly * sin;
        const wy = truck.y + w.lx * sin + w.ly * cos;
        const groundY = getSurfaceY(lv, wx);
        const pen = wy + truck.wheelRadius - groundY;

        if (pen > 0) {
          groundedCount++;
          // Approximate surface slope
          const gy1 = getSurfaceY(lv, wx - 8);
          const gy2 = getSurfaceY(lv, wx + 8);
          const slope = Math.atan2(gy2 - gy1, 16);
          const nx = Math.sin(slope);
          const ny = -Math.cos(slope);

          // Velocity of wheel contact point
          const rx = wx - truck.x;
          const ry = wy - truck.y;
          const vwx = truck.vx - truck.angVel * ry;
          const vwy = truck.vy + truck.angVel * rx;
          const vn = vwx * nx + vwy * ny;

          // Spring-damper suspension force
          const springK = 52;
          const damperC = 7.5;
          const fMag = Math.max(0, pen * springK - vn * damperC);

          const wfx = nx * fMag;
          const wfy = ny * fMag;
          fx += wfx;
          fy += wfy;
          torque += (rx * wfy - ry * wfx) * 0.00055;

          // Drive & brake traction
          const tx = Math.cos(slope);
          const ty = Math.sin(slope);
          let drive = 0;
          if (keys.right) drive += 520;
          if (keys.left) drive -= 440;

          if (drive !== 0) {
            fx += tx * drive;
            fy += ty * drive;
          } else {
            // Rolling resistance
            fx -= truck.vx * 1.1;
          }

          if (w.side < 0) truck.rearComp = Math.min(14, pen);
          else truck.frontComp = Math.min(14, pen);
        } else {
          if (w.side < 0) truck.rearComp *= 0.85;
          else truck.frontComp *= 0.85;
        }
      }

      // Air/pitch control (classic Drive Mad balance mechanic!)
      if (keys.right) {
        torque -= groundedCount > 0 ? 2.4 : 4.6;
      }
      if (keys.left) {
        torque += groundedCount > 0 ? 2.4 : 4.6;
      }

      truck.vx += fx * h;
      truck.vy += fy * h;
      truck.angVel += torque * h;

      // Damping & max speed
      truck.vx = Math.max(-340, Math.min(540, truck.vx * (1 - 0.12 * h)));
      truck.vy *= 1 - 0.05 * h;
      truck.angVel *= 1 - 2.6 * h;

      truck.x += truck.vx * h;
      truck.y += truck.vy * h;
      truck.angle += truck.angVel * h;
    }

    truck.wheelSpin += (truck.vx / truck.wheelRadius) * dt;

    // Exhaust smoke when accelerating
    if ((keys.right || keys.left) && Math.random() < 0.35) {
      const cos = Math.cos(truck.angle);
      const sin = Math.sin(truck.angle);
      particles.push({
        x: truck.x - 42 * cos - 4 * sin,
        y: truck.y - 42 * sin + 4 * cos,
        vx: -truck.vx * 0.2 - 30,
        vy: -30 - Math.random() * 30,
        life: 0.35,
        maxLife: 0.35,
        r: 4 + Math.random() * 4,
        color: 'rgba(255,255,255,0.65)',
      });
    }

    // Check roof collision / upside-down crash
    const roofX = truck.x + Math.sin(truck.angle) * 26;
    const roofY = truck.y - Math.cos(truck.angle) * 26;
    const roofGround = getSurfaceY(lv, roofX);
    if (roofY > roofGround - 6 || Math.abs(Math.sin(truck.angle)) > 0.96 && Math.cos(truck.angle) < -0.35 && groundedCount === 0) {
      truck.flipTimer += dt;
      if (roofY > roofGround - 4 || truck.flipTimer > 0.45) {
        triggerCrash('Xe bị lật ngửa! Dùng A/← và D/→ trên không để giữ thăng bằng.');
        return;
      }
    } else {
      truck.flipTimer = 0;
    }

    // Water crash
    if (truck.y > lv.waterY + 18) {
      triggerCrash('Xe rơi xuống nước! Hãy lấy đà hoặc giữ ga đều khi qua cầu.');
      return;
    }

    // Left bound
    if (truck.x < 40) {
      truck.x = 40;
      truck.vx = Math.max(0, truck.vx);
    }

    // Camera follow
    const targetCamX = Math.max(0, truck.x - width * 0.34);
    camX += (targetCamX - camX) * Math.min(1, dt * 6);
    speedEl.textContent = `${Math.round(Math.abs(truck.vx) * 0.18)} km/h`;

    // Finish line
    if (truck.x >= lv.finishX) {
      state = 'won';
      api.sfx.win();
      api.updateBest(levelIndex + 1);
      spawnParticles(truck.x, truck.y - 20, '#ffd166', 28);
      const isLast = levelIndex === LEVELS.length - 1;
      showModal(
        isLast ? '🏆 Vô Địch Drive Mad!' : '🏁 Về Đích Thành Công!',
        isLast ? 'Bạn đã chinh phục tất cả 5 chặng địa hình!' : `Hoàn thành ${lv.name}!`,
        [
          {
            label: isLast ? 'Chơi lại từ Màn 1' : 'Màn tiếp theo ▶',
            action: () => resetLevel(isLast ? 0 : levelIndex + 1),
          },
          { label: 'Chơi lại màn này', secondary: true, action: () => resetLevel(levelIndex) },
        ]
      );
    }
  }

  function draw() {
    const lv = LEVELS[levelIndex];
    const offsetY = Math.max(0, (height - 520) * 0.5);

    // Sky
    const sky = ctx.createLinearGradient(0, 0, 0, height);
    sky.addColorStop(0, '#60c5f1');
    sky.addColorStop(0.7, '#bde0fe');
    sky.addColorStop(1, '#e0fbfc');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, width, height);

    // Clouds
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    for (let i = 0; i < 6; i++) {
      const cx = ((i * 310 - camX * 0.15) % (width + 360)) - 120;
      const cy = 65 + (i % 3) * 38;
      ctx.beginPath();
      ctx.arc(cx, cy, 24, 0, Math.PI * 2);
      ctx.arc(cx + 22, cy - 8, 28, 0, Math.PI * 2);
      ctx.arc(cx + 46, cy, 22, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.save();
    ctx.translate(-camX, offsetY);

    // Water
    ctx.fillStyle = 'rgba(0, 150, 199, 0.78)';
    ctx.fillRect(camX - 50, lv.waterY, width + 100, 350);

    // Terrain polygon
    ctx.beginPath();
    ctx.moveTo(lv.terrain[0].x, lv.terrain[0].y);
    for (let i = 1; i < lv.terrain.length; i++) {
      ctx.lineTo(lv.terrain[i].x, lv.terrain[i].y);
    }
    ctx.lineTo(lv.terrain[lv.terrain.length - 1].x, 760);
    ctx.lineTo(lv.terrain[0].x, 760);
    ctx.closePath();
    ctx.fillStyle = '#52b788';
    ctx.fill();

    // Top grass edge
    ctx.beginPath();
    ctx.moveTo(lv.terrain[0].x, lv.terrain[0].y);
    for (let i = 1; i < lv.terrain.length; i++) {
      ctx.lineTo(lv.terrain[i].x, lv.terrain[i].y);
    }
    ctx.strokeStyle = '#2d6a4f';
    ctx.lineWidth = 8;
    ctx.stroke();

    // Wooden bridges
    for (let i = 0; i < lv.bridges.length; i++) {
      const b = lv.bridges[i];
      const plankW = (b.x2 - b.x1) / b.planks;
      for (let p = 0; p < b.planks; p++) {
        const px1 = b.x1 + p * plankW;
        const px2 = px1 + plankW - 4;
        const py1 = getSurfaceY(lv, px1);
        const py2 = getSurfaceY(lv, px2);
        ctx.strokeStyle = '#9c6644';
        ctx.lineWidth = 11;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(px1 + 2, py1 + 4);
        ctx.lineTo(px2, py2 + 4);
        ctx.stroke();
      }
    }

    // Finish flag
    const fy = getSurfaceY(lv, lv.finishX);
    ctx.fillStyle = '#1d2433';
    ctx.fillRect(lv.finishX, fy - 110, 6, 110);
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 4; c++) {
        ctx.fillStyle = (r + c) % 2 === 0 ? '#ffffff' : '#1d2433';
        ctx.fillRect(lv.finishX + 6 + c * 11, fy - 108 + r * 11, 11, 11);
      }
    }

    // Monster truck
    ctx.save();
    ctx.translate(truck.x, truck.y);
    ctx.rotate(truck.angle);

    // Suspension struts
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(-36, 4);
    ctx.lineTo(-38, 22 - truck.rearComp * 0.45);
    ctx.moveTo(36, 4);
    ctx.lineTo(38, 22 - truck.frontComp * 0.45);
    ctx.stroke();

    // Truck body
    ctx.fillStyle = '#e63946';
    ctx.strokeStyle = '#1d2433';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(-48, -12, 96, 22, 6);
    ctx.fill();
    ctx.stroke();

    // Cab
    ctx.fillStyle = '#ffb703';
    ctx.beginPath();
    ctx.roundRect(-24, -32, 46, 22, 6);
    ctx.fill();
    ctx.stroke();

    // Window
    ctx.fillStyle = '#90e0ef';
    ctx.beginPath();
    ctx.roundRect(-4, -28, 20, 14, 3);
    ctx.fill();

    // Wheels
    const drawWheel = (wx, wy) => {
      ctx.save();
      ctx.translate(wx, wy);
      ctx.rotate(truck.wheelSpin);
      ctx.fillStyle = '#1d2433';
      ctx.beginPath();
      ctx.arc(0, 0, truck.wheelRadius, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#adb5bd';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, 0, truck.wheelRadius - 8, 0, Math.PI * 2);
      ctx.stroke();
      // Spokes
      ctx.strokeStyle = '#f8f9fa';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-10, 0);
      ctx.lineTo(10, 0);
      ctx.moveTo(0, -10);
      ctx.lineTo(0, 10);
      ctx.stroke();
      ctx.restore();
    };

    drawWheel(-truck.wheelBase / 2, 22 - truck.rearComp * 0.45);
    drawWheel(truck.wheelBase / 2, 22 - truck.frontComp * 0.45);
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

  const onKeyDown = (e) => {
    if (e.code === 'ArrowRight' || e.code === 'KeyD') {
      e.preventDefault();
      keys.right = true;
    } else if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
      e.preventDefault();
      keys.left = true;
    } else if (e.code === 'KeyR') {
      resetLevel(levelIndex);
    }
  };
  const onKeyUp = (e) => {
    if (e.code === 'ArrowRight' || e.code === 'KeyD') keys.right = false;
    else if (e.code === 'ArrowLeft' || e.code === 'KeyA') keys.left = false;
  };

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('resize', resize);

  resize();
  resetLevel(levelIndex);
  rafId = requestAnimationFrame(loop);

  return () => {
    cancelAnimationFrame(rafId);
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    window.removeEventListener('resize', resize);
  };
}
