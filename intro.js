/* 인트로 영상: 접속할 때마다 바로 재생 · 건너뛰기(확인 창) · 끝나면 마지막 제목 장면을 소리 없이 멈춰 둠 */
(function () {
    'use strict';
    const root = document.getElementById('intro');
    if (!root) return;
    const q = new URLSearchParams(location.search);
    // 자동 점검 봇과 시험 주소에서는 건너뛴다. 확인하려면 ?intro=1
    const bypass = !q.has('intro') && (navigator.webdriver || q.has('nointro') || q.has('ranktest'));
    const SEEN_KEY = 'khm_introSeen';
    const seenBefore = () => { try { return localStorage.getItem(SEEN_KEY) === '1'; } catch (e) { return false; } };
    const markSeen = () => { try { localStorage.setItem(SEEN_KEY, '1'); } catch (e) {} };
    const queue = [];
    let active = false;
    window.afterIntro = fn => { if (active) queue.push(fn); else fn(); };
    if (bypass) { root.remove(); return; }

    const video = document.getElementById('intro-video');
    const skip = document.getElementById('intro-skip');
    const hint = document.getElementById('intro-hint');
    const playBtn = document.getElementById('intro-play');
    const confirmBox = document.getElementById('intro-confirm');
    const HINT_AT = 12.2;      // 제목이 자리잡은 뒤
    let hintShown = false, held = false, finished = false, wantSound = true;
    const soundOn = () => !(window.gameSoundOn && !window.gameSoundOn());

    active = true;
    root.classList.add('on');
    if (window.gameMusicHold) window.gameMusicHold(true);

    function close() {
        if (finished) return;
        finished = true; active = false;
        markSeen();
        try { video.pause(); } catch (e) {}
        root.classList.remove('on');
        video.removeAttribute('src'); try { video.load(); } catch (e) {}
        document.removeEventListener('pointerdown', onTouch, true);
        document.removeEventListener('keydown', onKey, true);
        if (window.gameMusicHold) window.gameMusicHold(false);
        queue.splice(0).forEach(fn => { try { fn(); } catch (e) {} });
    }

    function showHint() { if (hintShown) return; hintShown = true; hint.classList.add('on'); }

    function hold() {
        if (held) return;
        held = true;
        try { video.pause(); } catch (e) {}
        video.muted = true; video.volume = 0;
        video.classList.add('held');
        showHint();
    }

    function start() {
        video.muted = !(wantSound && soundOn());
        const p = video.play();
        if (!p || !p.catch) return;
        p.catch(() => {
            if (!video.muted) {            // 소리 있는 자동 재생이 막힘 → 소리 없이 바로 다시 틀고, 첫 터치에 소리를 켠다
                video.muted = true;
                const p2 = video.play();
                if (p2 && p2.catch) p2.catch(() => playBtn.classList.add('on'));
            } else {
                playBtn.classList.add('on');
            }
        });
    }

    function onTouch(e) {
        if (confirmBox.classList.contains('on') || e.target === skip || e.target === playBtn) return;
        if (!held && video.muted && soundOn() && !video.paused && wantSound) { video.muted = false; video.volume = 1; }
        if (hintShown) close();
    }
    function onKey(e) {
        if (confirmBox.classList.contains('on')) {
            if (e.key === 'Escape') { e.preventDefault(); resume(); }
            return;
        }
        if (e.key === 'Escape') return;
        if (hintShown) close();
    }
    document.addEventListener('pointerdown', onTouch, true);
    document.addEventListener('keydown', onKey, true);

    function resume() {
        confirmBox.classList.remove('on');
        if (!held) { const p = video.play(); if (p && p.catch) p.catch(() => {}); }
    }
    skip.addEventListener('click', () => {
        if (seenBefore()) { close(); return; }
        video.pause();
        confirmBox.classList.add('on');
        confirmBox.querySelector('.go').focus();
    });
    confirmBox.querySelector('.go').addEventListener('click', close);
    confirmBox.querySelector('.back').addEventListener('click', resume);
    playBtn.addEventListener('click', () => {
        playBtn.classList.remove('on');
        video.muted = !soundOn();
        const p = video.play();
        if (p && p.catch) p.catch(() => close());
    });

    video.addEventListener('timeupdate', () => { if (video.currentTime >= HINT_AT) showHint(); });
    video.addEventListener('ended', hold);
    video.addEventListener('error', close);
    document.addEventListener('visibilitychange', () => {
        if (!active || held || confirmBox.classList.contains('on')) return;
        if (document.hidden) video.pause(); else if (!playBtn.classList.contains('on')) { const p = video.play(); if (p && p.catch) p.catch(() => {}); }
    });
    video.src = 'media/intro.mp4?v=0.069';
    start();
})();
