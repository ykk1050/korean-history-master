// 서희 미니게임: 거란 장수 소손녕의 말에 꼭 맞는 반박 카드를 향이 다 타기 전에 내는 외교 담판.
// 내용 근거: 한국민족문화대백과사전 「서희」, 한국학중앙연구원 「서희: 담판으로 거란을 물리치다」
(() => {
    const START = 50;                // 기세(0이면 담판이 깨짐, 100이면 고려가 꽉 잡음)
    const WRONG = 25;                // 엉뚱한 말을 하면 잃는 기세(두 번 틀리면 처음 기세가 다 사라짐)
    const LATE = 30;                 // 향이 다 타도록 대답을 못 하면 잃는 기세
    // ok: 맞는 카드. 나머지는 땅을 내주거나 겁먹거나 엉뚱한 말
    const ROUNDS = [
        {
            time: 17,
            say: '나는 큰 나라의 귀한 사람이다. 뜰에서 내게 절을 올려라!', yes: '으음… 좋다. 마주 앉아 이야기하자.',
            cards: [
                { t: '대등한 예법', d: '뜰에서 절하는 것은 신하가 임금께 하는 예법이오. 두 나라 대신이 만났으니 마주 앉읍시다.', ok: true },
                { t: '절을 한다', d: '거란은 큰 나라이고 장군은 귀한 분이니, 뜰에 엎드려 절을 올리는 것이 마땅하오.', r: '하하하! 역시 작은 나라의 신하로구나. 어서 엎드려라!' },
                { t: '땅을 바친다', d: '절은 못 하겠소. 그 대신 서경 북쪽 땅을 떼어 드릴 테니 화를 풀어 주시오.', r: '절은 못 해도 땅은 내놓겠다? 좋다, 그 땅부터 받아 가겠다!' },
                { t: '돌아간다', d: '절을 하라니 기분이 나쁘오. 담판은 그만두고 지금 바로 개경으로 돌아가겠소.', r: '돌아가겠다고? 그럼 우리 군대가 개경까지 따라가 주마!' }
            ]
        },
        {
            time: 16,
            say: '고려는 신라 땅에서 일어났다. 고구려의 옛 땅은 우리 거란의 것이다!', yes: '으음… 고려라는 이름이 그런 뜻이었나.',
            cards: [
                { t: '고구려를 이은 나라', d: '우리나라가 바로 고구려를 이었소. 그래서 이름을 고려라 하고 평양을 서울로 삼았소.', ok: true },
                { t: '신라를 이은 나라', d: '맞소. 고려는 신라 땅에서 일어났으니 신라를 이은 나라라고 해야 하오.', r: '스스로 신라를 이었다고 하는구나. 그럼 고구려 옛 땅은 우리 것이 맞다!' },
                { t: '고구려 땅을 바친다', d: '고구려의 옛 땅이 거란 것이라면, 그 땅은 모두 거란에 돌려 드리겠소.', r: '순순히 내놓겠다니 고맙구나. 당장 그 땅에서 물러나라!' },
                { t: '상관없다', d: '고구려는 이미 오래전에 망했으니, 그 땅이 누구 것이든 우리와는 상관없소.', r: '상관없다고? 그럼 그 땅은 우리가 가져가도 되겠군!' }
            ]
        },
        {
            time: 15,
            say: '그런데도 고려가 우리 땅을 넘보고 있지 않느냐!', yes: '그, 그건… 할 말이 없구나.',
            cards: [
                { t: '동경도 우리 땅', d: '땅으로 따지면 거란의 동경(요양)도 옛 고구려 땅이니 우리 땅이라 해야 하오.', ok: true },
                { t: '잘못을 빈다', d: '우리가 잘못했소. 그 땅은 거란 땅이 맞으니 이번 한 번만 용서해 주시오.', r: '잘못을 알았다면 말로만 빌지 말고 땅으로 갚아라!' },
                { t: '땅을 떼어 준다', d: '땅을 넘본 것이 미안하니, 사과하는 뜻으로 서경 북쪽 땅을 떼어 드리겠소.', r: '하하, 사과로 땅을 주다니! 그 정도로는 모자라다. 더 내놓아라!' },
                { t: '모른 척', d: '우리는 그런 일을 전혀 모르오. 괜한 트집을 잡지 말고 그냥 돌아가시오.', r: '모른 척하겠다? 그렇다면 칼로 똑똑히 알려 주마!' }
            ]
        },
        {
            time: 14,
            say: '우리와 땅을 맞대고 있으면서, 어찌 바다 건너 송나라만 섬기느냐?', yes: '여진이 길을 막고 있었단 말이냐…',
            cards: [
                { t: '여진이 길을 막음', d: '압록강 안팎도 우리 땅인데 여진이 가로막고 있어 거란에 오갈 수가 없었소.', ok: true },
                { t: '송과 함께 친다', d: '송나라와 힘을 합쳐 언젠가 거란을 치려고 송나라를 섬기는 것이오.', r: '역시 송과 짜고 우리를 치려 했구나! 절대 용서할 수 없다!' },
                { t: '송이 더 세다', d: '송나라가 거란보다 땅도 넓고 힘도 세니, 송나라를 섬기는 것이 이득이오.', r: '송나라가 더 세다고? 그럼 우리 80만 대군부터 이겨 보아라!' },
                { t: '송의 신하', d: '거란이 뭐라 하든 고려는 앞으로도 송나라의 신하로만 지내겠소.', r: '끝까지 송나라만 섬기겠다면, 고려는 이제 우리의 적이다!' }
            ]
        },
        {
            time: 13,
            say: '80만 대군이 와 있다! 항복하지 않으면 모두 쓸어버리겠다!', yes: '좋다… 그 말을 황제 폐하께 전하겠다.',
            cards: [
                { t: '여진을 쫓고 국교', d: '여진을 쫓아내고 옛 땅을 되찾아 성을 쌓고 길이 통하면, 어찌 거란과 오가지 않겠소?', ok: true },
                { t: '항복한다', d: '80만 대군이라니 이길 수가 없소. 항복할 테니 백성들 목숨만 살려 주시오.', r: '항복이라고? 좋다. 고려 왕부터 내 앞에 무릎 꿇게 하라!' },
                { t: '땅을 떼어 준다', d: '싸우고 싶지 않소. 서경 북쪽 땅을 떼어 드릴 테니 군대를 물려 주시오.', r: '땅 조금 받고 물러갈 줄 알았느냐? 어림없다!' },
                { t: '무작정 싸운다', d: '말은 필요 없소. 고려 군사가 끝까지 싸워 거란 군대를 모두 물리치겠소!', r: '큰소리는 그만! 80만 대군 앞에서 얼마나 버티나 보자!' }
            ]
        }
    ];
    const LATE_LINES = ['왜 대답이 없느냐? 할 말이 없는 게로구나!', '꿀 먹은 벙어리로군. 고려에는 말할 사람도 없느냐?', '대답을 못 하는 걸 보니 내 말이 맞구나!'];

    let overlay, next, round = 0, power = START, fast = 0, left = 0, total = 0, state = 'idle';
    let raf = null, last = 0, wait = null, typing = null, slips = 0;
    const $ = sel => overlay.querySelector(sel);
    const sfx = name => { if (window.gameSfx) window.gameSfx(name); };
    const fx = () => !window.gameFxOn || window.gameFxOn();
    const shuffle = a => {
        for (let i = a.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [a[i], a[j]] = [a[j], a[i]];
        }
        return a;
    };

    function build() {
        overlay = document.createElement('div');
        overlay.id = 'seohee-overlay';
        overlay.innerHTML = `
            <div class="sh-box">
                <div class="sh-top"><strong>🗣️ 서희의 외교 담판</strong><span class="sh-round"></span></div>
                <div class="sh-play">
                    <div class="sh-stage">
                        <div class="sh-meter" aria-label="담판의 기세">
                            <span class="sh-side k">거란</span>
                            <div class="sh-bar"><b class="sh-knob"></b></div>
                            <span class="sh-side g">고려</span>
                        </div>
                        <img class="sh-p sh-son" src="sh_sosonnyeong.webp" alt="소손녕">
                        <img class="sh-p sh-seo" src="sh_seohee.webp?v=0.070" alt="서희">
                        <span class="sh-name son">소손녕</span><span class="sh-name seo">서희</span>
                        <div class="sh-say son"><p></p><em></em><div class="sh-timer"><span>향</span><i></i></div></div>
                        <div class="sh-say seo"><p></p></div>
                        <div class="sh-sprite sh-lines"></div>
                        <div class="sh-sprite sh-crit"></div>
                        <div class="sh-stamp"></div>
                    </div>
                    <div class="sh-hand"></div>
                </div>
                <div class="sh-panel"><div class="sh-panel-pic"></div><h2></h2><p></p><button type="button"></button></div>
            </div>`;
        document.body.appendChild(overlay);
    }

    function panel(pic, title, text, label, action) {
        stopTimer();
        overlay.classList.add('show-panel');
        $('.sh-panel-pic').textContent = pic;
        $('.sh-panel h2').textContent = title;
        $('.sh-panel p').innerHTML = text;
        { const r = $('.sh-panel .mk-retry'); if (r) r.remove(); }
        const b = $('.sh-panel button');
        b.textContent = label;
        b.onclick = action;
    }

    function intro() {
        panel('📜', '서희, 담판에 나서다',
            '993년, 거란 장수 <b>소손녕</b>이 군대를 이끌고 쳐들어와 땅을 내놓으라고 합니다.<br>조정에서는 땅을 떼어 주자는 말까지 나왔지만, <b>서희</b>가 담판에 나섰어요.<br>소손녕의 말에 꼭 맞는 <b>반박 카드</b>를 골라 내세요.<br><small>향이 다 타기 전에! 엉뚱한 말을 하거나 늦으면 거란 쪽으로 크게 밀려요.<br>마지막 반박이 끝났을 때 기세가 <b>고려 쪽(오른쪽)</b>으로 넘어와 있어야 담판에 성공해요.</small>',
            '담판 시작', begin);
    }

    function begin() {
        round = 0;
        power = START;
        fast = 0;
        slips = 0;
        overlay.classList.remove('show-panel');
        clearFx();
        meter();
        ask();
    }

    function meter() {
        $('.sh-knob').style.left = `${Math.max(0, Math.min(100, power))}%`;
        $('.sh-bar').classList.toggle('low', power <= 30);
        $('.sh-round').textContent = `담판 ${Math.min(round + 1, ROUNDS.length)} / ${ROUNDS.length}`;
    }

    // 소손녕이 말하고, 다 말한 뒤에 향이 타기 시작한다
    function ask() {
        const r = ROUNDS[round];
        state = 'talk';
        clearTimeout(wait);
        clearInterval(typing);
        meter();
        $('.sh-say.seo').classList.remove('on', 'wrong');
        $('.sh-son').classList.remove('hit');
        $('.sh-say.son em').textContent = '';
        const p = $('.sh-say.son p');
        p.textContent = '';
        let i = 0;
        typing = setInterval(() => {
            i = Math.min(r.say.length, i + 2);
            p.textContent = r.say.slice(0, i);
            if (i >= r.say.length) { clearInterval(typing); deal(); }
        }, 45);
        $('.sh-hand').innerHTML = '';
        setTimer(1);
    }

    function deal() {
        const r = ROUNDS[round];
        const hand = $('.sh-hand');
        hand.innerHTML = '';
        shuffle(r.cards.slice()).forEach((c, i) => {
            const b = document.createElement('button');
            b.type = 'button';
            b.className = 'sh-card';
            b.style.animationDelay = `${i * 0.07}s`;
            b.innerHTML = `<b>${c.t}</b><span>${c.d}</span>`;
            b.card = c;
            b.addEventListener('pointerdown', grab);
            b.addEventListener('click', e => { if (e.detail === 0) play(b); });   // 키보드(PC)
            hand.appendChild(b);
        });
        overlay.dataset.answer = [...hand.children].findIndex(b => b.card.ok);
        sfx('cardput');
        state = 'think';
        total = left = r.time;
        startTimer();
    }

    // 카드는 눌러도, 위로 끌어 올려도 낸다
    function grab(e) {
        if (state !== 'think' || e.currentTarget.disabled) return;
        e.preventDefault();
        const card = e.currentTarget, sx = e.clientX, sy = e.clientY;
        let moved = false;
        const move = ev => {
            if (ev.pointerId !== e.pointerId) return;
            const dx = ev.clientX - sx, dy = ev.clientY - sy;
            if (!moved && Math.hypot(dx, dy) < 10) return;
            moved = true;
            card.classList.add('drag');
            card.style.transform = `translate(${dx}px, ${dy}px) rotate(${dx / 30}deg)`;
        };
        const up = ev => {
            if (ev.pointerId !== e.pointerId) return;
            window.removeEventListener('pointermove', move);
            window.removeEventListener('pointerup', up);
            window.removeEventListener('pointercancel', up);
            card.classList.remove('drag');
            card.style.transform = '';
            if (ev.type !== 'pointerup') return;
            const top = $('.sh-hand').getBoundingClientRect().top;
            if (!moved || ev.clientY < top) play(card);
        };
        window.addEventListener('pointermove', move);
        window.addEventListener('pointerup', up);
        window.addEventListener('pointercancel', up);
    }

    function play(card) {
        if (state !== 'think' || card.disabled) return;
        if (card.card.ok) return win(card);
        card.disabled = true;
        card.classList.add('bad');
        const seo = $('.sh-say.seo');
        seo.querySelector('p').textContent = card.card.d;
        seo.classList.add('on', 'wrong');
        clearTimeout(seo.hide);
        seo.hide = setTimeout(() => seo.classList.remove('on', 'wrong'), 1800);
        lose(card.card.r, WRONG);
    }

    // 실패 창: 결말 보기 옆에 「이 게임만 다시 해 보기」
    function retryBtn() {
        if (window.miniKit) window.miniKit.retry($('.sh-panel button'), () => { close(); window.startMinigame('seohee_game', next); });
    }

    function lose(text, amount) {
        power -= amount;
        slips++;
        delta(-amount);
        if (window.miniKit) window.miniKit.bad(null); else sfx('crisis');
        $('.sh-say.son em').textContent = text;
        const son = $('.sh-son');
        son.classList.remove('angry');
        void son.offsetWidth;
        son.classList.add('angry');
        shake('hurt');
        meter();
        if (power > 0) return;
        state = 'end';
        stopTimer();
        wait = setTimeout(() => {
            sfx('fail');
            panel('💢', '담판이 깨졌어요', '거란의 기세가 너무 세져서 소손녕이 자리를 박차고 나갔어요.<br>땅을 내주거나 겁을 먹으면 거란은 더 많은 것을 요구해요.', '결말 보기 ▶', fall);
            retryBtn();
        }, 1100);
    }

    function win(card) {
        state = 'win';
        stopTimer();
        const quick = left / total > 0.5;
        if (quick) fast++;
        const gain = quick ? 20 : 10;
        power = Math.min(100, power + gain);
        [...$('.sh-hand').children].forEach(b => { if (b !== card) b.classList.add('gone'); });
        card.classList.add('thrown');
        sfx('cardput');
        const seo = $('.sh-say.seo');
        seo.querySelector('p').textContent = card.card.d;
        clearTimeout(seo.hide);
        seo.classList.remove('wrong');
        seo.classList.add('on');
        wait = setTimeout(() => {
            sfx('slam');
            if (window.gameFx) { const r = $('.sh-son').getBoundingClientRect(); window.gameFx.burst(r.left + r.width / 2, r.top + r.height * 0.35, { n: 10, dist: 60, color: ['#facc15', '#fff7d6'] }); }
            if (fx()) {
                sprite($('.sh-lines'), 'fx_lines.webp', 4, 7, 24);
                sprite($('.sh-crit'), 'fx_crit.webp', 6, 22, 30);
                shake('big');
            }
            const son = $('.sh-son');
            son.classList.remove('hit', 'angry');
            void son.offsetWidth;
            son.classList.add('hit');
            const stamp = $('.sh-stamp');
            stamp.textContent = quick ? '번뜩이는 반박!' : '논파!';
            stamp.classList.remove('on');
            void stamp.offsetWidth;
            stamp.classList.add('on');
            $('.sh-say.son em').textContent = ROUNDS[round].yes;
            meter();
            delta(gain);
            wait = setTimeout(() => {
                round++;
                if (round < ROUNDS.length) ask();
                else result();
            }, 2600);
        }, 350);
    }

    // pixelfx 그림 띠를 한 칸씩 넘겨 보여 준다
    // 지난 판의 글자·흔들림 표시를 지운다 (남아 있으면 화면이 다시 열릴 때 애니메이션이 또 재생된다)
    function clearFx() {
        $('.sh-stamp').classList.remove('on');
        $('.sh-stamp').textContent = '';
        overlay.querySelectorAll('.shake-big, .shake-hurt').forEach(el => el.classList.remove('shake-big', 'shake-hurt'));
        overlay.querySelectorAll('.sh-sprite').forEach(el => el.style.display = 'none');
    }
    function sprite(el, src, cols, n, fps) {
        const t0 = performance.now();
        el.style.backgroundImage = `url(${src})`;
        el.style.backgroundSize = `${cols * 100}% ${Math.ceil(n / cols) * 100}%`;
        el.style.display = 'block';
        const rows = Math.ceil(n / cols);
        const step = now => {
            const f = Math.floor((now - t0) / 1000 * fps);
            if (f >= n || !overlay.classList.contains('on')) { el.style.display = 'none'; return; }
            el.style.backgroundPosition = `${(f % cols) / (cols - 1) * 100}% ${Math.floor(f / cols) / Math.max(1, rows - 1) * 100}%`;
            requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
    }

    function delta(n) {
        const d = document.createElement('span');
        d.className = `sh-delta ${n > 0 ? 'up' : 'down'}`;
        d.textContent = n > 0 ? `고려 +${n} ▶` : `◀ 거란 ${-n}`;
        d.style.left = $('.sh-knob').style.left;
        $('.sh-bar').appendChild(d);
        setTimeout(() => d.remove(), 1300);
    }

    function shake(kind) {
        const box = $('.sh-stage');
        box.classList.remove('shake-big', 'shake-hurt');
        void box.offsetWidth;
        if (kind === 'big' || fx()) box.classList.add(`shake-${kind}`);
    }

    // ── 향(제한 시간) ──
    function setTimer(f) {
        const bar = $('.sh-timer i');
        bar.style.width = `${f * 100}%`;
        bar.parentElement.classList.toggle('hurry', f < 0.3);
        overlay.dataset.left = left.toFixed(2);
    }
    function startTimer() {
        stopTimer();
        last = 0;
        const tick = now => {
            if (state !== 'think' || !overlay.classList.contains('on')) { raf = null; return; }
            const dt = last ? Math.min((now - last) / 1000, 0.1) : 0;
            last = now;
            left -= dt;
            if (left <= 0) {
                left = total;           // 늦으면 기세를 잃고 향을 새로 피운다
                lose(LATE_LINES[Math.floor(Math.random() * LATE_LINES.length)], LATE);
                if (state !== 'think') { raf = null; return; }
            }
            setTimer(left / total);
            raf = requestAnimationFrame(tick);
        };
        raf = requestAnimationFrame(tick);
    }
    function stopTimer() {
        if (raf) cancelAnimationFrame(raf);
        raf = null;
    }

    function result() {
        state = 'end';
        if (power <= START) {          // 다 반박했어도 기세가 거란 쪽이면 담판은 실패
            sfx('fail');
            panel('💢', '담판이 실패했어요',
                `모든 말에 반박은 했지만, 남은 기세가 <b>${power}</b>로 거란 쪽에 기울어 있어요.<br>틀린 말과 늦은 대답 때문에 소손녕은 고려를 얕잡아 보았어요.`,
                '결말 보기 ▶', fall);
            retryBtn();
            return;
        }
        sfx('win');
        // 별: 틀린 말·늦은 대답이 0번이면 ★★★, 1번이면 ★★, 2번 이상이면 ★
        const stars = slips === 0 ? 3 : (slips === 1 ? 2 : 1);
        if (window.miniKit) window.miniKit.save('seohee_game', stars);
        const starHtml = window.miniKit ? window.miniKit.starsHtml(stars, '틀린 말·늦은 대답이 0번이면 ★★★, 1번이면 ★★') + '<br>' : '';
        panel('🏯', '강동 6주를 얻다',
            starHtml + `번뜩이는 반박 <b>${fast}</b> / ${ROUNDS.length} · 남은 기세 <b>${power}</b><br>993년, 서희는 싸우지 않고 말로 거란 군대를 돌려보냈어요.<br>그 뒤 고려는 압록강 동쪽의 <b>여진을 몰아내고 성을 쌓아</b><br><b>강동 6주</b>를 얻고, 땅을 압록강까지 넓혔어요.`,
            '진행하기 ▶', finish);
        $('.sh-panel-pic').innerHTML = MAP;
    }

    // 강동 6주를 간단히 그린 그림(위치·모양은 대략). 고을 이름은 한국민족문화대백과사전·한국어 위키백과에서 확인
    const MAP = `<svg class="sh-map" viewBox="0 0 360 200" role="img" aria-label="강동 6주를 간단히 그린 그림">
        <rect width="360" height="200" rx="14" fill="#cfe8f5"/>
        <path d="M70 0 H360 V200 H40 Q70 150 52 112 Q40 60 70 0Z" fill="#e9dcae" stroke="#b79b55" stroke-width="2"/>
        <path d="M82 38 Q190 14 352 24" fill="none" stroke="#3b82f6" stroke-width="5" stroke-linecap="round"/>
        <path d="M70 168 Q170 138 352 150" fill="none" stroke="#3b82f6" stroke-width="5" stroke-linecap="round"/>
        <path d="M84 52 Q190 30 346 40 L346 138 Q170 126 70 152 Q58 110 84 52Z" fill="#facc15" fill-opacity=".28" stroke="#d97706" stroke-width="2" stroke-dasharray="6 5"/>
        <g font-family="'Gowun Dodum',sans-serif" font-weight="800" font-size="13" text-anchor="middle">
            <text x="298" y="16" fill="#1d4ed8">압록강</text><text x="300" y="182" fill="#1d4ed8">청천강</text><text x="26" y="96" fill="#1e40af">서해</text>
            <g fill="#b91c1c"><circle cx="110" cy="66" r="6"/><circle cx="196" cy="56" r="6"/><circle cx="118" cy="104" r="6"/><circle cx="178" cy="96" r="6"/><circle cx="236" cy="92" r="6"/><circle cx="292" cy="82" r="6"/></g>
            <g fill="#292524"><text x="110" y="54">용주</text><text x="196" y="44">흥화진</text><text x="118" y="124">철주</text><text x="178" y="116">통주</text><text x="236" y="112">곽주</text><text x="292" y="102">귀주</text></g>
        </g></svg><small class="sh-map-note">간단히 그린 그림이에요. 위치와 모양은 대략이에요.</small>`;

    function close() {
        state = 'idle';
        stopTimer();
        clearTimeout(wait);
        clearInterval(typing);
        if (overlay) { overlay.classList.remove('on', 'show-panel'); clearFx(); }
        lockBodyScroll(false, 'seohee');
    }
    function fall() {                  // 실패하면 미니게임을 다시 하지 않고 실제 결말로 간다
        close();
        renderScene('end_seohee_fail');
    }
    function finish() {
        close();
        renderScene(next);
    }

    const original = window.startMinigame;
    window.startMinigame = function (type, nextScene) {
        if (type !== 'seohee_game') return original(type, nextScene);
        if (!overlay) build();
        next = nextScene;
        overlay.classList.add('on');
        lockBodyScroll(true, 'seohee');
        intro();
    };
})();
