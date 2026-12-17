// Neon Dash (Geometry Dash clone) — Rhythm-synced Cube + Ship + Gravity Portals + Jump Pads/Orbs
const TILE = 44;

function buildLevels() {
  // Helper builders in grid units (x = column, y = height above floor where 0 = resting on floor)
  const lv1 = {
    name: '1. Stereo Pulse',
    speed: 370,
    bg1: '#1a0533',
    bg2: '#3a0ca3',
    accent: '#00f5d4',
    length: 112,
    spikes: [
      [12, 0], [19, 0], [20, 0], [28, 0], [36, 0], [37, 0],
      [48, 0], [49, 0], [58, 0], [67, 0], [68, 0],
      [88, 0], [89, 0], [97, 0], [103, 0],
    ],
    blocks: [
      [24, 0], [25, 0], [42, 0], [43, 0], [44, 1], [45, 1],
      [62, 0], [63, 1], [64, 1], [65, 2],
      [92, 0], [93, 1], [94, 1],
    ],
    pads: [[41, 0], [61, 0]],
    orbs: [[48.5, 2.2], [88.5, 2.1]],
    portals: [
      { x: 72, mode: 'ship' },
      { x: 85, mode: 'cube' },
    ],
    shipPillars: [
      { x: 76, gapY: 3.2, gapH: 3.6 },
      { x: 81, gapY: 4.2, gapH: 3.5 },
    ],
  };

  const lv2 = {
    name: '2. Cyber Flight',
    speed: 410,
    bg1: '#0b132b',
    bg2: '#1c2541',
    accent: '#f72585',
    length: 126,
    spikes: [
      [11, 0], [12, 0], [21, 0], [22, 0], [31, 0], [32, 0],
      [79, 0], [80, 0], [88, 0], [89, 0], [98, 0], [99, 0], [112, 0], [113, 0],
    ],
    blocks: [
      [16, 0], [17, 1], [26, 0], [27, 1], [28, 1],
      [83, 0], [84, 1], [85, 2], [93, 0], [94, 1],
      [105, 0], [106, 1], [107, 1],
    ],
    pads: [[15, 0], [25, 0], [82, 0]],
    orbs: [[31.5, 2.1], [88.5, 2.3], [98.5, 2.1]],
    portals: [
      { x: 38, mode: 'ship' },
      { x: 72, mode: 'cube' },
    ],
    shipPillars: [
      { x: 44, gapY: 3.6, gapH: 3.5 },
      { x: 51, gapY: 2.3, gapH: 3.4 },
      { x: 58, gapY: 4.5, gapH: 3.4 },
      { x: 65, gapY: 3.0, gapH: 3.5 },
    ],
  };

  const lv3 = {
    name: '3. Gravity Overdrive',
    speed: 435,
    bg1: '#240046',
    bg2: '#5a189a',
    accent: '#fee440',
    length: 132,
    spikes: [
      [12, 0], [13, 0], [20, 0], [29, 0], [30, 0],
      [72, 0], [73, 0], [82, 0], [83, 0], [114, 0], [115, 0], [122, 0],
    ],
    blocks: [
      [16, 0], [17, 1], [24, 0], [25, 1], [26, 2],
      [76, 0], [77, 1], [78, 1],
      [118, 0], [119, 1],
    ],
    pads: [[23, 0], [75, 0]],
    orbs: [[29.5, 2.2], [72.5, 2.2], [82.5, 2.2]],
    portals: [
      { x: 36, mode: 'gravUp' },
      { x: 62, mode: 'gravDown' },
      { x: 88, mode: 'ship' },
      { x: 110, mode: 'cube' },
    ],
    ceilSpikes: [
      [42, 0], [43, 0], [50, 0], [51, 0], [57, 0],
    ],
    shipPillars: [
      { x: 93, gapY: 3.5, gapH: 3.3 },
      { x: 99, gapY: 2.2, gapH: 3.2 },
      { x: 105, gapY: 4.4, gapH: 3.2 },
    ],
  };

  return [lv1, lv2, lv3];
}

export function mount(container, api) {
  const LEVELS = buildLevels();
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  container.appendChild(canvas);

  const hud = document.createElement('div');
  hud.className = 'hud-overlay';
  hud.innerHTML = `
    <div class="hud-top">
      <div class="hud-pill" id="gdLevel">1. Stereo Pulse</div>
      <div class="hud-pill" id="gdProgress">0% • Lần thử #1</div>
      <div class="hud-pill" id="gdMode">CUBE</div>
    </div>
  `;
  container.appendChild(hud);

  const levelEl = hud.querySelector('#gdLevel');
  const progressEl = hud.querySelector('#gdProgress');
  const modeEl = hud.querySelector('#gdMode');

  let levelIdx = 0;
  let width = 960;
  let height = 560;
  let floorY = 440;
  let ceilY = 88;
  let rafId = 0;
  let lastTime = performance.now();
  let modal = null;

  let state = 'playing'; // playing | dead | won
  let attempt = 1;
  let deadTimer = 0;
  let holding = false;
  let jumpJustPressed = false;
  let lastBeatStep = -1;

  const player = {
    x: 0,
    y: 0, // world y (0 = floor top)
    vy: 0,
    size: 36,
    rot: 0,
    grounded: true,
    mode: 'cube', // cube | ship
    gravDir: 1, // 1 = normal (down), -1 = flipped (up)
    trail: [],
  };

  let particles = [];
  let usedOrbs = new Set();

  function resize() {
    const rect = container.getBoundingClientRect();
    width = Math.max(320, rect.width);
    height = Math.max(320, rect.height);
    floorY = height - 96;
    ceilY = Math.max(64, floorY - TILE * 8);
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

  function resetRun(newLevel = false) {
    clearModal();
    if (newLevel) attempt = 1;
    state = 'playing';
    player.x = 0;
    player.y = 0;
    player.vy = 0;
    player.rot = 0;
    player.grounded = true;
    player.mode = 'cube';
    player.gravDir = 1;
    player.trail = [];
    particles = [];
    usedOrbs.clear();
    lastBeatStep = -1;
    levelEl.textContent = LEVELS[levelIdx].name;
    modeEl.textContent = 'CUBE';
  }

  function killPlayer() {
    if (state !== 'playing') return;
    state = 'dead';
    deadTimer = 0.65;
    api.sfx.crash();
    const lv = LEVELS[levelIdx];
    const pct = Math.min(99, Math.floor((player.x / (lv.length * TILE)) * 100));
    api.updateBest(pct);
    const py = floorY - player.y - player.size / 2;
    for (let i = 0; i < 24; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 120 + Math.random() * 280;
      particles.push({
        x: player.x,
        y: py,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        life: 0.55,
        maxLife: 0.55,
        size: 4 + Math.random() * 6,
        color: i % 2 === 0 ? lv.accent : '#ffffff',
      });
    }
  }

  function update(dt) {
    const lv = LEVELS[levelIdx];

    // Particles
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.life <= 0) particles.splice(i, 1);
    }

    if (state === 'dead') {
      deadTimer -= dt;
      if (deadTimer <= 0) {
        attempt++;
        resetRun(false);
      }
      return;
    }

    if (state !== 'playing') return;

    player.x += lv.speed * dt;

    // Rhythm beat trigger
    const beatStep = Math.floor(player.x / (TILE * 2.2));
    if (beatStep > lastBeatStep) {
      lastBeatStep = beatStep;
      api.sfx.beat(beatStep);
    }

    // Portals check
    for (const pt of lv.portals) {
      const px = pt.x * TILE;
      if (Math.abs(player.x - px) < 22) {
        if (pt.mode === 'ship' && player.mode !== 'ship') {
          player.mode = 'ship';
          player.gravDir = 1;
          api.sfx.levelUp();
          modeEl.textContent = '🚀 SHIP';
        } else if (pt.mode === 'cube' && player.mode !== 'cube') {
          player.mode = 'cube';
          api.sfx.levelUp();
          modeEl.textContent = '🟦 CUBE';
        } else if (pt.mode === 'gravUp' && player.gravDir !== -1) {
          player.gravDir = -1;
          player.vy = 220;
          api.sfx.doubleJump();
          modeEl.textContent = '⬆️ GRAVITY UP';
        } else if (pt.mode === 'gravDown' && player.gravDir !== 1) {
          player.gravDir = 1;
          player.vy = -220;
          api.sfx.doubleJump();
          modeEl.textContent = '⬇️ CUBE';
        }
      }
    }

    const ceilingHeight = floorY - ceilY - player.size;

    // Physics
    if (player.mode === 'cube') {
      if (holding && player.grounded) {
        player.vy = 640 * player.gravDir;
        player.grounded = false;
        api.sfx.jump();
      }
      player.vy -= 2150 * player.gravDir * dt;
      player.y += player.vy * dt;

      if (player.gravDir === 1) {
        if (player.y <= 0) {
          player.y = 0;
          player.vy = 0;
          player.grounded = true;
        } else {
          player.grounded = false;
        }
        if (player.y > ceilingHeight) {
          player.y = ceilingHeight;
          player.vy = 0;
        }
      } else {
        if (player.y >= ceilingHeight) {
          player.y = ceilingHeight;
          player.vy = 0;
          player.grounded = true;
        } else {
          player.grounded = false;
        }
        if (player.y < 0) {
          player.y = 0;
          player.vy = 0;
        }
      }

      if (player.grounded) {
        player.rot = Math.round(player.rot / (Math.PI / 2)) * (Math.PI / 2);
      } else {
        player.rot += 7.4 * player.gravDir * dt;
      }
    } else {
      // Ship mode
      const thrust = holding ? 1450 : -1180;
      player.vy += thrust * dt;
      player.vy = Math.max(-440, Math.min(440, player.vy));
      player.y += player.vy * dt;
      if (player.y < 0) {
        player.y = 0;
        player.vy = 0;
      }
      if (player.y > ceilingHeight) {
        player.y = ceilingHeight;
        player.vy = 0;
      }
      player.rot = -Math.atan2(player.vy, lv.speed) * 0.9;
    }

    // Jump pads
    for (const [gx, gy] of lv.pads) {
      const bx = gx * TILE;
      const by = gy * TILE;
      if (Math.abs(player.x - (bx + TILE / 2)) < 28 && Math.abs(player.y - by) < 22) {
        player.vy = 840 * player.gravDir;
        player.grounded = false;
        api.sfx.bounce();
      }
    }

    // Jump orbs
    if (jumpJustPressed) {
      lv.orbs.forEach(([gx, gy], idx) => {
        if (usedOrbs.has(idx)) return;
        const ox = gx * TILE + TILE / 2;
        const oy = gy * TILE;
        if (Math.hypot(player.x - ox, player.y + player.size / 2 - oy) < 48) {
          usedOrbs.add(idx);
          player.vy = 680 * player.gravDir;
          player.grounded = false;
          api.sfx.doubleJump();
        }
      });
    }
    jumpJustPressed = false;

    // Blocks collision (safe to land on top, lethal on front side)
    const pLeft = player.x - player.size / 2 + 4;
    const pRight = player.x + player.size / 2 - 4;
    const pBot = player.y;
    const pTop = player.y + player.size;

    for (const [gx, gy] of lv.blocks) {
      const bLeft = gx * TILE;
      const bRight = bLeft + TILE;
      const bBot = gy * TILE;
      const bTop = bBot + TILE;

      if (pRight > bLeft && pLeft < bRight && pTop > bBot + 4 && pBot < bTop) {
        if (player.vy <= 0 && pBot >= bTop - 16) {
          player.y = bTop;
          player.vy = 0;
          player.grounded = true;
        } else {
          killPlayer();
          return;
        }
      }
    }

    // Floor spikes collision (forgiving hitbox)
    for (const [gx, gy] of lv.spikes) {
      const sx = gx * TILE + TILE / 2;
      const sy = gy * TILE + 14;
      if (Math.abs(player.x - sx) < 16 && Math.abs(player.y + player.size / 2 - sy) < 20) {
        killPlayer();
        return;
      }
    }

    // Ceiling spikes (for gravity flip level)
    if (lv.ceilSpikes) {
      for (const [gx] of lv.ceilSpikes) {
        const sx = gx * TILE + TILE / 2;
        const sy = ceilingHeight + player.size - 16;
        if (Math.abs(player.x - sx) < 16 && Math.abs(player.y + player.size / 2 - sy) < 20) {
          killPlayer();
          return;
        }
      }
    }

    // Ship pillars
    for (const pil of lv.shipPillars) {
      const px = pil.x * TILE;
      if (Math.abs(player.x - px) < 24) {
        const gapBot = (pil.gapY - pil.gapH / 2) * TILE;
        const gapTop = (pil.gapY + pil.gapH / 2) * TILE;
        if (player.y + 4 < gapBot || player.y + player.size - 4 > gapTop) {
          killPlayer();
          return;
        }
      }
    }

    // Trail
    player.trail.push({ x: player.x, y: floorY - player.y - player.size / 2 });
    if (player.trail.length > 20) player.trail.shift();

    const pct = Math.min(100, Math.floor((player.x / (lv.length * TILE)) * 100));
    progressEl.textContent = `${pct}% • Lần thử #${attempt}`;

    // Win check
    if (player.x >= lv.length * TILE) {
      state = 'won';
      api.sfx.win();
      api.updateBest(100);
      const isLast = levelIdx === LEVELS.length - 1;
      showModal(
        '🏆 Hoàn Thành 100%!',
        `Bạn đã chinh phục <strong>${lv.name}</strong> sau ${attempt} lần thử!`,
        [
          {
            label: isLast ? 'Chơi lại từ Màn 1' : 'Màn tiếp theo ▶',
            action: () => {
              levelIdx = isLast ? 0 : levelIdx + 1;
              resetRun(true);
            },
          },
          {
            label: 'Chơi lại màn này',
            secondary: true,
            action: () => resetRun(true),
          },
        ]
      );
    }
  }

  function draw() {
    const lv = LEVELS[levelIdx];
    const camX = player.x - width * 0.28;

    // Background gradient
    const bg = ctx.createLinearGradient(0, 0, 0, height);
    bg.addColorStop(0, lv.bg1);
    bg.addColorStop(1, lv.bg2);
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width, height);

    // Parallax neon grid
    ctx.strokeStyle = 'rgba(255,255,255,0.07)';
    ctx.lineWidth = 1;
    const gridOff = -(camX * 0.35) % 60;
    for (let x = gridOff; x < width; x += 60) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, floorY);
      ctx.stroke();
    }
    for (let y = 0; y < floorY; y += 60) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
      ctx.stroke();
    }

    // Ceiling line
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(0, 0, width, ceilY);
    ctx.strokeStyle = lv.accent;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, ceilY);
    ctx.lineTo(width, ceilY);
    ctx.stroke();

    // Floor
    ctx.fillStyle = '#090018';
    ctx.fillRect(0, floorY, width, height - floorY);
    ctx.strokeStyle = lv.accent;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, floorY);
    ctx.lineTo(width, floorY);
    ctx.stroke();

    ctx.save();
    ctx.translate(-camX, 0);

    // Finish line wall
    const finX = lv.length * TILE;
    ctx.fillStyle = 'rgba(0, 245, 212, 0.25)';
    ctx.fillRect(finX, ceilY, 24, floorY - ceilY);

    // Portals
    for (const pt of lv.portals) {
      const px = pt.x * TILE;
      ctx.strokeStyle =
        pt.mode === 'ship' ? '#f72585' : pt.mode === 'gravUp' ? '#fee440' : '#00f5d4';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.ellipse(px, (floorY + ceilY) / 2, 16, (floorY - ceilY) * 0.42, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Ship pillars
    for (const pil of lv.shipPillars) {
      const px = pil.x * TILE - 18;
      const gapBotY = floorY - (pil.gapY - pil.gapH / 2) * TILE;
      const gapTopY = floorY - (pil.gapY + pil.gapH / 2) * TILE;
      ctx.fillStyle = '#2b2d42';
      ctx.strokeStyle = lv.accent;
      ctx.lineWidth = 2;
      // Top pillar
      ctx.fillRect(px, ceilY, 36, Math.max(0, gapTopY - ceilY));
      ctx.strokeRect(px, ceilY, 36, Math.max(0, gapTopY - ceilY));
      // Bottom pillar
      ctx.fillRect(px, gapBotY, 36, Math.max(0, floorY - gapBotY));
      ctx.strokeRect(px, gapBotY, 36, Math.max(0, floorY - gapBotY));
    }

    // Blocks
    for (const [gx, gy] of lv.blocks) {
      const bx = gx * TILE;
      const by = floorY - (gy + 1) * TILE;
      ctx.fillStyle = '#1b1b3a';
      ctx.strokeStyle = '#4cc9f0';
      ctx.lineWidth = 2.5;
      ctx.fillRect(bx, by, TILE, TILE);
      ctx.strokeRect(bx, by, TILE, TILE);
    }

    // Jump pads
    for (const [gx, gy] of lv.pads) {
      const bx = gx * TILE;
      const by = floorY - gy * TILE;
      ctx.fillStyle = '#fee440';
      ctx.beginPath();
      ctx.arc(bx + TILE / 2, by, 14, Math.PI, 0);
      ctx.fill();
    }

    // Jump orbs
    for (const [gx, gy] of lv.orbs) {
      const ox = gx * TILE + TILE / 2;
      const oy = floorY - gy * TILE;
      ctx.strokeStyle = '#fee440';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(ox, oy, 16, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = 'rgba(254, 228, 64, 0.35)';
      ctx.fill();
    }

    // Floor spikes
    for (const [gx, gy] of lv.spikes) {
      const sx = gx * TILE;
      const sy = floorY - gy * TILE;
      ctx.fillStyle = '#f72585';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(sx + 4, sy);
      ctx.lineTo(sx + TILE / 2, sy - TILE + 6);
      ctx.lineTo(sx + TILE - 4, sy);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // Ceiling spikes
    if (lv.ceilSpikes) {
      for (const [gx] of lv.ceilSpikes) {
        const sx = gx * TILE;
        ctx.fillStyle = '#fee440';
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(sx + 4, ceilY);
        ctx.lineTo(sx + TILE / 2, ceilY + TILE - 6);
        ctx.lineTo(sx + TILE - 4, ceilY);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
    }

    // Player trail
    if (state === 'playing' && player.trail.length > 2) {
      ctx.beginPath();
      ctx.moveTo(player.trail[0].x, player.trail[0].y);
      for (let i = 1; i < player.trail.length; i++) {
        ctx.lineTo(player.trail[i].x, player.trail[i].y);
      }
      ctx.strokeStyle = lv.accent;
      ctx.globalAlpha = 0.5;
      ctx.lineWidth = 10;
      ctx.lineCap = 'round';
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    // Player
    if (state !== 'dead') {
      const py = floorY - player.y - player.size / 2;
      ctx.save();
      ctx.translate(player.x, py);
      ctx.rotate(player.rot);

      if (player.mode === 'cube') {
        const s = player.size;
        ctx.fillStyle = lv.accent;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.roundRect(-s / 2, -s / 2, s, s, 5);
        ctx.fill();
        ctx.stroke();

        // Geometry Dash face
        ctx.fillStyle = '#090018';
        ctx.fillRect(-9, -8, 6, 6);
        ctx.fillRect(3, -8, 6, 6);
        ctx.fillRect(-9, 4, 18, 4);
      } else {
        // Ship sprite
        ctx.fillStyle = '#f72585';
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(22, 0);
        ctx.lineTo(-16, -14);
        ctx.lineTo(-10, 0);
        ctx.lineTo(-16, 14);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = lv.accent;
        ctx.fillRect(-6, -6, 10, 10);
      }
      ctx.restore();
    }

    // Particles
    for (const p of particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    ctx.globalAlpha = 1;

    ctx.restore();

    // Progress bar at bottom
    const pct = Math.min(1, player.x / (lv.length * TILE));
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(width * 0.2, height - 26, width * 0.6, 10);
    ctx.fillStyle = lv.accent;
    ctx.fillRect(width * 0.2, height - 26, width * 0.6 * pct, 10);
  }

  function loop(now) {
    const dt = Math.min(0.033, (now - lastTime) / 1000);
    lastTime = now;
    update(dt);
    draw();
    rafId = requestAnimationFrame(loop);
  }

  const pressDown = () => {
    if (!holding) jumpJustPressed = true;
    holding = true;
  };
  const pressUp = () => {
    holding = false;
  };

  const onMouseDown = (e) => {
    if (e.target.closest('button')) return;
    pressDown();
  };
  const onTouchStart = (e) => {
    if (e.target.closest('button')) return;
    e.preventDefault();
    pressDown();
  };
  const onKeyDown = (e) => {
    if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
      e.preventDefault();
      pressDown();
    } else if (e.code === 'KeyR') {
      resetRun(false);
    } else if (e.code === 'Digit1') {
      levelIdx = 0;
      resetRun(true);
    } else if (e.code === 'Digit2') {
      levelIdx = 1;
      resetRun(true);
    } else if (e.code === 'Digit3') {
      levelIdx = 2;
      resetRun(true);
    }
  };
  const onKeyUp = (e) => {
    if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
      pressUp();
    }
  };

  // Level selector click on HUD pill
  levelEl.style.cursor = 'pointer';
  levelEl.title = 'Click để đổi màn';
  const onCycleLevel = () => {
    api.sfx.click();
    levelIdx = (levelIdx + 1) % LEVELS.length;
    resetRun(true);
  };
  levelEl.addEventListener('click', onCycleLevel);

  container.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mouseup', pressUp);
  container.addEventListener('touchstart', onTouchStart, { passive: false });
  window.addEventListener('touchend', pressUp);
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('resize', resize);

  resize();
  resetRun(true);
  rafId = requestAnimationFrame(loop);

  return () => {
    cancelAnimationFrame(rafId);
    levelEl.removeEventListener('click', onCycleLevel);
    container.removeEventListener('mousedown', onMouseDown);
    window.removeEventListener('mouseup', pressUp);
    container.removeEventListener('touchstart', onTouchStart);
    window.removeEventListener('touchend', pressUp);
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    window.removeEventListener('resize', resize);
  };
}
