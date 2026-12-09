// 살수대첩 미니게임: ① 싸울 때마다 거짓으로 지고 달아나 수나라 별동대를 평양성 30리 앞까지 끌어들이고
// ② 지쳐 돌아가는 적이 살수를 반쯤 건넜을 때 뒤에서 친다.
// 내용 근거: 한국민족문화대백과사전 「살수대첩」「을지문덕」
(() => {
    const LIVES = 3;                 // 병력
    const DOUBT = 3;                 // 의심이 이만큼 쌓이면 함정이 들킨다
    // ── 1단계: 거짓 패배 ──
    const FEINTS = [                 // 선봉 빠르기, 맞붙는 칸 너비, 중간에 멈칫했다가 돌격하는지
        { speed: 0.11, width: 0.13, surge: false },
        { speed: 0.13, width: 0.12, surge: false },
        { speed: 0.14, width: 0.11, surge: true },
        { speed: 0.16, width: 0.10, surge: true },
        { speed: 0.18, width: 0.09, surge: true }
    ];
    const ZA = 0.50;                 // 맞붙는 칸 왼쪽 끝
    const CATCH = 0.66;              // 선봉이 여기까지 오면 따라잡힌다
    const LANES = [0.47, 0.57, 0.67];
    // ── 2단계: 살수 ──
    const WATER = [0.30, 0.70];      // 강물(화면 가로 비율)
    const ROWS = 9, COLS = 4;
    const MARCH = 0.1;               // 땅에서 걷는 빠르기(물에서는 조금 느리다)
    const EARLY = 0.35, LATE = 0.75; // 건넌 정도가 이 사이일 때 쳐야 한다
    const BEST = [0.45, 0.65];       // 완벽한 기습
    const MAP = ['압록강', '살수', '평양성'];

    let overlay, canvas, ctx, next, W = 0, H = 0, raf = null, last = 0;
    let mode = 'idle', stage = 0, lives = LIVES, doubt = 0, food = 100, perfect = 0, judge = '';
    let lured = false, front = 0, holdT = 0, paused = false, surged = false, timer = 0, scroll = 0;
    let riders = [], troops = [], cavalry = [], fxs = [], pops = [], mapPos = 0.08;
    let freeze = 0, shake = 0, flash = 0, hurt = 0, clock = 0, hits = 0;
    const $ = sel => overlay.querySelector(sel);
    const sfx = name => { if (window.gameSfx) window.gameSfx(name); };
    const fxOn = () => !window.gameFxOn || window.gameFxOn();
    // 틀렸을 때: 붉은 테두리·흔들림·소리 (효과 스위치를 따른다)
    const bad = () => { if (window.miniKit) window.miniKit.bad(overlay.querySelector('.ss-box')); else sfx('crisis'); };
    // 잘했을 때: 캔버스 위 (x, y 비율) 자리에서 금빛 조각
    const goodFx = (x, y) => { const g = window.gameFx; if (g && canvas) { const r = canvas.getBoundingClientRect(); g.burst(r.left + x * W, r.top + y * H, { n: 8, dist: 44, color: ['#facc15', '#fff7d6'] }); } };   // 소리는 clash·slam이 이미 난다

    function build() {
        overlay = document.createElement('div');
        overlay.id = 'salsu-overlay';
        overlay.innerHTML = `
            <div class="ss-box">
                <div class="ss-top"><strong>🌊 살수대첩</strong><span class="ss-stage"></span><span class="ss-doubt"></span><span class="ss-lives" aria-label="병력"></span></div>
                <div class="ss-play">
                    <div class="ss-field"><canvas></canvas></div>
                    <div class="ss-bottom"><p class="ss-msg" role="status"></p><button type="button" class="ss-act"></button></div>
                </div>
                <div class="ss-panel"><div class="ss-panel-pic"></div><h2></h2><p></p><button type="button"></button></div>
            </div>`;
        document.body.appendChild(overlay);
        canvas = $('canvas');
        ctx = canvas.getContext('2d');
        canvas.addEventListener('pointerdown', e => { e.preventDefault(); act(); });
        $('.ss-act').addEventListener('pointerdown', e => { e.preventDefault(); act(); });
        $('.ss-act').addEventListener('click', e => { if (e.detail === 0) act(); });   // 키보드(PC)
    }

    function panel(pic, title, text, label, action) {
        stopLoop();
        mode = 'idle';
        overlay.classList.add('show-panel');
        $('.ss-panel-pic').innerHTML = pic;
        $('.ss-panel h2').textContent = title;
        $('.ss-panel p').innerHTML = text;
        const b = $('.ss-panel button');
        if (window.miniKit) window.miniKit.clearRetry($('.ss-panel'));
        b.textContent = label;
        b.onclick = action;
    }
    const portrait = '<img src="ss_eulji.webp" alt="을지문덕">';
    // 규칙 시연: ① 노란 칸에서 싸우는 척 ② 반쯤 건널 때 총공격 (움직임 줄이기에서는 멈춘 그림)
    const demo = '<div class="ss-demo" aria-hidden="true">' +
        '<div class="ss-d1"><b>① 노란 칸에서 싸우는 척</b><span class="zone"></span><i class="en"></i><i class="we"></i></div>' +
        '<div class="ss-d2"><b>② 반쯤 건널 때 총공격!</b><span class="zone"></span><i class="tr"></i><i class="tr t2"></i><i class="cv"></i><em>지금!</em></div></div>';

    function intro() {
        panel(portrait + demo, '을지문덕의 유인 작전',
            '612년, 수나라가 113만 대군으로 쳐들어오고, <b>30만 5천 명의 별동대</b>가 평양성으로 향했어요.<br>을지문덕은 적의 식량이 모자란 것을 알아차리고 꾀를 냈어요.<br>① 수나라 선봉이 <b>노란 칸</b>에 들어오면 <b>싸우는 척</b>하고 거짓으로 져서 달아나요.<br>② 지쳐 돌아가는 적이 <b>살수를 반쯤 건넜을 때</b> 총공격!<br><small>너무 일찍 달아나면 의심을 받고, 늦으면 따라잡혀 병력을 잃어요.</small>',
            '작전 시작', begin);
    }

    function begin() {
        stage = 0; lives = LIVES; doubt = 0; food = 100; perfect = 0; judge = ''; mapPos = 0.08;
        overlay.classList.remove('show-panel');
        overlay.classList.add('lure');
        overlay.classList.remove('river');
        overlay.dataset.phase = 'lure';
        resize();
        startFeint();
        startLoop();
    }

    // ── 1단계 ──
    function startFeint(retry = false) {
        mode = 'approach';
        front = -0.05;
        paused = surged = false;
        holdT = 0;
        fxs = []; pops = [];
        // 남은 병력만큼 기병이 선다
        riders = [0.72, 0.8, 0.88].slice(0, lives).map((x, i) => ({ x, lane: LANES[i], face: 1, lunge: 0, down: 0 }));   // 처음엔 등을 돌리고 물러나는 중
        $('.ss-act').innerHTML = '⚔️ 싸우는 척';
        say(retry
            ? '따라잡혀서 유인에 실패했어요. <b>이 자리에서 다시</b> 꾀어내야 해요!'
            : stage === 0
                ? '수나라 선봉이 다가와요. <b>노란 칸</b>에 들어오면 「싸우는 척」!'
                : `수나라군이 더 깊이 쫓아와요. (${stage} / ${FEINTS.length})`);
        status();
    }
    const zoneB = () => ZA + FEINTS[stage].width;
    const where = () => front < ZA ? 'early' : front <= zoneB() ? 'in' : 'late';

    function feint() {
        const spot = where();
        if (spot === 'early') {
            doubt++;
            bad();
            pop('"싸우지도 않고 달아나? 수상한데…"', 0.3, 0.24, '#fecaca');
            pop('의심 +1', 0.5, 0.5, '#ef4444', 1.6);
            hurt = 0.7;
            if (fxOn()) shake = 6;
            front = Math.max(-0.05, front - 0.12);   // 선봉이 멈칫 물러난다
            status();
            if (doubt >= DOUBT) return fail('수나라 장수가 함정을 눈치챘어요', '싸우지도 않고 자꾸 달아나자, 수나라군은 유인 작전인 것을 알아차리고 더 쫓아오지 않았어요.');
            say(`너무 일찍 달아나서 <b>의심</b>을 샀어요! (${doubt} / ${DOUBT}) 한 번 더 들키면 위험해요.`);
            mode = 'halt';
            timer = 1.4;
            return;
        }
        const mid = ZA + FEINTS[stage].width / 2, good = Math.abs(front - mid) < FEINTS[stage].width * 0.25;
        if (good) perfect++;
        if (good) goodFx(front + 0.03, LANES[1]);
        clash(good ? '완벽한 연기!' : '좋아!');
        fight(true, good
            ? `<b>완벽한 거짓 패배!</b> 진 척하고 달아나요. (${stage + 1} / ${FEINTS.length})`
            : `거짓으로 지고 달아나요! (${stage + 1} / ${FEINTS.length})`);
    }

    // 늦으면 따라잡혀 기병 하나를 잃고, 이번 유인은 실패(같은 자리에서 다시)
    function caught() {
        lives--;
        bad();
        clash('');
        hurt = 1;
        if (fxOn()) shake = 12;
        pop('따라잡혔다!', 0.66, 0.24, '#fca5a5');
        pop('병력 -1', 0.5, 0.5, '#ef4444', 1.6);
        const r = riders.find(q => !q.down);
        if (r) r.down = 0.01;
        status();
        if (lives <= 0) return fail('병력을 모두 잃었어요', '수나라 선봉에게 번번이 따라잡혀 고구려군이 무너졌어요.');
        fight(false, '따라잡혀 <b>기병을 잃었어요!</b> 일단 달아나요…');
    }

    function fight(advance, msg) {
        mode = 'fight';
        timer = 0.55;
        lured = advance;
        riders.forEach(r => { r.face = -1; });
        say(msg);
    }

    function clash(text) {
        sfx('clash');
        const x = Math.min(front + 0.03, 0.7);
        LANES.forEach((l, i) => fxs.push({ a: DUST, t: -i * 0.05, x, y: l, k: 1 }));
        if (text) pop(text, x, 0.24, '#fde047');
        if (fxOn()) { freeze = 0.08; shake = 8; }
    }

    function flee() {
        mode = 'flee';
        timer = 1.7;
        riders.forEach(r => { r.face = 1; r.lunge = 0; });
    }

    function nextFeint() {
        stage++;
        food = Math.max(5, food - 19);
        mapPos = 0.08 + stage * 0.16;
        if (stage < FEINTS.length) return startFeint();
        poem();
    }

    function poem() {
        sfx('success');
        panel(portrait, '평양성 30리 앞',
            '싸울 때마다 진 척하고 달아나자, 수나라군은 <b>평양성에서 30리 떨어진 곳</b>까지 따라왔어요.<br>식량은 떨어지고 병사들은 몹시 지쳤어요. 을지문덕은 적장 우중문에게 시를 보냈어요.<br><i>“그대의 꾀는 하늘과 땅의 이치를 다 꿰뚫었네. 싸워 이긴 공이 이미 높으니, 만족할 줄 알고 그만두기를 바라노라.”</i><br>다시 거짓으로 항복하자, 수나라군은 이를 핑계 삼아 <b>돌아가기 시작했어요.</b>',
            '살수로 ▶', river);
    }

    // ── 2단계 ──
    function river() {
        overlay.classList.remove('show-panel', 'lure');
        overlay.classList.add('river');
        overlay.dataset.phase = 'river';
        mode = 'cross';
        mapPos = 0.5;
        fxs = []; pops = []; cavalry = []; hits = 0;
        troops = [];
        for (let r = 0; r < ROWS; r++) {
            for (let c = 0; c < COLS; c++) {
                troops.push({ x: 0.72 + r * 0.075 + (c % 2) * 0.025 + Math.random() * 0.01, y: 0.34 + c * 0.16 + Math.random() * 0.02, st: 'walk', t: 0, wob: Math.random() * 6 });
            }
        }
        $('.ss-act').innerHTML = '🐎 총공격!';
        say('지친 수나라군이 살수를 건너 돌아가요. <b>절반쯤 건넜을 때</b> 뒤에 남은 적을 「총공격」!');
        status();
        resize();
        startLoop();
    }
    // 강을 다 건너 맞은편(왼쪽) 기슭에 닿은 병사 비율
    const frac = () => troops.filter(s => s.x < WATER[0]).length / troops.length;

    function charge() {
        const f = frac();
        if (f < EARLY) {
            lives--;
            bad();
            hurt = 0.6;
            pop('"매복이다! 멈춰라!"', 0.75, 0.25, '#fecaca');
            status();
            if (lives <= 0) return fail('기습이 들통났어요', '너무 일찍 뛰어나가서 수나라군이 강을 건너기 전에 진을 갖추었어요.');
            say('너무 일찍 나갔어요! 수나라군이 멈춰 서서 진을 갖춰요. 병력을 잃었어요.');
            mode = 'rhalt';
            timer = 1.6;
            return;
        }
        judge = f >= BEST[0] && f <= BEST[1] ? '완벽한 기습' : '기습 성공';
        goodFx(0.5, 0.45);
        mode = 'charge';
        timer = 3.4;
        sfx('slam');
        pop(judge === '완벽한 기습' ? '완벽한 기습!' : '총공격!', 0.5, 0.2, '#fde047', 1.6);
        if (fxOn()) { shake = 12; flash = 0.5; freeze = 0.1; }
        cavalry = Array.from({ length: 8 }, (_, i) => ({ x: 1.08 + (i % 4) * 0.06 + Math.floor(i / 4) * 0.1, y: 0.36 + (i % 4) * 0.16 }));
        troops.forEach(s => { if (s.st === 'walk' && s.x < WATER[0]) s.st = 'flee'; });
        say('고구려 기병이 <b>뒤에서</b> 들이칩니다! 강 한가운데의 수나라군이 무너져요.');
    }

    function act() {
        if (freeze > 0) return;
        if (mode === 'approach') feint();
        else if (mode === 'cross') charge();
    }

    // ── 진행 ──
    function update(dt) {
        clock += dt;
        if (freeze > 0) { freeze -= dt; return; }
        shake = Math.max(0, shake - dt * 30);
        flash = Math.max(0, flash - dt * 2.5);
        hurt = Math.max(0, hurt - dt * 1.5);
        riders.forEach(r => { if (r.down) r.down += dt; });
        fxs.forEach(f => { f.t += dt; });
        fxs = fxs.filter(f => f.t < f.a.n / f.a.fps);
        pops.forEach(p => { p.t += dt; });
        pops = pops.filter(p => p.t < 1.4);

        if (mode === 'approach') {
            const f = FEINTS[stage];
            let v = f.speed;
            if (f.surge && !surged) {            // 멈칫하다가 갑자기 달려온다
                if (!paused && front >= 0.3) { paused = true; holdT = 0.5 + Math.random() * 0.5; say('수나라 선봉이 멈칫합니다… <b>갑자기 달려올지 몰라요!</b>'); }
                if (paused) { holdT -= dt; v = 0; if (holdT <= 0) { surged = true; } }
            }
            if (surged) v = f.speed * 1.7;
            front += v * dt;
            scroll += v * 0.3 * dt;
            if (front >= CATCH) caught();
        } else if (mode === 'halt') {
            timer -= dt;
            if (timer <= 0) { mode = 'approach'; say('다시 다가와요. 이번엔 <b>노란 칸</b>에서!'); }
        } else if (mode === 'fight') {            // 수나라 쪽을 보고 맞붙는다
            timer -= dt;
            const k = Math.sin(Math.min(1, (0.55 - timer) / 0.55) * Math.PI);
            const reach = Math.max(0.02, 0.72 - (front + 0.08));   // 선봉 앞까지 달려들었다가 돌아선다
            riders.forEach(r => { r.lunge = -reach * k; });
            if (timer <= 0) flee();
        } else if (mode === 'flee') {             // 돌아서서 진 척 달아난다
            timer -= dt;
            riders.forEach(r => { if (!r.down) r.x += 0.5 * dt; });
            front += 0.42 * dt;
            scroll += 0.5 * dt;
            if (timer <= 0) { if (lured) nextFeint(); else startFeint(true); }
        } else if (mode === 'cross' || mode === 'rhalt') {
            if (mode === 'rhalt') { timer -= dt; if (timer <= 0) { mode = 'cross'; say('수나라군이 다시 강을 건너요. 이번엔 <b>반쯤 건넜을 때!</b>'); } }
            else {
                troops.forEach(s => { s.x -= (inWater(s) ? MARCH * 0.7 : MARCH) * dt; });
                if (frac() > LATE) fail('너무 늦었어요', '수나라군 대부분이 살수를 건너 달아났어요. 힘을 되찾은 적은 다시 쳐들어올 거예요.');
            }
        } else if (mode === 'charge') {
            timer -= dt;
            cavalry.forEach(c => { c.x -= 0.62 * dt; });
            troops.forEach(s => {
                s.t += dt;
                if (s.st === 'flee') s.x -= 0.3 * dt;
                if (s.st !== 'walk') return;
                if (cavalry.some(c => Math.abs(c.x - s.x) < 0.04 && Math.abs(c.y - s.y) < 0.1)) {
                    s.t = 0;
                    if (inWater(s)) { s.st = 'sink'; fxs.push({ a: SPLASH, t: 0, x: s.x, y: s.y, k: 0.9 }); }
                    else { s.st = 'down'; fxs.push({ a: DUST, t: 0, x: s.x, y: s.y, k: 0.8 }); }
                    if (hits++ % 3 === 0) { fxs.push({ a: CRIT, t: 0, x: s.x, y: s.y - 0.08, k: 0.5 }); sfx('impact'); if (fxOn()) shake = Math.max(shake, 5); }
                }
            });
            if (timer <= 0) result();
        }
        if (mode === 'approach') overlay.dataset.zone = where();
        if (mode === 'cross' || mode === 'rhalt') overlay.dataset.frac = frac().toFixed(2);
    }
    const inWater = s => s.x > WATER[0] && s.x < WATER[1];

    // ── 그리기 ──
    const load = src => { const i = new Image(); i.src = src; return i; };
    const ART = { sui: load('ss_sui.webp?v=2'), cav: load('ss_cav.webp?v=2'), field: load('ss_field.webp'), river: load('ss_river.webp') };
    const DUST = { img: load('fx_dust.webp'), w: 128, h: 88, px: 64, py: 72, cols: 5, n: 28, fps: 30 };
    const CRIT = { img: load('fx_crit.webp'), w: 216, h: 136, px: 108, py: 68, cols: 6, n: 22, fps: 30 };
    const SPLASH = { img: load('fx_splash.webp'), w: 176, h: 100, px: 88, py: 78, cols: 4, n: 14, fps: 14 };
    const ok = img => img.complete && img.naturalWidth;

    // 발밑(x, y)에 높이 h로 그린다. flip이면 왼쪽을 본다. cut은 물에 잠긴 아래쪽 비율
    function sprite(img, x, y, h, flip, cut = 0) {
        if (!ok(img)) return;
        const w = h * img.naturalWidth / img.naturalHeight;
        ctx.save();
        ctx.imageSmoothingEnabled = false;
        if (cut) { ctx.beginPath(); ctx.rect(x - w, y - h * 2, w * 2, h * 2 - h * cut); ctx.clip(); }
        ctx.translate(x, y);
        if (flip) ctx.scale(-1, 1);
        ctx.drawImage(img, -w / 2, -h, w, h);
        ctx.restore();
    }
    function anim(a, t, x, y, k) {
        if (t < 0) return;
        const f = Math.floor(t * a.fps);
        if (f >= a.n || !ok(a.img)) return;
        ctx.imageSmoothingEnabled = false;
        ctx.globalAlpha = Math.min(1, (a.n - f) / 5);
        ctx.drawImage(a.img, (f % a.cols) * a.w, Math.floor(f / a.cols) * a.h, a.w, a.h, x - a.px * k, y - a.py * k, a.w * k, a.h * k);
        ctx.globalAlpha = 1;
    }
    function pop(text, x, y, color, size = 1) { pops.push({ text, x, y, color, size, t: 0 }); }

    function drawField() {
        if (!ok(ART.field)) return;
        const tw = H * 320 / 180;
        ctx.imageSmoothingEnabled = false;
        let ox = -((scroll * W) % tw);
        for (let x = ox - tw; x < W; x += tw) ctx.drawImage(ART.field, x, 0, tw, H);
    }
    function drawRiver() {
        if (!ok(ART.river)) return;
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(ART.river, 0, 0, W, H);
    }

    function drawLure(z) {
        drawField();
        // 맞붙는 칸
        const a = ZA * W, b = zoneB() * W, inZone = mode === 'approach' && where() === 'in';
        const top = (LANES[0] - 0.12) * H, bot = (LANES[2] + 0.03) * H;
        ctx.fillStyle = inZone ? 'rgba(253, 224, 71, 0.5)' : 'rgba(253, 224, 71, 0.22)';
        ctx.fillRect(a, top, b - a, bot - top);
        ctx.strokeStyle = inZone ? '#fde047' : 'rgba(255, 255, 255, 0.7)';
        ctx.lineWidth = 3;
        ctx.setLineDash([10, 8]);
        ctx.strokeRect(a, top, b - a, bot - top);
        ctx.setLineDash([]);
        label(inZone ? '지금!' : '⚔️ 맞붙는 곳', (a + b) / 2, top - 10, inZone ? '#fde047' : '#fff', inZone ? 1.3 : 1);
        // 따라잡히는 선
        ctx.strokeStyle = 'rgba(239, 68, 68, 0.75)';
        ctx.beginPath(); ctx.moveTo(CATCH * W, top); ctx.lineTo(CATCH * W, bot); ctx.stroke();

        const list = [];
        for (let r = 0; r < 6; r++) LANES.forEach((l, i) => {
            const x = front - r * 0.06 - (i === 1 ? 0.02 : 0);
            if (x > -0.06) list.push({ y: l, draw: () => sprite(ART.sui, x * W, l * H + Math.sin(clock * 12 + r + i) * 2, z, false) });
        });
        riders.forEach(r => {
            if (r.down > 1) return;
            list.push({ y: r.lane, draw: () => {
                if (r.down) {                      // 쓰러지는 기병
                    ctx.globalAlpha = Math.max(0, 1 - r.down);
                    ctx.save(); ctx.translate((r.x + r.lunge) * W, r.lane * H); ctx.rotate(r.down * 0.9);
                    sprite(ART.cav, 0, 0, z * 1.45, true);
                    ctx.restore(); ctx.globalAlpha = 1;
                    return;
                }
                sprite(ART.cav, (r.x + r.lunge) * W, r.lane * H + Math.abs(Math.sin(clock * (mode === 'flee' ? 14 : 4))) * -3, z * 1.45, r.face < 0);
            } });
        });
        list.sort((p, q) => p.y - q.y).forEach(p => p.draw());
    }

    function drawRiverScene(z) {
        drawRiver();
        const f = frac();
        const list = [];
        troops.forEach(s => {
            if (s.st === 'down' && s.t > 0.6) return;
            if (s.st === 'sink' && s.t > 0.9) return;
            const wet = inWater(s) ? 0.38 : 0;
            const sink = s.st === 'sink' ? Math.min(0.95, wet + s.t) : wet;
            const bob = s.st === 'walk' ? Math.sin(clock * 10 + s.wob) * 2 : 0;
            list.push({ y: s.y, draw: () => {
                if (s.st === 'down') ctx.globalAlpha = Math.max(0, 1 - s.t / 0.6);
                sprite(ART.sui, s.x * W, s.y * H + bob, z, true, sink);
                ctx.globalAlpha = 1;
                if (wet && s.st === 'walk') {
                    ctx.strokeStyle = 'rgba(255, 255, 255, 0.6)';
                    ctx.beginPath(); ctx.ellipse(s.x * W, s.y * H - z * wet, z * 0.32, z * 0.08, 0, 0, Math.PI * 2); ctx.stroke();
                }
            } });
        });
        cavalry.forEach(c => list.push({ y: c.y, draw: () => sprite(ART.cav, c.x * W, c.y * H - Math.abs(Math.sin(clock * 14 + c.y * 9)) * 4, z * 1.45, true, inWater(c) ? 0.25 : 0) }));
        list.sort((p, q) => p.y - q.y).forEach(p => p.draw());
        if (mode === 'cross' || mode === 'rhalt') gauge(f);
    }

    // 건넌 정도 표시: 노란 칸(반쯤)에 바늘이 오면 총공격
    function gauge(f) {
        const w = Math.min(W * 0.5, 460), x = (W - w) / 2, y = H - 44, h = 20;
        ctx.fillStyle = 'rgba(28, 25, 23, 0.8)';
        ctx.fillRect(x - 12, y - 26, w + 24, h + 36);
        ctx.fillStyle = '#57534e'; ctx.fillRect(x, y, w, h);
        ctx.fillStyle = 'rgba(253, 224, 71, 0.45)'; ctx.fillRect(x + w * EARLY, y, w * (LATE - EARLY), h);
        ctx.fillStyle = '#fde047'; ctx.fillRect(x + w * BEST[0], y, w * (BEST[1] - BEST[0]), h);
        ctx.fillStyle = '#ef4444'; ctx.fillRect(x + w * LATE, y, w * (1 - LATE), h);
        const on = f >= EARLY && f <= LATE;
        ctx.fillStyle = '#fff';
        ctx.fillRect(x + w * f - 3, y - 6, 6, h + 12);
        ctx.font = `800 ${Math.round(Math.max(13, H * 0.03))}px sans-serif`;
        ctx.textAlign = 'left'; ctx.textBaseline = 'bottom';
        ctx.fillText('강을 다 건넌 수나라군', x, y - 4);
        ctx.textAlign = 'right';
        ctx.fillStyle = on ? '#fde047' : '#d6d3d1';
        ctx.fillText(on ? '지금! 반쯤 건넜어요' : f < EARLY ? '아직 일러요' : '너무 늦어요', x + w, y - 4);
    }

    function label(text, x, y, color, k = 1) {
        ctx.font = `900 ${Math.round(Math.max(14, H * 0.036) * k)}px sans-serif`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
        ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(28, 25, 23, 0.85)';
        ctx.strokeText(text, x, y);
        ctx.fillStyle = color; ctx.fillText(text, x, y);
    }

    // 위쪽 작은 지도: 수나라군이 어디까지 왔는지
    function drawMap() {
        const w = Math.min(W * 0.62, 560), x = (W - w) / 2, y = 26;
        ctx.fillStyle = 'rgba(28, 25, 23, 0.72)';
        ctx.fillRect(x - 16, 4, w + 32, 44);
        ctx.strokeStyle = '#a8a29e'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + w, y); ctx.stroke();
        ctx.font = `700 ${Math.round(Math.max(12, H * 0.026))}px sans-serif`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'top';
        [0.04, 0.5, 0.96].forEach((p, i) => {
            ctx.fillStyle = i === 1 ? '#60a5fa' : '#e7e5e4';
            ctx.fillRect(x + w * p - 2, y - 7, 4, 14);
            ctx.fillText(MAP[i], x + w * p, y + 6);
        });
        ctx.fillStyle = '#ef4444';
        ctx.beginPath(); ctx.arc(x + w * mapPos, y, 7, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke();
    }

    function draw() {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, W, H);
        ctx.save();
        if (shake > 0) ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
        const z = Math.max(36, Math.min(H * 0.15, W * 0.11));
        if (overlay.classList.contains('river')) drawRiverScene(z); else drawLure(z);
        fxs.forEach(f => anim(f.a, f.t, f.x * W, f.y * H, f.k * z / 60));
        pops.forEach(p => {
            ctx.globalAlpha = Math.min(1, (1.4 - p.t) * 2);
            label(p.text, p.x * W, p.y * H - p.t * 30, p.color, p.size * (p.t < 0.12 ? 1.5 - p.t * 4 : 1));
            ctx.globalAlpha = 1;
        });
        ctx.restore();
        drawMap();
        if (flash > 0) { ctx.fillStyle = `rgba(255, 255, 255, ${Math.min(0.6, flash)})`; ctx.fillRect(0, 0, W, H); }
        if (hurt > 0) { ctx.fillStyle = `rgba(220, 38, 38, ${Math.min(0.35, hurt * 0.5)})`; ctx.fillRect(0, 0, W, H); }
    }

    function say(html) { $('.ss-msg').innerHTML = html; }
    function status() {
        const lure = overlay.classList.contains('lure');
        $('.ss-stage').textContent = lure ? `거짓 패배 ${Math.min(stage + 1, FEINTS.length)} / ${FEINTS.length} · 적 식량 ${food}%` : '살수에서 뒤를 쳐라';
        $('.ss-doubt').textContent = lure ? `의심 ${'👁️'.repeat(doubt)}${'·'.repeat(DOUBT - doubt)}` : '';
        $('.ss-lives').textContent = '❤️'.repeat(Math.max(0, lives)) + '🤍'.repeat(LIVES - Math.max(0, lives));
    }

    let dpr = 1;
    function resize() {
        const box = $('.ss-field').getBoundingClientRect();
        dpr = Math.min(window.devicePixelRatio || 1, 2);
        W = box.width; H = box.height;
        canvas.width = Math.round(W * dpr);
        canvas.height = Math.round(H * dpr);
    }
    function loop(time) {
        if (!overlay.classList.contains('on')) { raf = null; return; }
        const dt = last ? Math.min((time - last) / 1000, 0.05) : 0;
        last = time;
        if (mode !== 'idle') update(dt);
        if (mode !== 'idle') draw();
        raf = requestAnimationFrame(loop);
    }
    function startLoop() { last = 0; if (!raf) raf = requestAnimationFrame(loop); }
    function stopLoop() { if (raf) cancelAnimationFrame(raf); raf = null; }
    window.addEventListener('resize', () => { if (overlay && overlay.classList.contains('on') && mode !== 'idle') resize(); });

    // 실패하면 다시 하지 않고 실제 결말로 간다
    function fail(title, text) {
        sfx('fail');
        setTimeout(() => {
            panel('💢', title, `${text}<br><b>을지문덕의 작전이 무너졌어요.</b>`, '결말 보기 ▶', () => { close(); renderScene('end_salsu_fail'); });
            // 이 게임만 다시 해 보기: 설명 화면부터 다시
            if (window.miniKit) window.miniKit.retry($('.ss-panel button'), () => { close(); window.startMinigame('salsu_game', next); });
        }, 700);
        mode = 'ending';
    }

    function result() {
        sfx('win');
        const stars = Math.max(1, Math.min(3, lives));   // 병력 ❤ 3개 그대로 ★★★, 2개 ★★, 1개 ★
        if (window.miniKit) window.miniKit.save('salsu_game', stars);
        const starHtml = window.miniKit ? window.miniKit.starsHtml(stars, '병력 ❤ 3개 그대로면 ★★★, 2개면 ★★') + '<br>' : '';
        panel('🌊', '살수대첩',
            `${starHtml}완벽한 거짓 패배 <b>${perfect}</b> / ${FEINTS.length} · ${judge}<br>612년, 을지문덕은 싸울 때마다 일부러 져서 수나라 별동대를 <b>평양성 30리 앞</b>까지 끌어들였어요.<br>지쳐 돌아가던 적이 <b>살수(지금의 청천강)</b>를 반쯤 건넜을 때 뒤에서 쳐서 크게 이겼어요.<br>30만 5천 명 가운데 살아서 돌아간 병사는 <b>2,700명</b>뿐이었어요.`,
            '진행하기 ▶', finish);
    }

    function close() {
        mode = 'idle';
        stopLoop();
        if (overlay) overlay.classList.remove('on', 'show-panel', 'lure', 'river');
        lockBodyScroll(false, 'salsu');
    }
    function finish() {
        close();
        renderScene(next);
    }

    const original = window.startMinigame;
    window.startMinigame = function (type, nextScene) {
        if (type !== 'salsu_game') return original(type, nextScene);
        if (!overlay) build();
        next = nextScene;
        overlay.classList.add('on');
        lockBodyScroll(true, 'salsu');
        intro();
    };
})();
