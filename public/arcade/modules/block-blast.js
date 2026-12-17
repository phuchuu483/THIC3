// Block Blast (8x8 drag-and-drop puzzle) + Classic 2048 dual-mode game!
const SHAPES = [
  { cells: [[0, 0]], color: '#ff595e' },
  { cells: [[0, 0], [1, 0]], color: '#ffca3a' },
  { cells: [[0, 0], [0, 1]], color: '#ffca3a' },
  { cells: [[0, 0], [1, 0], [2, 0]], color: '#8ac926' },
  { cells: [[0, 0], [0, 1], [0, 2]], color: '#8ac926' },
  { cells: [[0, 0], [1, 0], [2, 0], [3, 0]], color: '#1982c4' },
  { cells: [[0, 0], [0, 1], [0, 2], [0, 3]], color: '#1982c4' },
  { cells: [[0, 0], [1, 0], [0, 1], [1, 1]], color: '#f72585' },
  { cells: [[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [2, 1], [0, 2], [1, 2], [2, 2]], color: '#9b5de5' },
  { cells: [[0, 0], [0, 1], [1, 1]], color: '#00f5d4' },
  { cells: [[1, 0], [0, 1], [1, 1]], color: '#00f5d4' },
  { cells: [[0, 0], [1, 0], [0, 1]], color: '#f77f00' },
  { cells: [[0, 0], [1, 0], [2, 0], [0, 1]], color: '#4cc9f0' },
  { cells: [[0, 0], [1, 0], [2, 0], [1, 1]], color: '#ff9f1c' },
  { cells: [[0, 0], [1, 0], [1, 1], [2, 1]], color: '#06d6a0' },
];

const TILE_COLORS_2048 = {
  0: ['#22294a', '#64748b'],
  2: ['#e0f2fe', '#0f172a'],
  4: ['#bae6fd', '#0f172a'],
  8: ['#fde68a', '#0f172a'],
  16: ['#fbbf24', '#0f172a'],
  32: ['#fb923c', '#ffffff'],
  64: ['#f97316', '#ffffff'],
  128: ['#f43f5e', '#ffffff'],
  256: ['#ec4899', '#ffffff'],
  512: ['#a855f7', '#ffffff'],
  1024: ['#6366f1', '#ffffff'],
  2048: ['#06d6a0', '#0f172a'],
};

export function mount(container, api) {
  const root = document.createElement('div');
  root.style.cssText =
    'position:relative;width:100%;height:100%;background:radial-gradient(ellipse at 50% 30%,#23469d,#0b1846 65%,#070e2c);color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:flex-start;padding:12px;overflow:hidden;';
  container.appendChild(root);

  let mode = 'blast'; // 'blast' | '2048'
  let rafId = 0;

  // Top bar with mode switcher
  const topBar = document.createElement('div');
  topBar.style.cssText =
    'width:100%;max-width:540px;display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px;z-index:2;';
  topBar.innerHTML = `
    <div style="display:flex;gap:6px">
      <button class="stage-btn" id="tabBlast">🧩 Block Blast</button>
      <button class="stage-btn" id="tab2048">🔢 2048</button>
    </div>
    <div class="hud-pill" id="pzScore">Điểm: 0</div>
    <button class="stage-btn" id="pzRestart">↻ Mới</button>
  `;
  root.appendChild(topBar);

  const tabBlast = topBar.querySelector('#tabBlast');
  const tab2048 = topBar.querySelector('#tab2048');
  const scoreEl = topBar.querySelector('#pzScore');
  const restartBtn = topBar.querySelector('#pzRestart');

  const canvas = document.createElement('canvas');
  canvas.style.cssText = 'width:100%;flex:1;touch-action:none;cursor:pointer;';
  root.appendChild(canvas);
  const ctx = canvas.getContext('2d');

  let width = 600;
  let height = 500;
  let modal = null;

  // --- BLOCK BLAST STATE ---
  const GRID = 8;
  let board = [];
  let tray = [null, null, null];
  let blastScore = 0;
  let comboStreak = 0;
  let dragging = null; // { trayIdx, shape, px, py, offsetX, offsetY }
  let particles = [];
  let popups = [];

  // Layout cache for Block Blast
  let layout = { bx: 0, by: 0, cell: 42, trayY: 380, trayCenters: [150, 300, 450] };

  // --- 2048 STATE ---
  let grid2048 = [];
  let score2048 = 0;
  let prev2048 = null;

  function clearModal() {
    if (modal) {
      modal.remove();
      modal = null;
    }
  }

  function showModal(title, desc, onRetry) {
    clearModal();
    modal = document.createElement('div');
    modal.className = 'modal-overlay';
    modal.innerHTML = `
      <div class="modal-box">
        <h2>${title}</h2>
        <p>${desc}</p>
        <div class="btn-row">
          <button class="game-btn" id="pzModalRetry">Chơi lại ngay</button>
        </div>
      </div>
    `;
    root.appendChild(modal);
    modal.querySelector('#pzModalRetry').addEventListener('click', () => {
      api.sfx.click();
      onRetry();
    });
  }

  function resize() {
    const rect = canvas.getBoundingClientRect();
    width = Math.max(300, rect.width);
    height = Math.max(300, rect.height);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const cell = Math.min(Math.floor((height - 135) / GRID), Math.floor((width - 40) / GRID), 48);
    const boardPx = cell * GRID;
    layout = {
      cell,
      bx: Math.floor((width - boardPx) / 2),
      by: 8,
      trayY: 8 + boardPx + 66,
      trayCenters: [width * 0.24, width * 0.5, width * 0.76],
    };
  }

  function refillTray() {
    for (let i = 0; i < 3; i++) {
      const s = SHAPES[Math.floor(Math.random() * SHAPES.length)];
      tray[i] = { cells: s.cells, color: s.color };
    }
  }

  function initBlast() {
    clearModal();
    board = Array.from({ length: GRID }, () => Array(GRID).fill(null));
    blastScore = 0;
    comboStreak = 0;
    dragging = null;
    particles = [];
    popups = [];
    refillTray();
    updateScoreUI();
  }

  function canPlace(shape, gx, gy) {
    for (const [cx, cy] of shape.cells) {
      const x = gx + cx;
      const y = gy + cy;
      if (x < 0 || x >= GRID || y < 0 || y >= GRID) return false;
      if (board[y][x] !== null) return false;
    }
    return true;
  }

  function hasAnyValidMove() {
    for (const piece of tray) {
      if (!piece) continue;
      for (let y = 0; y < GRID; y++) {
        for (let x = 0; x < GRID; x++) {
          if (canPlace(piece, x, y)) return true;
        }
      }
    }
    return false;
  }

  function getShapeBounds(shape) {
    let maxX = 0;
    let maxY = 0;
    for (const [cx, cy] of shape.cells) {
      if (cx > maxX) maxX = cx;
      if (cy > maxY) maxY = cy;
    }
    return { w: maxX + 1, h: maxY + 1 };
  }

  function getDropCell(drag) {
    const b = getShapeBounds(drag.shape);
    const topLeftX = drag.px - (b.w * layout.cell) / 2;
    const topLeftY = drag.py - (b.h * layout.cell) / 2 - 26;
    const gx = Math.round((topLeftX - layout.bx) / layout.cell);
    const gy = Math.round((topLeftY - layout.by) / layout.cell);
    return { gx, gy };
  }

  function placePiece(trayIdx, gx, gy) {
    const shape = tray[trayIdx];
    for (const [cx, cy] of shape.cells) {
      board[gy + cy][gx + cx] = shape.color;
    }
    tray[trayIdx] = null;
    blastScore += shape.cells.length * 10;
    api.sfx.click();

    // Check full rows & columns
    const fullRows = [];
    const fullCols = [];
    for (let y = 0; y < GRID; y++) {
      if (board[y].every((c) => c !== null)) fullRows.push(y);
    }
    for (let x = 0; x < GRID; x++) {
      let full = true;
      for (let y = 0; y < GRID; y++) {
        if (board[y][x] === null) {
          full = false;
          break;
        }
      }
      if (full) fullCols.push(x);
    }

    const totalLines = fullRows.length + fullCols.length;
    if (totalLines > 0) {
      comboStreak++;
      const bonus = totalLines * 100 * comboStreak;
      blastScore += bonus;
      api.sfx.clear(comboStreak);

      for (const y of fullRows) {
        for (let x = 0; x < GRID; x++) {
          spawnCellParticles(x, y, board[y][x] || '#ffffff');
          board[y][x] = null;
        }
      }
      for (const x of fullCols) {
        for (let y = 0; y < GRID; y++) {
          if (board[y][x]) spawnCellParticles(x, y, board[y][x]);
          board[y][x] = null;
        }
      }
      popups.push({
        x: width / 2,
        y: layout.by + (GRID * layout.cell) / 2,
        text: totalLines > 1 ? `COMBO x${comboStreak}! +${bonus}` : `+${bonus}`,
        life: 0.9,
      });
    } else {
      comboStreak = 0;
    }

    if (tray.every((p) => p === null)) {
      refillTray();
    }

    api.updateBest(blastScore);
    updateScoreUI();

    if (!hasAnyValidMove()) {
      api.sfx.crash();
      showModal('🧩 Hết Nước Đi!', `Điểm Block Blast của bạn: <strong>${blastScore}</strong>`, initBlast);
    }
  }

  function spawnCellParticles(gx, gy, color) {
    const cx = layout.bx + gx * layout.cell + layout.cell / 2;
    const cy = layout.by + gy * layout.cell + layout.cell / 2;
    for (let i = 0; i < 6; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 70 + Math.random() * 140;
      particles.push({
        x: cx,
        y: cy,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        life: 0.45,
        color,
      });
    }
  }

  // --- 2048 LOGIC ---
  function init2048() {
    clearModal();
    grid2048 = Array.from({ length: 4 }, () => [0, 0, 0, 0]);
    score2048 = 0;
    prev2048 = null;
    spawn2048Tile();
    spawn2048Tile();
    updateScoreUI();
  }

  function spawn2048Tile() {
    const empty = [];
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 4; c++) {
        if (grid2048[r][c] === 0) empty.push([r, c]);
      }
    }
    if (!empty.length) return;
    const [r, c] = empty[Math.floor(Math.random() * empty.length)];
    grid2048[r][c] = Math.random() < 0.9 ? 2 : 4;
  }

  function slideLine(line) {
    const nonZero = line.filter((v) => v !== 0);
    const out = [];
    let gained = 0;
    let maxMerged = 0;
    for (let i = 0; i < nonZero.length; i++) {
      if (i + 1 < nonZero.length && nonZero[i] === nonZero[i + 1]) {
        const v = nonZero[i] * 2;
        out.push(v);
        gained += v;
        if (v > maxMerged) maxMerged = v;
        i++;
      } else {
        out.push(nonZero[i]);
      }
    }
    while (out.length < 4) out.push(0);
    return { out, gained, maxMerged };
  }

  function move2048(dir) {
    if (mode !== '2048' || modal) return;
    const snapshot = grid2048.map((r) => [...r]);
    let moved = false;
    let totalGain = 0;
    let maxMerged = 0;

    for (let i = 0; i < 4; i++) {
      let line;
      if (dir === 'left') line = [...grid2048[i]];
      else if (dir === 'right') line = [...grid2048[i]].reverse();
      else if (dir === 'up') line = [grid2048[0][i], grid2048[1][i], grid2048[2][i], grid2048[3][i]];
      else line = [grid2048[3][i], grid2048[2][i], grid2048[1][i], grid2048[0][i]];

      const { out, gained, maxMerged: mm } = slideLine(line);
      if (mm > maxMerged) maxMerged = mm;
      totalGain += gained;

      const finalLine = dir === 'right' || dir === 'down' ? [...out].reverse() : out;
      for (let j = 0; j < 4; j++) {
        if (dir === 'left' || dir === 'right') {
          if (grid2048[i][j] !== finalLine[j]) moved = true;
          grid2048[i][j] = finalLine[j];
        } else {
          if (grid2048[j][i] !== finalLine[j]) moved = true;
          grid2048[j][i] = finalLine[j];
        }
      }
    }

    if (moved) {
      prev2048 = { grid: snapshot, score: score2048 };
      score2048 += totalGain;
      if (maxMerged > 0) api.sfx.merge(maxMerged);
      else api.sfx.click();
      spawn2048Tile();
      api.updateBest(score2048);
      updateScoreUI();

      if (is2048GameOver()) {
        api.sfx.crash();
        showModal('🔢 Hết Nước Đi 2048!', `Điểm số: <strong>${score2048}</strong>`, init2048);
      }
    }
  }

  function is2048GameOver() {
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 4; c++) {
        if (grid2048[r][c] === 0) return false;
        if (r < 3 && grid2048[r][c] === grid2048[r + 1][c]) return false;
        if (c < 3 && grid2048[r][c] === grid2048[r][c + 1]) return false;
      }
    }
    return true;
  }

  function updateScoreUI() {
    scoreEl.textContent = `Điểm: ${mode === 'blast' ? blastScore : score2048}`;
    tabBlast.style.background = mode === 'blast' ? '#00b4d8' : 'rgba(255,255,255,0.12)';
    tab2048.style.background = mode === '2048' ? '#00b4d8' : 'rgba(255,255,255,0.12)';
  }

  function drawBlast(dt) {
    const { bx, by, cell, trayY, trayCenters } = layout;

    // Board frame
    ctx.fillStyle = '#0f1328';
    ctx.beginPath();
    ctx.roundRect(bx - 10, by - 10, cell * GRID + 20, cell * GRID + 20, 16);
    ctx.fill();

    // Compute ghost placement & prospective clear lines
    let ghost = null;
    const clearRows = new Set();
    const clearCols = new Set();
    if (dragging) {
      const { gx, gy } = getDropCell(dragging);
      if (canPlace(dragging.shape, gx, gy)) {
        ghost = { gx, gy };
        // Check rows/cols that would clear
        const placedSet = new Set(dragging.shape.cells.map(([cx, cy]) => `${gx + cx},${gy + cy}`));
        for (let y = 0; y < GRID; y++) {
          let full = true;
          for (let x = 0; x < GRID; x++) {
            if (!board[y][x] && !placedSet.has(`${x},${y}`)) full = false;
          }
          if (full) clearRows.add(y);
        }
        for (let x = 0; x < GRID; x++) {
          let full = true;
          for (let y = 0; y < GRID; y++) {
            if (!board[y][x] && !placedSet.has(`${x},${y}`)) full = false;
          }
          if (full) clearCols.add(x);
        }
      }
    }

    // Draw grid cells
    for (let y = 0; y < GRID; y++) {
      for (let x = 0; x < GRID; x++) {
        const px = bx + x * cell;
        const py = by + y * cell;
        const filled = board[y][x];
        const highlight = clearRows.has(y) || clearCols.has(x);
        ctx.fillStyle = filled ? (highlight ? '#ffffff' : filled) : '#1d2345';
        ctx.beginPath();
        ctx.roundRect(px + 2, py + 2, cell - 4, cell - 4, 7);
        ctx.fill();
        if(filled)api.art.gloss(ctx,px+2,py+2,cell-4,cell-4);
        else{ctx.strokeStyle='#345294';ctx.lineWidth=1;ctx.stroke()}
      }
    }

    // Ghost preview
    if (ghost) {
      ctx.globalAlpha = 0.45;
      ctx.fillStyle = dragging.shape.color;
      for (const [cx, cy] of dragging.shape.cells) {
        const px = bx + (ghost.gx + cx) * cell;
        const py = by + (ghost.gy + cy) * cell;
        ctx.beginPath();
        ctx.roundRect(px + 2, py + 2, cell - 4, cell - 4, 7);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    // Tray pieces
    const miniCell = Math.min(24, cell * 0.56);
    for (let i = 0; i < 3; i++) {
      const piece = tray[i];
      if (!piece || (dragging && dragging.trayIdx === i)) continue;
      const b = getShapeBounds(piece);
      const startX = trayCenters[i] - (b.w * miniCell) / 2;
      const startY = trayY - (b.h * miniCell) / 2;
      ctx.fillStyle = piece.color;
      for (const [cx, cy] of piece.cells) {
        ctx.beginPath();
        ctx.roundRect(startX + cx * miniCell + 1.5, startY + cy * miniCell + 1.5, miniCell - 3, miniCell - 3, 5);
        ctx.fill();
        api.art.gloss(ctx,startX + cx * miniCell + 1.5, startY + cy * miniCell + 1.5, miniCell - 3, miniCell - 3);
      }
    }

    // Dragged piece
    if (dragging) {
      const b = getShapeBounds(dragging.shape);
      const startX = dragging.px - (b.w * cell) / 2;
      const startY = dragging.py - (b.h * cell) / 2 - 26;
      ctx.fillStyle = dragging.shape.color;
      for (const [cx, cy] of dragging.shape.cells) {
        ctx.beginPath();
        ctx.roundRect(startX + cx * cell + 2, startY + cy * cell + 2, cell - 4, cell - 4, 7);
        ctx.fill();
        api.art.gloss(ctx,startX + cx * cell + 2, startY + cy * cell + 2, cell - 4, cell - 4);
      }
    }

    // Particles & popups
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.life <= 0) {
        particles.splice(i, 1);
        continue;
      }
      ctx.globalAlpha = p.life / 0.45;
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - 4, p.y - 4, 8, 8);
    }
    ctx.globalAlpha = 1;

    ctx.font = '800 24px Fredoka, sans-serif';
    ctx.textAlign = 'center';
    for (let i = popups.length - 1; i >= 0; i--) {
      const pop = popups[i];
      pop.y -= 44 * dt;
      pop.life -= dt;
      if (pop.life <= 0) {
        popups.splice(i, 1);
        continue;
      }
      ctx.globalAlpha = Math.min(1, pop.life / 0.5);
      ctx.fillStyle = '#ffd166';
      ctx.fillText(pop.text, pop.x, pop.y);
    }
    ctx.globalAlpha = 1;
  }

  function draw2048() {
    const size = Math.min(width - 40, height - 44, 410);
    const pad = 12;
    const cell = (size - pad * 5) / 4;
    const ox = Math.floor((width - size) / 2);
    const oy = Math.floor((height - size) / 2);

    ctx.fillStyle = '#0f1328';
    ctx.beginPath();
    ctx.roundRect(ox, oy, size, size, 18);
    ctx.fill();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 4; c++) {
        const val = grid2048[r][c];
        const [bg, fg] = TILE_COLORS_2048[val] || ['#00f5d4', '#0f172a'];
        const x = ox + pad + c * (cell + pad);
        const y = oy + pad + r * (cell + pad);
        ctx.fillStyle = bg;
        ctx.beginPath();
        ctx.roundRect(x, y, cell, cell, 12);
        ctx.fill();
        if(val)api.art.gloss(ctx,x, y, cell, cell);

        if (val > 0) {
          ctx.fillStyle = fg;
          ctx.font = `700 ${val >= 1024 ? 26 : val >= 128 ? 32 : 38}px Fredoka, sans-serif`;
          ctx.fillText(String(val), x + cell / 2, y + cell / 2 + 2);
        }
      }
    }
  }

  let lastTime = performance.now();
  function loop(now) {
    const dt = Math.min(0.033, (now - lastTime) / 1000);
    lastTime = now;
    ctx.clearRect(0, 0, width, height);
    if (mode === 'blast') drawBlast(dt);
    else draw2048();
    rafId = requestAnimationFrame(loop);
  }

  function getPos(e) {
    const rect = canvas.getBoundingClientRect();
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    return { x: clientX - rect.left, y: clientY - rect.top };
  }

  let swipeStart = null;
  const onPointerDown = (e) => {
    const pos = getPos(e);
    if (mode === '2048') {
      swipeStart = pos;
      return;
    }
    if (modal) return;
    // Check tray hit
    for (let i = 0; i < 3; i++) {
      if (!tray[i]) continue;
      if (Math.abs(pos.x - layout.trayCenters[i]) < 68 && Math.abs(pos.y - layout.trayY) < 58) {
        dragging = { trayIdx: i, shape: tray[i], px: pos.x, py: pos.y };
        api.sfx.click();
        break;
      }
    }
  };

  const onPointerMove = (e) => {
    if (!dragging) return;
    const pos = getPos(e);
    dragging.px = pos.x;
    dragging.py = pos.y;
  };

  const onPointerUp = (e) => {
    if (mode === '2048' && swipeStart) {
      const rect = canvas.getBoundingClientRect();
      const cx = e.changedTouches ? e.changedTouches[0].clientX : e.clientX;
      const cy = e.changedTouches ? e.changedTouches[0].clientY : e.clientY;
      const dx = cx - rect.left - swipeStart.x;
      const dy = cy - rect.top - swipeStart.y;
      swipeStart = null;
      if (Math.max(Math.abs(dx), Math.abs(dy)) > 26) {
        if (Math.abs(dx) > Math.abs(dy)) move2048(dx > 0 ? 'right' : 'left');
        else move2048(dy > 0 ? 'down' : 'up');
      }
      return;
    }

    if (!dragging) return;
    const { gx, gy } = getDropCell(dragging);
    if (canPlace(dragging.shape, gx, gy)) {
      placePiece(dragging.trayIdx, gx, gy);
    }
    dragging = null;
  };

  const onKeyDown = (e) => {
    if (mode !== '2048') return;
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
      e.preventDefault();
      move2048('left');
    } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
      e.preventDefault();
      move2048('right');
    } else if (e.code === 'ArrowUp' || e.code === 'KeyW') {
      e.preventDefault();
      move2048('up');
    } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
      e.preventDefault();
      move2048('down');
    } else if (e.code === 'KeyZ' && prev2048) {
      grid2048 = prev2048.grid;
      score2048 = prev2048.score;
      prev2048 = null;
      updateScoreUI();
    }
  };

  tabBlast.addEventListener('click', () => {
    api.sfx.click();
    mode = 'blast';
    clearModal();
    updateScoreUI();
  });
  tab2048.addEventListener('click', () => {
    api.sfx.click();
    mode = '2048';
    clearModal();
    updateScoreUI();
  });
  restartBtn.addEventListener('click', () => {
    api.sfx.click();
    if (mode === 'blast') initBlast();
    else init2048();
  });

  canvas.addEventListener('mousedown', onPointerDown);
  window.addEventListener('mousemove', onPointerMove);
  window.addEventListener('mouseup', onPointerUp);
  canvas.addEventListener('touchstart', onPointerDown, { passive: true });
  window.addEventListener('touchmove', onPointerMove, { passive: true });
  window.addEventListener('touchend', onPointerUp);
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('resize', resize);

  resize();
  initBlast();
  init2048();
  updateScoreUI();
  rafId = requestAnimationFrame(loop);

  return () => {
    cancelAnimationFrame(rafId);
    canvas.removeEventListener('mousedown', onPointerDown);
    window.removeEventListener('mousemove', onPointerMove);
    window.removeEventListener('mouseup', onPointerUp);
    canvas.removeEventListener('touchstart', onPointerDown);
    window.removeEventListener('touchmove', onPointerMove);
    window.removeEventListener('touchend', onPointerUp);
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('resize', resize);
  };
}
