import * as THREE from '../three.js';

// Subway Dash 3D — Three.js 3-lane endless runner with trains, barriers, gates, coins, powerups & shop
const LANES = [-2.6, 0, 2.6];

export function mount(container, api) {
  const wrap = document.createElement('div');
  wrap.style.cssText = 'position:relative;width:100%;height:100%;overflow:hidden;';
  container.appendChild(wrap);

  const hud = document.createElement('div');
  hud.className = 'hud-overlay';
  hud.innerHTML = `
    <div class="hud-top">
      <div class="hud-pill" id="sdScore">Điểm: 0</div>
      <div class="hud-pill" id="sdCoins">🪙 0</div>
      <div class="hud-pill" id="sdPower">⚡ Sẵn sàng</div>
    </div>
  `;
  container.appendChild(hud);

  const scoreEl = hud.querySelector('#sdScore');
  const coinsEl = hud.querySelector('#sdCoins');
  const powerEl = hud.querySelector('#sdPower');

  // Persistent upgrades
  const save = api.storage.getData('subway_upgrades', {
    bank: 0,
    magnetLv: 1,
    multLv: 1,
    shieldStart: false,
  });

  function persistSave() {
    api.storage.setData('subway_upgrades', save);
  }

  // Three.js setup
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x8ecae6);
  scene.fog = new THREE.Fog(0x8ecae6, 26, 82);

  const camera = new THREE.PerspectiveCamera(62, 16 / 9, 0.1, 120);
  camera.position.set(0, 5.2, 8.2);
  camera.lookAt(0, 1.4, -10);

  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  wrap.appendChild(renderer.domElement);

  // Lights
  const hemi = new THREE.HemisphereLight(0xffffff, 0x9bb7fb, 2.15);
  scene.add(hemi);
  const dir = new THREE.DirectionalLight(0xfff5d6, 1.15);
  dir.position.set(12, 22, 10);
  scene.add(dir);

  // Ground & rails
  const groundMat = new THREE.MeshLambertMaterial({ color: 0x425985 });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(14, 140), groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(0, 0, -52);
  scene.add(ground);

  const grassMat = new THREE.MeshLambertMaterial({ color: 0x97bad5 });
  const leftGrass = new THREE.Mesh(new THREE.PlaneGeometry(40, 140), grassMat);
  leftGrass.rotation.x = -Math.PI / 2;
  leftGrass.position.set(-27, -0.02, -52);
  scene.add(leftGrass);
  const rightGrass = leftGrass.clone();
  rightGrass.position.x = 27;
  scene.add(rightGrass);

  const railMat = new THREE.MeshLambertMaterial({ color: 0xc8f6ff });
  for (const lx of LANES) {
    for (const off of [-0.65, 0.65]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.08, 130), railMat);
      rail.position.set(lx + off, 0.04, -50);
      scene.add(rail);
    }
  }

  // Scrolling sleepers & side buildings
  const ties = [];
  const tieGeo = new THREE.BoxGeometry(9.2, 0.05, 0.35);
  const tieMat = new THREE.MeshLambertMaterial({ color: 0x475569 });
  for (let i = 0; i < 36; i++) {
    const t = new THREE.Mesh(tieGeo, tieMat);
    t.position.set(0, 0.02, 8 - i * 3);
    scene.add(t);
    ties.push(t);
  }

  const buildings = [];
  // Reuse geometry and materials across the moving station bays.
  const beam=new THREE.MeshBasicMaterial({color:0x244879});
  const light=new THREE.MeshBasicMaterial({color:0x83fbff});
  const arch=new THREE.TorusGeometry(7.5,.14,6,30,Math.PI);
  const pillar=new THREE.BoxGeometry(.35,4,.35);
  const strip=new THREE.BoxGeometry(.14,.09,102);
  for(const side of [-1,1]){
    for(const x of [4.35,6.6]){
      const line=new THREE.Mesh(strip,light);
      line.position.set(side*x,.08,-40);scene.add(line);
    }
  }
  const roof=new THREE.Mesh(new THREE.CylinderGeometry(7.6,7.6,110,32,1,true,0,Math.PI),
    new THREE.MeshBasicMaterial({color:0x97dafa,side:THREE.DoubleSide,transparent:true,opacity:.45}));
  roof.rotation.set(Math.PI/2,0,Math.PI/2);
  roof.position.set(0,4,-43);scene.add(roof);
  const panel=new THREE.PlaneGeometry(8.5,7.6);
  const station=new THREE.TextureLoader().load('/assets/lumi-station.webp');
  station.colorSpace=THREE.SRGBColorSpace;
  station.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());
  const walls=Array.from({length:3},(_,i)=>{
    const segment=panel.clone();
    const uv=segment.attributes.uv;
    for(let j=0;j<uv.count;j++)uv.setX(j,(uv.getX(j)+i)/3);
    return segment;
  });
  const glass=new THREE.MeshBasicMaterial({map:station,side:THREE.DoubleSide});
  const trim=new THREE.BoxGeometry(.2,.16,8.4);
  for(let i=0;i<12;i++){
    const bay=new THREE.Group();
    const ring=new THREE.Mesh(arch,beam);ring.position.y=4;bay.add(ring);
    for(const side of [-1,1]){
      const post=new THREE.Mesh(pillar,beam);post.position.set(side*7.5,2,0);bay.add(post);
      const wall=new THREE.Mesh(walls[i%3],glass);wall.rotation.y=Math.PI/2;wall.position.set(side*7.55,3.8,-4.25);bay.add(wall);
      for(const y of [.16,7.6]){
        const lamp=new THREE.Mesh(trim,light);lamp.position.set(side*7.4,y,-4.25);bay.add(lamp);
      }
    }
    bay.position.z=10-i*8.5;scene.add(bay);buildings.push(bay);
  }
  function actorMap(index){
    const map=new THREE.CanvasTexture(api.art.texture(index));
    map.colorSpace=THREE.SRGBColorSpace;
    return map;
  }
  const runner=new THREE.Group();
  const hero=new THREE.Sprite(new THREE.SpriteMaterial({map:actorMap(4),transparent:true,alphaTest:.1}));
  hero.scale.set(1.32,2.58,1);hero.position.y=1.32;runner.add(hero);
  const shadow=new THREE.Mesh(new THREE.CircleGeometry(.65,24),new THREE.MeshBasicMaterial({color:0x051938,transparent:true,opacity:.48}));
  shadow.rotation.x=-Math.PI/2;shadow.position.y=.11;scene.add(shadow);

  const shieldSphere = new THREE.Mesh(
    new THREE.SphereGeometry(1.45, 16, 12),
    new THREE.MeshBasicMaterial({ color: 0x00f5d4, wireframe: true, transparent: true, opacity: 0.65 })
  );
  shieldSphere.position.y = 1.2;
  shieldSphere.visible = false;
  runner.add(shieldSphere);

  scene.add(runner);

  // Game state
  let state = 'ready'; // ready | playing | gameover
  let lane = 1;
  let playerX = LANES[1];
  let playerY = 0;
  let velY = 0;
  let rollTimer = 0;
  let speed = 22;
  let distance = 0;
  let runCoins = 0;
  let magnetTimer = 0;
  let hasShield = false;
  let spawnTimer = 0;
  let runCycle = 0;
  let shake = 0;
  let modal = null;
  let rafId = 0;
  let lastTime = performance.now();

  const obstacles = [];
  const coins = [];
  const powerups = [];

  const coinGeo=new THREE.PlaneGeometry(.9,.9);
  const coinMat=new THREE.MeshBasicMaterial({map:actorMap(5),transparent:true,alphaTest:.1,side:THREE.DoubleSide});

  function clearEntities() {
    for (const o of obstacles) scene.remove(o.mesh);
    for (const c of coins) scene.remove(c.mesh);
    for (const p of powerups) scene.remove(p.mesh);
    obstacles.length = 0;
    coins.length = 0;
    powerups.length = 0;
  }

  function clearModal() {
    if (modal) {
      modal.remove();
      modal = null;
    }
  }

  function spawnRow() {
    const z = -76;
    // Choose 1 or 2 blocked lanes so there is ALWAYS a valid path!
    const numObs = Math.random() < 0.55 ? 2 : 1;
    const lanePool = [0, 1, 2];
    const used = [];

    for (let i = 0; i < numObs; i++) {
      const idx = Math.floor(Math.random() * lanePool.length);
      const l = lanePool.splice(idx, 1)[0];
      used.push(l);

      const roll = Math.random();
      if (roll < 0.45) {
        // Tall train
        const g = new THREE.Group();
        const trainColor = [0xef233c, 0x06d6a0, 0x3a86ff, 0xf77f00][Math.floor(Math.random() * 4)];
        const body = new THREE.Mesh(
          new THREE.BoxGeometry(2.1, 2.7, 7.2),
          new THREE.MeshLambertMaterial({ color: trainColor })
        );
        body.position.y = 1.35;
        g.add(body);
        const win = new THREE.Mesh(
          new THREE.BoxGeometry(1.7, 0.85, 0.15),
          new THREE.MeshBasicMaterial({ color: 0xcaf0f8 })
        );
        win.position.set(0, 1.9, 3.6);
        g.add(win);
        win.material.color.setHex(0x142d59);
        for(const side of [-1,1]){
          const lamp=new THREE.Mesh(new THREE.BoxGeometry(.5,.19,.1),light);
          lamp.position.set(side*.64,.74,3.64);g.add(lamp);
        }
        g.position.set(LANES[l], 0, z);
        scene.add(g);
        obstacles.push({ mesh: g, lane: l, type: 'train', halfZ: 3.6, minY: 0, maxY: 2.7 });
      } else if (roll < 0.75) {
        // Low jumpable barrier
        const g = new THREE.Group();
        const bar = new THREE.Mesh(
          new THREE.BoxGeometry(2.1, 1.05, 0.55),
          new THREE.MeshLambertMaterial({ color: 0xffbe0b })
        );
        bar.position.y = 0.55;
        g.add(bar);
        g.position.set(LANES[l], 0, z);
        scene.add(g);
        obstacles.push({ mesh: g, lane: l, type: 'low', halfZ: 0.45, minY: 0, maxY: 1.05 });
      } else {
        // High overhead gate (roll under!)
        const g = new THREE.Group();
        const top = new THREE.Mesh(
          new THREE.BoxGeometry(2.2, 1.2, 0.5),
          new THREE.MeshLambertMaterial({ color: 0xf72585 })
        );
        top.position.y = 2.05;
        const p1 = new THREE.Mesh(
          new THREE.BoxGeometry(0.22, 2.6, 0.22),
          new THREE.MeshLambertMaterial({ color: 0x1e293b })
        );
        p1.position.set(-1.0, 1.3, 0);
        const p2 = p1.clone();
        p2.position.x = 1.0;
        g.add(top, p1, p2);
        g.position.set(LANES[l], 0, z);
        scene.add(g);
        obstacles.push({ mesh: g, lane: l, type: 'high', halfZ: 0.4, minY: 1.3, maxY: 2.8 });
      }
    }

    // Spawn coin trail in the open lane
    const coinLane = lanePool[Math.floor(Math.random() * lanePool.length)];
    for (let k = 0; k < 5; k++) {
      const m = new THREE.Mesh(coinGeo, coinMat);
      m.rotation.y = 0;
      m.position.set(LANES[coinLane], 1.15, z - 4 + k * 2.2);
      scene.add(m);
      coins.push({ mesh: m, collected: false });
    }

    // Occasional powerup
    if (Math.random() < 0.2) {
      const kind = Math.random() < 0.55 ? 'magnet' : 'shield';
      const pMesh = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.65),
        new THREE.MeshLambertMaterial({
          color: kind === 'magnet' ? 0xf72585 : 0x00f5d4,
          emissive: kind === 'magnet' ? 0x550022 : 0x004444,
        })
      );
      pMesh.position.set(LANES[coinLane], 1.4, z - 8);
      scene.add(pMesh);
      powerups.push({ mesh: pMesh, kind });
    }
  }

  function startRun() {
    clearModal();
    clearEntities();
    state = 'playing';
    lane = 1;
    playerX = LANES[1];
    playerY = 0;
    velY = 0;
    rollTimer = 0;
    speed = 22;
    distance = 0;
    runCoins = 0;
    magnetTimer = 0;
    hasShield = save.shieldStart;
    shieldSphere.visible = hasShield;
    spawnTimer = 0.6;
    shake = 0;
    updateHud();
  }

  function openShopModal(title, subtitle) {
    clearModal();
    const magCost = save.magnetLv * 35;
    const multCost = save.multLv * 45;
    const shieldCost = 60;

    modal = document.createElement('div');
    modal.className = 'modal-overlay';
    modal.innerHTML = `
      <div class="modal-box">
        <h2>${title}</h2>
        <p>${subtitle}<br/>Kho xu hiện tại: <strong>🪙 ${save.bank}</strong></p>
        <div class="upgrade-grid">
          <button class="upgrade-card" id="upMag">
            <strong>🧲 Nam Châm Lv.${save.magnetLv}</strong>
            <span>${save.magnetLv >= 5 ? 'Tối đa' : `Nâng cấp (${magCost} xu)`}</span>
          </button>
          <button class="upgrade-card" id="upMult">
            <strong>✖️ Nhân Điểm x${save.multLv}</strong>
            <span>${save.multLv >= 5 ? 'Tối đa' : `Nâng cấp (${multCost} xu)`}</span>
          </button>
          <button class="upgrade-card" id="upShield">
            <strong>🛡️ Khiên Khởi Đầu</strong>
            <span>${save.shieldStart ? 'Đã sở hữu ✓' : `Mua (${shieldCost} xu)`}</span>
          </button>
        </div>
        <div class="btn-row" style="margin-top:16px">
          <button class="game-btn" id="btnStartSubway">▶ Chạy Ngay!</button>
        </div>
      </div>
    `;
    container.appendChild(modal);

    modal.querySelector('#upMag').addEventListener('click', () => {
      if (save.magnetLv < 5 && save.bank >= magCost) {
        save.bank -= magCost;
        save.magnetLv++;
        persistSave();
        api.sfx.levelUp();
        openShopModal(title, subtitle);
      }
    });
    modal.querySelector('#upMult').addEventListener('click', () => {
      if (save.multLv < 5 && save.bank >= multCost) {
        save.bank -= multCost;
        save.multLv++;
        persistSave();
        api.sfx.levelUp();
        openShopModal(title, subtitle);
      }
    });
    modal.querySelector('#upShield').addEventListener('click', () => {
      if (!save.shieldStart && save.bank >= shieldCost) {
        save.bank -= shieldCost;
        save.shieldStart = true;
        persistSave();
        api.sfx.levelUp();
        openShopModal(title, subtitle);
      }
    });
    modal.querySelector('#btnStartSubway').addEventListener('click', () => {
      api.sfx.click();
      startRun();
    });
  }

  function updateHud() {
    const score = Math.floor(distance * save.multLv);
    scoreEl.textContent = `Điểm: ${score}`;
    coinsEl.textContent = `🪙 ${runCoins}`;
    const flags = [];
    if (magnetTimer > 0) flags.push(`🧲 ${magnetTimer.toFixed(1)}s`);
    if (hasShield) flags.push('🛡️ Khiên');
    powerEl.textContent = flags.length ? flags.join(' • ') : `⚡ ${Math.round(speed * 3)} km/h`;
  }

  function moveLeft() {
    if (state !== 'playing') return;
    if (lane > 0) {
      lane--;
      api.sfx.click();
    }
  }

  function moveRight() {
    if (state !== 'playing') return;
    if (lane < 2) {
      lane++;
      api.sfx.click();
    }
  }

  function jump() {
    if (state !== 'playing') return;
    if (playerY <= 0.05) {
      velY = 12.8;
      rollTimer = 0;
      api.sfx.jump();
    }
  }

  function roll() {
    if (state !== 'playing') return;
    rollTimer = 0.65;
    if (playerY > 0.1) velY = -18;
    api.sfx.click();
  }

  function resize() {
    const rect = container.getBoundingClientRect();
    const w = Math.max(320, rect.width);
    const h = Math.max(320, rect.height);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  }

  function update(dt) {
    if (state !== 'playing') {
      runner.rotation.y = Math.sin(performance.now() * 0.002) * 0.25;
      return;
    }

    runner.rotation.y = 0;
    speed = Math.min(46, speed + dt * 0.55);
    distance += speed * dt * 0.5;
    if (magnetTimer > 0) magnetTimer = Math.max(0, magnetTimer - dt);
    if (shake > 0) shake = Math.max(0, shake - dt * 2.5);

    // Smooth lane movement
    const targetX = LANES[lane];
    playerX += (targetX - playerX) * Math.min(1, dt * 15);

    // Jump & gravity
    velY -= 34 * dt;
    playerY += velY * dt;
    if (playerY < 0) {
      playerY = 0;
      velY = 0;
    }

    if (rollTimer > 0) {
      rollTimer = Math.max(0, rollTimer - dt);
      runner.scale.set(1.15, 0.52, 1.15);
    } else {
      runner.scale.set(1, 1, 1);
    }

    runner.position.set(playerX, playerY, 0);
    shieldSphere.visible = hasShield;
    shieldSphere.rotation.y += dt * 2;

    // Leg swing
    runCycle += dt * speed * 0.6;
    hero.position.y=1.32+Math.abs(Math.sin(runCycle))*.11;
    hero.material.rotation=.055*Math.sin(runCycle);
    shadow.position.x=playerX;

    // Scroll world
    for (const t of ties) {
      t.position.z += speed * dt;
      if (t.position.z > 10) t.position.z -= 36 * 3;
    }
    for (const b of buildings) {
      b.position.z += speed * dt;
      if (b.position.z > 14) b.position.z -= 12 * 8.5;
    }

    // Spawn obstacles
    spawnTimer -= dt;
    if (spawnTimer <= 0) {
      spawnRow();
      spawnTimer = Math.max(0.58, 1.35 - (speed - 22) * 0.025);
    }

    const playerTop = playerY + (rollTimer > 0 ? 1.1 : 2.2);
    const playerBottom = playerY;

    // Update obstacles
    for (let i = obstacles.length - 1; i >= 0; i--) {
      const o = obstacles[i];
      o.mesh.position.z += speed * dt;
      if (o.mesh.position.z > 12) {
        scene.remove(o.mesh);
        obstacles.splice(i, 1);
        continue;
      }

      const dz = Math.abs(o.mesh.position.z);
      const dx = Math.abs(o.mesh.position.x - playerX);
      if (dz < o.halfZ + 0.35 && dx < 1.05) {
        const yOverlap = playerTop > o.minY + 0.12 && playerBottom < o.maxY - 0.12;
        if (yOverlap) {
          if (hasShield) {
            hasShield = false;
            shake = 0.5;
            api.sfx.bounce();
            scene.remove(o.mesh);
            obstacles.splice(i, 1);
          } else {
            state = 'gameover';
            api.sfx.crash();
            const finalScore = Math.floor(distance * save.multLv);
            save.bank += runCoins;
            persistSave();
            api.updateBest(finalScore);
            openShopModal(
              '💥 Va Chạm!',
              `Điểm: <strong>${finalScore}</strong> • Thu thập: <strong>+${runCoins} xu</strong>`
            );
            return;
          }
        }
      }
    }

    // Update coins
    for (let i = coins.length - 1; i >= 0; i--) {
      const c = coins[i];
      c.mesh.position.z += speed * dt;
      c.mesh.rotation.y = .7*Math.sin(runCycle+c.mesh.position.z*.3);

      if (magnetTimer > 0 && c.mesh.position.z > -18 && c.mesh.position.z < 4) {
        c.mesh.position.x += (playerX - c.mesh.position.x) * Math.min(1, dt * 10);
        c.mesh.position.y += (playerY + 1.1 - c.mesh.position.y) * Math.min(1, dt * 10);
      }

      const dist = c.mesh.position.distanceTo(new THREE.Vector3(playerX, playerY + 1.1, 0));
      if (dist < 1.35) {
        runCoins++;
        api.sfx.coin();
        scene.remove(c.mesh);
        coins.splice(i, 1);
        continue;
      }

      if (c.mesh.position.z > 10) {
        scene.remove(c.mesh);
        coins.splice(i, 1);
      }
    }

    // Update powerups
    for (let i = powerups.length - 1; i >= 0; i--) {
      const p = powerups[i];
      p.mesh.position.z += speed * dt;
      p.mesh.rotation.y += dt * 3;
      p.mesh.rotation.x += dt * 2;

      const dist = p.mesh.position.distanceTo(new THREE.Vector3(playerX, playerY + 1.2, 0));
      if (dist < 1.55) {
        if (p.kind === 'magnet') {
          magnetTimer = 6 + save.magnetLv * 2;
        } else {
          hasShield = true;
        }
        api.sfx.levelUp();
        scene.remove(p.mesh);
        powerups.splice(i, 1);
        continue;
      }
      if (p.mesh.position.z > 10) {
        scene.remove(p.mesh);
        powerups.splice(i, 1);
      }
    }

    // Camera follow
    const sx = shake > 0 ? (Math.random() - 0.5) * shake : 0;
    camera.position.x += (playerX * 0.45 + sx - camera.position.x) * Math.min(1, dt * 8);
    camera.position.y += (5.1 + playerY * 0.35 - camera.position.y) * Math.min(1, dt * 8);
    camera.lookAt(playerX * 0.3, 1.4, -12);

    updateHud();
  }

  function loop(now) {
    const dt = Math.min(0.033, (now - lastTime) / 1000);
    lastTime = now;
    update(dt);
    renderer.render(scene, camera);
    rafId = requestAnimationFrame(loop);
  }

  const onKeyDown = (e) => {
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
      e.preventDefault();
      moveLeft();
    } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
      e.preventDefault();
      moveRight();
    } else if (e.code === 'ArrowUp' || e.code === 'KeyW' || e.code === 'Space') {
      e.preventDefault();
      if (state !== 'playing') startRun();
      else jump();
    } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
      e.preventDefault();
      roll();
    }
  };

  // Touch swipe support
  let touchStart = null;
  const onTouchStart = (e) => {
    if (e.target.closest('button')) return;
    touchStart = { x: e.touches[0].clientX, y: e.touches[0].clientY };
  };
  const onTouchEnd = (e) => {
    if (!touchStart) return;
    const dx = e.changedTouches[0].clientX - touchStart.x;
    const dy = e.changedTouches[0].clientY - touchStart.y;
    touchStart = null;
    if (Math.abs(dx) > Math.abs(dy)) {
      if (dx > 28) moveRight();
      else if (dx < -28) moveLeft();
    } else {
      if (dy < -28) jump();
      else if (dy > 28) roll();
    }
  };

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('resize', resize);
  container.addEventListener('touchstart', onTouchStart, { passive: true });
  container.addEventListener('touchend', onTouchEnd);

  resize();
  openShopModal('🚆 Subway Dash 3D', 'Né tàu hỏa, nhảy qua rào chắn, trượt dưới cổng cao & nâng cấp!');
  rafId = requestAnimationFrame(loop);

  return () => {
    cancelAnimationFrame(rafId);
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('resize', resize);
    container.removeEventListener('touchstart', onTouchStart);
    container.removeEventListener('touchend', onTouchEnd);
    station.dispose();hero.material.map.dispose();coinMat.map.dispose();
    renderer.dispose();
  };
}
