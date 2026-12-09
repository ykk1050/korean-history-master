// 훈민정음 미니게임: 훈민정음 서문(지금 말 풀이)의 빈칸을 자음·모음 조각으로 채운다.
(() => {
    // {n}은 n번째 빈칸
    const LINES = [
        '우리나라의 {0}이 중국과 달라',
        '한자와는 서로 통하지 않는다.',
        '그래서 어리석은 {1}성은 말하고 싶은 것이 있어도',
        '끝내 자기 {2}을 제대로 펴지 못하는 사람이 많다.',
        '내가 이를 가엾게 여겨 새로 스물여덟 {3}자를 만드니,',
        '모든 사람이 쉽게 익혀 날마다 편하게 쓰기를 바랄 뿐이다.'
    ];
    // 빈칸: 글 속 차례대로. parts는 [첫소리, 가운뎃소리, 끝소리]
    const BLANKS = [
        { word: '말', parts: ['ㅁ', 'ㅏ', 'ㄹ'] },
        { word: '백', parts: ['ㅂ', 'ㅐ', 'ㄱ'] },
        { word: '뜻', parts: ['ㄸ', 'ㅡ', 'ㅅ'] },
        { word: '글', parts: ['ㄱ', 'ㅡ', 'ㄹ'] }
    ];
    const CONSONANTS = ['ㄱ', 'ㄴ', 'ㄷ', 'ㄸ', 'ㄹ', 'ㅁ', 'ㅂ', 'ㅅ', 'ㅇ', 'ㅈ', 'ㅌ'];
    const VOWELS = ['ㅏ', 'ㅐ', 'ㅑ', 'ㅓ', 'ㅕ', 'ㅗ', 'ㅜ', 'ㅠ', 'ㅡ', 'ㅣ'];
    const SLOT_NAMES = ['첫소리', '가운뎃소리', '끝소리'];
    const LIVES = 5;

    let overlay, next, round = 0, lives = LIVES, picked = null, locked = false, timer = null;
    const $ = sel => overlay.querySelector(sel);
    const sfx = name => { if (window.gameSfx) window.gameSfx(name); };
    const shuffle = a => {
        for (let i = a.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [a[i], a[j]] = [a[j], a[i]];
        }
        return a;
    };

    function build() {
        overlay = document.createElement('div');
        overlay.id = 'hangul-overlay';
        overlay.innerHTML = `
            <div class="hg-paper">
                <div class="hg-top"><strong>📖 훈민정음을 만든 까닭</strong><span class="hg-round"></span><span class="hg-lives" aria-label="남은 기회"></span></div>
                <div class="hg-play">
                    <div class="hg-scroll"></div>
                    <div class="hg-work">
                        <p class="hg-msg" role="status"></p>
                        <div class="hg-board"></div>
                        <div class="hg-tiles"></div>
                        <button type="button" class="hg-next">다 읽었어요 ▶</button>
                    </div>
                </div>
                <div class="hg-panel"><div class="hg-panel-pic"></div><h2></h2><p></p><button type="button"></button></div>
            </div>`;
        $('.hg-next').onclick = result;
        document.body.appendChild(overlay);
    }

    function panel(pic, title, text, label, action) {
        overlay.classList.add('show-panel');
        $('.hg-panel-pic').textContent = pic;
        $('.hg-panel h2').textContent = title;
        $('.hg-panel p').innerHTML = text;
        { const r = $('.hg-panel .mk-retry'); if (r) r.remove(); }
        const b = $('.hg-panel button');
        b.textContent = label;
        b.onclick = action;
    }

    function intro() {
        panel('📜', '훈민정음을 만든 까닭',
            '세종대왕은 훈민정음 머리글에서 글자를 만든 까닭을 밝혔어요.<br>지금 말로 풀어 쓴 그 글의 <b>빈칸</b>을 자음과 모음으로 만들어 채워 주세요.<br><small>조각을 끌어다 놓거나, 조각을 누른 뒤 빈칸을 누르세요.</small>',
            '시작하기', begin);
    }

    function begin() {
        round = 0;
        lives = LIVES;
        overlay.classList.remove('show-panel', 'complete');
        $('.hg-scroll').innerHTML = LINES.map(l => `<p class="hg-line">${
            l.replace(/\{(\d)\}/g, (m, i) => `<span class="hg-blank" data-i="${i}">?</span>`)
        }</p>`).join('');
        $('.hg-scroll').scrollTop = 0;
        showRound();
    }

    function status() {
        $('.hg-round').textContent = `빈칸 ${Math.min(round + 1, BLANKS.length)} / ${BLANKS.length}`;
        $('.hg-lives').textContent = '❤️'.repeat(lives) + '🤍'.repeat(LIVES - lives);
    }

    // 지금 채울 줄이 보이도록 글 상자만 움직인다
    function reveal(el) {
        const box = $('.hg-scroll'), line = el.closest('.hg-line');
        box.scrollTop += line.getBoundingClientRect().top - box.getBoundingClientRect().top - (box.clientHeight - line.offsetHeight) / 2;
    }

    function showRound() {
        const q = BLANKS[round];
        picked = null;
        locked = false;
        status();
        const blank = $(`.hg-blank[data-i="${round}"]`);
        blank.classList.add('now');
        reveal(blank);
        $('.hg-msg').textContent = `‘${q.word}’ 글자를 만들어 보세요.`;

        // 가운뎃소리가 ㅗ·ㅜ·ㅠ·ㅡ면 위아래로, 나머지는 옆으로 놓는다
        const board = $('.hg-board');
        board.className = 'hg-board ' + ('ㅗㅜㅠㅡ'.includes(q.parts[1]) ? 'down' : 'side') + (q.parts[2] ? ' has-final' : '');
        board.innerHTML = '';
        q.parts.forEach((ch, i) => {
            const slot = document.createElement('button');
            slot.type = 'button';
            slot.className = `hg-slot s${i}`;
            slot.dataset.need = ch;
            slot.innerHTML = `<small>${SLOT_NAMES[i]}</small><span></span>`;
            slot.onclick = () => { if (picked) place(picked, slot); };
            board.appendChild(slot);
        });

        const need = [...new Set(q.parts)];
        const cons = shuffle(CONSONANTS.filter(c => !need.includes(c)));
        const vows = shuffle(VOWELS.filter(v => !need.includes(v)));
        const chips = shuffle([...need, ...cons.slice(0, 5), ...vows.slice(0, 2)]).slice();
        const tiles = $('.hg-tiles');
        tiles.innerHTML = '';
        chips.forEach(ch => {
            const t = document.createElement('button');
            t.type = 'button';
            t.className = 'hg-tile' + (VOWELS.includes(ch) ? ' vowel' : '');
            t.textContent = ch;
            t.addEventListener('pointerdown', startDrag);
            // 키보드(PC)로 누른 경우
            t.addEventListener('click', e => { if (e.detail === 0) pick(t); });
            tiles.appendChild(t);
        });
    }

    function pick(tile) {
        if (picked) picked.classList.remove('picked');
        picked = tile;
        tile.classList.add('picked');
    }

    function startDrag(e) {
        if (locked || (e.button && e.button !== 0)) return;
        e.preventDefault();
        const tile = e.currentTarget;
        const sx = e.clientX, sy = e.clientY;
        let ghost = null;
        pick(tile);
        const move = ev => {
            if (ev.pointerId !== e.pointerId) return;
            if (!ghost) {
                if (Math.hypot(ev.clientX - sx, ev.clientY - sy) < 8) return;
                ghost = tile.cloneNode(true);
                ghost.classList.add('ghost');
                overlay.appendChild(ghost);
                tile.classList.add('lifted');
            }
            ghost.style.left = `${ev.clientX}px`;
            ghost.style.top = `${ev.clientY}px`;
        };
        const up = ev => {
            if (ev.pointerId !== e.pointerId) return;
            window.removeEventListener('pointermove', move);
            window.removeEventListener('pointerup', up);
            window.removeEventListener('pointercancel', up);
            if (!ghost) return;           // 누르기만 했으면 고른 채로 둔다
            ghost.remove();
            tile.classList.remove('lifted');
            const under = ev.type === 'pointerup' && document.elementFromPoint(ev.clientX, ev.clientY);
            const slot = under && under.closest('.hg-slot');
            if (slot) place(tile, slot);
        };
        window.addEventListener('pointermove', move);
        window.addEventListener('pointerup', up);
        window.addEventListener('pointercancel', up);
    }

    function place(tile, slot) {
        if (locked || slot.classList.contains('done')) return;
        const q = BLANKS[round];
        tile.classList.remove('picked');
        picked = null;
        if (tile.textContent !== slot.dataset.need) {
            lives--;
            status();
            if (window.miniKit) window.miniKit.bad($('.hg-paper')); else sfx('crisis');
            slot.classList.remove('wrong');
            void slot.offsetWidth;
            slot.classList.add('wrong');
            slot.addEventListener('animationend', () => slot.classList.remove('wrong'), { once: true });
            // 한 번 틀리면 빈칸에 흐린 본보기 글자를 보여 준다
            overlay.querySelectorAll('.hg-slot:not(.done) span').forEach(s => { s.textContent = s.parentElement.dataset.need; });
            $('.hg-msg').textContent = '소리를 다시 생각해 보세요. 흐린 글자를 보고 맞춰요.';
            if (lives <= 0) {
                locked = true;
                timer = setTimeout(() => panel('😢', '글자를 전하지 못했어요', '천천히 소리를 생각하며 다시 해 보세요.', '다시 도전', begin), 700);
            }
            return;
        }
        slot.classList.add('done');
        slot.querySelector('span').textContent = tile.textContent;
        if (window.miniKit) window.miniKit.ok(slot); else sfx('select');
        if (overlay.querySelectorAll('.hg-slot.done').length < q.parts.length) return;

        locked = true;
        sfx('success');
        const blank = $(`.hg-blank[data-i="${round}"]`);
        blank.textContent = q.word;
        blank.classList.remove('now');
        blank.classList.add('filled');
        $('.hg-msg').textContent = `${q.parts.join(' + ')} = ${q.word}`;
        timer = setTimeout(() => {
            round++;
            if (round < BLANKS.length) return showRound();
            overlay.classList.add('complete');
            $('.hg-msg').textContent = '빈칸을 모두 채웠어요! 처음부터 천천히 읽어 보세요.';
            $('.hg-scroll').scrollTop = 0;
        }, 1500);
    }

    function result() {
        sfx('win');
        // 별: ❤ 5개 중 4개 이상 남으면 ★★★, 2개 이상이면 ★★, 그 밖에는 ★
        const stars = lives >= 4 ? 3 : (lives >= 2 ? 2 : 1);
        if (window.miniKit) window.miniKit.save('hangul_game', stars);
        const starHtml = window.miniKit ? window.miniKit.starsHtml(stars, '❤ 4개 이상 남으면 ★★★, 2개 이상이면 ★★') + '<br>' : '';
        panel('👑', '백성을 위해 만든 글자',
            starHtml + '세종대왕은 <b>1443년</b> 스물여덟 글자의 훈민정음을 만들고,<br><b>1446년</b> 세상에 널리 알렸어요(반포).<br>‘훈민정음’은 <b>백성을 가르치는 바른 소리</b>라는 뜻이에요.',
            '진행하기 ▶', finish);
    }

    function stop() {
        clearTimeout(timer);
        if (overlay) overlay.classList.remove('on', 'show-panel', 'complete');
        lockBodyScroll(false, 'hangul');
    }
    function finish() {
        stop();
        renderScene(next);
    }

    const original = window.startMinigame;
    window.startMinigame = function (type, nextScene) {
        if (type !== 'hangul_game') return original(type, nextScene);
        if (!overlay) build();
        clearTimeout(timer);
        next = nextScene;
        overlay.classList.add('on');
        lockBodyScroll(true, 'hangul');
        intro();
    };
})();
