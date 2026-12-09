// 임진왜란 미니게임: 학익진을 펼친 뒤, 진형을 갖춘 일본 함대가 날개 안(포격 범위)에 모두 들어왔을 때 일제히 총통을 쏜다.
(() => {
    const SHIPS = 7;                 // 가운데(3번)는 거북선
    const LIVES = 5;
    const AMMO = 3;                  // 함대마다 쏠 수 있는 횟수
    const RELOAD = 1.4;              // 다시 쏠 때까지(초)
    const FLIGHT = 0.22;             // 포탄이 날아가는 시간
    // 포격 범위: 학의 두 날개 안쪽 타원
    const ZONE = { x: 0.5, y: 0.40, rx: 0.36, ry: 0.20 };
    const BREAK = 0.64;              // 적선이 여기까지 오면 진이 뚫린다
    const START = -0.05;             // 맨 앞 배가 나타나는 높이(화면 위)
    const RUSH = 0.12, ENTER = 0.2;  // 범위 끝까지는 빨리 다가오고, 그 뒤로는 함대마다 정한 빠르기
    // 함대 진형: 맨 앞 배에서 떨어진 거리 [x, y]
    const WAVES = [
        { name: '첫째 함대', speed: 0.065, ships: [[0, 0], [-.1, -.08], [.1, -.08], [-.2, -.16], [.2, -.16]] },
        { name: '둘째 함대', speed: 0.07, ships: [[0, 0], [-.1, -.07], [.1, -.07], [-.2, -.14], [.2, -.14], [-.1, -.21], [.1, -.21]] },
        { name: '셋째 함대', speed: 0.072, ships: [[0, 0], [-.1, -.08], [.1, -.08], [-.2, -.16], [0, -.16], [.2, -.16], [-.1, -.24], [.1, -.24]] }
    ];
    // 학익진 자리: 적(위) 쪽으로 날개를 벌린 모양
    const SLOTS = Array.from({ length: SHIPS }, (_, i) => ({
        x: 0.14 + i * 0.12,
        y: 0.46 + 0.22 * (1 - ((i - 3) / 3) ** 2)
    }));
    const TRAY_Y = 0.89;

    let overlay, canvas, ctx, next, W = 0, H = 0, raf = null, last = 0;
    let phase = 'setup';             // setup | battle | wait | done
    let ships = [], drag = null, picked = null;
    let wave = 0, lives = LIVES, clock = 0, fleet = [], ammo = AMMO, volleys = 0, sunk = 0;
    let rings = [];                  // 적선이 아군 진에 부딪힌 자리의 충격 고리
    let booms = [], splashes = [], bits = [], wrecks = [], shots = [], pops = [], incoming = [];
    let reload = 0;
    let lost = 0, lostBase = 0, cine = 0;   // 잃은 ❤ 합계(별 점수), 함대 시작 때의 합계, 학익진 연출 시간
    let freeze = 0, shake = 0, flash = 0, hurt = 0, after = 0, onAfter = null;
    const $ = sel => overlay.querySelector(sel);
    const sfx = name => { if (window.gameSfx) window.gameSfx(name); };
    const fx = () => !window.gameFxOn || window.gameFxOn();

    function build() {
        overlay = document.createElement('div');
        overlay.id = 'imjin-overlay';
        overlay.innerHTML = `
            <div class="ij-box">
                <div class="ij-top"><strong>🐢 한산도 앞바다</strong><span class="ij-wave"></span><span class="ij-lives" aria-label="남은 기회"></span></div>
                <div class="ij-play">
                    <div class="ij-sea"><canvas></canvas></div>
                    <div class="ij-bottom"><p class="ij-msg" role="status"></p><button type="button" class="ij-fire">💥 발사!</button></div>
                </div>
                <div class="ij-panel"><div class="ij-panel-pic"></div><h2></h2><p></p><button type="button"></button></div>
            </div>`;
        document.body.appendChild(overlay);
        canvas = overlay.querySelector('canvas');
        ctx = canvas.getContext('2d');
        canvas.addEventListener('pointerdown', down);
        // 전투 중에는 바다를 눌러도 쏜다
        canvas.addEventListener('pointerdown', e => { if (phase === 'battle') { e.preventDefault(); fire(); } });
        canvas.addEventListener('pointermove', move);
        canvas.addEventListener('pointerup', up);
        canvas.addEventListener('pointercancel', up);
        $('.ij-fire').addEventListener('pointerdown', e => { e.preventDefault(); fire(); });
        // 키보드(PC)
        $('.ij-fire').addEventListener('click', e => { if (e.detail === 0) fire(); });
    }

    function panel(pic, title, text, label, action) {
        stopLoop();
        overlay.classList.add('show-panel');
        $('.ij-panel-pic').textContent = pic;
        $('.ij-panel h2').textContent = title;
        $('.ij-panel p').innerHTML = text;
        { const r = $('.ij-panel .mk-retry'); if (r) r.remove(); }
        const b = $('.ij-panel button');
        b.textContent = label;
        b.onclick = action;
    }

    function intro() {
        panel('🌊', '학익진을 펼쳐라',
            '1592년, 이순신 장군은 좁은 바다 <b>견내량</b>에 있던 일본 수군을<br>넓은 <b>한산도 앞바다</b>로 꾀어 냈어요.<br>① 배를 끌어 <b>학이 날개를 편 모양(학익진)</b>을 만들고<br>② 적 함대가 날개 안 <b>붉은 범위</b>에 모두 들어오면 발사!<br><small>포탄은 함대마다 3번. 일찍 쏘면 물에 빠지고, 늦으면 진이 뚫려요.</small>',
            '시작하기', setup);
    }

    function show() {
        overlay.classList.remove('show-panel');
        resize();
        last = 0;
        if (!raf) raf = requestAnimationFrame(loop);
    }

    function setup() {
        phase = 'setup';
        cine = 0;
        drag = picked = null;
        clearFx();
        after = 0;
        fleet = [];
        wave = 0;
        lives = LIVES;
        // 아래쪽에 섞어 놓는다
        const order = [...Array(SHIPS).keys()];
        for (let i = order.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [order[i], order[j]] = [order[j], order[i]];
        }
        ships = order.map((spot, id) => ({ turtle: id === 3, hx: SLOTS[spot].x, hy: TRAY_Y, x: SLOTS[spot].x, y: TRAY_Y, slot: -1 }));
        overlay.classList.remove('battle');
        $('.ij-msg').textContent = '배를 끌어 점선 자리에 놓아 학의 날개를 펼치세요.';
        status();
        show();
    }

    function clearFx() {
        booms = []; splashes = []; bits = []; wrecks = []; shots = []; pops = []; incoming = []; rings = [];
        reload = 0;
        freeze = shake = flash = hurt = 0;
    }

    function battle() {
        wave = 0;
        cine = 0;
        lost = lostBase = 0;
        volleys = sunk = 0;
        overlay.classList.add('battle');
        show();
        startWave();
    }

    function startWave() {
        phase = 'battle';
        lives = LIVES;
        lost = lostBase;               // 다시 도전하면 그 함대에서 잃은 ❤는 없던 것으로 친다
        ammo = AMMO;
        clock = 0;
        clearFx();
        if (wave > 0) sfx('creak');
        fleet = WAVES[wave].ships.map(([dx, dy]) => ({ dx, dy, done: '' }));
        show();
        $('.ij-msg').textContent = wave === 0
            ? '적 함대가 붉은 범위 안에 모두 들어오면 발사! (범위가 노랗게 바뀔 때)'
            : `${WAVES[wave].name}가 진형을 갖추고 더 빨리 옵니다.`;
        status();
    }

    function status() {
        const battle = overlay.classList.contains('battle');
        $('.ij-wave').textContent = battle
            ? `적 ${wave + 1} / ${WAVES.length} · 남은 배 ${fleet.filter(s => !s.done).length}`
            : `배치 ${ships.filter(s => s.slot >= 0).length} / ${SHIPS}`;
        $('.ij-lives').textContent = '❤️'.repeat(Math.max(0, lives)) + '🤍'.repeat(LIVES - Math.max(0, lives));
        $('.ij-fire').innerHTML = `💥 발사! <small>${'●'.repeat(ammo)}${'○'.repeat(AMMO - ammo)}</small>`;
    }

    // ── 배치 ──
    const point = e => {
        const r = canvas.getBoundingClientRect();
        return { px: e.clientX - r.left, py: e.clientY - r.top };
    };
    const size = () => Math.max(34, Math.min(W * 0.095, H * 0.15));

    function down(e) {
        if (phase !== 'setup' || drag) return;
        e.preventDefault();
        const { px, py } = point(e);
        const reach = Math.max(32, size() * 0.7);
        let best = null, bd = reach;
        ships.forEach(s => {
            if (s.slot >= 0) return;
            const d = Math.hypot(s.x * W - px, s.y * H - py);
            if (d < bd) { bd = d; best = s; }
        });
        if (!best) {                       // 고른 배를 자리에 눌러 놓기
            if (picked) drop(picked, px, py);
            return;
        }
        picked = best;
        drag = { ship: best, id: e.pointerId, sx: px, sy: py, moved: false };
        try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* 없어도 된다 */ }
    }

    function move(e) {
        if (!drag || e.pointerId !== drag.id) return;
        const { px, py } = point(e);
        if (!drag.moved && Math.hypot(px - drag.sx, py - drag.sy) < 8) return;
        drag.moved = true;
        drag.ship.x = px / W;
        drag.ship.y = py / H;
    }

    function up(e) {
        if (!drag || e.pointerId !== drag.id) return;
        const { ship, moved } = drag;
        drag = null;
        if (!moved) return;                // 누르기만 하면 고른 채로 둔다
        if (e.type === 'pointerup') {
            const { px, py } = point(e);
            drop(ship, px, py);
        } else home(ship);
    }

    function home(s) { s.x = s.hx; s.y = s.hy; }

    function drop(ship, px, py) {
        let best = -1, bd = Math.max(48, size());
        SLOTS.forEach((p, i) => {
            if (ships.some(s => s.slot === i)) return;
            const d = Math.hypot(p.x * W - px, p.y * H - py);
            if (d < bd) { bd = d; best = i; }
        });
        if (best < 0) { home(ship); return; }
        ship.slot = best;
        ship.x = SLOTS[best].x;
        ship.y = SLOTS[best].y;
        picked = null;
        if (window.miniKit) {
            const r = canvas.getBoundingClientRect();
            window.miniKit.ok([r.left + ship.x * W, r.top + ship.y * H]);
        } else sfx('select');
        status();
        if (ships.every(s => s.slot >= 0)) {
            phase = 'wait';
            sfx('success');
            sfx('creak');                 // 배가 파도 위에서 삐걱이는 소리
            cine = 0.001;                 // 학익진이 펼쳐지는 연출(1.8초)
            $('.ij-msg').textContent = '학익진 완성! 적이 다가옵니다…';
            later(1.8, battle);
        }
    }

    // ── 전투 ──
    const later = (sec, f) => { after = sec; onAfter = f; };
    const pop = (text, x, y, color, big) => pops.push({ text, x, y, color, big, t: 0 });
    // 함대 전체가 함께 내려오며 조금씩 좌우로 흔들린다
    const frontY = () => {
        const tA = (ENTER - START) / RUSH;
        return clock < tA ? START + RUSH * clock : ENTER + WAVES[wave].speed * (clock - tA);
    };
    const posX = s => ZONE.x + s.dx + Math.sin(clock * 1.3) * 0.015;
    const posY = s => frontY() + s.dy;
    const inZone = (x, y) => ((x - ZONE.x) / ZONE.rx) ** 2 + ((y - ZONE.y) / ZONE.ry) ** 2 <= 1;
    const alive = () => fleet.filter(s => !s.done);
    const inside = () => alive().filter(s => inZone(posX(s), posY(s)));

    let lastFire = 0;
    function fire() {
        if (phase !== 'battle' || reload > 0 || ammo <= 0) return;
        const now = performance.now();
        if (now - lastFire < 90) return;   // 한 번 누름이 두 번 들어오는 것 막기
        lastFire = now;
        const b = $('.ij-fire');
        b.classList.remove('pressed');
        void b.offsetWidth;
        b.classList.add('pressed');
        ammo--;
        reload = RELOAD;
        const live = alive(), hits = inside();
        if (!hits.length) {
            // 사거리 밖: 포탄이 범위 끝에 떨어진다
            const front = live.reduce((a, s) => (posY(s) > posY(a) ? s : a), live[0]);
            const x = posX(front), y = ZONE.y - ZONE.ry + 0.04;
            cannon([[x, y], [x - 0.1, y + 0.02], [x + 0.1, y + 0.02]]);
            [[x, y], [x - 0.1, y + 0.02], [x + 0.1, y + 0.02]].forEach(([sx, sy]) => incoming.push({ t: FLIGHT, x: sx, y: sy, miss: true }));
            pop('너무 일러요!', x, y - 0.06, '#bfdbfe', true);
            status();
            return damage();
        }
        const all = hits.length === live.length;
        const at = hits.map(s => [posX(s), posY(s)]);
        hits.forEach((s, i) => {
            s.done = 'hit';
            incoming.push({ t: FLIGHT + i * 0.04, x: at[i][0], y: at[i][1], big: all, first: i === 0 });
        });
        sunk += hits.length;
        cannon(at);
        const cx = at.reduce((a, p) => a + p[0], 0) / at.length, cy = Math.min(...at.map(p => p[1]));
        if (all) {
            volleys++;
            pop('일제 사격! 전멸!', cx, cy - 0.1, '#fde047', true);
        } else {
            pop(`${hits.length}척 명중!`, cx, cy - 0.1, '#fff', true);
            $('.ij-msg').textContent = `남은 배가 범위에 들어오면 다시 쏘세요. (포탄 ${ammo}번 남음)`;
        }
        status();
        checkWave();
    }

    // 우리 배 일곱 척이 모두 포를 쏜다. 과녁은 돌아가며 나눈다
    function cannon(targets) {
        ships.forEach((s, i) => {
            const [x, y] = targets[i % targets.length];
            shots.push({ x0: s.x, y0: s.y - 0.08, x1: x + ((i * 37) % 5 - 2) * 0.008, y1: y, t: 0 });
        });
        sfx('boom');
    }

    // 포탄이 닿은 순간
    function impact(s) {
        if (s.miss) { splashes.push({ x: s.x, y: s.y, t: 0 }); return; }
        const { x, y, big } = s;
        booms.push({ x, y, t: 0, size: big ? 1 : 0.85 });
        wrecks.push({ x, y, t: 0, spin: Math.random() < 0.5 ? -1 : 1, wet: false });
        if (fx()) {
            for (let i = 0; i < 12; i++) {
                const a = Math.random() * Math.PI * 2, v = 0.12 + Math.random() * 0.3;
                bits.push({ x, y, vx: Math.cos(a) * v * 0.6, vy: Math.sin(a) * v - 0.25, r: Math.random() * 6, t: 0, long: 5 + Math.random() * 10, c: ['#8b5a2b', '#5b3a1e', '#c08a4a', '#292524'][i % 4] });
            }
            // 멈춤과 번쩍임은 첫 포탄 때 한 번만
            if (s.first) { freeze = big ? 0.12 : 0.07; flash = big ? 0.12 : 0.07; }
            shake = Math.max(shake, big ? 0.4 : 0.25);
        }
        sfx('impact');
    }

    function damage() {
        lives--;
        lost++;
        if (window.miniKit) window.miniKit.bad(null);     // 붉은 테두리와 소리(흔들림은 아래 바다 그림이 직접 한다)
        hurt = window.miniKit && fx() ? 0.18 : 0.35;
        if (fx()) shake = Math.max(shake, 0.2);
        status();
        if (lives > 0) return checkWave();
        phase = 'wait';
        later(1.1, () => {
            sfx('fail');
            panel('🌊', '진이 무너졌어요', '적 함대가 <b>붉은 범위 안에 모두 들어왔을 때</b> 쏘세요.<br>범위가 <b>노랗게</b> 바뀌면 바로 그때예요.', '다시 도전', () => { show(); startWave(); });
        });
    }

    function checkWave() {
        if (phase !== 'battle' || lives <= 0 || alive().length) return;
        phase = 'wait';
        $('.ij-msg').textContent = wave + 1 < WAVES.length ? `${WAVES[wave].name}를 물리쳤어요!` : '적을 모두 물리쳤어요!';
        later(2, () => {
            if (wave + 1 < WAVES.length) { wave++; lostBase = lost; startWave(); } else result();
        });
    }

    function update(dt) {
        if (cine > 0) cine += dt;
        rings.forEach(r => { r.t += dt; });
        rings = rings.filter(r => r.t < 0.45);
        if (after > 0) {
            after -= dt;
            if (after <= 0) { const f = onAfter; onAfter = null; f(); return; }
        }
        shake = Math.max(0, shake - dt);
        flash = Math.max(0, flash - dt);
        hurt = Math.max(0, hurt - dt);
        if (phase === 'battle') {
            clock += dt;
            alive().forEach(s => {
                if (phase !== 'battle' || posY(s) < BREAK) return;
                s.done = 'gone';
                s.goneX = posX(s);
                s.goneY = posY(s);
                s.goneAt = clock;
                // 적선은 아군 진(거북선 앞)에 부딪혀 멈춘다: 충격 고리와 불꽃
                rings.push({ x: s.goneX, y: s.goneY, t: 0 });
                if (fx()) {
                    shake = Math.max(shake, 0.3);
                    for (let i = 0; i < 10; i++) {
                        const a = Math.random() * Math.PI * 2, v = 0.15 + Math.random() * 0.25;
                        bits.push({ x: s.goneX, y: s.goneY, vx: Math.cos(a) * v * 0.6, vy: Math.sin(a) * v - 0.2, r: Math.random() * 6, t: 0, long: 5 + Math.random() * 8, c: ['#fde047', '#f97316', '#fffbeb'][i % 3] });
                    }
                }
                sfx('clash');
                pop('진이 뚫렸어요!', s.goneX, s.goneY, '#fca5a5');
                damage();
            });
            if (phase === 'battle' && ammo <= 0 && reload <= 0 && alive().length)
                $('.ij-msg').textContent = '포탄을 다 썼어요! 적이 밀려옵니다…';
        }
        reload = Math.max(0, reload - dt);
        shots.forEach(s => { s.t += dt / 0.6; });
        incoming.forEach(s => { s.t -= dt; if (s.t <= 0) impact(s); });
        incoming = incoming.filter(s => s.t > 0);
        booms.forEach(b => { b.t += dt; });
        splashes.forEach(b => { b.t += dt; });
        pops.forEach(p => { p.t += dt / 0.9; });
        wrecks.forEach(w => {
            w.t += dt / 1.1;
            if (!w.wet && w.t > 0.45) { w.wet = true; splashes.push({ x: w.x, y: w.y + 0.03, t: 0 }); }
        });
        bits.forEach(p => { p.t += dt; p.vy += 0.9 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.r += dt * 9; });
        shots = shots.filter(s => s.t < 1);
        booms = booms.filter(b => b.t < 19 / 15);
        splashes = splashes.filter(b => b.t < 1);
        pops = pops.filter(p => p.t < 1);
        wrecks = wrecks.filter(w => w.t < 1);
        bits = bits.filter(p => p.t < 0.9);

        const live = phase === 'battle' ? alive() : [];
        const n = live.length ? inside().length : 0;
        const ready = n > 0 && n === live.length;
        overlay.dataset.inside = n;
        overlay.dataset.allIn = ready ? '1' : '0';
        const b = $('.ij-fire');
        b.classList.toggle('loading', phase === 'battle' && (reload > 0 || ammo <= 0));
        b.classList.toggle('ready', ready && reload <= 0 && ammo > 0);
    }

    // ── 그리기 ──
    function resize() {
        const box = canvas.parentElement.getBoundingClientRect();
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        if (!box.width || !box.height) return;
        W = box.width;
        H = box.height;
        canvas.width = Math.round(W * dpr);
        canvas.height = Math.round(H * dpr);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    // 배 그림(PixelLab AI). 높이를 맞추고 비율은 그대로 둔다
    const art = name => { const i = new Image(); i.src = `ship_${name}.webp`; return i; };
    const ART = { pan: art('panokseon'), turtle: art('turtle'), enemy: art('enemy') };
    function sprite(img, x, y, h) {
        if (!img.complete || !img.naturalWidth) return;
        const w = h * img.naturalWidth / img.naturalHeight;
        ctx.drawImage(img, x - w / 2, y - h / 2, w, h);
    }
    function ourShip(s, x, y, z, on) {
        if (on) {
            ctx.fillStyle = '#fde68a88';
            ctx.beginPath();
            ctx.arc(x, y, z * 0.72, 0, Math.PI * 2);
            ctx.fill();
        }
        sprite(s.turtle ? ART.turtle : ART.pan, x, y, z * 1.45);
    }
    const enemyShip = (x, y, z) => sprite(ART.enemy, x, y, z * 1.45);
    // 폭발·물보라 그림(pixelfx)
    const load = src => { const i = new Image(); i.src = src; return i; };
    const BOOM = { img: load('fx_boom.webp'), w: 240, h: 210, px: 120, py: 182, cols: 5, n: 19, fps: 15 };
    const SPLASH = { img: load('fx_splash.webp'), w: 176, h: 100, px: 88, py: 78, cols: 4, n: 14, fps: 14 };
    function anim(a, t, x, y, k) {
        const f = Math.floor(t * a.fps);
        if (f >= a.n || !a.img.complete || !a.img.naturalWidth) return;
        ctx.imageSmoothingEnabled = false;
        ctx.globalAlpha = Math.min(1, (a.n - f) / 5);
        ctx.drawImage(a.img, (f % a.cols) * a.w, Math.floor(f / a.cols) * a.h, a.w, a.h, x - a.px * k, y - a.py * k, a.w * k, a.h * k);
        ctx.globalAlpha = 1;
        ctx.imageSmoothingEnabled = true;
    }

    // 포격 범위(학의 날개 안). 함대가 모두 들어오면 노랗게 바뀐다
    function zone(z, ready) {
        const x = ZONE.x * W, y = ZONE.y * H, rx = ZONE.rx * W, ry = ZONE.ry * H;
        ctx.beginPath();
        ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
        ctx.fillStyle = ready ? 'rgba(253,224,71,0.22)' : 'rgba(239,68,68,0.10)';
        ctx.fill();
        ctx.setLineDash(ready ? [] : [12, 9]);
        ctx.lineWidth = ready ? 5 : 3;
        ctx.strokeStyle = ready ? '#fde047' : '#fca5a5';
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.font = `800 ${Math.max(14, z * 0.22)}px 'Nanum Myeongjo', serif`;
        ctx.textAlign = 'center';
        ctx.fillStyle = ready ? '#fde047' : '#fecaca';
        ctx.fillText(ready ? '지금 발사!' : '포격 범위', x - rx * 0.66, y + z * 0.08);
    }

    // 범위 안에 든 배에 붙는 조준 표시
    function mark(x, y, z) {
        const r = z * 0.42;
        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        [[0, -1], [1, 0], [0, 1], [-1, 0]].forEach(([dx, dy]) => {
            ctx.moveTo(x + dx * r * 0.7, y + dy * r * 0.7);
            ctx.lineTo(x + dx * r * 1.25, y + dy * r * 1.25);
        });
        ctx.stroke();
    }

    // 포구의 불길, 시커먼 연기, 불꼬리를 단 쇠 포탄
    function drawShot(s, z) {
        const x0 = s.x0 * W, y0 = s.y0 * H, dx = s.x1 * W - x0, dy = s.y1 * H - y0;
        const age = s.t * 0.6;                    // 초
        const dot = (x, y, r, color, alpha) => {
            ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
            ctx.fillStyle = color;
            ctx.beginPath();
            ctx.arc(x, y, Math.max(0.5, r), 0, Math.PI * 2);
            ctx.fill();
        };
        // 연기: 뭉게뭉게 커지며 흩어진다
        [[0, 0, 1], [-0.22, -0.08, 0.75], [0.24, -0.14, 0.7], [0.05, -0.3, 0.6]].forEach(([ox, oy, r], i) => {
            dot(x0 + ox * z * (0.6 + s.t * 1.2), y0 + (oy - s.t * 0.35) * z, z * (0.13 + s.t * 0.22) * r, i % 2 ? '#57534e' : '#78716c', (1 - s.t) * 0.85);
        });
        // 포구 불길: 쏘는 쪽으로 뻗는 뾰족한 불꽃
        if (age < 0.14) {
            const k = 1 - age / 0.14, a = Math.atan2(dy, dx);
            ctx.globalAlpha = 1;
            ctx.save();
            ctx.translate(x0, y0);
            ctx.rotate(a);
            [['#dc2626', 1], ['#f97316', 0.76], ['#fde047', 0.5], ['#fffbeb', 0.27]].forEach(([color, m]) => {
                const L = z * 0.95 * m * (0.5 + k * 0.5), w = z * 0.34 * m * (0.5 + k * 0.5);
                ctx.fillStyle = color;
                ctx.beginPath();
                [[-w * 0.4, 0], [0, -w], [L * 0.35, -w * 0.5], [L * 0.55, -w * 0.9], [L * 0.62, -w * 0.25], [L, 0], [L * 0.62, w * 0.25], [L * 0.55, w * 0.9], [L * 0.35, w * 0.5], [0, w]]
                    .forEach(([px, py], i) => ctx[i ? 'lineTo' : 'moveTo'](px, py));
                ctx.fill();
            });
            ctx.restore();
        }
        // 포탄
        if (age < FLIGHT) {
            const at = p => [x0 + dx * p, y0 + dy * p - Math.sin(p * Math.PI) * z * 0.45];
            const p = age / FLIGHT;
            for (let i = 6; i >= 1; i--) {
                const q = p - i * 0.045;
                if (q < 0) continue;
                const [tx, ty] = at(q);
                dot(tx, ty, z * 0.1 * (1 - i / 9), i < 3 ? '#fde047' : i < 5 ? '#f97316' : '#57534e', 0.95 - i * 0.1);
            }
            const [bx, by] = at(p), r = z * 0.11 * (1 + Math.sin(p * Math.PI) * 0.35);
            dot(bx, by, r * 1.15, '#000000', 1);
            dot(bx, by, r, '#3f3f46', 1);
            dot(bx + r * 0.12, by + r * 0.15, r * 0.75, '#18181b', 1);
        }
        ctx.globalAlpha = 1;
    }

    // 학익진이 펼쳐지는 연출: 가운데 거북선에서 양쪽 날개로 배가 벌어지고, 모든 배의 포탄이 범위 한가운데로 모인다
    function cineScene(z) {
        const k = Math.min(1, cine / 1.1), e = 1 - (1 - k) ** 3;
        const px = s => (ZONE.x + (s.x - ZONE.x) * (0.35 + 0.65 * e)) * W;
        const py = s => (s.y + (1 - e) * 0.12) * H;
        zone(z, k >= 1);
        // 날개 선: 가운데에서 양쪽 끝으로 번지며 빛난다
        ctx.save();
        ctx.lineWidth = 6;
        ctx.strokeStyle = 'rgba(253,230,138,.8)';
        ctx.shadowColor = '#fde047';
        ctx.shadowBlur = 14;
        ctx.beginPath();
        let first = true;
        SLOTS.forEach((p, i) => {
            if (e < Math.abs(i - 3) / 3 - 0.05) return;
            const s = { x: p.x, y: p.y };
            ctx[first ? 'moveTo' : 'lineTo'](px(s), py(s));
            first = false;
        });
        ctx.stroke();
        ctx.restore();
        // 모이는 조준선과 포탄
        const t2 = (cine - 1.0) / 0.8;
        if (t2 > 0) {
            ctx.save();
            ctx.setLineDash([10, 8]);
            ctx.lineDashOffset = -cine * 60;
            ctx.lineWidth = 3;
            ctx.strokeStyle = `rgba(253,224,71,${Math.min(1, t2 * 1.5)})`;
            ships.forEach(s => {
                ctx.beginPath();
                ctx.moveTo(px(s), py(s) - z * 0.3);
                ctx.lineTo(ZONE.x * W, ZONE.y * H);
                ctx.stroke();
            });
            ctx.restore();
            ships.forEach(s => {
                const p = Math.min(1, t2);
                ctx.fillStyle = '#18181b';
                ctx.beginPath();
                ctx.arc(px(s) + (ZONE.x * W - px(s)) * p, py(s) - z * 0.3 + (ZONE.y * H - (py(s) - z * 0.3)) * p, z * 0.08, 0, Math.PI * 2);
                ctx.fill();
            });
        }
        ships.forEach(s => ourShip(s, px(s), py(s), z, false));
        // 글자
        const a = Math.min(1, cine / 0.3) * Math.min(1, (1.8 - cine) / 0.3);
        if (a > 0) {
            ctx.save();
            ctx.globalAlpha = Math.max(0, a);
            ctx.textAlign = 'center';
            ctx.lineJoin = 'round';
            ctx.font = `800 ${Math.max(28, z * 0.8)}px 'Nanum Myeongjo', serif`;
            ctx.lineWidth = 8;
            ctx.strokeStyle = '#1c1917';
            ctx.strokeText('학익진!', W / 2, H * 0.2);
            ctx.fillStyle = '#fde047';
            ctx.fillText('학익진!', W / 2, H * 0.2);
            ctx.restore();
        }
    }

    function battleScene(z) {
        const live = alive(), ins = inside(), ready = live.length > 0 && ins.length === live.length;
        const ez = z * 0.72;
        zone(z, ready && phase === 'battle');
        ships.forEach(s => ourShip(s, s.x * W, s.y * H, z, false));
        // 진을 뚫고 지나간 배는 흐려지며 사라진다
        fleet.forEach(s => {
            if (s.done !== 'gone') return;
            const a = 1 - (clock - s.goneAt) / 0.8;
            if (a <= 0) return;
            ctx.globalAlpha = a;
            const kick = Math.sin((clock - s.goneAt) * 38) * 0.006 * (1 - (clock - s.goneAt) / 0.8);   // 부딪힌 자리에서 떨다 사라진다
            enemyShip((s.goneX + kick) * W, s.goneY * H, ez);
            ctx.globalAlpha = 1;
        });
        live.forEach(s => {
            const x = posX(s) * W, y = posY(s) * H;
            enemyShip(x, y, ez);
            if (phase === 'battle' && ins.includes(s)) mark(x, y, z);
        });
        incoming.forEach(s => { if (!s.miss) enemyShip(s.x * W, s.y * H, ez); });
        wrecks.forEach(w => {
            ctx.save();
            ctx.translate(w.x * W, (w.y + w.t * 0.04) * H);
            ctx.rotate(w.spin * w.t * 1.1);
            ctx.scale(1 - w.t * 0.45, 1 - w.t * 0.45);
            ctx.globalAlpha = 1 - w.t * w.t;
            enemyShip(0, 0, z * 0.72);
            ctx.restore();
            ctx.globalAlpha = 1;
        });
        shots.forEach(s => drawShot(s, z));
        rings.forEach(r => {
            ctx.globalAlpha = 1 - r.t / 0.45;
            ctx.strokeStyle = '#fde047';
            ctx.lineWidth = 5;
            ctx.beginPath();
            ctx.arc(r.x * W, r.y * H, z * (0.3 + r.t * 1.6), 0, Math.PI * 2);
            ctx.stroke();
            ctx.globalAlpha = 1;
        });
        splashes.forEach(b => anim(SPLASH, b.t, b.x * W, b.y * H + z * 0.3, z / 62));
        booms.forEach(b => anim(BOOM, b.t, b.x * W, b.y * H + z * 0.35, (z / 72) * b.size));
        bits.forEach(p => {
            ctx.save();
            ctx.translate(p.x * W, p.y * H);
            ctx.rotate(p.r);
            ctx.globalAlpha = Math.min(1, (0.9 - p.t) * 3);
            ctx.fillStyle = p.c;
            ctx.fillRect(-p.long / 2, -2.5, p.long, 5);
            ctx.restore();
            ctx.globalAlpha = 1;
        });
        ctx.textAlign = 'center';
        ctx.lineJoin = 'round';
        pops.forEach(p => {
            const size = Math.max(20, z * (p.big ? 0.52 : 0.38)) * (p.t < 0.15 ? 1.35 - p.t * 2.3 : 1);
            ctx.font = `800 ${size}px 'Nanum Myeongjo', serif`;
            ctx.globalAlpha = Math.min(1, (1 - p.t) * 2.5);
            ctx.lineWidth = 6;
            ctx.strokeStyle = '#1c1917';
            const half = ctx.measureText(p.text).width / 2 + 8;
            const x = Math.max(half, Math.min(W - half, p.x * W)), y = Math.max(size, p.y * H - p.t * z * 0.5);
            ctx.strokeText(p.text, x, y);
            ctx.fillStyle = p.color;
            ctx.fillText(p.text, x, y);
            ctx.globalAlpha = 1;
        });
    }


    function draw(time) {
        ctx.clearRect(0, 0, W, H);
        ctx.save();
        if (shake > 0 && fx()) ctx.translate(Math.sin(time / 18) * shake * 18, Math.cos(time / 23) * shake * 10);
        ctx.fillStyle = '#1e6091';
        ctx.fillRect(-20, -20, W + 40, H + 40);
        ctx.strokeStyle = '#ffffff22';
        ctx.lineWidth = 2;
        for (let row = 0; row < 8; row++) {
            const y = (row + 0.5) * H / 8;
            for (let col = 0; col < 7; col++) {
                const x = (col + (row % 2) * 0.5) * W / 6.5 + (fx() ? Math.sin(time / 900 + row) * 8 : 0);
                ctx.beginPath();
                ctx.arc(x, y, 14, Math.PI * 1.15, Math.PI * 1.85);
                ctx.stroke();
            }
        }
        const z = size();

        if (cine > 0 && phase === 'wait' && !overlay.classList.contains('battle')) {
            ctx.fillStyle = '#00000033';
            ctx.fillRect(0, (TRAY_Y - 0.09) * H, W, H);
            cineScene(z);
        } else if (phase === 'setup' || (phase === 'wait' && !overlay.classList.contains('battle'))) {
            // 학익진 모양 안내선과 자리
            ctx.setLineDash([8, 8]);
            ctx.strokeStyle = '#fde68a';
            ctx.beginPath();
            SLOTS.forEach((p, i) => ctx[i ? 'lineTo' : 'moveTo'](p.x * W, p.y * H));
            ctx.stroke();
            SLOTS.forEach((p, i) => {
                if (ships.some(s => s.slot === i)) return;
                ctx.beginPath();
                ctx.arc(p.x * W, p.y * H, z * 0.5, 0, Math.PI * 2);
                ctx.stroke();
            });
            ctx.setLineDash([]);
            ctx.fillStyle = '#00000033';
            ctx.fillRect(0, (TRAY_Y - 0.09) * H, W, H);
            ships.forEach(s => ourShip(s, s.x * W, s.y * H, z, s === picked));
        } else {
            battleScene(z);
        }
        ctx.restore();
        if (flash > 0) { ctx.fillStyle = `rgba(255,247,214,${flash * 2})`; ctx.fillRect(0, 0, W, H); }
        if (hurt > 0) { ctx.fillStyle = `rgba(220,38,38,${hurt})`; ctx.fillRect(0, 0, W, H); }
    }

    function loop(time) {
        const dt = last ? Math.min((time - last) / 1000, 0.05) : 0;
        last = time;
        if (freeze > 0) freeze = Math.max(0, freeze - dt);
        else update(dt);
        if (overlay.classList.contains('show-panel') || !overlay.classList.contains('on')) { raf = null; return; }
        const box = canvas.parentElement;
        if (Math.abs(box.clientWidth - W) > 1 || Math.abs(box.clientHeight - H) > 1) resize();
        draw(time);
        raf = requestAnimationFrame(loop);
    }

    function stopLoop() {
        if (raf) cancelAnimationFrame(raf);
        raf = null;
        after = 0;
        onAfter = null;
    }

    function result() {
        sfx('win');
        // 별: 세 함대를 물리치는 동안 잃은 ❤ 합계가 1개 이하면 ★★★, 4개 이하면 ★★, 그 밖에는 ★
        const stars = lost <= 1 ? 3 : (lost <= 4 ? 2 : 1);
        if (window.miniKit) window.miniKit.save('imjin_game', stars);
        const starHtml = window.miniKit ? window.miniKit.starsHtml(stars, '잃은 ❤ 합계가 1개 이하면 ★★★, 4개 이하면 ★★') + '<br>' : '';
        panel('🏆', '한산도 대첩 승리!',
            starHtml + `적선 <b>${sunk}</b>척 격침 · 한 번에 전멸시킨 함대 <b>${volleys}</b> / ${WAVES.length}<br>학이 날개를 펼치듯 적을 <b>에워싸고</b> 총통을 쏘아 크게 이겼어요(1592년).<br>바닷길을 지켜 낸 덕분에 일본군은 서해로 <b>식량과 무기를 나르기 어려워졌어요.</b>`,
            '진행하기 ▶', finish);
    }

    function close() {
        stopLoop();
        if (overlay) overlay.classList.remove('on', 'show-panel', 'battle');
        phase = 'done';
        cine = 0;
        lockBodyScroll(false, 'imjin');
    }
    function finish() {
        close();
        renderScene(next);
    }

    const original = window.startMinigame;
    window.startMinigame = function (type, nextScene) {
        if (type !== 'imjin_game') return original(type, nextScene);
        if (!overlay) build();
        next = nextScene;
        overlay.classList.add('on');
        lockBodyScroll(true, 'imjin');
        intro();
    };
})();
