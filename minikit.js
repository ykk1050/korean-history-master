// 미니게임 공통 도구: 별 저장, 맞힘/틀림 효과, 「이 게임만 다시 해 보기」 단추.
// 화면 효과는 fx.js(gameFx)를 거치므로 효과 스위치와 '동작 줄이기'를 따른다.
(() => {
    const KEY = 'korean_history_stars';
    const read = () => { try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { return {}; } };
    const bar = n => '★'.repeat(n) + '☆'.repeat(3 - n);
    // 연습 중이면(실패한 뒤 「연습해 보기」) 별을 저장하지 않고, 이야기도 이어지지 않는다
    let practice = null;   // { id, fn }
    const FAIL_SCENE = {
        bear_game: 'end_bear_fail', river_game: 'end_river_fail', defense_game: 'end_defense_fail',
        faction_balance_game: 'end_faction_fail', heung_game: 'end_heung_fail', ahn_rhythm_game: 'end_ahn_fail',
        seohee_game: 'end_seohee_fail', salsu_game: 'end_salsu_fail', hwaseong_game: 'end_hwaseong_fail',
        daedong_game: 'end_daedong_fail', march_game: 'end_march_fail', dictionary_game: 'end_language_fail'
    };
    const save = (id, n) => {
        if (practice) return;
        try { const all = read(); if (!(all[id] >= n)) { all[id] = n; localStorage.setItem(KEY, JSON.stringify(all)); } } catch (e) {}
    };
    const gx = () => window.gameFx;
    const center = el => {
        if (!el || !el.getBoundingClientRect) return [innerWidth / 2, innerHeight / 2];
        const r = el.getBoundingClientRect();
        return [r.left + r.width / 2, r.top + r.height / 2];
    };
    window.miniKit = {
        bar, save, read,
        // 성공 창에 넣을 별 한 줄과 기준 설명
        starsHtml: (n, rule) => `<span class="og-stars">${bar(n)}</span><small class="og-starrule">${rule}</small>`,
        // 맞혔을 때: 요소(또는 [x,y]) 자리에서 금빛 조각, 글자(선택), 소리
        ok(target, text) {
            const fx = gx(); if (!fx) return;
            const [x, y] = Array.isArray(target) ? target : center(target);
            fx.burst(x, y, { n: 8, dist: 44, color: ['#facc15', '#fff7d6'] });
            if (text) fx.pop(x, y - 24, text);
            fx.sound('impact');
        },
        // 틀렸을 때: 붉은 테두리, 흔들림, 소리
        bad(shakeEl) {
            const fx = gx(); if (!fx) return;
            fx.flash(); fx.shake(shakeEl); fx.sound('crisis');
        },
        // 실패 창에 「다시 해 보기」 단추를 더한다. 창이 다시 쓰일 때는 game의 panel()이 .mk-retry를 지운다.
        practicing: () => !!practice,
        retry(mainBtn, fn, label, id) {
            if (!mainBtn || !mainBtn.parentNode) return;
            id = id || (String(fn).match(/startMinigame\(\s*'([a-z_]+)'/) || [])[1];
            const old = mainBtn.parentNode.querySelector('.mk-retry'); if (old) old.remove();
            const b = document.createElement('button');
            b.type = 'button'; b.className = 'mk-retry';
            b.textContent = label || '이 게임 연습해 보기 ↻';
            b.onclick = () => { practice = { id, fn }; fn(); };
            mainBtn.after(b);
        },
        endPractice() { practice = null; },
        clearRetry(panelEl) { const o = panelEl && panelEl.querySelector('.mk-retry'); if (o) o.remove(); }
    };

    // 연습 중에는 이야기가 이어지지 않는다: 성공해서 다음 장면으로 가려 해도 연습 끝 창을 보여 준다.
    let box = null;
    function showPractice() {
        if (!box) {
            box = document.createElement('div');
            box.id = 'mk-practice';
            box.setAttribute('role', 'dialog');
            box.innerHTML = '<div class="mk-box"><h2>연습이 끝났어요 🎯</h2><p>연습으로는 이야기가 이어지지 않아요.<br>이야기 속에서는 이 도전에 실패했으니, 이제 <b>결말</b>을 보러 가요.</p><button type="button" class="mk-again">이 게임 한 번 더 연습 ↻</button><button type="button" class="mk-end">결말 보기 ▶</button></div>';
            document.body.appendChild(box);
            box.querySelector('.mk-again').onclick = () => { box.classList.remove('on'); if (practice) practice.fn(); };
            box.querySelector('.mk-end').onclick = () => {
                box.classList.remove('on');
                const id = practice && practice.id; practice = null;
                window.renderScene(FAIL_SCENE[id] || 'start');
            };
        }
        box.classList.add('on');
    }
    const rs = window.renderScene;
    window.renderScene = function (id) {
        if (practice) {
            if (/^end_.*_fail$/.test(id)) practice = null;          // 실패 결말로 가는 길은 그대로 연다
            else { showPractice(); return; }
        }
        return rs.apply(this, arguments);
    };
})();
