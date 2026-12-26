// Independent pair, inside HomeDuo's pointer-transparent student portal.
export async function mountRivals(root, enabled, signal, overControl) {
    if (signal.aborted)
        return;
    const options = { signal }, canvas = document.createElement('canvas'), ctx = canvas.getContext('2d');
    const names = ['Vegeto', 'Black Goku'], tau = 2 * Math.PI, dist = Math.hypot, clamp = (x, l, h) => Math.max(l, Math.min(h, x));
    const sheets = await Promise.all(['Vegeto', 'Rose'].map(async (name) => {
        const im = new Image();
        im.src = '/assets/duo-' + name + '.webp';
        await im.decode();
        return im;
    }));
    if (signal.aborted || !ctx)
        return;
    // Vegeto uses one row per form. Rosé uses all four rows for poses.
    const cells = sheets.map((image, i) => ({
        columns: i === 0 ? 8 : 4,
        width: image.width / (i === 0 ? 8 : 4),
        height: image.height / 4
    }));
    const colors = [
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
        S = Math.min(innerWidth < 720 ? 68 : 92, W / 3, Math.max(40, H / 2));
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
    function reset() { pets = names.map((name, i) => ({ i, name, x: W * (i ? .76 : .24), y: H * .32, dir: i ? -1 : 1, row: 0, state: 'idle', until: 0, since: 0, vx: 0, vy: 0, tap: -500, tilt: 0, goal: 0 })); pets.forEach(bound); }
    // Drift between short flights while waiting for the duel.
    function roam(dt) {
        if (round || drag)
            return;
        for (const p of pets) {
            if (p.state !== 'idle') {
                p.goal = 0;
                continue;
            }
            if (now >= p.goal) {
                p.goal = now + 1800 + Math.random() * 1700;
                p.tx = W * (p.i ? .54 + Math.random() * .37 : .09 + Math.random() * .37);
                p.ty = H * (.2 + Math.random() * .46);
            }
            let dx = p.tx - p.x, dy = p.ty - p.y, len = dist(dx, dy);
            delete p.pose;
            if (len > 3) {
                let step = Math.min(1, dt * 100 / len);
                p.x += dx * step;
                p.y += dy * step;
                p.dir = dx > 0 ? 1 : -1;
                p.pose = p.i ? 12 : 4;
                bound(p);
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
        if (a < .6) {
            q.x -= q.dir * Math.max(0, 1.6 * S - Math.abs(p.x - q.x)) * .11;
            bound(q);
        }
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
            for (let [w, c] of [[.39, col + '55'], [.28, col], [.15, 'white']]) {
                ctx.strokeStyle = c;
                ctx.lineWidth = w * S;
                ctx.beginPath();
                ctx.moveTo(0, 0);
                ctx.lineTo(len, 0);
                ctx.stroke();
            }
            for (let j = 0; j < 2; j++) {
                ctx.beginPath();
                ctx.strokeStyle = 'white';
                ctx.lineWidth = 2;
                for (let i = 0; i < len; i += 3)
                    ctx.lineTo(i, S * .16 * Math.sin(i * .07 + a * 31 + j * Math.PI));
                ctx.stroke();
            }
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
        if (a >= 1.27) {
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
    let round = null, wait = 3, number = 0;
    function stopFight() {
        round = null;
        wait = 3;
        for (let p of pets) {
            delete p.pose;
            if (p.state === 'idle')
                p.tilt = 0;
        }
    }
    function battle(dt) {
        if (!enabled || drag || document.hidden)
            return;
        if (!round) {
            wait -= dt;
            if (pets.some(p => p.state !== 'idle'))
                return;
            if (wait > 0)
                return;
            number++;
            let groups = [];
            for (let i = 0; i < pets.length; i += 2) {
                let pair = pets.filter(p => Math.floor(p.i / 2) === i / 2).sort((a, b) => a.x - b.x);
                groups.push(pair.map((p, j) => { p.dir = j ? -1 : 1; return { p, x: p.x, y: p.y }; }));
            }
            round = { groups, t: 0 };
        }
        let old = round.t, t = round.t += dt;
        const mix = (a, b, k) => a + (b - a) * k, smooth = x => x * x * (3 - 2 * x);
        for (let [lane, pair] of round.groups.entries()) {
            let [L, R] = pair.map(o => o.p), cy = clamp(H * .36, S * .53 + 12, H - S * .49 - 16), reach = Math.min(S * 1.38, W * .32), close = S * .29;
            let beats = [0, 1, 0, 0, 1, 1, 0, 1], k = Math.floor((t - .72) / .31), phase = (t - .72) / .31 - k, att = beats[(k + number + lane) % 8], pivot = W / 2 + S * .22 * Math.sin((t - .72) * 3);
            for (let [j, { p, x, y }] of pair.entries()) {
                let sign = j ? 1 : -1, rose = p.i === 1, pose = (v, r) => rose ? r : v, far = W / 2 + sign * reach;
                p.pose = 0;
                if (t < .72) {
                    let q = smooth(t / .72);
                    p.x = mix(x, W / 2 + sign * close, q);
                    p.y = mix(y, cy, q) - Math.sin(q * Math.PI) * S * .42;
                    p.dir = Math.sign(W / 2 + sign * close - x) || -sign;
                    p.pose = pose(4, 12);
                }
                else if (t < 3.2) {
                    p.dir = -sign;
                    let height = .36 * S * Math.sin(Math.PI * (t - .72) / 2.48) ** 2, attack = att === j;
                    let u = phase < .32 ? phase / .32 : 1 - (phase - .32) / .68;
                    p.x = pivot + sign * (close + S * (attack ? -.045 * u : .08 * u));
                    p.y = cy - height - (attack && k % 3 === 2 ? S * .1 * u : 0);
                    p.pose = attack ? (phase < .76 ? [pose(1, 1), pose(2, 5), pose(6, 3), pose(1, 2), pose(2, 6)][(k + number) % 5] : 0) : (phase < .27 ? pose(5, 4) : phase < .72 ? pose(3, 14) : 0);
                }
                else if (t < 3.86) {
                    let q = smooth((t - 3.2) / .66);
                    p.x = mix(W / 2 + S * .22 * Math.sin(2.48 * 3) + sign * close, far, q);
                    p.y = cy - Math.sin(q * Math.PI) * S * .38;
                    p.pose = pose(5, 4);
                }
                else {
                    p.x = far;
                    p.y = cy;
                    if (t < 4.8)
                        p.pose = pose(5, 8);
                    else if (t < 6.6)
                        p.pose = pose(7, 9);
                    else if (t < 7.24) {
                        let u = (t - 6.6) / .64;
                        if (j === (number + lane) % 2) {
                            p.x += sign * S * .14 * Math.sin(u * Math.PI);
                            p.pose = pose(3, 14);
                        }
                        else
                            p.pose = pose(6, 11);
                    }
                }
                bound(p);
            }
            if (t < .72)
                for (let { p } of pair) {
                    ctx.fillStyle = color(p) + '96';
                    for (let j = 0; j < 6; j++)
                        ctx.fillRect(p.x - p.dir * S * .18, p.y + S * (j - 3) * .07, -p.dir * S * (.32 + .15 * Math.cos(t * 40 + j)), 2);
                }
            if (t >= .72 && t < 3.2 && old < .72 + (k + .27) * .31 && phase >= .27)
                spray({ x: pivot, y: L.y - S * .05 }, color(att ? R : L), 12);
            if (t >= 3.86 && t < 6.6) {
                let y = cy + .015 * S, mid = W / 2 + S * .18 * Math.sin(t * 8) + ((number + lane) % 2 ? 1 : -1) * (reach - .48 * S) * clamp((t - 6.08) / .52, 0, 1);
                for (let [j, { p }] of pair.entries()) {
                    let x = p.x + p.dir * S * .31, col = color(p);
                    ctx.save();
                    ctx.shadowColor = col;
                    ctx.shadowBlur = 16;
                    if (t >= 4.8) {
                        let end = mix(x, mid, clamp((t - 4.8) / .17, 0, 1));
                        for (let [w, c] of [[.18, col], [.075, 'white']]) {
                            ctx.strokeStyle = c;
                            ctx.lineWidth = S * w;
                            ctx.beginPath();
                            ctx.moveTo(x, y);
                            ctx.lineTo(end, y);
                            ctx.stroke();
                        }
                    }
                    let r = S * (.04 + .088 * clamp((t - 3.86) / .94, 0, 1) + .012 * Math.sin(t * 36));
                    for (let [rad, c] of [[r, col], [r * .6, 'white']]) {
                        ctx.fillStyle = c;
                        ctx.beginPath();
                        ctx.arc(x, y, rad, 0, tau);
                        ctx.fill();
                    }
                    ctx.restore();
                }
                if (t > 4.97)
                    star(mid, y, S * (.14 + .035 * Math.sin(t * 42)));
            }
            if (old < 6.6 && t >= 6.6)
                spray((number + lane) % 2 ? R : L, '#ffe889', 28);
        }
        if (t >= 7.25) {
            transformPair();
            stopFight();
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
    function transformPair() {
        for (const pet of pets) {
            pet.row = (pet.row + 1) % 4;
            pet.flash = performance.now() + 750;
        }
    }
    function act(p, state, ms) { p.state = state; p.since = performance.now(); p.until = p.since + ms; }
    function spray(p, col, n = 15) { for (let j = 0; j < n; j++) {
        let u = tau * j / n, v = S * (.6 + Math.random() * 1.4);
        fx.push({ x: p.x, y: p.y, vx: v * Math.cos(u), vy: v * Math.sin(u), t: .48, col: j % 3 ? col : 'white' });
    } }
    function hit(x, y) { return [...pets].reverse().find(p => Math.abs(x - p.x) < S * .4 && Math.abs(y - p.y) < S * .45); }
    function down(e) {
        if (drag || !e.isPrimary || e.button !== 0 || canvas.hidden || root.hidden || root.style.visibility === 'hidden' || overControl(e.clientX, e.clientY))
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
                act(p, 'power', 1300);
                spray(p, color(p), 28);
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
        let t = now / 1000, a = (now - p.since) / 1000, s = p.state, b = p.i === 1, d = s === 'dizzy', z = s === 'sleep', mad = s === 'angry', fly = s === 'fly', hover = drag?.p === p, col = color(p);
        let pose = b ? { held: 4, dizzy: 3, angry: 11, sleep: 15, power: 8, punch: 2, land: 14, fly: 12 } : { held: 6, dizzy: 3, angry: 1, sleep: 5, power: 6, punch: 1, land: 5, fly: 4 };
        let idx = p.pose ?? pose[s] ?? 0;
        let roll = 0;
        if (s === 'laugh') {
            idx = a < .18 || a > 1.62 ? (b ? 15 : 5) : 3;
            roll = -p.dir * (.075 + .06 * Math.sin(a * 22));
        }
        if (s === 'charge')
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
        if (s === 'power' || mad || hover) {
            let rad = S * (.61 + .045 * Math.sin(t * 13)), g = ctx.createRadialGradient(0, 0, 0, 0, 0, rad), c = mad ? '#ff4713' : col;
            g.addColorStop(0, c + '20');
            g.addColorStop(.5, c + (hover ? '65' : 'cc'));
            g.addColorStop(1, c + '00');
            ctx.fillStyle = g;
            ctx.fillRect(-rad, -rad, rad * 2, rad * 2);
            if (mad || s === 'power')
                for (let j = 0; j < 18; j++) {
                    let x = Math.sin(j * 20) * S * .42, y = S * (.41 - (j * .137 + t * 1.25) % 1);
                    ctx.fillStyle = j % 2 ? c : 'white';
                    ctx.fillRect(x, y, 3, 7);
                }
        }
        ctx.save();
        ctx.rotate(roll + p.tilt + (d ? .25 * Math.sin(a * 9) : z ? .19 * Math.sin(a * 2) : 0));
        ctx.scale(p.dir * (p.i === 1 || p.i === 2 ? -1 : 1), 1);
        const cell = cells[p.i];
        const column = idx % cell.columns;
        // Rosé has slightly more transparent padding around the character.
        const side = b ? S * 1.05 : S;
        const row = b ? Math.floor(idx / cell.columns) : p.row;
        if (p.flash > now) {
            ctx.shadowColor = col;
            ctx.shadowBlur = 14;
        }
        ctx.drawImage(b ? blackForm(p.row) : sheets[0],
            column * cell.width, row * cell.height, cell.width, cell.height,
            -side / 2, -side / 2, side, side);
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
        if (t - prev < 1000 / 32 || canvas.hidden || root.hidden || root.style.visibility === 'hidden')
            return;
        now = t;
        let dt = clamp((t - prev) / 1000, 0, .035);
        prev = t;
        ctx.clearRect(0, 0, W, H);
        for (let p of pets)
            update(p, dt);
        roam(dt);
        battle(dt);
        react();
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
