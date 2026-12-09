// 수원 화성 미니게임: 거중기에 움직도르래를 알맞게 걸고, 물레를 돌려 돌을 들어 올린 뒤, 성벽 빈자리에 맞춰 내려놓는다.
// 움직도르래 하나마다 돌을 받치는 줄이 2가닥 늘어 당기는 힘이 줄지만, 그만큼 줄을 더 감아야 해서 느려진다.
// 내용 근거: 한국민족문화대백과사전 「거중기」「수원 화성」「화성성역의궤」, 송성수 「다산 정약용은 기술을 사랑한 융합의 대가」,
// 한국어 위키백과 「거중기」「화성성역의궤」「수원 화성」(1794 착공·1796 완공, 원래 10년 예정, 거중기 설계도가 화성성역의궤에 실림)
(() => {
    const LIVES = 3;
    const POWER = 200;               // 일꾼 둘이 물레를 미는 힘(근)
    const MAXP = 4;                  // 거중기 아래 움직도르래 자리
    const STONES = [                 // 무게(근), 흔들리는 빠르기
        { w: 300, swing: 1.5 },
        { w: 500, swing: 1.7 },
        { w: 700, swing: 1.9 },
        { w: 1100, swing: 2.1 },
        { w: 1500, swing: 2.3 }
    ];
    const LIFT1 = 2.0;               // 움직도르래 1개일 때 끝까지 들어 올리는 시간(초). 2개면 두 배
    const SNAP = 0.9;                // 너무 무거울 때 이만큼 버티면 줄이 끊어진다
    const need = w => Math.ceil(w / (2 * POWER));
    const limit = s => LIFT1 * need(s.w) + 10;    // 돌마다 주어지는 시간
    const GROUND = 0.86, BEAM = 0.13, PICK = 0.24;
    const WALL = [0.42, 0.93], ROWS = 4;
    const SWING = [0.47, 0.88];

    let overlay, canvas, ctx, next, W = 0, H = 0, FH = 0, dpr = 1, raf = null, last = 0;
    let mode = 'idle', idx = 0, lives = LIVES, pul = 0, lift = 0, strain = 0, left = 0, phase = 0, tx = PICK, wait = 0;
    let slots = [], filled = [], drop = null, fxs = [], pops = [], firstTry = 0, exact = 0, tried = false;
    let shake = 0, hurt = 0, flash = 0, freeze = 0, clock = 0, creakT = 0, falling = null, holding = false;
    const $ = sel => overlay.querySelector(sel);
    const sfx = name => { if (window.gameSfx) window.gameSfx(name); };
    const fxOn = () => !window.gameFxOn || window.gameFxOn();
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
    // 줄이 끊어지거나 시간이 다 됐을 때: 붉은 테두리·흔들림·소리 (효과 스위치를 따른다)
    const bad = () => { if (window.miniKit) window.miniKit.bad(overlay.querySelector('.hs-box')); else sfx('crisis'); };
    // 돌이 딱 맞게 앉았을 때 금빛 조각 (소리는 이미 slam이 난다)
    const burst = (x, y) => { const g = window.gameFx; if (g && canvas) { const r = canvas.getBoundingClientRect(); g.burst(r.left + x * W, r.top + (FH - H) + y * H, { n: 8, dist: 44, color: ['#facc15', '#fff7d6'] }); } };
    let ropeWarn = false;     // 줄이 끊어지기 직전

    function build() {
        overlay = document.createElement('div');
        overlay.id = 'hwaseong-overlay';
        overlay.innerHTML = `
            <div class="hs-box">
                <div class="hs-top"><strong>🏯 수원 화성 쌓기</strong><span class="hs-stone"></span><span class="hs-lives" aria-label="남은 기회"></span></div>
                <div class="hs-play">
                    <div class="hs-field"><canvas></canvas></div>
                    <div class="hs-bottom">
                        <div class="hs-rig"><button type="button" class="hs-minus" aria-label="움직도르래 빼기">−</button><span class="hs-count"></span><button type="button" class="hs-plus" aria-label="움직도르래 더하기">+</button></div>
                        <p class="hs-msg" role="status"></p>
                        <button type="button" class="hs-act"></button>
                    </div>
                </div>
                <div class="hs-panel"><div class="hs-panel-pic"></div><h2></h2><p></p><button type="button"></button></div>
            </div>`;
        document.body.appendChild(overlay);
        canvas = $('canvas');
        ctx = canvas.getContext('2d');
        const act = $('.hs-act');
        act.addEventListener('pointerdown', e => { e.preventDefault(); press(); });
        act.addEventListener('pointerup', () => { holding = false; });
        act.addEventListener('pointercancel', () => { holding = false; });
        act.addEventListener('pointerleave', () => { holding = false; });
        act.addEventListener('keydown', e => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); press(); } });
        act.addEventListener('keyup', () => { holding = false; });
        canvas.addEventListener('pointerdown', e => { if (mode === 'swing') { e.preventDefault(); press(); } });
        $('.hs-plus').addEventListener('click', () => setPul(pul + 1));
        $('.hs-minus').addEventListener('click', () => setPul(pul - 1));
    }

    function panel(pic, title, text, label, action) {
        stopLoop();
        mode = 'idle';
        holding = false;
        overlay.classList.add('show-panel');
        $('.hs-panel-pic').innerHTML = pic;
        $('.hs-panel h2').textContent = title;
        $('.hs-panel p').innerHTML = text;
        const b = $('.hs-panel button');
        if (window.miniKit) window.miniKit.clearRetry($('.hs-panel'));
        b.textContent = label;
        b.onclick = action;
    }
    const portrait = '<img src="hs_jeong.webp" alt="정약용">';

    function intro() {
        panel(portrait, '거중기로 성을 쌓아라',
            '1794년, 정조는 수원에 새 성 <b>화성</b>을 쌓기 시작했어요. 정약용은 정조가 내려 준 책 『기기도설』을 참고해 무거운 돌을 드는 <b>거중기</b>를 만들었어요.<br>① <b>움직도르래</b>를 걸어요. 하나마다 돌을 받치는 줄이 <b>2가닥</b>씩 늘어, 한 가닥이 드는 무게가 줄어요.<br>② 「물레 돌리기」를 <b>꾹 누르고</b> 있으면 돌이 올라가요. 한 가닥이 드는 무게가 일꾼 힘(200근)보다 무거우면 <b>줄이 끊어져요!</b><br>③ 흔들리는 돌이 <b>성벽 빈자리</b> 위에 오면 「내려놓기」!<br><small>도르래를 많이 걸수록 힘은 덜 들지만 줄을 더 많이 감아야 해서 느려져요. 시간 안에 쌓아야 해요.</small>',
            '공사 시작', begin);
    }

    function begin() {
        idx = 0; lives = LIVES; firstTry = 0; exact = 0;
        overlay.classList.remove('show-panel');
        resize();
        // 맨 윗줄에 빈자리 5개를 섞어 둔다
        const cols = wallCols();
        const holes = Array.from({ length: cols - 2 }, (_, i) => i + 1);   // 양 끝 칸은 빼고 섞는다
        for (let i = holes.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [holes[i], holes[j]] = [holes[j], holes[i]];
        }
        slots = holes.slice(0, STONES.length);
        filled = [];
        startStone();
        startLoop();
    }

    function startStone() {
        mode = 'rig';
        lift = 0; strain = 0; tx = PICK; tried = false; holding = false; falling = null; drop = null;
        left = limit(STONES[idx]);
        setPul(0);
        say(idx === 0
            ? `돌 <b>${STONES[idx].w}근</b>. 움직도르래를 걸고 「물레 돌리기」를 꾹!`
            : `다음 돌은 <b>${STONES[idx].w}근</b>이에요. 도르래가 알맞은지 따져 보세요.`);
        status();
    }

    function setPul(n) {
        if (mode !== 'rig' && mode !== 'lift') return;
        if (lift > 0.02) { say('돌이 매달려 있을 때는 도르래를 바꿀 수 없어요.'); return; }
        pul = Math.max(0, Math.min(MAXP, n));
        overlay.dataset.pulleys = pul;
        $('.hs-count').innerHTML = `움직도르래 <b>${pul}</b><small>줄 ${pul * 2}가닥</small>`;
        if (pul && perRope() > POWER) say(`줄 ${pul * 2}가닥이면 한 가닥에 <b>${Math.round(perRope())}근</b>. 일꾼 힘(${POWER}근)보다 무거워서 <b>줄이 끊어져요!</b> 도르래를 더 걸어요.`);
        $('.hs-minus').disabled = pul <= 0;
        $('.hs-plus').disabled = pul >= MAXP;
        sfx('select');
    }
    const perRope = () => pul ? STONES[idx].w / (2 * pul) : Infinity;

    function press() {
        if (freeze > 0) return;
        if (mode === 'rig' || mode === 'lift') {
            if (!pul) { say('먼저 <b>+</b>를 눌러 움직도르래를 걸어요.'); sfx('fail'); return; }
            if (!tried) { tried = true; if (pul === need(STONES[idx].w)) firstTry++; }
            holding = true;
            mode = 'lift';
        } else if (mode === 'swing') place();
    }

    // 줄이 끊어지면 돌이 떨어져 깨지고 기회가 하나 준다
    function snap() {
        lives--;
        holding = false;
        bad();
        sfx('impact');
        hurt = 1;
        if (fxOn()) { shake = 12; freeze = 0.08; }
        pop('툭! 줄이 끊어졌다!', 0.3, 0.3, '#fca5a5', 1.3);
        falling = { x: PICK, y: stoneY(), v: 0 };
        lift = 0; strain = 0;
        status();
        const w = STONES[idx].w;
        say(`줄 ${pul * 2}가닥이 ${w}근을 나눠 들면 한 가닥에 <b>${Math.round(perRope())}근</b>. 일꾼 힘(200근)보다 무거워요! 도르래를 더 걸어요.`);
        mode = 'rig';
        if (lives <= 0) fail('돌이 깨지고 사람이 다쳤어요', '도르래를 모자라게 걸어 줄이 자꾸 끊어졌어요. 무거운 돌이 떨어져 공사를 이어 갈 수 없게 되었어요.');
    }

    function timeUp() {
        lives--;
        holding = false;
        bad();
        hurt = 0.8;
        pop('해가 졌다! 공사 지연', 0.5, 0.3, '#fca5a5', 1.3);
        status();
        if (lives <= 0) return fail('공사 기한을 넘겼어요', '돌 하나를 올리는 데 너무 오래 걸려서 공사가 자꾸 늦어졌어요. 쓸데없이 많은 도르래는 시간을 잡아먹어요.');
        falling = null;
        lift = 0; strain = 0; tx = PICK; tried = true;
        left = limit(STONES[idx]);
        mode = 'rig';
        say('시간이 모자랐어요! <b>같은 돌을 다시</b> 올려요. 도르래가 너무 많으면 느려요.');
    }

    function place() {
        const x = slotX(slots[idx]), d = Math.abs(tx - x), bw = blockW() / W;
        if (d > bw * 0.5) {                      // 빗나가면 성벽에 부딪히고 다시 흔든다
            sfx('impact');
            hurt = 0.4;
            if (fxOn()) shake = 6;
            pop('쿵! 빗나갔다', tx, 0.3, '#fecaca');
            fxs.push({ a: DUST, t: 0, x: tx, y: wallTopY() / H, k: 0.7 });
            say('빈자리 위가 아니에요! 다시 흔들릴 때 <b>빈자리 위</b>에서 놓아요.');
            mode = 'bump';
            wait = 0.7;
            return;
        }
        const good = d < bw * 0.2;
        if (good) exact++;
        mode = 'drop';
        drop = { x, from: stoneY(), t: 0, good };
        tx = x;
    }

    function landed() {
        filled.push(slots[idx]);
        sfx('slam');
        const x = slotX(slots[idx]);
        fxs.push({ a: DUST, t: 0, x, y: wallTopY() / H + blockH() / H, k: 1 });
        if (drop.good) fxs.push({ a: CRIT, t: 0, x, y: wallTopY() / H + blockH() / H * 0.5, k: 0.4 });
        if (fxOn()) { shake = 10; freeze = 0.07; flash = drop.good ? 0.35 : 0; }
        if (drop.good) burst(x, wallTopY() / H + blockH() / H * 0.5);
        pop(drop.good ? '딱 맞았다!' : '쌓았다!', x, 0.3, '#fde047', drop.good ? 1.4 : 1);
        say(`성돌 ${idx + 1}개를 쌓았어요!`);
        mode = 'back';
        wait = 0.9;
    }

    // ── 진행 ──
    function update(dt) {
        clock += dt;
        if (freeze > 0) { freeze -= dt; return; }
        shake = Math.max(0, shake - dt * 30);
        hurt = Math.max(0, hurt - dt * 1.5);
        flash = Math.max(0, flash - dt * 2);
        fxs.forEach(f => { f.t += dt; });
        fxs = fxs.filter(f => f.t < f.a.n / f.a.fps);
        pops.forEach(p => { p.t += dt; });
        pops = pops.filter(p => p.t < 1.4);
        if (falling) { falling.v += 3 * dt; falling.y += falling.v * dt; if (falling.y >= GROUND) { falling = null; fxs.push({ a: DUST, t: 0, x: PICK, y: GROUND, k: 1.1 }); } }

        if (['rig', 'lift', 'swing', 'bump'].includes(mode)) {
            left -= dt;
            if (left <= 0) return timeUp();
        }
        if (mode === 'lift') {
            if (holding) {
                if (perRope() > POWER) {               // 너무 무겁다: 버티다가 끊어진다
                    strain += dt / SNAP;
                    if (Math.random() < dt * 8) pop('끄응…', 0.14, 0.62, '#fde68a', 0.8);
                    if (strain >= 1) return snap();
                } else {
                    lift = Math.min(1, lift + dt / (LIFT1 * pul));
                    creakT -= dt;
                    if (creakT <= 0) { sfx('creak'); creakT = 0.45; }
                    if (lift >= 1) { mode = 'swing'; phase = 0; holding = false; say('돌이 흔들려요. <b>빈자리 위</b>에 오면 「내려놓기」!'); }
                }
            } else strain = Math.max(0, strain - dt * 2);
        } else if (mode === 'swing' || mode === 'bump') {
            phase += dt;
            const s = STONES[idx].swing;
            // 처음엔 흔들기 시작점까지 옮기고, 그다음 좌우로 흔들린다
            const c = (SWING[0] + SWING[1]) / 2, a = (SWING[1] - SWING[0]) / 2;
            if (mode === 'swing') tx = phase < 0.6 ? PICK + (SWING[0] - PICK) * phase / 0.6 : c - a * Math.cos((phase - 0.6) * s);
            if (mode === 'bump') { wait -= dt; if (wait <= 0) mode = 'swing'; }
        } else if (mode === 'drop') {
            drop.t += dt;
            if (drop.t >= 0.35) landed();
        } else if (mode === 'back') {
            wait -= dt;
            tx += (PICK - tx) * Math.min(1, dt * 5);
            lift = Math.max(0, lift - dt * 1.5);
            if (wait <= 0) {
                idx++;
                if (idx >= STONES.length) return result();
                startStone();
            }
        }
        overlay.dataset.mode = mode;
        overlay.dataset.over = slots.length ? Math.abs(tx - slotX(slots[idx] ?? 0)) < blockW() / W * 0.2 ? '1' : '0' : '0';
        status();
    }

    // ── 자리 계산 ──
    // 성벽이 늘 8칸 이상이 되게 돌 크기를 화면 폭에도 맞춘다
    const blockH = () => Math.min(H * 0.075, (WALL[1] - WALL[0]) * W / 8 * 44 / 56);
    const blockW = () => blockH() * 56 / 44;
    const wallCols = () => Math.max(8, Math.floor((WALL[1] - WALL[0]) * W / blockW()));
    const wallLeft = () => (WALL[0] + WALL[1]) / 2 * W - wallCols() * blockW() / 2;
    const slotX = c => (wallLeft() + (c + 0.5) * blockW()) / W;
    const wallTopY = () => GROUND * H - (ROWS + 1) * blockH();
    // 매달린 돌 아래쪽 높이(px): 땅에서 성벽 위까지
    const stoneY = () => {
        const top = wallTopY() - blockH() * 0.6;
        return (GROUND * H - (GROUND * H - top) * lift) / H;
    };

    // ── 그리기 ──
    const load = src => { const i = new Image(); i.src = src; return i; };
    const ART = { site: load('hs_site.webp'), frame: load('hs_frame.webp'), winch: load('hs_winch.webp'), pulley: load('hs_pulley.webp'), stone: load('hs_stone.webp') };
    const DUST = { img: load('fx_dust.webp'), w: 128, h: 88, px: 64, py: 72, cols: 5, n: 28, fps: 30 };
    const CRIT = { img: load('fx_crit.webp'), w: 216, h: 136, px: 108, py: 68, cols: 6, n: 22, fps: 30 };
    const ok = img => img.complete && img.naturalWidth;
    function img(i, x, y, w, h, flip) {
        if (!ok(i)) return;
        ctx.save();
        ctx.imageSmoothingEnabled = false;
        ctx.translate(x, y);
        if (flip) ctx.scale(-1, 1);
        ctx.drawImage(i, -w / 2, -h, w, h);
        ctx.restore();
    }
    function anim(a, t, x, y, k) {
        const f = Math.floor(t * a.fps);
        if (f >= a.n || !ok(a.img)) return;
        ctx.imageSmoothingEnabled = false;
        ctx.globalAlpha = Math.min(1, (a.n - f) / 5);
        ctx.drawImage(a.img, (f % a.cols) * a.w, Math.floor(f / a.cols) * a.h, a.w, a.h, x - a.px * k, y - a.py * k, a.w * k, a.h * k);
        ctx.globalAlpha = 1;
    }
    function pop(text, x, y, color, size = 1) { pops.push({ text, x, y, color, size, t: 0 }); }
    function label(text, x, y, color, k = 1) {
        ctx.font = `900 ${Math.round(Math.max(14, H * 0.036) * k)}px sans-serif`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
        ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(28, 25, 23, 0.85)';
        ctx.strokeText(text, x, y);
        ctx.fillStyle = color; ctx.fillText(text, x, y);
    }
    function wood(x, y, w, h) {
        ctx.fillStyle = '#7c4a21'; ctx.fillRect(x, y, w, h);
        ctx.fillStyle = '#a0662f'; ctx.fillRect(x, y, w, Math.max(2, h * 0.3));
        ctx.strokeStyle = '#3b2412'; ctx.lineWidth = 2; ctx.strokeRect(x, y, w, h);
    }
    function rope(x1, y1, x2, y2) {
        // 끊어지기 직전에는 줄이 붉게 깜빡인다 (효과 스위치와 무관. 움직임 줄이기에서는 깜빡임 없이 붉게 고정)
        const hot = ropeWarn && (calm.matches || Math.floor(clock * 8) % 2 === 0);
        ctx.strokeStyle = hot ? '#b91c1c' : '#3f2a14'; ctx.lineWidth = hot ? 5 : 3;
        ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
        ctx.strokeStyle = hot ? '#fecaca' : '#c9a26b'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    }

    function drawWall() {
        const bw = blockW(), bh = blockH(), x0 = wallLeft(), cols = wallCols();
        for (let r = 0; r <= ROWS; r++) {
            const y = GROUND * H - (r + 1) * bh;
            for (let c = 0; c < cols; c++) {
                if (r === ROWS) {
                    const k = slots.indexOf(c);
                    if (k >= 0 && !filled.includes(c)) {
                        if (k === idx) {                  // 이번에 채울 빈자리
                            ctx.fillStyle = `rgba(253, 224, 71, ${0.35 + 0.25 * Math.sin(clock * 6)})`;
                            ctx.fillRect(x0 + c * bw, y, bw, bh);
                            ctx.strokeStyle = '#fde047'; ctx.lineWidth = 3; ctx.setLineDash([6, 5]);
                            ctx.strokeRect(x0 + c * bw + 2, y + 2, bw - 4, bh - 4); ctx.setLineDash([]);
                        }
                        continue;
                    }
                }
                const off = r % 2 ? bw * 0.5 : 0;
                if (r < ROWS && r % 2 && c === cols - 1) continue;
                if (ok(ART.stone)) { ctx.imageSmoothingEnabled = false; ctx.drawImage(ART.stone, x0 + c * bw + (r === ROWS ? 0 : off), y, bw, bh); }
            }
        }
        if (mode !== 'idle' && slots[idx] !== undefined && !filled.includes(slots[idx])) label('빈자리', slotX(slots[idx]) * W, wallTopY() - 4, '#fde047', 0.9);
    }

    function drawCrane() {
        ropeWarn = mode === 'lift' && holding && pul > 0 && perRope() > POWER && strain > 0.4;
        const top = BEAM * H, legH = GROUND * H - top;
        const fw = legH * 109 / 149;
        img(ART.frame, 0.2 * W, GROUND * H, fw, legH, false);
        img(ART.frame, 0.95 * W, GROUND * H, fw, legH, true);
        wood(0.15 * W, top - H * 0.02, 0.85 * W, H * 0.035);              // 긴 들보
        // 물레와 감기는 줄
        const ww = H * 0.26, wx = 0.08 * W;
        const shakeW = mode === 'lift' && holding ? Math.sin(clock * 40) * (strain > 0 ? 3 : 1) : 0;
        img(ART.winch, wx + shakeW, GROUND * H, ww * 92 / 75, ww, true);
        // 도르래 덩이
        const px = tx * W, ps = H * 0.055;
        const upY = top + H * 0.04;
        const sy = (falling ? falling.y : drop ? drop.from + (wallTopY() / H + blockH() / H - drop.from) * Math.min(1, drop.t / 0.35) : stoneY()) * H;
        const lowY = drop || falling ? stoneY() * H - blockH() - H * 0.06 : sy - blockH() - H * 0.06;
        const n = Math.max(1, pul);
        // 위 고정도르래 4개, 아래 움직도르래 pul개
        const gap = ps * 1.05;
        rope(wx + ww * 0.35, GROUND * H - ww * 0.55, 0.2 * W, top);
        rope(0.2 * W, top, px - gap * 2, upY);
        for (let i = 0; i < 4; i++) {
            const x = px + (i - 1.5) * gap;
            if (i < pul) {
                const lx = px + (i - (pul - 1) / 2) * gap;
                rope(x - ps * 0.35, upY, lx - ps * 0.35, lowY);
                rope(x + ps * 0.35, upY, lx + ps * 0.35, lowY);
            }
        }
        wood(px - gap * 2.3, upY - ps * 0.9, gap * 4.6, ps * 0.45);
        for (let i = 0; i < 4; i++) img(ART.pulley, px + (i - 1.5) * gap, upY + ps * 0.5, ps, ps);
        if (pul) {
            wood(px - gap * (n / 2 + 0.3), lowY + ps * 0.3, gap * (n + 0.6), ps * 0.4);
            for (let i = 0; i < pul; i++) img(ART.pulley, px + (i - (pul - 1) / 2) * gap, lowY + ps * 0.5, ps, ps);
            if (!falling && mode !== 'back') { rope(px - blockW() * 0.3, lowY + ps * 0.7, px - blockW() * 0.3, sy - blockH()); rope(px + blockW() * 0.3, lowY + ps * 0.7, px + blockW() * 0.3, sy - blockH()); }
        }
        // 매달린 돌
        const sx = falling ? PICK * W : px;
        if (mode !== 'back' || falling) img(ART.stone, sx, sy, blockW(), blockH());
        if (mode === 'lift' || mode === 'rig') {
            label(`${STONES[idx].w}근`, sx, sy - blockH() - 4, '#fff', 0.9);
            if (strain > 0) {                       // 줄이 버티는 정도
                ctx.fillStyle = 'rgba(28, 25, 23, 0.8)'; ctx.fillRect(sx - 40, sy + 6, 80, 12);
                ctx.fillStyle = '#ef4444'; ctx.fillRect(sx - 38, sy + 8, 76 * Math.min(1, strain), 8);
            }
        }
    }

    function drawHud() {
        // 시간: 해가 지는 막대
        const s = STONES[idx];
        if (!s) return;
        const f = Math.max(0, left / limit(s)), w = Math.min(W * 0.4, 360), x = W - w - 16, y = 14;
        ctx.fillStyle = 'rgba(28, 25, 23, 0.75)'; ctx.fillRect(x - 10, y - 6, w + 20, 40);
        ctx.fillStyle = '#57534e'; ctx.fillRect(x, y + 16, w, 10);
        ctx.fillStyle = f < 0.3 ? '#ef4444' : '#f59e0b'; ctx.fillRect(x, y + 16, w * f, 10);
        ctx.font = `800 ${Math.round(Math.max(12, H * 0.028))}px sans-serif`;
        ctx.textAlign = 'left'; ctx.textBaseline = 'top'; ctx.fillStyle = '#fde68a';
        ctx.fillText(`☀️ 남은 시간 ${Math.ceil(left)}초`, x, y - 2);
        // 무게와 힘
        const bx = 16, by = 14, bw2 = Math.min(W * 0.42, 380);
        ctx.fillStyle = 'rgba(28, 25, 23, 0.75)'; ctx.fillRect(bx - 6, by - 6, bw2, 40);
        ctx.fillStyle = '#fff';
        ctx.fillText(`돌 ${s.w}근 · 일꾼 힘 ${POWER}근 · 줄 ${pul * 2}가닥`, bx, by + 6);
        // 줄 한 가닥이 드는 무게: 초록(여유) → 노랑(아슬아슬) → 빨강(끊어져요). 흰 선이 일꾼 힘.
        const r = pul ? perRope() / POWER : 0, ty = by + 40, tw = bw2 - 12;
        const hot = ropeWarn && (calm.matches || Math.floor(clock * 8) % 2 === 0);
        ctx.fillStyle = hot ? 'rgba(127, 29, 29, 0.92)' : 'rgba(28, 25, 23, 0.75)'; ctx.fillRect(bx - 6, ty, bw2, 38);
        ctx.fillStyle = '#fff';
        ctx.fillText(!pul ? '줄의 힘: 움직도르래를 걸어요' : r > 1 ? `⚠ 줄 한 가닥 ${Math.round(perRope())}근: ${ropeWarn ? '끊어져요!' : '너무 무거워요'}` : `줄 한 가닥 ${Math.round(perRope())}근: ${r > 0.75 ? '아슬아슬' : '여유 있어요'}`, bx, ty + 4);
        ctx.fillStyle = '#57534e'; ctx.fillRect(bx, ty + 26, tw, 8);
        if (pul) { ctx.fillStyle = r > 1 ? '#ef4444' : r > 0.75 ? '#f59e0b' : '#22c55e'; ctx.fillRect(bx, ty + 26, tw * Math.min(1, r / 1.5), 8); }
        ctx.fillStyle = '#fff'; ctx.fillRect(bx + tw / 1.5 - 1, ty + 22, 3, 16);
    }

    function draw() {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, W, FH);
        ctx.save();
        if (shake > 0) ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
        if (ok(ART.site)) {                         // 배경은 화면을 채우고 아래를 맞춘다
            ctx.imageSmoothingEnabled = false;
            const k = Math.max(W / 320, FH / 180), bw = 320 * k, bh = 180 * k;
            ctx.drawImage(ART.site, (W - bw) / 2, FH - bh, bw, bh);
        }
        ctx.translate(0, FH - H);
        drawWall();
        drawCrane();
        fxs.forEach(f => anim(f.a, f.t, f.x * W, f.y * H, f.k * blockH() / 40));
        pops.forEach(p => {
            ctx.globalAlpha = Math.min(1, (1.4 - p.t) * 2);
            label(p.text, p.x * W, p.y * H - p.t * 30, p.color, p.size * (p.t < 0.12 ? 1.5 - p.t * 4 : 1));
            ctx.globalAlpha = 1;
        });
        ctx.restore();
        drawHud();
        if (flash > 0) { ctx.fillStyle = `rgba(255, 255, 255, ${Math.min(0.5, flash)})`; ctx.fillRect(0, 0, W, FH); }
        if (hurt > 0) { ctx.fillStyle = `rgba(220, 38, 38, ${Math.min(0.35, hurt * 0.5)})`; ctx.fillRect(0, 0, W, FH); }
    }

    function say(html) { $('.hs-msg').innerHTML = html; }
    function status() {
        $('.hs-stone').textContent = `성돌 ${Math.min(idx + 1, STONES.length)} / ${STONES.length}`;
        $('.hs-lives').textContent = '❤️'.repeat(Math.max(0, lives)) + '🤍'.repeat(LIVES - Math.max(0, lives));
        const swing = mode === 'swing' || mode === 'bump' || mode === 'drop';
        overlay.classList.toggle('swinging', swing);
        $('.hs-act').innerHTML = swing ? '⬇️ 내려놓기' : '🔄 물레 돌리기<small>꾹 누르기</small>';
    }

    function resize() {
        const box = $('.hs-field').getBoundingClientRect();
        dpr = Math.min(window.devicePixelRatio || 1, 2);
        W = box.width; FH = box.height;
        H = Math.min(FH, W * 0.62);              // 세로 화면에서는 장면을 가로 비율로 아래쪽에 그린다
        canvas.width = Math.round(W * dpr);
        canvas.height = Math.round(FH * dpr);
    }
    function loop(time) {
        if (!overlay.classList.contains('on')) { raf = null; return; }
        const dt = last ? Math.min((time - last) / 1000, 0.05) : 0;
        last = time;
        if (mode !== 'idle') { update(dt); draw(); }
        raf = requestAnimationFrame(loop);
    }
    function startLoop() { last = 0; if (!raf) raf = requestAnimationFrame(loop); }
    function stopLoop() { if (raf) cancelAnimationFrame(raf); raf = null; }
    window.addEventListener('resize', () => { if (overlay && overlay.classList.contains('on') && mode !== 'idle') resize(); });

    // 실패하면 다시 하지 않고 실제 결말로 간다
    function fail(title, text) {
        mode = 'ending';
        holding = false;
        sfx('fail');
        setTimeout(() => {
            panel('💢', title, `${text}<br><b>화성 공사가 멈추었어요.</b>`, '결말 보기 ▶', () => { close(); renderScene('end_hwaseong_fail'); });
            // 이 게임만 다시 해 보기: 설명 화면부터 다시
            if (window.miniKit) window.miniKit.retry($('.hs-panel button'), () => { close(); window.startMinigame('hwaseong_game', next); });
        }, 900);
    }

    function result() {
        sfx('win');
        const stars = Math.max(1, Math.min(3, lives));   // 기회 ❤ 3개 그대로 ★★★, 2개 ★★, 1개 ★
        if (window.miniKit) window.miniKit.save('hwaseong_game', stars);
        const starHtml = window.miniKit ? window.miniKit.starsHtml(stars, '기회 ❤ 3개 그대로면 ★★★, 2개면 ★★') + '<br>' : '';
        panel('🏯', '화성 성벽을 쌓았다',
            `${starHtml}처음부터 알맞게 건 도르래 <b>${firstTry}</b> / ${STONES.length} · 딱 맞게 놓은 돌 <b>${exact}</b> / ${STONES.length}<br>거중기는 위에 <b>고정도르래</b>, 아래에 <b>움직도르래</b>를 여러 개 달아 줄로 이었어요. 돌을 받치는 줄이 많을수록 적은 힘으로 무거운 돌을 들 수 있어요.<br>정약용이 만든 거중기의 설계도는 공사 기록인 『화성성역의궤』에 실려 있어요. 화성은 원래 <b>10년쯤</b> 걸릴 것으로 계획했지만, <b>1794년</b>에 쌓기 시작해 <b>1796년</b>에 완성되었어요. 3년이 채 안 걸렸지요.`,
            '진행하기 ▶', finish);
    }

    function close() {
        mode = 'idle';
        stopLoop();
        if (overlay) overlay.classList.remove('on', 'show-panel', 'swinging');
        lockBodyScroll(false, 'hwaseong');
    }
    function finish() {
        close();
        renderScene(next);
    }

    const original = window.startMinigame;
    window.startMinigame = function (type, nextScene) {
        if (type !== 'hwaseong_game') return original(type, nextScene);
        if (!overlay) build();
        next = nextScene;
        overlay.classList.add('on');
        lockBodyScroll(true, 'hwaseong');
        intro();
    };
})();
