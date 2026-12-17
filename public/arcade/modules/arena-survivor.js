// Arena Survivor — Top-down twin-stick / auto-fire survival shooter with waves, bosses & upgrades
const ARENA_SIZE = 1500;

const UPGRADES = [
  {
    id: 'multishot',
    title: '🔫 Đa Nòng (+1 Đạn)',
    desc: 'Bắn thêm 1 viên đạn mỗi phát',
    apply: (p) => {
      p.bulletsPerShot = Math.min(7, p.bulletsPerShot + 1);
    },
  },
  {
    id: 'firerate',
    title: '⚡ Siêu Thanh (+22%)',
    desc: 'Tăng tốc độ bắn vũ khí',
    apply: (p) => {
      p.fireInterval = Math.max(0.08, p.fireInterval * 0.8);
    },
  },
  {
    id: 'damage',
    title: '🔥 Đạn Nổ (+30% DMG)',
    desc: 'Tăng sát thương mỗi viên đạn',
    apply: (p) => {
      p.damage = Math.round(p.damage * 1.3);
    },
  },
  {
    id: 'pierce',
    title: '🗡️ Xuyên Thấu (+1)',
    desc: 'Đạn xuyên qua thêm 1 quái',
    apply: (p) => {
      p.pierce += 1;
    },
  },
  {
    id: 'orbit',
    title: '🌀 Lưỡi Cưa Xoay (+1)',
    desc: 'Triệu hồi lưỡi cưa bảo vệ xung quanh',
    apply: (p) => {
      p.orbits = Math.min(6, p.orbits + 1);
    },
  },
  {
    id: 'hp',
    title: '❤️ Sinh Lực (+30 HP)',
    desc: 'Tăng HP tối đa và hồi phục ngay',
    apply: (p) => {
      p.maxHp += 30;
      p.hp = Math.min(p.maxHp, p.hp + 50);
    },
  },
  {
    id: 'speed',
    title: '👟 Tăng Tốc & Hút XP',
    desc: '+15% tốc chạy & mở rộng tầm hút ngọc',
    apply: (p) => {
      p.speed = Math.min(420, p.speed * 1.15);
      p.magnetRange += 45;
    },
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
      <div class="hud-pill" id="asStats">HP: 100/100 • Lv.1</div>
      <div class="hud-pill" id="asWave">Đợt 1 • Điểm: 0</div>
      <button class="hud-pill" id="asAutoBtn" style="cursor:pointer">🎯 Auto-Fire: BẬT</button>
    </div>
  `;
  container.appendChild(hud);

  const statsEl = hud.querySelector('#asStats');
  const waveEl = hud.querySelector('#asWave');
  const autoBtn = hud.querySelector('#asAutoBtn');

  let width = 960;
  let height = 560;
  let rafId = 0;
  let lastTime = performance.now();
  let modal = null;

  let state = 'playing'; // playing | upgrade | gameover
  let autoFire = true;
  let mouse = { x: 480, y: 280, down: false };
  let keys = {};

  let score = 0;
  let wave = 1;
  let waveTimer = 0;
  let spawnTimer = 0;
  let shake = 0;
  let time = 0;

  let player;
  let bullets = [];
  let enemyBullets = [];
  let enemies = [];
  let gems = [];
  let particles = [];
  let floaters = [];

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

  function resetGame() {
    clearModal();
    state = 'playing';
    score = 0;
    wave = 1;
    waveTimer = 0;
    spawnTimer = 0.4;
    shake = 0;
    bullets = [];
    enemyBullets = [];
    enemies = [];
    gems = [];
    particles = [];
    floaters = [];

    player = {
      x: ARENA_SIZE / 2,
      y: ARENA_SIZE / 2,
      r: 17,
      hp: 100,
      maxHp: 100,
      xp: 0,
      xpNext: 30,
      level: 1,
      speed: 250,
      damage: 22,
      fireInterval: 0.28,
      fireCooldown: 0,
      bulletsPerShot: 1,
      pierce: 0,
      orbits: 0,
      magnetRange: 115,
      dashCooldown: 0,
      dashTimer: 0,
      dashVx: 0,
      dashVy: 0,
      invuln: 0,
      aimAngle: 0,
    };
  }

  function spawnParticles(x, y, color, count = 10) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 50 + Math.random() * 180;
      particles.push({
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        life: 0.35 + Math.random() * 0.25,
        maxLife: 0.6,
        r: 2.5 + Math.random() * 3.5,
        color,
      });
    }
  }

  function spawnEnemy(forceBoss = false) {
    // Spawn around player outside viewport
    const angle = Math.random() * Math.PI * 2;
    const dist = 420 + Math.random() * 140;
    const x = Math.max(40, Math.min(ARENA_SIZE - 40, player.x + Math.cos(angle) * dist));
    const y = Math.max(40, Math.min(ARENA_SIZE - 40, player.y + Math.sin(angle) * dist));

    if (forceBoss) {
      enemies.push({
        type: 'boss',
        x,
        y,
        r: 36,
        hp: 260 + wave * 120,
        maxHp: 260 + wave * 120,
        speed: 95 + wave * 4,
        color: '#f72585',
        xp: 45,
        score: 250,
        shootTimer: 1.5,
        flash: 0,
      });
      return;
    }

    const r = Math.random();
    if (r < 0.6) {
      enemies.push({
        type: 'chaser',
        x,
        y,
        r: 15,
        hp: 26 + wave * 9,
        maxHp: 26 + wave * 9,
        speed: 120 + Math.min(110, wave * 9),
        color: '#ff4d6d',
        xp: 8,
        score: 20,
        flash: 0,
      });
    } else if (r < 0.84) {
      enemies.push({
        type: 'tank',
        x,
        y,
        r: 23,
        hp: 75 + wave * 24,
        maxHp: 75 + wave * 24,
        speed: 75 + wave * 4,
        color: '#f77f00',
        xp: 18,
        score: 45,
        flash: 0,
      });
    } else {
      enemies.push({
        type: 'shooter',
        x,
        y,
        r: 17,
        hp: 40 + wave * 12,
        maxHp: 40 + wave * 12,
        speed: 100 + wave * 5,
        color: '#9b5de5',
        xp: 14,
        score: 35,
        shootTimer: 1.6,
        flash: 0,
      });
    }
  }

  function showUpgradeModal() {
    state = 'upgrade';
    api.sfx.levelUp();
    const pool = [...UPGRADES].sort(() => Math.random() - 0.5).slice(0, 3);
    clearModal();
    modal = document.createElement('div');
    modal.className = 'modal-overlay';
    modal.innerHTML = `
      <div class="modal-box">
        <h2>⬆️ Lên Cấp ${player.level}!</h2>
        <p>Chọn 1 nâng cấp sức mạnh để tiếp tục sinh tồn:</p>
        <div class="upgrade-grid">
          ${pool
            .map(
              (u, i) => `
            <button class="upgrade-card" data-up="${i}">
              <strong>${u.title}</strong>
              <span>${u.desc}</span>
            </button>`
            )
            .join('')}
        </div>
      </div>
    `;
    container.appendChild(modal);
    modal.querySelectorAll('[data-up]').forEach((btn) => {
      btn.addEventListener('click', () => {
        api.sfx.click();
        pool[Number(btn.dataset.up)].apply(player);
        clearModal();
        state = 'playing';
      });
    });
  }

  function damageEnemy(e, dmg) {
    e.hp -= dmg;
    e.flash = 0.1;
    floaters.push({ x: e.x, y: e.y - e.r, text: String(dmg), life: 0.45, color: '#ffd166' });
    if (e.hp <= 0) {
      score += e.score;
      api.updateBest(score);
      spawnParticles(e.x, e.y, e.color, e.type === 'boss' ? 28 : 12);
      gems.push({ x: e.x, y: e.y, xp: e.xp });
      return true;
    }
    return false;
  }

  function damagePlayer(amount) {
    if (player.invuln > 0 || player.dashTimer > 0) return;
    player.hp -= amount;
    player.invuln = 0.55;
    shake = 10;
    api.sfx.hit();
    spawnParticles(player.x, player.y, '#00f5d4', 10);
    if (player.hp <= 0) {
      player.hp = 0;
      state = 'gameover';
      api.sfx.crash();
      api.updateBest(score);
      clearModal();
      modal = document.createElement('div');
      modal.className = 'modal-overlay';
      modal.innerHTML = `
        <div class="modal-box">
          <h2>💀 Bạn Đã Gục Ngã!</h2>
          <p>Sống sót đến <strong>Đợt ${wave}</strong> • Cấp <strong>${player.level}</strong> • Điểm: <strong>${score}</strong></p>
          <div class="btn-row">
            <button class="game-btn" id="btnRetryArena">Chơi lại ngay</button>
          </div>
        </div>
      `;
      container.appendChild(modal);
      modal.querySelector('#btnRetryArena').addEventListener('click', () => {
        api.sfx.click();
        resetGame();
      });
    }
  }

  function update(dt) {
    time += dt;
    if (state !== 'playing') return;

    if (shake > 0) shake = Math.max(0, shake - dt * 28);
    if (player.invuln > 0) player.invuln -= dt;
    if (player.dashCooldown > 0) player.dashCooldown -= dt;

    // Movement
    let mx = 0;
    let my = 0;
    if (keys.KeyW || keys.ArrowUp) my -= 1;
    if (keys.KeyS || keys.ArrowDown) my += 1;
    if (keys.KeyA || keys.ArrowLeft) mx -= 1;
    if (keys.KeyD || keys.ArrowRight) mx += 1;

    if (player.dashTimer > 0) {
      player.dashTimer -= dt;
      player.x += player.dashVx * dt;
      player.y += player.dashVy * dt;
      if (Math.random() < 0.7) {
        particles.push({
          x: player.x,
          y: player.y,
          vx: 0,
          vy: 0,
          life: 0.2,
          maxLife: 0.2,
          r: 10,
          color: 'rgba(0,245,212,0.5)',
        });
      }
    } else if (mx !== 0 || my !== 0) {
      const len = Math.hypot(mx, my);
      player.x += (mx / len) * player.speed * dt;
      player.y += (my / len) * player.speed * dt;
    }

    player.x = Math.max(player.r, Math.min(ARENA_SIZE - player.r, player.x));
    player.y = Math.max(player.r, Math.min(ARENA_SIZE - player.r, player.y));

    // Aiming: if mouse down, aim at mouse; else if autoFire, aim at nearest enemy
    const camX = player.x - width / 2;
    const camY = player.y - height / 2;
    const worldMouseX = mouse.x + camX;
    const worldMouseY = mouse.y + camY;

    let nearest = null;
    let nearDist = Infinity;
    for (const e of enemies) {
      const d = Math.hypot(e.x - player.x, e.y - player.y);
      if (d < nearDist) {
        nearDist = d;
        nearest = e;
      }
    }

    if (mouse.down) {
      player.aimAngle = Math.atan2(worldMouseY - player.y, worldMouseX - player.x);
    } else if (autoFire && nearest) {
      player.aimAngle = Math.atan2(nearest.y - player.y, nearest.x - player.x);
    } else {
      player.aimAngle = Math.atan2(worldMouseY - player.y, worldMouseX - player.x);
    }

    // Shooting
    player.fireCooldown -= dt;
    const wantShoot = mouse.down || (autoFire && nearest && nearDist < 540);
    if (wantShoot && player.fireCooldown <= 0) {
      player.fireCooldown = player.fireInterval;
      api.sfx.shoot();
      const count = player.bulletsPerShot;
      const spread = 0.14;
      for (let i = 0; i < count; i++) {
        const off = (i - (count - 1) / 2) * spread;
        const a = player.aimAngle + off;
        bullets.push({
          x: player.x + Math.cos(a) * 18,
          y: player.y + Math.sin(a) * 18,
          vx: Math.cos(a) * 680,
          vy: Math.sin(a) * 680,
          life: 1.1,
          dmg: player.damage,
          pierceLeft: player.pierce,
          hitSet: new Set(),
        });
      }
    }

    // Wave progression & spawning
    waveTimer += dt;
    if (waveTimer >= 16) {
      waveTimer = 0;
      wave++;
      if (wave % 3 === 0) spawnEnemy(true);
    }

    spawnTimer -= dt;
    if (spawnTimer <= 0 && enemies.length < 48) {
      spawnEnemy(false);
      spawnTimer = Math.max(0.28, 1.15 - wave * 0.08);
    }

    // Orbiting blades
    if (player.orbits > 0) {
      const orbitR = 64;
      for (let i = 0; i < player.orbits; i++) {
        const a = time * 4.2 + (i * Math.PI * 2) / player.orbits;
        const bx = player.x + Math.cos(a) * orbitR;
        const by = player.y + Math.sin(a) * orbitR;
        for (let j = enemies.length - 1; j >= 0; j--) {
          const e = enemies[j];
          if (Math.hypot(e.x - bx, e.y - by) < e.r + 12) {
            if (!e.orbitHitCd || e.orbitHitCd <= 0) {
              e.orbitHitCd = 0.25;
              if (damageEnemy(e, Math.round(player.damage * 0.85))) {
                enemies.splice(j, 1);
              }
            }
          }
        }
      }
    }

    // Player bullets
    for (let i = bullets.length - 1; i >= 0; i--) {
      const b = bullets[i];
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.life -= dt;
      if (b.life <= 0) {
        bullets.splice(i, 1);
        continue;
      }
      for (let j = enemies.length - 1; j >= 0; j--) {
        const e = enemies[j];
        if (b.hitSet.has(e)) continue;
        if (Math.hypot(b.x - e.x, b.y - e.y) < e.r + 6) {
          b.hitSet.add(e);
          if (damageEnemy(e, b.dmg)) {
            enemies.splice(j, 1);
          }
          if (b.pierceLeft > 0) {
            b.pierceLeft--;
          } else {
            bullets.splice(i, 1);
            break;
          }
        }
      }
    }

    // Enemies
    for (let i = enemies.length - 1; i >= 0; i--) {
      const e = enemies[i];
      if (e.flash > 0) e.flash -= dt;
      if (e.orbitHitCd > 0) e.orbitHitCd -= dt;
      const dx = player.x - e.x;
      const dy = player.y - e.y;
      const dist = Math.hypot(dx, dy) || 1;

      if (e.type === 'shooter' && dist < 240) {
        // Hold distance and shoot
      } else {
        e.x += (dx / dist) * e.speed * dt;
        e.y += (dy / dist) * e.speed * dt;
      }

      if (e.type === 'shooter' || e.type === 'boss') {
        e.shootTimer -= dt;
        if (e.shootTimer <= 0) {
          e.shootTimer = e.type === 'boss' ? 1.5 : 2.1;
          const baseA = Math.atan2(dy, dx);
          const shots = e.type === 'boss' ? 6 : 1;
          for (let s = 0; s < shots; s++) {
            const a = shots === 1 ? baseA : baseA + (s * Math.PI * 2) / shots;
            enemyBullets.push({
              x: e.x,
              y: e.y,
              vx: Math.cos(a) * 260,
              vy: Math.sin(a) * 260,
              life: 3.0,
            });
          }
        }
      }

      if (dist < e.r + player.r) {
        damagePlayer(e.type === 'boss' ? 24 : 14);
      }
    }

    // Enemy bullets
    for (let i = enemyBullets.length - 1; i >= 0; i--) {
      const eb = enemyBullets[i];
      eb.x += eb.vx * dt;
      eb.y += eb.vy * dt;
      eb.life -= dt;
      if (eb.life <= 0) {
        enemyBullets.splice(i, 1);
        continue;
      }
      if (Math.hypot(eb.x - player.x, eb.y - player.y) < player.r + 6) {
        damagePlayer(12);
        enemyBullets.splice(i, 1);
      }
    }

    // XP Gems
    for (let i = gems.length - 1; i >= 0; i--) {
      const g = gems[i];
      const dx = player.x - g.x;
      const dy = player.y - g.y;
      const d = Math.hypot(dx, dy) || 1;
      if (d < player.magnetRange) {
        g.x += (dx / d) * 420 * dt;
        g.y += (dy / d) * 420 * dt;
      }
      if (d < player.r + 10) {
        player.xp += g.xp;
        api.sfx.coin();
        gems.splice(i, 1);
        if (player.xp >= player.xpNext) {
          player.xp -= player.xpNext;
          player.level++;
          player.xpNext = Math.round(player.xpNext * 1.38);
          showUpgradeModal();
          return;
        }
      }
    }

    // Particles & damage floaters
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.life <= 0) particles.splice(i, 1);
    }
    for (let i = floaters.length - 1; i >= 0; i--) {
      const f = floaters[i];
      f.y -= 42 * dt;
      f.life -= dt;
      if (f.life <= 0) floaters.splice(i, 1);
    }

    statsEl.textContent = `❤️ ${Math.ceil(player.hp)}/${player.maxHp} • ⭐ Lv.${player.level}`;
    waveEl.textContent = `Đợt ${wave} • Điểm: ${score}`;
  }

  function draw() {
    const sx = shake > 0 ? (Math.random() - 0.5) * shake : 0;
    const sy = shake > 0 ? (Math.random() - 0.5) * shake : 0;
    const camX = player.x - width / 2 + sx;
    const camY = player.y - height / 2 + sy;

    ctx.fillStyle = '#0e1324';
    ctx.fillRect(0, 0, width, height);

    ctx.save();
    ctx.translate(-camX, -camY);

    // Arena floor & grid
    ctx.fillStyle = '#141a30';
    ctx.fillRect(0, 0, ARENA_SIZE, ARENA_SIZE);
    ctx.strokeStyle = 'rgba(76, 201, 240, 0.08)';
    ctx.lineWidth = 1;
    for (let x = 0; x <= ARENA_SIZE; x += 60) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, ARENA_SIZE);
      ctx.stroke();
    }
    for (let y = 0; y <= ARENA_SIZE; y += 60) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(ARENA_SIZE, y);
      ctx.stroke();
    }

    // Arena boundary
    ctx.strokeStyle = '#ff4d6d';
    ctx.lineWidth = 6;
    ctx.strokeRect(0, 0, ARENA_SIZE, ARENA_SIZE);

    // XP Gems
    for (const g of gems) {
      ctx.fillStyle = '#4cc9f0';
      ctx.beginPath();
      ctx.moveTo(g.x, g.y - 7);
      ctx.lineTo(g.x + 6, g.y);
      ctx.lineTo(g.x, g.y + 7);
      ctx.lineTo(g.x - 6, g.y);
      ctx.closePath();
      ctx.fill();
    }

    // Enemies
    for (const e of enemies) {
      ctx.fillStyle = e.flash > 0 ? '#ffffff' : e.color;
      ctx.beginPath();
      ctx.arc(e.x, e.y, e.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#0e1324';
      ctx.lineWidth = 2.5;
      ctx.stroke();

      // HP bar for damaged / boss enemies
      if (e.hp < e.maxHp || e.type === 'boss') {
        const bw = e.r * 2.1;
        ctx.fillStyle = 'rgba(0,0,0,0.6)';
        ctx.fillRect(e.x - bw / 2, e.y - e.r - 11, bw, 5);
        ctx.fillStyle = '#06d6a0';
        ctx.fillRect(e.x - bw / 2, e.y - e.r - 11, bw * Math.max(0, e.hp / e.maxHp), 5);
      }
    }

    // Orbiting blades
    if (player.orbits > 0) {
      for (let i = 0; i < player.orbits; i++) {
        const a = time * 4.2 + (i * Math.PI * 2) / player.orbits;
        const bx = player.x + Math.cos(a) * 64;
        const by = player.y + Math.sin(a) * 64;
        ctx.fillStyle = '#00f5d4';
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(bx, by, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }

    // Player bullets
    ctx.fillStyle = '#ffd166';
    for (const b of bullets) {
      ctx.beginPath();
      ctx.arc(b.x, b.y, 5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Enemy bullets
    ctx.fillStyle = '#ff2a5f';
    for (const eb of enemyBullets) {
      ctx.beginPath();
      ctx.arc(eb.x, eb.y, 6, 0, Math.PI * 2);
      ctx.fill();
    }

    // Player
    ctx.save();
    ctx.translate(player.x, player.y);
    ctx.rotate(player.aimAngle);
    ctx.fillStyle = player.invuln > 0 && Math.floor(time * 20) % 2 === 0 ? '#ffffff' : '#00f5d4';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, player.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Gun barrel
    ctx.fillStyle = '#ffd166';
    ctx.fillRect(8, -4, 18, 8);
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

    // Damage numbers
    ctx.font = 'bold 14px Plus Jakarta Sans, sans-serif';
    ctx.textAlign = 'center';
    for (const f of floaters) {
      ctx.globalAlpha = Math.max(0, f.life / 0.45);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.globalAlpha = 1;

    ctx.restore();

    // XP bar at bottom
    const xpPct = Math.min(1, player.xp / player.xpNext);
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    ctx.fillRect(0, height - 8, width, 8);
    ctx.fillStyle = '#4cc9f0';
    ctx.fillRect(0, height - 8, width * xpPct, 8);
  }

  function loop(now) {
    const dt = Math.min(0.033, (now - lastTime) / 1000);
    lastTime = now;
    update(dt);
    draw();
    rafId = requestAnimationFrame(loop);
  }

  const onMouseMove = (e) => {
    const rect = canvas.getBoundingClientRect();
    mouse.x = e.clientX - rect.left;
    mouse.y = e.clientY - rect.top;
  };
  const onMouseDown = (e) => {
    if (e.target.closest('button')) return;
    mouse.down = true;
  };
  const onMouseUp = () => {
    mouse.down = false;
  };
  const onKeyDown = (e) => {
    keys[e.code] = true;
    if ((e.code === 'Space' || e.code === 'ShiftLeft') && state === 'playing') {
      e.preventDefault();
      if (player.dashCooldown <= 0) {
        let dx = 0;
        let dy = 0;
        if (keys.KeyW || keys.ArrowUp) dy -= 1;
        if (keys.KeyS || keys.ArrowDown) dy += 1;
        if (keys.KeyA || keys.ArrowLeft) dx -= 1;
        if (keys.KeyD || keys.ArrowRight) dx += 1;
        const a = dx || dy ? Math.atan2(dy, dx) : player.aimAngle;
        player.dashVx = Math.cos(a) * 760;
        player.dashVy = Math.sin(a) * 760;
        player.dashTimer = 0.16;
        player.dashCooldown = 1.2;
        api.sfx.doubleJump();
      }
    }
  };
  const onKeyUp = (e) => {
    keys[e.code] = false;
  };

  const onToggleAuto = () => {
    autoFire = !autoFire;
    api.sfx.click();
    autoBtn.textContent = autoFire ? '🎯 Auto-Fire: BẬT' : '🎯 Auto-Fire: TẮT';
  };

  autoBtn.addEventListener('click', onToggleAuto);
  canvas.addEventListener('mousemove', onMouseMove);
  container.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mouseup', onMouseUp);
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('resize', resize);

  resize();
  resetGame();
  rafId = requestAnimationFrame(loop);

  return () => {
    cancelAnimationFrame(rafId);
    autoBtn.removeEventListener('click', onToggleAuto);
    canvas.removeEventListener('mousemove', onMouseMove);
    container.removeEventListener('mousedown', onMouseDown);
    window.removeEventListener('mouseup', onMouseUp);
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    window.removeEventListener('resize', resize);
  };
}
