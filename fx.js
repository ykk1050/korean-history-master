// 터치·클릭 효과와 장면·미니게임 효과. 작은 DOM 조각에 transform/opacity만 움직이고, 끝나면 지운다.
// 화면 효과 스위치(연표 창)와 '동작 줄이기' 설정을 호출할 때마다 확인한다.
(() => {
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
    const on = () => !calm.matches && (!window.gameFxOn || window.gameFxOn());
    const root = document.documentElement;
    const syncSwitch = () => root.classList.toggle('fx-off', !on());
    const MAX = 60;       // 동시에 떠 있는 조각 수 (오래된 패드를 위해)
    let live = 0;
    const lastAt = {};
    const rate = (key, ms) => { const t = performance.now(); if (t - (lastAt[key] || -1e9) < ms) return false; lastAt[key] = t; return true; };

    function piece(cls, x, y, css, text, life) {
        if (live >= MAX) return null;
        const el = document.createElement('i');
        el.className = 'fx ' + cls;
        el.style.left = x + 'px';
        el.style.top = y + 'px';
        if (css) Object.entries(css).forEach(([k, v]) => el.style.setProperty(k, v));
        if (text) el.textContent = text;
        live++;
        let gone = false;
        const done = () => { if (!gone) { gone = true; el.remove(); live--; } };
        el.addEventListener('animationend', done);
        setTimeout(done, life || 1200);      // animationend가 안 와도 반드시 지운다
        document.body.appendChild(el);
        return el;
    }

    const api = {
        count: () => live,
        // 누른 자리에서 번지는 고리
        ripple(x, y, color) {
            if (!on()) return;
            piece('fx-ring', x, y, { '--c': color || '#d6a756' }, '', 700);
        },
        // 조각이 사방으로 튄다 (CSS 모양 점)
        burst(x, y, o = {}) {
            if (!on()) return;
            const n = Math.min(o.n || 8, MAX - live), dist = o.dist || 46, size = o.size || 8;
            const colors = Array.isArray(o.color) ? o.color : [o.color || '#fbbf24'];
            for (let i = 0; i < n; i++) {
                const a = (i / n) * Math.PI * 2 + Math.random() * 0.6, d = dist * (0.6 + Math.random() * 0.6);
                piece('fx-dot', x, y, {
                    '--dx': Math.cos(a) * d + 'px', '--dy': Math.sin(a) * d + 'px',
                    '--s': size * (0.7 + Math.random() * 0.6) + 'px', '--c': colors[i % colors.length]
                }, '', 800);
            }
        },
        // 떠오르는 글자
        pop(x, y, text, color) {
            if (!on()) return;
            piece('fx-pop', x, y, { '--c': color || '#fde68a' }, text, 1000);
        },
        // 화면 가장자리가 잠깐 물든다 (초당 3번 이하)
        flash(color) {
            if (!on() || !rate('flash', 350)) return;
            piece('fx-flash', 0, 0, { '--c': color || 'rgba(185,28,28,.55)' }, '', 600);
        },
        // 요소를 짧게 흔든다 (translate 속성만 써서 원래 transform을 건드리지 않는다)
        shake(el) {
            if (!on() || !el) return;
            el.classList.remove('fx-shake');
            void el.offsetWidth;
            el.classList.add('fx-shake');
            setTimeout(() => el.classList.remove('fx-shake'), 360);
        },
        // 태극기 색 색종이
        confetti(n) {
            if (!on()) return;
            const colors = ['#cd2e3a', '#0047a0', '#fde68a', '#ffffff', '#facc15'];
            const w = innerWidth;
            for (let i = 0; i < Math.min(n || 30, MAX - live); i++) {
                piece('fx-conf', Math.random() * w, -12, {
                    '--dx': (Math.random() - 0.5) * 160 + 'px', '--dy': innerHeight * (0.55 + Math.random() * 0.5) + 'px',
                    '--r': (Math.random() * 720 - 360) + 'deg', '--c': colors[i % colors.length],
                    '--t': (1.3 + Math.random() * 0.9) + 's', '--w': 6 + Math.random() * 6 + 'px'
                }, '', 2400);
            }
        },
        // 효과음은 80ms 안에 겹쳐 울리지 않게
        sound(name) { if (window.gameSfx && rate('s' + name, 80)) window.gameSfx(name); },
        sync: syncSwitch
    };
    window.gameFx = api;

    // ---------- 누르는 순간: 버튼·선택지에만 ----------
    const UI = '#choices button, #choice-result-proceed, #og-overlay button, #game-header button, #quiz-overlay button, ' +
        '#timeline-modal button, #title-modal button, #arcade-result-overlay button, #minigame-modal button, #hof-modal button, .wd-panel button';
    document.addEventListener('pointerdown', e => {
        const b = e.target.closest && e.target.closest(UI);
        if (!b || b.disabled) return;
        const choice = b.matches('#choices > button:not(.btn-special)');
        api.ripple(e.clientX, e.clientY, choice ? '#b98b52' : '#fde68a');
        if (choice) api.burst(e.clientX, e.clientY, { n: 6, dist: 34, size: 6, color: ['#fbbf24', '#9a3412'] });
    }, true);
    document.addEventListener('click', e => { if (e.target.closest && e.target.closest('#fx-btn')) setTimeout(syncSwitch, 0); }, true);
    calm.addEventListener && calm.addEventListener('change', syncSwitch);

    // ---------- 장면이 바뀔 때 ----------
    const body = () => document.getElementById('scene-body');
    const render = window.renderScene;
    window.renderScene = function (id) {
        render(id);
        syncSwitch();
        const b = body();
        if (b && on()) { b.classList.remove('fx-enter'); void b.offsetWidth; b.classList.add('fx-enter'); }
        if (id === 'liberation_day') setTimeout(() => api.confetti(36), 350);
    };
    syncSwitch();
})();
