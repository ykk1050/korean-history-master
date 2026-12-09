// 대동여지도 미니게임: ① 접힌 지도첩을 알맞은 층에 맞춰 펼치고 ② 10리마다 찍힌 점으로 길의 거리를 잰다.
// 지도 그림: 김정호 「대동여지도」(1861), 서울대학교 규장각한국학연구원 소장본(奎10333, 위키미디어 공용, 퍼블릭 도메인)
// 내용 근거: 한국민족문화대백과사전 「대동여지도」 — 22첩, 한 층은 남북 120리, 접힌 한 면은 동서 80리, 도로에 10리마다 점
(() => {
    const LIVES = 3;
    const TIME1 = 90;                // 지도첩을 다 맞추는 시간(초)
    const QTIME = 15;                // 길 한 문제의 시간(초)
    const IW = 1177, IH = 1977, LAYER = IH / 22;
    const PANEL = IW / 20;           // 접히는 한 면의 폭(그림에서 약 59px)
    // 22층을 7묶음으로 나눈 조각: [첫 층, 끝 층), 그림 속 가로 범위
    const PIECES = [
        { a: 0, b: 3, x0: 236, x1: 1177 },
        { a: 3, b: 6, x0: 0, x1: 1060 },
        { a: 6, b: 9, x0: 0, x1: 1059 },
        { a: 9, b: 12, x0: 117, x1: 941 },
        { a: 12, b: 15, x0: 118, x1: 1060 },
        { a: 15, b: 18, x0: 236, x1: 943 },
        { a: 18, b: 22, x0: 236, x1: 942 }
    ].map((p, i) => ({ ...p, i, y0: p.a * LAYER, y1: p.b * LAYER }));
    // 길 재기: 규장각본 대동여지도 14층 고해상도 조각(위키미디어 공용 "Daedongyeojido (Gyujanggak) 14-05")에서 잘라 낸 진짜 길
    // path는 고을 중심 → 그림 속 검은 길 선을 따라 → 고을 중심(잘라 낸 그림의 픽셀 좌표), ticks는 길 위의 진짜 10리 금이 있는 path 번호
    // 세 길 모두 금 사이 간격이 고르고(±15%), 고을에서 첫 금까지도 한 칸 길이와 비슷한 것만 골랐다
    const ROADS = [
        { img: 'dd_road_ich.webp', w: 1040, h: 650, a: '이천', ah: '利川', b: '양지', bh: '陽智', path: [[850,192],[733,256],[709,262],[686,269],[662,275],[639,283],[615,288],[593,298],[570,308],[547,317],[524,328],[502,340],[480,351],[458,362],[436,372],[414,383],[402,387],[391,395],[369,409],[346,420],[320,421],[185,455]], ticks: [6, 16] },
        { img: 'dd_road_ans.webp', w: 750, h: 800, a: '안성', ah: '安城', b: '직산', bh: '稷山', path: [[578,68],[527,196],[520,221],[508,243],[495,264],[478,284],[462,304],[448,325],[435,346],[423,368],[410,390],[397,411],[384,433],[371,455],[358,476],[342,496],[332,504],[326,515],[312,536],[298,556],[284,577],[270,597],[253,614],[155,710]], ticks: [6, 16] },
        { img: 'dd_road_eum.webp', w: 860, h: 700, a: '음죽', ah: '陰竹', b: '죽산', bh: '竹山', path: [[762,72],[683,180],[666,198],[650,215],[632,231],[613,247],[593,261],[574,276],[565,284],[556,292],[537,308],[518,323],[501,340],[484,358],[464,371],[446,388],[428,404],[407,418],[389,434],[370,449],[351,465],[343,474],[332,480],[312,496],[292,512],[273,528],[253,543],[231,555],[208,566],[95,620]], ticks: [8, 21] },
        { img: 'dd_road_iyj.webp', w: 1100, h: 475, a: '이천', ah: '利川', b: '여주', bh: '驪州', path: [[95,85],[115,120],[139,121],[164,122],[188,123],[213,124],[237,124],[262,125],[286,126],[311,127],[335,128],[357,138],[379,148],[400,158],[422,168],[444,178],[466,187],[488,197],[510,207],[531,217],[553,227],[575,237],[598,247],[620,256],[642,266],[665,275],[688,285],[710,295],[732,304],[755,314],[778,323],[800,333],[822,340],[843,348],[865,355],[887,363],[908,370],[930,378],[952,385],[973,393],[995,400],[1025,385]], ticks: [10, 21, 31] },
        { img: 'dd_road_yan.webp', w: 680, h: 660, a: '양성', ah: '陽城', b: '안성', bh: '安城', path: [[230,95],[240,148],[249,170],[257,192],[266,214],[275,236],[283,257],[292,279],[301,301],[309,323],[318,345],[328,366],[338,387],[348,408],[358,429],[368,450],[377,472],[387,493],[397,514],[407,535],[417,556],[440,552]], ticks: [10] }
    ].map(r => { const im = new Image(); im.src = r.img; return { ...r, im, n: r.ticks.length + 1 }; });

    let overlay, canvas, ctx, next, W = 0, FH = 0, dpr = 1, raf = null, last = 0;
    let mode = 'idle', lives = LIVES, left = 0, order = [], placed = 0, wrongs = 0, drag = null, hover = -1;
    let board = { x: 0, y: 0, w: 0, h: 0, k: 1 }, cells = [], unf = [], backs = [], pops = [];
    let q = 0, quiz = null, rightQ = 0, counting = null;
    let shake = 0, hurt = 0, flash = 0, clock = 0, shadow = null;
    const $ = sel => overlay.querySelector(sel);
    const sfx = name => { if (window.gameSfx) window.gameSfx(name); };
    const fxOn = () => !window.gameFxOn || window.gameFxOn();
    const MAP = new Image();
    MAP.src = 'dd_map.webp';
    const ok = () => MAP.complete && MAP.naturalWidth;

    function build() {
        overlay = document.createElement('div');
        overlay.id = 'daedong-overlay';
        overlay.innerHTML = `
            <div class="dd-box">
                <div class="dd-top"><strong>🗺️ 대동여지도 완성하기</strong><span class="dd-step"></span><span class="dd-time"></span><span class="dd-lives" aria-label="남은 기회"></span></div>
                <div class="dd-play">
                    <div class="dd-field"><canvas></canvas></div>
                    <div class="dd-bottom">
                        <img class="dd-face" src="dd_kim.webp" alt="">
                        <p class="dd-msg" role="status"></p>
                        <div class="dd-choices"></div>
                    </div>
                </div>
                <div class="dd-panel"><div class="dd-panel-pic"></div><h2></h2><p></p><button type="button"></button></div>
            </div>`;
        document.body.appendChild(overlay);
        canvas = $('canvas');
        ctx = canvas.getContext('2d');
        canvas.addEventListener('pointerdown', down);
        canvas.addEventListener('pointermove', move);
        canvas.addEventListener('pointerup', up);
        canvas.addEventListener('pointercancel', () => { if (drag) sendBack(drag.p); drag = null; hover = -1; });
    }

    function panel(pic, title, text, label, action) {
        stopLoop();
        mode = 'idle';
        drag = null;
        overlay.classList.add('show-panel');
        if (window.miniKit) window.miniKit.clearRetry($('.dd-panel'));
        $('.dd-panel-pic').innerHTML = pic;
        $('.dd-panel h2').textContent = title;
        $('.dd-panel p').innerHTML = text;
        const b = $('.dd-panel button');
        b.textContent = label;
        b.onclick = action;
    }
    const kim = '<img src="dd_kim.webp" alt="김정호(상상해 그린 모습)">';

    function intro() {
        panel(kim, '대동여지도를 완성하라',
            '1861년, <b>김정호</b>는 나라 전체를 담은 지도 <b>「대동여지도」</b>를 나무판에 새겨 찍어 냈어요. 땅을 남북 <b>22층</b>으로 나누고, 층마다 병풍처럼 접었다 펴는 <b>첩</b>으로 만들어 들고 다니기 쉽게 했지요.<br>① 오른쪽의 지도첩을 끌어다 지도 틀의 <b>알맞은 층</b>에 놓아요. 틀에 비친 흐릿한 그림자 모양과 바닷가·섬을 견주어 보세요. 틀리면 <b>❤ 하나</b>를 잃어요!<br>② 다 맞추면 보부상에게 길을 알려 줘요. 길에 <b>10리마다 찍힌 점</b>으로 거리를 재요.<br><small>진짜 지도는 22첩이에요. 게임에서는 몇 층씩 묶어 7조각으로 만들었어요. ' + TIME1 + '초 안에 맞춰야 해요.</small>',
            '지도 펼치기', begin);
    }

    function begin() {
        lives = LIVES; placed = 0; wrongs = 0; rightQ = 0; q = 0;
        left = TIME1; unf = []; backs = []; pops = []; drag = null; hover = -1; counting = null; quiz = null;
        order = PIECES.map(p => p.i);
        do {                                                  // 차례대로 놓이지 않게 섞는다
            for (let i = order.length - 1; i > 0; i--) {
                const j = Math.floor(Math.random() * (i + 1));
                [order[i], order[j]] = [order[j], order[i]];
            }
        } while (order.some((v, i) => v === i));
        PIECES.forEach(p => { p.placed = false; });
        overlay.classList.remove('show-panel', 'measuring');
        $('.dd-choices').innerHTML = '';
        $('.dd-face').src = 'dd_kim.webp';
        mode = 'assemble';
        resize();
        say('오른쪽 지도첩을 <b>끌어다</b> 왼쪽 틀의 알맞은 층에 놓아요.');
        status();
        startLoop();
    }

    // ---------- ① 지도첩 맞추기 ----------
    function pointer(e) {
        const r = canvas.getBoundingClientRect();
        return { x: e.clientX - r.left, y: e.clientY - r.top };
    }
    function down(e) {
        if (mode !== 'assemble') return;
        e.preventDefault();
        const m = pointer(e);
        const c = cells.find(c => !PIECES[c.p].placed && !backs.some(b => b.p === c.p) && m.x >= c.x && m.x <= c.x + c.w && m.y >= c.y && m.y <= c.y + c.h);
        if (!c) return;
        const p = PIECES[c.p];
        const w = (p.x1 - p.x0) * board.k, h = (p.y1 - p.y0) * board.k;
        // 손가락 아래 같은 자리를 잡은 채로 지도 크기로 바뀐다
        const fx = (m.x - c.ix) / c.iw, fy = (m.y - c.iy) / c.ih;
        drag = { p: c.p, x: m.x, y: m.y, ox: fx * w, oy: fy * h, w, h };
        canvas.setPointerCapture(e.pointerId);
        sfx('select');
    }
    function move(e) {
        if (!drag) return;
        e.preventDefault();
        const m = pointer(e);
        drag.x = m.x; drag.y = m.y;
        hover = rowAt(drag);
    }
    function rowAt(d) {
        const cx = d.x - d.ox + d.w / 2, cy = d.y - d.oy + d.h / 2;
        if (cx < board.x - 60 || cx > board.x + board.w + 60) return -1;
        const ly = (cy - board.y) / board.k;
        const p = PIECES.find(p => !p.placed && ly >= p.y0 && ly < p.y1);
        return p ? p.i : -1;
    }
    function up(e) {
        if (!drag) return;
        const d = drag, row = rowAt(d);
        drag = null; hover = -1;
        if (row < 0) { sendBack(d.p, d); return; }
        if (row === d.p) place(d.p);
        else miss(d, row);
    }
    function place(i) {
        const p = PIECES[i];
        p.placed = true;
        placed++;
        unf.push({ p: i, t: 0 });
        sfx('paper'); sfx('cardput');
        if (window.miniKit) { const cr = canvas.getBoundingClientRect(); window.miniKit.ok([cr.left + board.x + board.w / 2, cr.top + board.y + (p.y0 + p.y1) / 2 * board.k]); }
        if (fxOn()) flash = 0.35;
        pop('딱 맞았다!', board.x + board.w / 2, board.y + p.y0 * board.k, '#fde047', 1.2);
        overlay.dataset.placed = placed;
        status();
        if (placed === PIECES.length) {
            mode = 'done1';
            say('<b>대동여지도가 다 펼쳐졌어요!</b>');
            setTimeout(() => { sfx('success'); interlude(); }, 1400);
        } else say(`좋아요! <b>${PIECES.length - placed}첩</b> 남았어요.`);
    }
    function miss(d, row) {
        lives--; wrongs++;
        if (window.miniKit) window.miniKit.bad($('.dd-box')); else sfx('crisis');
        sfx('impact');
        hurt = 1;
        if (fxOn()) shake = 10;
        const r = PIECES[row];
        pop('어긋났다! ❤ −1', board.x + board.w / 2, board.y + (r.y0 + r.y1) / 2 * board.k, '#fca5a5', 1.2);
        sendBack(d.p, d);
        status();
        if (lives <= 0) return fail('지도가 뒤죽박죽이 되었다', '첩을 엉뚱한 자리에 붙여 바닷가와 강이 서로 이어지지 않아요.');
        say(PIECES[d.p].a < r.a ? '그 첩은 <b>더 북쪽(위)</b> 땅이에요. 틀의 그림자 모양과 바닷가를 다시 비교해 보세요.' : '그 첩은 <b>더 남쪽(아래)</b> 땅이에요. 틀의 그림자 모양과 바닷가를 다시 비교해 보세요.');
    }
    // 놓친 조각은 제자리로 날아간다
    function sendBack(i, d) {
        const c = cells.find(c => c.p === i);
        if (!c || !d) return;
        backs.push({ p: i, t: 0, fx: d.x - d.ox, fy: d.y - d.oy, fw: d.w, fh: d.h });
    }

    function interlude() {
        panel('📖', '지도첩이 모두 펼쳐졌어요',
            '대동여지도는 한 층이 남북 <b>120리</b>, 접힌 한 면이 동서 <b>80리</b>가 되게 나누었어요. 접으면 책처럼 들고 다닐 수 있지요.<br>이번에는 길을 재요. 대동여지도는 물줄기와 헷갈리지 않게 <b>길을 곧은 선</b>으로 그리고, <b>10리마다 점</b>을 찍었어요. 진짜 지도에서는 길 위에 <b>짧게 그은 금</b>으로 보여요.<br>고을에서 금, 금에서 금, 금에서 고을까지 <b>한 칸이 10리</b>! 진짜 대동여지도의 길을 보고 보부상에게 거리를 알려 주세요.<br><small>한 문제에 ' + QTIME + '초. 틀리거나 시간이 지나면 ❤ 하나를 잃어요.</small>',
            '길 재기 시작', startMeasure);
    }

    // ---------- ② 10리 점으로 거리 재기 ----------
    let roadOrder = [];
    function startMeasure() {
        overlay.classList.remove('show-panel');
        overlay.classList.add('measuring');
        $('.dd-face').src = 'dd_peddler.webp';
        roadOrder = ROADS.map((_, i) => i);
        for (let i = roadOrder.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [roadOrder[i], roadOrder[j]] = [roadOrder[j], roadOrder[i]]; }
        roadOrder = roadOrder.slice(0, 3);   // 판마다 길 3개를 무작위로
        if (window.__ddRoads) roadOrder = window.__ddRoads.slice(0, 3);   // 점검용
        q = 0;
        mode = 'measure';
        resize();
        newQuestion();
        startLoop();
    }
    function newQuestion() {
        const r = ROADS[roadOrder[q]], n = r.n;
        quiz = { n, r, answered: false };
        left = QTIME;
        mode = 'measure';
        counting = null;
        const opts = [n * 10, (n - 1) * 10, (n + 1) * 10];
        for (let i = opts.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [opts[i], opts[j]] = [opts[j], opts[i]]; }
        overlay.dataset.answer = n * 10;
        overlay.dataset.question = q + 1;
        const box = $('.dd-choices');
        box.innerHTML = '';
        opts.forEach(v => {
            const b = document.createElement('button');
            b.type = 'button';
            b.className = 'dd-choice';
            b.textContent = v + '리';
            b.dataset.v = v;
            b.addEventListener('click', () => answer(v, b));
            box.appendChild(b);
        });
        say(`<b>보부상:</b> "${r.a}에서 ${r.b}까지 가려 하오. 지도로 재면 몇 리요?"<br><small>밝게 보이는 길에서 짧은 금을 찾아 칸을 세어 보세요. 한 칸이 10리예요.</small>`);
        status();
    }
    function answer(v, b) {
        if (mode !== 'measure' || !quiz || quiz.answered) return;
        quiz.answered = true;
        const right = v === quiz.n * 10;
        overlay.querySelectorAll('.dd-choice').forEach(x => { x.disabled = true; if (+x.dataset.v === quiz.n * 10) x.classList.add('right'); });
        if (right) {
            rightQ++;
            sfx('success');
            if (window.miniKit) window.miniKit.ok(b);
            if (fxOn()) flash = 0.3;
            say(`<b>맞아요!</b> 금이 ${quiz.n - 1}개, 칸이 ${quiz.n}개이니 지도로 재면 <b>${quiz.n * 10}리</b>예요.`);
        } else {
            lives--;
            if (window.miniKit) window.miniKit.bad($('.dd-box')); else sfx('crisis');
            sfx('impact');
            hurt = 1;
            if (fxOn()) shake = 10;
            if (b) b.classList.add('wrong');
            const why = v === (quiz.n - 1) * 10 ? '금의 개수만 세면 한 칸이 모자라요. 고을에서 첫 금까지도 10리예요!'
                : v === (quiz.n + 1) * 10 ? '두 고을까지 점으로 세면 한 칸이 넘쳐요. 금과 금 <b>사이 칸</b>을 세요!'
                : '시간이 다 됐어요!';
            say(`${why} 정답은 <b>${quiz.n * 10}리</b>.`);
        }
        counting = { t: 0 };
        mode = 'count';
        status();
        setTimeout(() => {
            if (lives <= 0) return fail('보부상이 길을 잃었다', '거리를 잘못 알려 주어 보부상이 엉뚱한 곳에서 날이 저물었어요.');
            q++;
            if (q >= roadOrder.length) result();
            else newQuestion();
        }, 600 + quiz.n * 450 + 1400);
    }

    // ---------- 그리기 ----------
    function layout() {
        const pad = 10;
        let bh = FH - pad * 2, bw = bh * IW / IH;
        const maxW = W * (W < FH ? 0.5 : 0.42);       // 세로 화면에서는 지도를 조금 더 크게
        if (bw > maxW) { bw = maxW; bh = bw * IH / IW; }
        board = { x: pad + 4, y: (FH - bh) / 2, w: bw, h: bh, k: bw / IW };
        const tx = board.x + bw + pad * 2, tw = W - tx - pad, ty = pad + 22, th = FH - ty - pad;
        const cols = tw > 460 ? 2 : 1, rows = Math.ceil(PIECES.length / cols);
        const cw = tw / cols, ch = th / rows;
        cells = order.map((pi, n) => {
            const p = PIECES[pi];
            const c = { p: pi, x: tx + (n % cols) * cw, y: ty + Math.floor(n / cols) * ch, w: cw, h: ch };
            const pw = p.x1 - p.x0, ph = p.y1 - p.y0;
            const k = Math.min((cw - 14) / pw, (ch - 14) / ph);
            c.iw = pw * k; c.ih = ph * k; c.ix = c.x + (cw - c.iw) / 2; c.iy = c.y + (ch - c.ih) / 2;
            return c;
        });
        timerBar = { x: tx, y: pad, w: tw, h: 12 };
    }
    let timerBar = null;
    function makeShadow() {
        if (!ok() || shadow) return;
        shadow = document.createElement('canvas');
        shadow.width = IW; shadow.height = IH;
        const s = shadow.getContext('2d');
        s.drawImage(MAP, 0, 0);
        s.globalCompositeOperation = 'source-in';
        s.fillStyle = '#7c5a2c';
        s.fillRect(0, 0, IW, IH);
    }
    function piece(p, dx, dy, dw, dh, open = 1, alpha = 1) {
        if (!ok()) return;
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.imageSmoothingEnabled = true;
        if (open >= 1) {
            ctx.drawImage(MAP, p.x0, p.y0 + 0.7, p.x1 - p.x0, p.y1 - p.y0 - 1.4, dx, dy, dw, dh);   // 옆 층이 한 줄 묻어나지 않게
        } else {
            // 병풍처럼 접힌 면이 왼쪽부터 촤르륵 펼쳐진다
            const k = dw / (p.x1 - p.x0);
            for (let sx = p.x0, j = 0; sx < p.x1; sx += PANEL, j++) {
                const sw = Math.min(PANEL, p.x1 - sx);
                const x = dx + (sx - p.x0) * k * open;
                ctx.drawImage(MAP, sx, p.y0 + 0.7, sw, p.y1 - p.y0 - 1.4, x, dy, sw * k * open + 0.5, dh);
                ctx.fillStyle = j % 2 ? `rgba(60, 40, 20, ${0.45 * (1 - open)})` : `rgba(255, 250, 230, ${0.25 * (1 - open)})`;
                ctx.fillRect(x, dy, sw * k * open + 0.5, dh);
            }
        }
        ctx.restore();
    }
    function drawBoard() {
        const b = board;
        ctx.fillStyle = '#efe2c2';
        ctx.fillRect(b.x - 4, b.y - 4, b.w + 8, b.h + 8);
        ctx.strokeStyle = '#7c4a21'; ctx.lineWidth = 3;
        ctx.strokeRect(b.x - 4, b.y - 4, b.w + 8, b.h + 8);
        PIECES.forEach(p => {
            const y = b.y + p.y0 * b.k, h = (p.y1 - p.y0) * b.k;
            if (!p.placed) {
                if (shadow) { ctx.globalAlpha = hover === p.i ? 0.5 : 0.22; ctx.drawImage(shadow, 0, p.y0, IW, p.y1 - p.y0, b.x, y, b.w, h); ctx.globalAlpha = 1; }
                if (hover === p.i) { ctx.fillStyle = 'rgba(250, 204, 21, 0.25)'; ctx.fillRect(b.x, y, b.w, h); }
                ctx.setLineDash([6, 5]);
                ctx.strokeStyle = hover === p.i ? '#ca8a04' : 'rgba(124, 74, 33, 0.55)';
                ctx.lineWidth = hover === p.i ? 3 : 1.5;
                ctx.strokeRect(b.x + 1, y + 1, b.w - 2, h - 2);
                ctx.setLineDash([]);
            } else {
                const u = unf.find(u => u.p === p.i);
                const open = u ? ease(Math.min(1, u.t / 0.7)) : 1;
                piece(p, b.x + p.x0 * b.k, y, (p.x1 - p.x0) * b.k, h, open);
            }
            // 층 번호
            ctx.font = `800 ${Math.max(11, Math.min(15, h * 0.18))}px sans-serif`;
            ctx.textAlign = 'left'; ctx.textBaseline = 'top';
            ctx.fillStyle = p.placed ? 'rgba(124, 74, 33, 0.6)' : '#7c4a21';
            ctx.fillText(`${p.a + 1}~${p.b}층`, b.x + 4, y + 4);
        });
    }
    function drawTray() {
        if (timerBar) {
            const t = timerBar, f = Math.max(0, left / TIME1);
            ctx.fillStyle = 'rgba(28, 25, 23, 0.25)'; ctx.fillRect(t.x, t.y, t.w, t.h);
            ctx.fillStyle = f < 0.25 ? (Math.floor(clock * 4) % 2 ? '#ef4444' : '#fde047') : '#b45309';
            ctx.fillRect(t.x, t.y, t.w * f, t.h);
        }
        cells.forEach(c => {
            const p = PIECES[c.p];
            ctx.fillStyle = 'rgba(124, 74, 33, 0.08)';
            ctx.fillRect(c.x + 4, c.y + 4, c.w - 8, c.h - 8);
            if (p.placed || (drag && drag.p === c.p) || backs.some(b => b.p === c.p)) return;
            ctx.save();
            ctx.shadowColor = 'rgba(0, 0, 0, 0.35)'; ctx.shadowBlur = 8; ctx.shadowOffsetY = 4;
            piece(p, c.ix, c.iy, c.iw, c.ih);
            ctx.restore();
        });
        backs.forEach(b => {
            const c = cells.find(c => c.p === b.p), e = ease(Math.min(1, b.t / 0.35));
            piece(PIECES[b.p], b.fx + (c.ix - b.fx) * e, b.fy + (c.iy - b.fy) * e, b.fw + (c.iw - b.fw) * e, b.fh + (c.ih - b.fh) * e);
        });
        if (drag) {
            const p = PIECES[drag.p];
            ctx.save();
            ctx.shadowColor = 'rgba(0, 0, 0, 0.5)'; ctx.shadowBlur = 16; ctx.shadowOffsetY = 8;
            piece(p, drag.x - drag.ox, drag.y - drag.oy - 4, drag.w, drag.h, 1, 0.92);
            ctx.restore();
        }
    }
    function drawMeasure() {
        if (!quiz) return;
        const r = quiz.r;
        ctx.fillStyle = '#e9dcb8';
        ctx.fillRect(0, 0, W, FH);
        // 길 둘레만 잘라 화면 비율에 맞춰 크게 보여 준다
        const pad = 22, m = 120;
        let sx0 = Math.max(0, Math.min(...r.path.map(p => p[0])) - m), sx1 = Math.min(r.w, Math.max(...r.path.map(p => p[0])) + m);
        let sy0 = Math.max(0, Math.min(...r.path.map(p => p[1])) - m), sy1 = Math.min(r.h, Math.max(...r.path.map(p => p[1])) + m);
        const A = (W - pad * 2) / (FH - pad * 2);
        const grow = (a0, a1, want, max) => { const d = Math.max(0, want - (a1 - a0)) / 2; a0 -= d; a1 += d; if (a0 < 0) { a1 -= a0; a0 = 0; } if (a1 > max) { a0 -= a1 - max; a1 = max; } return [Math.max(0, a0), Math.min(max, a1)]; };
        if ((sx1 - sx0) / (sy1 - sy0) < A) [sx0, sx1] = grow(sx0, sx1, (sy1 - sy0) * A, r.w);
        else [sy0, sy1] = grow(sy0, sy1, (sx1 - sx0) / A, r.h);
        const sw = sx1 - sx0, sh = sy1 - sy0;
        const k = Math.min((W - pad * 2) / sw, (FH - pad * 2) / sh);
        const ox = (W - sw * k) / 2, oy = (FH - sh * k) / 2 + 8;
        const P = r.path.map(([x, y]) => ({ x: ox + (x - sx0) * k, y: oy + (y - sy0) * k }));
        if (r.im.complete && r.im.naturalWidth) {
            ctx.imageSmoothingEnabled = true;
            ctx.drawImage(r.im, sx0, sy0, sw, sh, ox, oy, sw * k, sh * k);
        }
        // 길 둘레만 밝게 두고 나머지는 어둡게(금은 덮지 않는다)
        if (!shade || shade.width !== canvas.width || shade.height !== canvas.height) {
            shade = document.createElement('canvas');
        }
        shade.width = canvas.width; shade.height = canvas.height;
        const g = shade.getContext('2d');
        g.setTransform(dpr, 0, 0, dpr, 0, 0);
        g.fillStyle = 'rgba(40, 28, 16, 0.45)';
        g.fillRect(ox, oy, sw * k, sh * k);
        g.globalCompositeOperation = 'destination-out';
        g.lineCap = 'round'; g.lineJoin = 'round';
        g.lineWidth = Math.max(46, 90 * k);
        g.beginPath(); P.forEach((p, i) => i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y)); g.stroke();
        ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(shade, 0, 0); ctx.restore();
        ctx.strokeStyle = '#7c4a21'; ctx.lineWidth = 3;
        ctx.strokeRect(ox, oy, sw * k, sh * k);
        const s = Math.min(W, FH);
        // 고을 이름
        tag(P[0], P[2], `${r.a}(${r.ah})`, '#1d4ed8', s, k);
        tag(P[P.length - 1], P[P.length - 3], `${r.b}(${r.bh})`, '#15803d', s, k);
        // 세어 보기: 고을 → 금 → 금 → 고을, 칸마다 10, 20, 30
        if (counting) {
            const stops = [0, ...r.ticks, P.length - 1];
            const shown = Math.min(quiz.n, Math.floor(counting.t / 0.45));
            ctx.lineCap = 'round';
            for (let i = 0; i < shown; i++) {
                const part = P.slice(stops[i], stops[i + 1] + 1);
                ctx.strokeStyle = 'rgba(250, 204, 21, 0.75)'; ctx.lineWidth = Math.max(6, 14 * k);
                ctx.beginPath(); part.forEach((p, j) => j ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)); ctx.stroke();
                const mid = half(part);
                text(`${(i + 1) * 10}리`, mid.x + s * 0.03, mid.y - s * 0.015, '#fde047', s * 0.045);
            }
            r.ticks.forEach((t, i) => {
                if (i >= shown) return;
                const p = P[t];
                ctx.strokeStyle = '#dc2626'; ctx.lineWidth = 3;
                ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(12, 26 * k), 0, Math.PI * 2); ctx.stroke();
            });
        }
        // 위쪽 시간 막대
        const f = Math.max(0, left / QTIME);
        ctx.fillStyle = 'rgba(28, 25, 23, 0.3)'; ctx.fillRect(10, 8, W - 20, 10);
        ctx.fillStyle = f < 0.3 ? (Math.floor(clock * 4) % 2 ? '#ef4444' : '#fde047') : '#b45309';
        ctx.fillRect(10, 8, (W - 20) * (counting ? 0 : f), 10);
    }
    let shade = null;
    function half(part) {                       // 꺾인 길의 한가운데
        const len = [0];
        for (let i = 1; i < part.length; i++) len.push(len[i - 1] + Math.hypot(part[i].x - part[i - 1].x, part[i].y - part[i - 1].y));
        const h = len[len.length - 1] / 2;
        for (let i = 1; i < part.length; i++) if (len[i] >= h) {
            const t = (h - len[i - 1]) / (len[i] - len[i - 1] || 1);
            return { x: part[i - 1].x + (part[i].x - part[i - 1].x) * t, y: part[i - 1].y + (part[i].y - part[i - 1].y) * t };
        }
        return part[0];
    }
    // 고을 동그라미와 이름: 이름은 길이 나가는 반대쪽에 둔다
    function tag(p, toward, t, color, s, k) {
        const rad = Math.max(16, 40 * k);
        ctx.strokeStyle = color; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(p.x, p.y, rad, 0, Math.PI * 2); ctx.stroke();
        const dx = p.x - toward.x, dy = p.y - toward.y, L = Math.hypot(dx, dy) || 1;
        const size = s * 0.042;
        ctx.font = `900 ${Math.max(14, Math.round(size))}px sans-serif`;
        const tw = ctx.measureText(t).width;
        let x = p.x + dx / L * (rad + tw / 2 + 6), y = p.y + dy / L * (rad + size * 0.8) + size * 0.4;
        const cx = Math.max(tw / 2 + 6, Math.min(W - tw / 2 - 6, x));
        if (Math.abs(cx - x) > tw * 0.3) {   // 옆에 자리가 없으면 고을 위나 아래에
            const down = p.y + rad + size * 1.2 < FH - 6;
            x = Math.max(tw / 2 + 6, Math.min(W - tw / 2 - 6, p.x));
            y = down ? p.y + rad + size * 1.15 : p.y - rad - 6;
        } else x = cx;
        y = Math.max(size + 24, Math.min(FH - 6, y));
        text(t, x, y, '#fff', size, color);
    }
    function text(t, x, y, color, size, stroke = 'rgba(28, 25, 23, 0.9)') {
        ctx.font = `900 ${Math.max(14, Math.round(size))}px sans-serif`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
        ctx.lineWidth = 5; ctx.strokeStyle = stroke;
        ctx.strokeText(t, x, y);
        ctx.fillStyle = color; ctx.fillText(t, x, y);
    }
    const ease = t => 1 - Math.pow(1 - t, 3);
    function pop(t, x, y, color, size = 1) { pops.push({ t: 0, text: t, x, y, color, size }); }

    function draw() {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, W, FH);
        ctx.save();
        if (shake > 0) ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
        if (overlay.classList.contains('measuring')) drawMeasure();
        else { makeShadow(); drawBoard(); drawTray(); }
        pops.forEach(p => {
            ctx.globalAlpha = Math.min(1, (1.4 - p.t) * 2);
            text(p.text, p.x, p.y - p.t * 30, p.color, Math.max(18, FH * 0.04) * p.size * (p.t < 0.12 ? 1.5 - p.t * 4 : 1));
            ctx.globalAlpha = 1;
        });
        ctx.restore();
        if (flash > 0) { ctx.fillStyle = `rgba(255, 255, 255, ${Math.min(0.5, flash)})`; ctx.fillRect(0, 0, W, FH); }
        if (hurt > 0) { ctx.fillStyle = `rgba(220, 38, 38, ${Math.min(0.35, hurt * 0.5)})`; ctx.fillRect(0, 0, W, FH); }
    }

    function update(dt) {
        clock += dt;
        shake = Math.max(0, shake - dt * 40);
        hurt = Math.max(0, hurt - dt * 2);
        flash = Math.max(0, flash - dt * 2);
        unf.forEach(u => { u.t += dt; });
        backs.forEach(b => { b.t += dt; });
        backs = backs.filter(b => b.t < 0.35);
        pops.forEach(p => { p.t += dt; });
        pops = pops.filter(p => p.t < 1.4);
        if (counting) counting.t += dt;
        if (mode === 'assemble') {
            const before = Math.ceil(left);
            left -= dt;
            if (Math.ceil(left) !== before) status();
            if (left <= 0) { left = 0; drag = null; fail('해가 저물었다', '시간 안에 지도첩을 다 맞추지 못했어요.'); }
        } else if (mode === 'measure') {
            const before = Math.ceil(left);
            left -= dt;
            if (Math.ceil(left) !== before) status();
            if (left <= 0) { left = 0; answer(null, null); }
        }
    }

    function say(html) { $('.dd-msg').innerHTML = html; }
    function status() {
        const measuring = overlay.classList.contains('measuring');
        $('.dd-step').textContent = measuring ? `길 ${Math.min(q + 1, 3)} / 3` : `지도첩 ${placed} / ${PIECES.length}`;
        $('.dd-time').textContent = (mode === 'assemble' || mode === 'measure') ? `⏳ ${Math.max(0, Math.ceil(left))}초` : '';
        $('.dd-lives').textContent = '❤️'.repeat(Math.max(0, lives)) + '🤍'.repeat(LIVES - Math.max(0, lives));
        overlay.dataset.mode = mode;
        overlay.dataset.lives = lives;
    }

    function resize() {
        const box = $('.dd-field').getBoundingClientRect();
        dpr = Math.min(window.devicePixelRatio || 1, 2);
        W = box.width; FH = box.height;
        canvas.width = Math.round(W * dpr);
        canvas.height = Math.round(FH * dpr);
        layout();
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
    window.addEventListener('resize', () => {
        if (!overlay || !overlay.classList.contains('on') || mode === 'idle') return;
        resize();                                   // 길은 화면 비율로 저장되어 그대로 쓴다
    });

    // 실패하면 다시 하지 않고 실제 결말로 간다
    function fail(title, text) {
        mode = 'ending';
        status();
        sfx('fail');
        setTimeout(() => {
            panel('💢', title, `${text}<br><b>대동여지도는 끝내 완성되지 못했어요.</b>`, '결말 보기 ▶', () => { close(); renderScene('end_daedong_fail'); });
            if (window.miniKit) window.miniKit.retry($('.dd-panel button'), () => { close(); window.startMinigame('daedong_game', next); });
        }, 900);
    }

    // 성공하면 완성한 대동여지도를 한 번 크게 보여 준 뒤 결과 창으로 간다 (그림을 누르거나 단추를 누르면 넘어간다)
    function result() {
        sfx('win');
        if (!ok()) return resultPanel();
        panel('<img class="dd-bigmap" src="dd_map.webp" alt="완성한 대동여지도">', '대동여지도가 완성되었다!',
            '22첩을 모두 이어 붙인 모습이에요.', '계속하기 ▶', resultPanel);
        $('.dd-panel-pic').onclick = resultPanel;
    }
    function resultPanel() {
        $('.dd-panel-pic').onclick = null;
        const n = lives >= 3 ? 3 : (lives === 2 ? 2 : 1);
        if (window.miniKit) window.miniKit.save('daedong_game', n);
        const star = window.miniKit ? window.miniKit.starsHtml(n, '❤ 3개 그대로면 ★★★, 2개면 ★★, 1개면 ★') : '';
        panel(kim, '대동여지도 완성',
            `${star}한 번에 맞춘 지도첩 <b>${Math.max(0, PIECES.length - wrongs)}</b> / ${PIECES.length} · 맞힌 길 <b>${rightQ}</b> / 3<br>대동여지도는 1861년 김정호가 <b>목판</b>으로 찍어 낸 <b>22첩</b>의 전국 지도예요. 산은 이어진 <b>산줄기</b>로 그리고, 길에는 <b>10리마다 점</b>을 찍고, 고을·역·봉수 같은 것은 <b>지도표</b>의 기호로 나타냈어요. 접으면 책처럼 들고 다닐 수 있어 누구나 쓰기 편했지요.<br><small>김정호가 전국을 걸어 다니고 백두산을 오르내리며 지도를 만들었다는 이야기는 근거가 거의 없다고 해요. 흥선 대원군이 목판을 불태웠다는 이야기도 근거가 없어요. 목판이 지금도 국립중앙박물관 등에 남아 있거든요.</small>`,
            '진행하기 ▶', finish);
    }

    function close() {
        mode = 'idle';
        stopLoop();
        if (overlay) overlay.classList.remove('on', 'show-panel', 'measuring');
        lockBodyScroll(false, 'daedong');
    }
    function finish() {
        close();
        renderScene(next);
    }

    const original = window.startMinigame;
    window.startMinigame = function (type, nextScene) {
        if (type !== 'daedong_game') return original(type, nextScene);
        if (!overlay) build();
        next = nextScene;
        overlay.classList.add('on');
        lockBodyScroll(true, 'daedong');
        intro();
    };
    // 점검용: 조각과 칸의 화면 위치
    window.daedongDebug = () => ({ board, cells: cells.map(c => ({ p: c.p, x: c.ix + c.iw / 2, y: c.iy + c.ih / 2 })), pieces: PIECES.map(p => ({ i: p.i, placed: !!p.placed, y: board.y + (p.y0 + p.y1) / 2 * board.k, x: board.x + (p.x0 + p.x1) / 2 * board.k })), mode });
})();
