// 미니게임 공통 도구: 별 저장, 맞힘/틀림 효과, 「이 게임만 다시 해 보기」 단추.
// 화면 효과는 fx.js(gameFx)를 거치므로 효과 스위치와 '동작 줄이기'를 따른다.
(() => {
    const KEY = 'korean_history_stars';
    const read = () => { try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { return {}; } };
    const bar = n => '★'.repeat(n) + '☆'.repeat(3 - n);
    const save = (id, n) => {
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
        retry(mainBtn, fn, label) {
            if (!mainBtn || !mainBtn.parentNode) return;
            const old = mainBtn.parentNode.querySelector('.mk-retry'); if (old) old.remove();
            const b = document.createElement('button');
            b.type = 'button'; b.className = 'mk-retry';
            b.textContent = label || '이 게임만 다시 해 보기 ↻';
            b.onclick = fn;
            mainBtn.after(b);
        },
        clearRetry(panelEl) { const o = panelEl && panelEl.querySelector('.mk-retry'); if (o) o.remove(); }
    };
})();
