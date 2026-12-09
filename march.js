// 3·1 운동 미니게임: 순사의 눈을 피해 독립 선언서를 옮기고, 3월 1일 오후 2시까지 탑골 공원에 닿는다.
// 내용 근거: 한국민족문화대백과사전 「보성사」「3·1독립선언서」「3·1운동」
//  - 2월 27일 밤 천도교 인쇄소 보성사에서 선언서를 몰래 인쇄, 이종일이 경운동 자기 집으로 옮김
//  - 28일 각지로 보냄 / 3월 1일 오후 2시 탑골 공원에서 한 청년이 선언서 낭독, 민족 대표는 태화관
//  - 무단 통치: 헌병·경찰을 곳곳에 배치
// 게임 속 주인공(학생)은 상상으로 만든 인물이다.
(() => {
    const LIVES = 3;
    const COLS = 13, ROWS = 7;
    const TICK = 0.1;                  // 한 틱(초). 모든 움직임은 틱 단위로 정해져 있어 풀이 봇과 똑같이 돈다
    const PSTEP = 3;                   // 학생이 한 칸 가는 틱
    const CSTEP = 7;                   // 순사가 한 칸 가는 틱
    const SIGHT = 3;                   // 순사가 보는 거리(칸)
    const DIRS = { n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0] };
    const BASE = [
        '.............',
        '.##.##.##.##.',
        '.##.##.##.##.',
        '.............',
        '.##.##.##.##.',
        '.##.##.##.##.',
        '.............'
    ];
    // 순사 순찰: 지나갈 점들(왕복), wait는 끝에서 둘러보는 틱
    const STAGES = [
        {
            date: '1919년 2월 27일 밤', title: '선언서를 옮겨라',
            goalText: '보성사에서 찍은 선언서를 <b>경운동의 집</b>까지 옮겨요.',
            map: BASE, start: [0, 0], goal: [12, 6], receivers: [], time: 25,
            startImg: 'press', goalImg: 'house',
            police: [
                { route: [[1, 3], [12, 3]], wait: 16, off: 0 },
                { route: [[6, 0], [6, 6]], wait: 16, off: 20 }
            ]
        },
        {
            date: '1919년 2월 28일', title: '각지로 보내라',
            goalText: '선언서를 <b>각지로 가져갈 사람 셋</b>에게 건네요.',
            map: BASE, start: [6, 3], goal: null, receivers: [[0, 0], [12, 0], [0, 6]], time: 55,
            startImg: 'house', goalImg: null,
            police: [
                { route: [[3, 0], [9, 0]], wait: 20, off: 0 },
                { route: [[3, 0], [3, 6]], wait: 16, off: 15 },
                { route: [[0, 6], [9, 6]], wait: 16, off: 30 }
            ]
        },
        {
            date: '1919년 3월 1일', title: '오후 2시, 탑골 공원으로',
            goalText: '<b>오후 2시</b> 전에 <b>탑골 공원</b>에 닿아요.',
            map: BASE, start: [0, 6], goal: [12, 0], receivers: [], time: 30,
            startImg: null, goalImg: 'park',
            police: [
                { route: [[1, 3], [12, 3]], wait: 12, off: 0 },
                { route: [[9, 0], [9, 6]], wait: 12, off: 12 },
                { route: [[6, 0], [11, 0]], wait: 16, off: 25 }
            ]
        }
    ];

    let overlay, canvas, ctx, next, W = 0, FH = 0, dpr = 1, raf = null, last = 0, acc = 0;
    let mode = 'idle', lives = LIVES, si = 0, stage = null, grid = null, cops = [], tick = 0, left = 0;
    let me = null, path = [], target = null, delivered = [], caughtBy = -1, freeze = 0, pops = [], shake = 0, flash = 0, auto = null;
    let cell = 40, ox = 0, oy = 0, caughtTotal = 0, port = false;   // port: 세로 화면이면 지도를 돌려 그린다
    const sx = (x, y) => ox + (port ? y : x) * cell, sy = (x, y) => oy + (port ? x : y) * cell;
    const sd = d => port ? { e: 's', w: 'n', s: 'e', n: 'w' }[d] : d;
    const gw = () => cell * (port ? ROWS : COLS), gh = () => cell * (port ? COLS : ROWS);
    const $ = sel => overlay.querySelector(sel);
    const sfx = name => { if (window.gameSfx) window.gameSfx(name); };
    const fxOn = () => !window.gameFxOn || window.gameFxOn();
    const IMG = {};
    ['pol_s', 'pol_n', 'pol_e', 'stu_s', 'stu_e', 'man', 'roof', 'road', 'park', 'press', 'house', 'face']
        .forEach(n => { IMG[n] = new Image(); IMG[n].src = `sm_${n}.webp`; });
    const ready = im => im && im.complete && im.naturalWidth;

    // ---------- 순사 움직임(틱마다 정해진 자리) ----------
    function buildCop(c) {
        const pts = [...c.route, ...c.route.slice(1, -1).reverse()];   // 왕복
        const seq = [];                                                  // 틱마다 {x,y,d,px,py,f}
        let [x, y] = pts[0];
        const look = (d) => { for (let i = 0; i < c.wait; i++) seq.push({ x, y, d: d(i), px: x, py: y, f: 1 }); };
        for (let k = 0; k < pts.length; k++) {
            const [tx, ty] = pts[(k + 1) % pts.length];
            const d = tx > x ? 'e' : tx < x ? 'w' : ty > y ? 's' : 'n';
            // 끝에서 잠시 둘러보기: 옆을 한 번 보고 다시 앞으로
            const side = (d === 'e' || d === 'w') ? ['n', 's'] : ['e', 'w'];
            look(i => i < c.wait / 2 ? side[0] : side[1]);
            while (x !== tx || y !== ty) {
                const [dx, dy] = DIRS[d], px = x, py = y;
                x += dx; y += dy;
                for (let i = 0; i < CSTEP; i++) seq.push({ x, y, d, px, py, f: (i + 1) / CSTEP });
            }
        }
        return { seq, off: c.off };
    }
    const copAt = (c, t) => c.seq[(t + c.off) % c.seq.length];
    const free = (g, x, y) => x >= 0 && y >= 0 && x < COLS && y < ROWS && g[y][x] !== '#';
    function sightOf(g, s) {
        const out = [];
        const [dx, dy] = DIRS[s.d];
        for (let k = 1; k <= SIGHT; k++) {
            const x = s.x + dx * k, y = s.y + dy * k;
            if (!free(g, x, y)) break;
            out.push([x, y]);
            if (k >= 2) for (const sg of [-1, 1]) {
                const sx = x + dy * sg, sy = y + dx * sg;          // 옆 칸
                if (free(g, sx, sy) && free(g, s.x + dx * (k - 1) + dy * sg, s.y + dy * (k - 1) + dx * sg)) out.push([sx, sy]);
            }
        }
        return out;
    }
    function seen(g, cs, t, x, y, px, py) {
        for (let i = 0; i < cs.length; i++) {
            const s = copAt(cs[i], t);
            if (s.x === x && s.y === y) return i;
            if (px !== undefined && s.x === px && s.y === py) {    // 서로 자리를 바꿔 지나치기
                const p = copAt(cs[i], t - 1);
                if (p.x === x && p.y === y) return i;
            }
            if (sightOf(g, s).some(([a, b]) => a === x && b === y)) return i;
        }
        return -1;
    }

    // ---------- 풀이 봇(시간까지 넣은 너비 우선 탐색) ----------
    // 게임과 똑같은 규칙: 한 칸 움직이면 다음 틱에 새 칸에 있고, PSTEP 틱 뒤에야 다시 움직일 수 있다
    function solve(st, g, cs, t0, x0, y0, done0, limit) {
        const R = st.receivers, full = (1 << R.length) - 1;
        const key = (x, y, m, t) => ((t * 8 + m) * ROWS + y) * COLS + x;
        const seenSet = new Set(), prev = new Map();
        const q = [[x0, y0, done0, t0]];
        seenSet.add(key(x0, y0, done0, t0));
        const goalOk = (x, y, m) => m === full && (!st.goal || (x === st.goal[0] && y === st.goal[1]));
        for (let h = 0; h < q.length; h++) {
            const [x, y, m, t] = q[h];
            if (goalOk(x, y, m)) {
                const plan = []; let k = key(x, y, m, t);
                while (prev.has(k)) { const p = prev.get(k); if (p.a) plan.unshift({ t: p.t, d: p.a }); k = p.k; }
                return { t: t - t0, plan };
            }
            if (t - t0 >= limit) continue;
            // 기다리기
            if (seen(g, cs, t + 1, x, y) < 0) {
                const k2 = key(x, y, m, t + 1);
                if (!seenSet.has(k2)) { seenSet.add(k2); prev.set(k2, { k: key(x, y, m, t), t, a: null }); q.push([x, y, m, t + 1]); }
            }
            for (const d in DIRS) {
                const nx = x + DIRS[d][0], ny = y + DIRS[d][1];
                if (!free(g, nx, ny)) continue;
                let ok = seen(g, cs, t + 1, nx, ny, x, y) < 0;
                for (let i = 2; ok && i <= PSTEP; i++) ok = seen(g, cs, t + i, nx, ny) < 0;
                if (!ok) continue;
                let nm = m;
                R.forEach(([rx, ry], i) => { if (rx === nx && ry === ny) nm |= 1 << i; });
                const k2 = key(nx, ny, nm, t + PSTEP);
                if (!seenSet.has(k2)) { seenSet.add(k2); prev.set(k2, { k: key(x, y, m, t), t, a: d }); q.push([nx, ny, nm, t + PSTEP]); }
            }
        }
        return null;
    }

    // ---------- 화면 ----------
    function build() {
        overlay = document.createElement('div');
        overlay.id = 'march-overlay';
        overlay.innerHTML = `
            <div class="sm-box">
                <div class="sm-top"><strong>📜 3·1 운동</strong><span class="sm-step"></span><span class="sm-time"></span><span class="sm-lives" aria-label="남은 기회"></span></div>
                <div class="sm-play">
                    <div class="sm-field"><canvas></canvas></div>
                    <div class="sm-bottom">
                        <img class="sm-face" src="sm_face.webp" alt="">
                        <p class="sm-msg" role="status"></p>
                        <button type="button" class="sm-stop">✋ 멈춤</button>
                    </div>
                </div>
                <div class="sm-panel"><div class="sm-panel-pic"></div><h2></h2><p></p><button type="button"></button></div>
            </div>`;
        document.body.appendChild(overlay);
        canvas = $('canvas');
        ctx = canvas.getContext('2d');
        canvas.addEventListener('pointerdown', tap);
        $('.sm-stop').addEventListener('click', () => { path = []; target = null; });
        window.addEventListener('keydown', key);
    }
    function panel(pic, title, text, label, action) {
        stopLoop();
        mode = 'idle';
        overlay.classList.add('show-panel');
        if (window.miniKit) window.miniKit.clearRetry($('.sm-panel'));
        $('.sm-panel-pic').innerHTML = pic;
        $('.sm-panel h2').innerHTML = title;
        $('.sm-panel p').innerHTML = text;
        const b = $('.sm-panel button');
        b.textContent = label;
        b.onclick = action;
    }
    const face = '<img src="sm_face.webp" alt="학생(상상해 그린 모습)">';
    const police = '<img src="sm_pol_s.webp" alt="순사">';

    function intro() {
        panel(face, '선언서를 전하라',
            '1919년, 일제는 <b>헌병과 경찰</b>을 곳곳에 두고 우리 민족을 억눌렀어요(<b>무단 통치</b>). 민족 대표들은 들키지 않게 <b>독립 선언</b>을 준비했어요. 2월 27일 밤, 천도교 인쇄소 <b>보성사</b>에서 독립 선언서를 몰래 찍었지요.<br>' +
            '🖐️ 가고 싶은 길을 <b>누르면</b> 학생이 그곳까지 걸어가요. <b>✋ 멈춤</b>으로 멈춰 기다릴 수 있어요.<br>' +
            '👮 순사 앞의 <b style="color:#b91c1c">붉은 칸</b>은 순사가 보는 곳이에요. 들어가면 붙잡혀 <b>❤ 하나</b>를 잃고 처음 자리로 돌아가요.<br>' +
            '⏳ 시간이 다 되거나 ❤를 모두 잃으면 실패예요!<br><small>주인공 학생은 상상으로 만든 인물이에요. 지도도 실제 서울 거리가 아니라 게임용으로 꾸몄어요.</small>',
            '시작하기', () => { lives = LIVES; caughtTotal = 0; si = 0; stageIntro(); });
    }
    function stageIntro() {
        const st = STAGES[si];
        panel(si === 2 ? '<img src="sm_park.webp" alt="탑골 공원">' : face, `${si + 1}단계 · ${st.title}<br><small>${st.date}</small>`,
            st.goalText + (si === 1 ? '<br><small>선언서는 28일부터 전국 각지로 전해졌어요.</small>' : si === 2 ? '<br><small>오후 2시, 탑골 공원에서 독립 선언서를 읽기로 했어요. 늦으면 안 돼요!</small>' : '<br><small>인쇄한 선언서는 경운동에 있는 집으로 옮겨 숨겨 두었어요.</small>') +
            `<br>⏳ ${st.time}초 · 순사 ${st.police.length}명`,
            '출발', () => begin(si));
    }
    function begin(i) {
        si = i; stage = STAGES[i];
        grid = stage.map.map(r => r.split(''));
        cops = stage.police.map(buildCop);
        tick = 0; acc = 0; left = stage.time;
        me = { x: stage.start[0], y: stage.start[1], px: stage.start[0], py: stage.start[1], f: 1, d: 's', cd: 0 };
        path = []; target = null; delivered = stage.receivers.map(() => false); caughtBy = -1; freeze = 0; pops = []; auto = null;
        overlay.classList.remove('show-panel');
        mode = 'play';
        resize();
        say(stage.goalText);
        status();
        startLoop();
    }

    // ---------- 조작 ----------
    function tap(e) {
        if (mode !== 'play' || freeze > 0) return;     // 붙잡힌 동안은 누른 것을 무시
        e.preventDefault();
        const r = canvas.getBoundingClientRect();
        const a = Math.floor((e.clientX - r.left - ox) / cell), b = Math.floor((e.clientY - r.top - oy) / cell);
        const x = port ? b : a, y = port ? a : b;
        if (!free(grid, x, y)) return;
        if (x === me.x && y === me.y) { path = []; target = null; return; }
        path = route(me.x, me.y, x, y);
        target = path.length ? [x, y] : null;
    }
    function key(e) {
        if (mode !== 'play' || freeze > 0 || !overlay.classList.contains('on')) return;
        const d = { ArrowUp: 'n', ArrowDown: 's', ArrowLeft: 'w', ArrowRight: 'e' }[e.key];
        if (!d) return;
        e.preventDefault();
        const nx = me.x + DIRS[d][0], ny = me.y + DIRS[d][1];
        if (free(grid, nx, ny)) { path = [[nx, ny]]; target = [nx, ny]; }
    }
    function route(x0, y0, x1, y1) {          // 순사는 생각하지 않는 가장 짧은 길
        const from = new Map([[y0 * COLS + x0, -1]]), q = [[x0, y0]];
        for (let h = 0; h < q.length; h++) {
            const [x, y] = q[h];
            if (x === x1 && y === y1) break;
            for (const d in DIRS) {
                const nx = x + DIRS[d][0], ny = y + DIRS[d][1], k = ny * COLS + nx;
                if (free(grid, nx, ny) && !from.has(k)) { from.set(k, y * COLS + x); q.push([nx, ny]); }
            }
        }
        const out = []; let k = y1 * COLS + x1;
        if (!from.has(k)) return out;
        while (k !== y0 * COLS + x0) { out.unshift([k % COLS, Math.floor(k / COLS)]); k = from.get(k); }
        return out;
    }

    // ---------- 진행 ----------
    function step() {                          // 한 틱
        tick++;
        left -= TICK;
        if (me.cd > 0) me.cd--;
        if (me.f < 1) me.f = Math.min(1, me.f + 1 / PSTEP);
        let moved = false;
        if (auto && me.cd === 0) {
            const a = auto.plan[0];
            if (a && a.t === tick - 1) { auto.plan.shift(); path = [[me.x + DIRS[a.d][0], me.y + DIRS[a.d][1]]]; }
            else path = [];
        }
        if (me.cd === 0 && path.length) {
            const [nx, ny] = path.shift();
            if (Math.abs(nx - me.x) + Math.abs(ny - me.y) !== 1) { path = []; target = null; return stepEnd(false); }   // 한 칸씩만
            me.px = me.x; me.py = me.y; me.x = nx; me.y = ny; me.f = 1 / PSTEP; me.cd = PSTEP;
            me.d = nx > me.px ? 'e' : nx < me.px ? 'w' : ny > me.py ? 's' : 'n';
            moved = true;
            if (!path.length) target = null;
            stage.receivers.forEach(([rx, ry], i) => {
                if (!delivered[i] && rx === nx && ry === ny) {
                    delivered[i] = true; sfx('paper');
                    if (window.miniKit) { const cr = canvas.getBoundingClientRect(); window.miniKit.ok([cr.left + sx(rx, ry) + cell / 2, cr.top + sy(rx, ry)]); }
                    pops.push({ x: rx, y: ry, t: 1.2, text: '선언서 전달!' });
                    status();
                    say(`선언서를 건넸어요! (${delivered.filter(Boolean).length} / ${delivered.length})`);
                }
            });
        }
        stepEnd(moved);
    }
    function stepEnd(moved) {
        const who = seen(grid, cops, tick, me.x, me.y, moved ? me.px : undefined, moved ? me.py : undefined);
        if (who >= 0) return caught(who);
        warnNear();
        const doneAll = delivered.every(Boolean);
        if (doneAll && (!stage.goal || (me.x === stage.goal[0] && me.y === stage.goal[1]))) return clear();
        if (left <= 0) return fail(si === 2 ? '오후 2시를 넘기고 말았다' : '시간이 다 되었다',
            si === 2 ? '탑골 공원에 늦게 닿아 선언서를 함께 읽지 못했어요.' : '날이 밝도록 선언서를 다 옮기지 못했어요.');
    }
    // 순사의 시야 바로 옆까지 다가오면 한 번 소리로 알린다 (시야 안에 들어가면 붙잡히므로 그 한 칸 앞에서)
    let nearWas = false, nearAt = 0;
    function warnNear() {
        const near = cops.some(c => sightOf(grid, copAt(c, tick)).some(([x, y]) => Math.abs(x - me.x) + Math.abs(y - me.y) <= 1));
        const now = performance.now();
        if (near && !nearWas && now - nearAt > 1500) { nearAt = now; sfx('creak'); }
        nearWas = near;
    }
    function caught(i) {
        caughtBy = i; freeze = 1.1; lives--; caughtTotal++;
        path = []; target = null; auto = null;
        if (window.miniKit) window.miniKit.bad($('.sm-box')); else sfx('crisis');
        setTimeout(() => sfx('slam'), 250);
        shake = fxOn() ? 12 : 0; flash = 1;
        status();
        if (lives <= 0) { mode = 'caught'; setTimeout(() => fail('모두 붙잡히고 말았다', '순사의 눈에 띄어 선언서를 빼앗겼어요.'), 1100); return; }
        say(`<b style="color:#b91c1c">붙잡혔어요!</b> ❤ 하나를 잃고 처음 자리로 돌아가요. 순사가 <b>어느 쪽을 보는지</b> 잘 살펴요.`);
    }
    // 단계가 끝나면 태극기 색 물결이 화면을 한 번 쓸고 지나간다 (장식이라 효과 끄기를 따른다)
    let waveTimer = null;
    function wave() {
        if (!fxOn() || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
        const w = document.createElement('div');
        w.className = 'sm-wave';
        $('.sm-box').appendChild(w);
        clearTimeout(waveTimer);
        const gone = () => { w.remove(); };
        w.addEventListener('animationend', gone);
        waveTimer = setTimeout(gone, 1200);
    }
    function clear() {
        mode = 'clear';
        sfx('success');
        if (si < STAGES.length - 1) wave();
        pops.push({ x: me.x, y: me.y, t: 1.2, text: '도착!' });
        setTimeout(() => {
            if (si < STAGES.length - 1) { si++; stageIntro(); }
            else result();
        }, 900);
    }
    function update(dt) {
        pops.forEach(p => { p.t -= dt; }); pops = pops.filter(p => p.t > 0);
        shake = Math.max(0, shake - dt * 40); flash = Math.max(0, flash - dt * 2);
        if (freeze > 0) {
            freeze -= dt;
            if (freeze <= 0 && mode === 'play') {
                caughtBy = -1;
                me.x = me.px = stage.start[0]; me.y = me.py = stage.start[1]; me.f = 1; me.cd = 0;
                path = []; target = null;
                // 다시 시작할 때 순사가 바로 앞에 있으면 조금 더 기다린다
                while (seen(grid, cops, tick, me.x, me.y) >= 0) tick++;
            }
            return;
        }
        if (mode !== 'play') return;
        acc += dt;
        while (acc >= TICK && mode === 'play' && freeze <= 0) { acc -= TICK; step(); }
        status();
    }

    // ---------- 그리기 ----------
    function resize() {
        const box = $('.sm-field').getBoundingClientRect();
        dpr = Math.min(window.devicePixelRatio || 1, 2);
        W = box.width; FH = box.height;
        canvas.width = Math.round(W * dpr); canvas.height = Math.round(FH * dpr);
        port = FH > W * 1.1;
        const C = port ? ROWS : COLS, Rr = port ? COLS : ROWS;
        cell = Math.floor(Math.min((W - 16) / C, (FH - 24) / Rr));
        ox = Math.round((W - cell * C) / 2); oy = Math.round((FH - cell * Rr) / 2) + 6;
        draw();
    }
    function img(name, x, y, w, h, flip) {
        const im = IMG[name];
        if (!ready(im)) return false;
        ctx.save();
        if (flip) { ctx.translate(x + w, y); ctx.scale(-1, 1); ctx.drawImage(im, 0, 0, w, h); }
        else ctx.drawImage(im, x, y, w, h);
        ctx.restore();
        return true;
    }
    const lerp = (a, b, f) => a + (b - a) * f;
    function draw() {
        if (!ctx || !grid) return;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.imageSmoothingEnabled = false;
        ctx.fillStyle = '#3f3a33'; ctx.fillRect(0, 0, W, FH);
        ctx.save();
        if (shake) ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
        const night = si === 0;
        for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
            const X = sx(x, y), Y = sy(x, y);
            if (grid[y][x] !== '#') { if (!img('road', X, Y, cell, cell)) { ctx.fillStyle = '#d6c49c'; ctx.fillRect(X, Y, cell, cell); } }
        }
        // 지붕: 2×2 덩어리는 큰 기와지붕 하나로
        const done = new Set();
        for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
            if (grid[y][x] !== '#' || done.has(y * COLS + x)) continue;
            const big = x + 1 < COLS && y + 1 < ROWS && grid[y][x + 1] === '#' && grid[y + 1][x] === '#' && grid[y + 1][x + 1] === '#' && !done.has(y * COLS + x + 1);
            const n = big ? 2 : 1;
            for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) done.add((y + b) * COLS + x + a);
            const X = Math.min(sx(x, y), sx(x + n - 1, y + n - 1)), Y = Math.min(sy(x, y), sy(x + n - 1, y + n - 1));
            ctx.fillStyle = '#57534e'; ctx.fillRect(X + 2, Y + 2, cell * n - 4, cell * n - 4);
            img('roof', X + 2, Y + 2, cell * n - 4, cell * n - 4);
        }
        // 목표 칸
        const mark = (x, y, col) => { ctx.strokeStyle = col; ctx.lineWidth = 3; ctx.setLineDash([6, 5]); ctx.strokeRect(sx(x, y) + 3, sy(x, y) + 3, cell - 6, cell - 6); ctx.setLineDash([]); };
        if (stage.goal) mark(stage.goal[0], stage.goal[1], '#15803d');
        if (target) mark(target[0], target[1], '#2563eb');
        // 순사 시야
        const t = tick;
        cops.forEach((c, i) => {
            const s = copAt(c, t);
            ctx.fillStyle = caughtBy === i ? 'rgba(220, 38, 38, 0.55)' : 'rgba(239, 68, 68, 0.32)';
            sightOf(grid, s).forEach(([x, y]) => ctx.fillRect(sx(x, y) + 1, sy(x, y) + 1, cell - 2, cell - 2));
        });
        // 건물(출발·도착)
        const building = (name, [x, y], k) => { if (name) img(name, sx(x, y) + cell / 2 - cell * k / 2, sy(x, y) + cell - cell * k, cell * k, cell * k); };
        building(stage.startImg, stage.start, 1.25);
        if (stage.goal) building(stage.goalImg, stage.goal, stage.goalImg === 'park' ? 1.5 : 1.25);
        // 받을 사람
        stage.receivers.forEach(([x, y], i) => {
            img('man', sx(x, y) + cell * 0.1, sy(x, y) - cell * 0.05, cell * 0.8, cell * 0.95);
            if (!delivered[i]) bubble(sx(x, y) + cell / 2, sy(x, y), '📜');
            else bubble(sx(x, y) + cell / 2, sy(x, y), '✔️');
        });
        // 사람들(아래쪽부터)
        const actors = cops.map((c, i) => {
            const s = copAt(c, t);
            return { x: lerp(s.px, s.x, s.f), y: lerp(s.py, s.y, s.f), cop: s, i };
        });
        actors.push({ x: lerp(me.px, me.x, me.f), y: lerp(me.py, me.y, me.f), me: true });
        actors.sort((a, b) => a.y - b.y);
        actors.forEach(a => {
            const X = sx(a.x, a.y), Y = sy(a.x, a.y), s = cell * 1.15;
            if (a.me) {
                const d = sd(me.d);
                img(d === 'e' || d === 'w' ? 'stu_e' : 'stu_s', X + cell / 2 - s / 2, Y + cell - s, s, s, d === 'w');
            } else {
                const d = sd(a.cop.d);
                img(d === 'n' ? 'pol_n' : d === 's' ? 'pol_s' : 'pol_e', X + cell / 2 - s / 2, Y + cell - s, s, s, d === 'w');
                if (caughtBy === a.i) bubble(X + cell / 2, Y - cell * 0.15, '❗', '#dc2626');
            }
        });
        // 떠오르는 글자
        pops.forEach(p => {
            ctx.font = `900 ${Math.max(14, cell * 0.32)}px sans-serif`; ctx.textAlign = 'center';
            const y = sy(p.x, p.y) - (1.2 - p.t) * cell * 0.6, x = sx(p.x, p.y) + cell / 2;
            ctx.lineWidth = 4; ctx.strokeStyle = '#1c1917'; ctx.strokeText(p.text, x, y);
            ctx.fillStyle = '#fde047'; ctx.fillText(p.text, x, y);
        });
        if (night) { ctx.fillStyle = 'rgba(15, 23, 42, 0.28)'; ctx.fillRect(ox, oy, gw(), gh()); }
        ctx.restore();
        if (flash) { ctx.fillStyle = `rgba(220, 38, 38, ${flash * 0.35})`; ctx.fillRect(0, 0, W, FH); }
        // 남은 시간 막대
        const k = Math.max(0, left / stage.time);
        ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(ox, Math.max(2, oy - 10), gw(), 6);
        ctx.fillStyle = k < 0.25 ? '#dc2626' : '#facc15'; ctx.fillRect(ox, Math.max(2, oy - 10), gw() * k, 6);
    }
    function bubble(x, y, t, col) {
        const r = Math.max(11, cell * 0.22);
        ctx.fillStyle = col ? '#fff' : 'rgba(255,255,255,0.92)';
        ctx.beginPath(); ctx.arc(x, y - r * 0.4, r, 0, Math.PI * 2); ctx.fill();
        ctx.font = `${Math.round(r * 1.2)}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillStyle = col || '#000'; ctx.fillText(t, x, y - r * 0.35);
        ctx.textBaseline = 'alphabetic';
    }
    function say(html) { $('.sm-msg').innerHTML = html; }
    function status() {
        const st = stage;
        $('.sm-step').textContent = st ? `${si + 1} / ${STAGES.length}단계` + (st.receivers.length ? ` · 📜 ${delivered.filter(Boolean).length}/${st.receivers.length}` : '') : '';
        $('.sm-time').textContent = mode === 'play' || mode === 'caught' ? (si === 2 ? `🕐 2시까지 ${Math.max(0, Math.ceil(left))}초` : `⏳ ${Math.max(0, Math.ceil(left))}초`) : '';
        $('.sm-lives').textContent = '❤️'.repeat(Math.max(0, lives)) + '🤍'.repeat(LIVES - Math.max(0, lives));
        overlay.dataset.mode = mode; overlay.dataset.lives = lives; overlay.dataset.stage = si;
    }
    function loop(ts) {
        const dt = last ? Math.min(0.1, (ts - last) / 1000) : 0;
        last = ts;
        if (mode !== 'idle') { update(dt); draw(); }
        raf = requestAnimationFrame(loop);
    }
    function startLoop() { last = 0; if (!raf) raf = requestAnimationFrame(loop); }
    function stopLoop() { if (raf) cancelAnimationFrame(raf); raf = null; }
    window.addEventListener('resize', () => { if (overlay && overlay.classList.contains('on') && mode !== 'idle') resize(); });

    // 실패하면 다시 하지 않고 실제 결말로 간다
    function fail(title, text) {
        mode = 'ending';
        status();
        sfx('fail');
        setTimeout(() => {
            panel(police, title, `${text}<br><b>선언서는 끝내 사람들에게 닿지 못했어요.</b>`, '결말 보기 ▶', () => { close(); renderScene('end_march_fail'); });
            if (window.miniKit) window.miniKit.retry($('.sm-panel button'), () => { close(); window.startMinigame('march_game', next); });
        }, 700);
    }
    function result() {
        sfx('win');
        const n = lives >= 3 ? 3 : (lives === 2 ? 2 : 1);
        if (window.miniKit) window.miniKit.save('march_game', n);
        const star = window.miniKit ? window.miniKit.starsHtml(n, '❤ 3개 그대로면 ★★★, 2개면 ★★, 1개면 ★') : '';
        panel('<img src="sm_park.webp" alt="탑골 공원">', '대한 독립 만세!',
            `${star}붙잡힌 횟수 <b>${caughtTotal}</b>번<br>1919년 3월 1일 오후 2시, <b>탑골 공원</b>에서 한 청년이 독립 선언서를 읽자 사람들은 <b>독립 만세</b>를 외치며 거리로 나섰어요. 같은 때 민족 대표들은 <b>태화관</b>에 모여 독립을 선언했지요. 만세 운동은 곧 전국으로 번졌고, 일제는 총칼로 막았지만 우리 민족의 독립 의지는 온 세계에 알려졌어요.`,
            '진행하기 ▶', finish);
    }
    function close() {
        mode = 'idle';
        stopLoop();
        clearTimeout(waveTimer);
        if (overlay) overlay.querySelectorAll('.sm-wave').forEach(w => w.remove());
        if (overlay) overlay.classList.remove('on', 'show-panel');
        lockBodyScroll(false, 'march');
    }
    function finish() { close(); renderScene(next); }

    const original = window.startMinigame;
    window.startMinigame = function (type, nextScene) {
        if (type !== 'march_game') return original(type, nextScene);
        if (!overlay) build();
        next = nextScene;
        overlay.classList.add('on');
        lockBodyScroll(true, 'march');
        intro();
    };
    // 점검용: 단계마다 풀이가 있는지, 그리고 봇이 직접 풀게 하기
    window.marchDebug = {
        check: () => STAGES.map(st => {
            const g = st.map.map(r => r.split('')), cs = st.police.map(buildCop);
            const r = solve(st, g, cs, 0, st.start[0], st.start[1], 0, st.time / TICK);
            return r ? +(r.t * TICK).toFixed(1) : null;
        }),
        auto: () => {
            if (mode !== 'play') return false;
            const m = delivered.reduce((a, d, i) => a | (d ? 1 << i : 0), 0);
            const r = solve(stage, grid, cops, tick, me.x, me.y, m, Math.floor(left / TICK));
            if (!r) return false;
            auto = r; path = []; target = null;
            return true;
        },
        startSafe: () => STAGES.map(st => {   // 출발 칸은 어느 때든 순사 눈에 띄지 않아야 한다
            const g = st.map.map(r => r.split('')), cs = st.police.map(buildCop);
            for (let t = 0; t < 3000; t++) if (seen(g, cs, t, st.start[0], st.start[1]) >= 0) return false;
            return true;
        }),
        cell: (x, y) => ({ x: sx(x, y) + cell / 2, y: sy(x, y) + cell / 2 }),
        state: () => ({ mode, si, tick, me: me && [me.x, me.y], lives, cops: cops.map(c => { const q = copAt(c, tick); return [q.x, q.y]; }) })
    };
})();
