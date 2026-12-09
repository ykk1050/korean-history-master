// 우리말 큰사전 미니게임: 낱말 카드와 뜻 카드의 짝을 맞춰 사전 원고를 모은다.
// 내용 근거: 한국민족문화대백과사전 「조선어학회 사건」「큰사전」, 국가기록원 「조선말 큰사전」 원고 설명
//  - 1929년 10월 조선어사전편찬회 / 1942년 조선어학회 사건, 원고는 증거물로 압수
//  - 1945년 9월 서울역 창고에서 되찾음 / 1947년 첫 권, 1957년 6권 완간
// 낱말은 표준국어대사전(국립국어원)에 실린 말이고, 뜻은 그 사전의 뜻풀이를 바탕으로 쉽게 다듬었다. (실제 원고에서 뽑은 목록은 아니다)
(() => {
    const LIVES = 4;
    const WORDS = [
        ['윤슬', '햇빛이나 달빛에 반짝이는 잔물결'],
        ['여우비', '볕이 난 날에 잠깐 뿌리고 가는 비'],
        ['해거름', '해가 서쪽으로 넘어갈 무렵'],
        ['마중물', '펌프 물을 끌어올리려 먼저 붓는 물'],
        ['샛별', '‘금성’을 흔히 부르는 우리말 이름'],
        ['가랑비', '가늘게 조용조용 내리는 비'],
        ['길섶', '흔히 풀이 나 있는 길의 가장자리'],
        ['갈무리', '물건을 잘 정리하여 간수하는 일'],
        ['도담도담', '아이가 탈 없이 잘 자라는 모양'],
        ['하늬바람', '서쪽에서 불어오는 바람'],
        ['마파람', '남쪽에서 불어오는 바람'],
        ['아지랑이', '봄날에 아른아른 피어오르는 기운'],
        ['여울', '바닥이 얕아 물살이 세게 흐르는 곳'],
        ['꽃샘추위', '이른 봄, 꽃 필 무렵에 오는 추위']
    ];
    const ROUNDS = [
        { title: '첫째 묶음', pairs: 4, time: 45, memory: false, how: '낱말 카드를 누르고, 그 <b>뜻 카드</b>를 눌러 짝을 맞춰요. 틀리면 <b>❤ 하나</b>를 잃어요.' },
        { title: '둘째 묶음', pairs: 5, time: 50, memory: false, how: '이번에는 낱말이 <b>5개</b>예요. 틀리면 <b>❤ 하나</b>를 잃어요.' },
        { title: '원고를 숨겨라', pairs: 4, time: 60, memory: true, how: '들키지 않게 원고를 <b>뒤집어</b> 두었어요. 처음 <b>7초</b> 동안 자리를 외운 뒤, 두 장씩 뒤집어 <b>낱말과 뜻</b>을 맞춰요. 여기서는 틀리면 ❤ 대신 <b>시간 3초</b>가 줄어요.' }
    ];
    const PEEK = 7;
    const TOTAL = ROUNDS.reduce((n, r) => n + r.pairs, 0);   // 모아야 할 원고 전체

    let overlay, next, mode = 'idle', ri = 0, lives = LIVES, left = 0, timer = null, last = 0;
    let deck = [], picked = [], found = 0, saved = 0, wrongs = 0, peek = 0, waits = [];
    const $ = sel => overlay.querySelector(sel);
    const sfx = name => { if (window.gameSfx) window.gameSfx(name); };
    const later = (fn, ms) => waits.push(setTimeout(fn, ms));
    const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

    function build() {
        overlay = document.createElement('div');
        overlay.id = 'dictionary-overlay';
        overlay.innerHTML = `
            <div class="wd-box">
                <div class="wd-top"><strong>📙 우리말 큰사전</strong><span class="wd-step"></span><span class="wd-time"></span><span class="wd-lives" aria-label="남은 기회"></span></div>
                <div class="wd-play">
                    <div class="wd-peek" aria-live="off"></div>
                    <div class="wd-bar"><i></i></div>
                    <div class="wd-field"></div>
                    <div class="wd-bottom">
                        <img class="wd-face" src="wd_face.webp" alt="">
                        <p class="wd-msg" role="status"></p>
                        <div class="wd-pile" aria-label="모은 원고"><img src="wd_paper.webp" alt=""><b>0</b><span class="wd-fill" aria-hidden="true"><i></i></span></div>
                    </div>
                </div>
                <div class="wd-panel"><div class="wd-panel-pic"></div><h2></h2><p></p><button type="button"></button></div>
            </div>`;
        document.body.appendChild(overlay);
    }
    function stop() { if (timer) clearInterval(timer); timer = null; waits.forEach(clearTimeout); waits = []; }
    function panel(pic, title, text, label, action) {
        stop();
        mode = 'idle';
        overlay.classList.add('show-panel');
        if (window.miniKit) window.miniKit.clearRetry($('.wd-panel'));
        $('.wd-panel-pic').innerHTML = pic;
        $('.wd-panel h2').innerHTML = title;
        $('.wd-panel p').innerHTML = text;
        const b = $('.wd-panel button');
        b.textContent = label;
        b.onclick = action;
    }
    const face = '<img src="wd_face.webp" alt="학자(상상해 그린 모습)">';
    const paper = '<img src="wd_paper.webp" alt="원고 묶음">';

    function intro() {
        panel(face, '우리말 원고를 모아라',
            '일제는 우리말을 못 쓰게 억눌렀어요. 하지만 학자들은 <b>1929년 조선어사전편찬회</b>를 만들고, <b>조선어학회</b>에서 우리말 사전 원고를 한 장 한 장 써 내려갔어요.<br>' +
            '🖐️ <b>낱말 카드</b>와 <b>뜻 카드</b>를 짝지어 원고를 완성해요. 묶음은 모두 <b>3개</b>예요.<br>' +
            '⏳ 묶음마다 시간이 있고, ❤를 모두 잃거나 시간이 다 되면 실패예요!<br>' +
            '<small>그림 속 학자는 상상으로 그렸어요. 낱말은 표준국어대사전에 실린 우리말을 골랐고, 실제 원고에서 뽑은 것은 아니에요.</small>',
            '시작하기', () => {
                lives = LIVES; ri = 0; saved = 0; wrongs = 0;
                const pool = shuffle(WORDS.map((_, i) => i));
                let k = 0;
                deck = ROUNDS.map(r => pool.slice(k, k += r.pairs));
                roundIntro();
            });
    }
    function roundIntro() {
        const r = ROUNDS[ri];
        panel(paper, `${ri + 1}단계 · ${r.title}`, `${r.how}<br>⏳ ${r.time}초`, '펼치기', begin);
    }

    function card(k, side) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = `wd-card ${side}`;
        b.dataset.k = k;
        b.dataset.side = side;
        b.innerHTML = `<span>${WORDS[k][side === 'word' ? 0 : 1]}</span>`;
        b.addEventListener('click', () => pick(b));
        return b;
    }
    function begin() {
        stop();
        const r = ROUNDS[ri], ks = deck[ri];
        overlay.classList.remove('show-panel');
        const field = $('.wd-field');
        field.innerHTML = '';
        field.className = 'wd-field ' + (r.memory ? 'memory' : 'match');
        if (r.memory) {
            shuffle([...ks.map(k => card(k, 'word')), ...ks.map(k => card(k, 'mean'))]).forEach(c => field.appendChild(c));
        } else {
            const words = document.createElement('div'), means = document.createElement('div');
            words.className = 'wd-col words'; means.className = 'wd-col means';
            shuffle(ks.slice()).forEach(k => words.appendChild(card(k, 'word')));
            const order = ks.slice();
            do shuffle(order); while ([...words.children].some((c, i) => +c.dataset.k === order[i]));   // 같은 줄에 답이 오지 않게
            order.forEach(k => means.appendChild(card(k, 'mean')));
            field.append(words, means);
        }
        picked = []; found = 0; left = r.time; peek = r.memory ? PEEK : 0;
        mode = r.memory ? 'peek' : 'play';
        say(r.memory ? `자리를 잘 외워요! <b>${PEEK}초</b> 뒤에 뒤집혀요.` : '낱말과 뜻을 하나씩 눌러 짝을 지어요.');
        status();
        last = performance.now();
        timer = setInterval(tickTime, 100);
    }
    function tickTime() {
        const now = performance.now(), dt = Math.min(1, (now - last) / 1000);
        last = now;
        if (mode === 'peek') {
            peek -= dt;
            if (peek <= 0) {
                mode = 'play';
                overlay.querySelectorAll('.wd-card').forEach(c => c.classList.add('down'));
                sfx('paper');
                say('두 장씩 뒤집어 <b>낱말과 뜻</b>을 맞춰요.');
            }
        } else if (mode === 'play') {
            left -= dt;
            if (left <= 0) { left = 0; fail('시간이 다 되었다', '원고를 다 정리하지 못한 채 들키고 말았어요.'); }
        }
        status();
    }
    function pick(b) {
        if (mode !== 'play' || b.classList.contains('done') || b.classList.contains('bad') || picked.includes(b)) return;
        const memory = ROUNDS[ri].memory;
        if (!memory) {   // 같은 쪽 카드를 다시 누르면 고른 것을 바꾼다
            const same = picked.find(c => c.dataset.side === b.dataset.side);
            if (same) { same.classList.remove('sel'); picked = picked.filter(c => c !== same); }
        }
        b.classList.add('sel');
        b.classList.remove('down');
        picked.push(b);
        sfx('select');
        if (picked.length < 2) return;
        const [a, c] = picked;
        picked = [];
        if (a.dataset.k === c.dataset.k && a.dataset.side !== c.dataset.side) {
            found++; saved++;
            [a, c].forEach(x => { x.classList.remove('sel'); x.classList.add('done'); x.disabled = true; });
            if (window.miniKit) window.miniKit.ok(a); else sfx('cardput');
            say(`<b>${WORDS[a.dataset.k][0]}</b>: 원고 한 장 완성!`);
            const pile = $('.wd-pile');
            pile.querySelector('b').textContent = saved;
            pile.querySelector('.wd-fill i').style.width = `${Math.round(100 * saved / TOTAL)}%`;   // 사전 쪽이 채워진다
            pile.classList.remove('pop'); void pile.offsetWidth; pile.classList.add('pop');
            if (found === ROUNDS[ri].pairs) {
                mode = 'clear';
                later(() => sfx('success'), 200);
                later(() => { if (ri < ROUNDS.length - 1) { ri++; roundIntro(); } else result(); }, 1100);
            }
            return;
        }
        wrongs++;
        [a, c].forEach(x => { x.classList.remove('sel'); x.classList.add('bad'); });
        const box = $('.wd-box');
        box.classList.remove('hurt'); void box.offsetWidth; box.classList.add('hurt');
        if (window.miniKit) window.miniKit.bad(box); else sfx('crisis');
        if (memory) { left = Math.max(0, left - 3); say('<b class="red">짝이 아니에요!</b> 시간이 3초 줄었어요.'); }
        else {
            lives--;
            say(a.dataset.side === c.dataset.side ? '<b class="red">낱말 하나와 뜻 하나를 골라요!</b>' : '<b class="red">짝이 아니에요!</b> ❤ 하나를 잃었어요.');
            if (lives <= 0) { status(); return fail('원고가 뒤죽박죽이 되었다', '낱말과 뜻이 뒤섞여 사전을 만들 수 없게 되었어요.'); }
        }
        later(() => [a, c].forEach(x => { x.classList.remove('bad'); if (memory) x.classList.add('down'); }), 900);
        status();
    }
    function say(html) { $('.wd-msg').innerHTML = html; }
    function status() {
        const r = ROUNDS[ri];
        $('.wd-step').textContent = `${ri + 1} / ${ROUNDS.length}단계 · ${found}/${r.pairs}`;
        $('.wd-time').textContent = mode === 'peek' ? `👀 ${Math.ceil(peek)}초` : `⏳ ${Math.ceil(left)}초`;
        { const pk = $('.wd-peek'); pk.classList.toggle('on', mode === 'peek'); pk.textContent = mode === 'peek' ? `외워요! ${Math.max(1, Math.ceil(peek))}` : ''; }
        $('.wd-lives').textContent = '❤️'.repeat(Math.max(0, lives)) + '🤍'.repeat(LIVES - Math.max(0, lives));
        $('.wd-bar i').style.width = `${100 * Math.max(0, left / r.time)}%`;
        $('.wd-bar').classList.toggle('low', left < r.time * 0.25);
        overlay.dataset.mode = mode; overlay.dataset.lives = lives; overlay.dataset.stage = ri; overlay.dataset.left = left.toFixed(1);
    }

    // 실패하면 다시 하지 않고 실제 결말로 간다
    function fail(title, text) {
        mode = 'ending';
        stop();
        sfx('fail');
        later(() => {
            panel('💢', title, `${text}<br><b>우리말 큰사전은 끝내 나오지 못했어요.</b>`, '결말 보기 ▶', () => { close(); renderScene('end_language_fail'); });
            if (window.miniKit) window.miniKit.retry($('.wd-panel button'), () => { close(); window.startMinigame('dictionary_game', next); });
        }, 1000);
    }
    function result() {
        sfx('win');
        const n = lives >= 3 ? 3 : (lives === 2 ? 2 : 1);
        if (window.miniKit) window.miniKit.save('dictionary_game', n);
        const star = window.miniKit ? window.miniKit.starsHtml(n, '❤ 3개 이상 남으면 ★★★, 2개면 ★★, 1개면 ★') : '';
        panel('<img src="wd_books.webp" alt="여섯 권의 사전">', '원고를 지켜 냈다!',
            `${star}모은 원고 <b>${saved}</b>장 · 틀린 횟수 <b>${wrongs}</b>번<br>1942년 일제는 <b>조선어학회 사건</b>을 일으켜 학자들을 잡아 가두고 사전 원고를 증거물로 빼앗았어요. 옥에서 목숨을 잃은 분도 있었지요. 빼앗긴 원고는 광복 뒤인 <b>1945년 9월 서울역 창고</b>에서 되찾았고, <b>1947년</b> 『조선말 큰사전』 첫 권이 나와 <b>1957년</b> 모두 6권으로 완성되었어요.<br><small>『조선말 큰사전』에는 우리말 <b>16만 4125</b>개 낱말이 실렸어요.</small>`,
            '진행하기 ▶', finish);
    }
    function close() {
        mode = 'idle';
        stop();
        if (overlay) overlay.classList.remove('on', 'show-panel');
        lockBodyScroll(false, 'dictionary');
    }
    function finish() { close(); renderScene(next); }

    const original = window.startMinigame;
    window.startMinigame = function (type, nextScene) {
        if (type !== 'dictionary_game') return original(type, nextScene);
        if (!overlay) build();
        next = nextScene;
        overlay.classList.add('on');
        $('.wd-pile b').textContent = '0';
        $('.wd-pile .wd-fill i').style.width = '0%';
        lockBodyScroll(true, 'dictionary');
        intro();
    };
})();
