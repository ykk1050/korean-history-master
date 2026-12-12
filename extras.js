// 장면 그림·연출, 내 역사 연표, 소리. index.html의 renderScene 뒤에 덧붙여 동작한다.
(() => {
    const ERA_NAMES = {
        gojoseon: '고조선', samguk: '삼국 시대', nambuk: '남북국 시대', goryeo: '고려',
        joseon1: '조선 전기', joseon2: '조선 후기', gaehang: '개항기', ilje: '일제 강점기'
    };
    const ERA_SCENES = {
        gojoseon: ['start', 'gojoseon_law'],
        samguk: ['jumong_chase', 'goguryeo_jumong', 'baekje_geunchogo', 'goguryeo_gwanggaeto', 'shilla_growth', 'goguryeo_salsu'],
        nambuk: ['shilla_unification', 'balhae_founding', 'later_three_kingdoms'],
        goryeo: ['goryeo_wanggeon', 'goryeo_seohee', 'goryeo_ganggamchan', 'goryeo_yoongwan', 'goryeo_sambyeolcho', 'goryeo_gongmin'],
        joseon1: ['joseon_wihwado', 'joseon_sejong_science', 'joseon_sejong', 'joseon_imjin', 'joseon_uibyeong', 'joseon_gwanghae', 'joseon_manchu'],
        joseon2: ['joseon_yeongjo', 'joseon_jeongjo', 'joseon_silhak_jeong', 'joseon_silhak'],
        gaehang: ['modern_daewon', 'modern_ganghwa', 'modern_imogunran', 'modern_gapsin', 'modern_donghak', 'modern_eulmi', 'modern_independent_club', 'modern_empire', 'modern_eulsa', 'modern_gukchae'],
        ilje: ['colonial_an', 'colonial_march', 'colonial_kpg', 'colonial_battle', 'colonial_language', 'colonial_army_create', 'colonial_war_declare', 'colonial_eagle_project']
    };
    const eraOf = {};
    Object.entries(ERA_SCENES).forEach(([era, ids]) => ids.forEach(id => { eraOf[id] = era; }));
    const ALL = Object.values(ERA_SCENES).flat();
    const art = era => `era_${era}.webp`;

    const load = (k, d) => { try { const v = localStorage.getItem(k); return v === null ? d : v; } catch (e) { return d; } };
    const save = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };

    const TIMELINE_KEY = 'korean_history_timeline';
    let cards = new Set();
    try { cards = new Set(JSON.parse(load(TIMELINE_KEY, '[]')).filter(id => eraOf[id])); } catch (e) {}
    let soundOn = load('korean_history_sound', 'on') !== 'off';
    let fxOn = load('korean_history_fx', 'on') !== 'off';

    // ---------- 소리 ----------
    const SFX = ['select', 'success', 'crisis', 'fail', 'win', 'card', 'boom', 'impact', 'slam', 'cardput', 'clash', 'creak', 'paper'];
    const SFX_VOL = { select: 0.5, success: 0.55, crisis: 0.6, fail: 0.5, win: 0.55, card: 0.6, boom: 0.45, impact: 0.6, slam: 0.6, cardput: 0.5, clash: 0.6, creak: 0.35, paper: 0.9 };
    let ac = null, sfxGain, bgmGain, bgmTimer = null, nextTime = 0, step = 0, era = 'gojoseon';
    const buffers = {};

    function unlockAudio() {
        if (ac) { if (soundOn && ac.state !== 'running') ac.resume().catch(() => {}); return; }
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC || !soundOn) return;
        ac = new AC();
        ac.resume().catch(() => {});
        sfxGain = ac.createGain(); sfxGain.connect(ac.destination);
        bgmGain = ac.createGain(); bgmGain.gain.value = 0.11; bgmGain.connect(ac.destination);
        SFX.forEach(n => fetch(`sounds/${n}.mp3`)
            .then(r => r.arrayBuffer())
            .then(b => new Promise((ok, no) => ac.decodeAudioData(b, ok, no)))
            .then(buf => { buffers[n] = buf; })
            .catch(() => {}));
        syncTrack();
        startBgm();
    }
    // 장면마다 Suno로 만든 곡을 반복해 튼다. 곡은 필요할 때 처음 불러오고, 못 불러오면 코드 음악이 이어진다.
    const TRACK_VOL = 0.4;
    let wantTrack = 'title', curTrack = null, trackSrc = null, trackGain = null;
    const trackBuf = {}, trackLoading = {};
    let introHold = false;   // 인트로 영상이 나오는 동안에는 게임 음악을 틀지 않는다
    window.gameMusicHold = on => { introHold = on; if (!on) syncTrack(); };
    window.gameSoundOn = () => soundOn;
    let miniTrack = null;   // 미니게임 곡(minimusic.js). 있으면 장면 곡보다 먼저
    window.gameMusicMini = name => { if (name === miniTrack) return; miniTrack = name; syncTrack(); };
    function syncTrack() {
        if (!ac) return;
        const want = introHold ? null : (miniTrack || wantTrack);
        if (want && !trackBuf[want] && !trackLoading[want]) {
            const name = want;
            trackLoading[name] = true;
            fetch(`sounds/${name}.mp3`)
                .then(r => { if (!r.ok) throw 0; return r.arrayBuffer(); })
                .then(b => new Promise((ok, no) => ac.decodeAudioData(b, ok, no)))
                .then(buf => { trackBuf[name] = buf; })
                .catch(() => {})
                .then(() => { trackLoading[name] = false; syncTrack(); });
        }
        if (want && trackLoading[want]) return;   // 새 곡을 불러오는 동안은 지금 곡을 이어서 튼다
        const next = want && trackBuf[want] ? want : null;
        if (next === curTrack) return;
        if (trackSrc) {
            const src = trackSrc, g = trackGain;
            g.gain.setValueAtTime(Math.max(g.gain.value, 0.0001), ac.currentTime);
            g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + 1.0);
            setTimeout(() => { try { src.stop(); } catch (e) {} }, 1100);
            trackSrc = null; trackGain = null;
        }
        curTrack = next;
        if (next) {
            trackGain = ac.createGain();
            trackGain.gain.setValueAtTime(0.0001, ac.currentTime);
            trackGain.gain.exponentialRampToValueAtTime(TRACK_VOL, ac.currentTime + 1.5);
            trackGain.connect(ac.destination);
            trackSrc = ac.createBufferSource();
            trackSrc.buffer = trackBuf[next]; trackSrc.loop = true;
            trackSrc.connect(trackGain); trackSrc.start();
        }
    }
    const ERA_TRACK = { gojoseon: 'bgm_gojoseon', samguk: 'bgm_three', nambuk: 'bgm_silla', goryeo: 'bgm_goryeo',
        joseon1: 'bgm_joseon1', joseon2: 'bgm_joseon2', gaehang: 'bgm_ports', ilje: 'bgm_colony' };
    function trackFor(id, type) {
        if (id === 'liberation_day' || type === 'good') return 'bgm_liberation';
        if (type === 'crisis') return 'bgm_crisis';
        if (type === 'ending') return 'bgm_sad';
        return ERA_TRACK[era] || null;
    }
    // 코드로 만든 소리(파일 없음): 총소리와 카운트다운 박자. 소리 끄기를 따른다.
    function synth(name) {
        const t = ac.currentTime;
        if (name === 'tick') {
            const o = ac.createOscillator(), g = ac.createGain();
            o.type = 'square'; o.frequency.value = 660;
            g.gain.setValueAtTime(0.12, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
            o.connect(g); g.connect(sfxGain); o.start(t); o.stop(t + 0.14);
            return;
        }
        if (name === 'munch') {   // 아삭아삭 두 입 + 맛있다는 듯 올라가는 소리
            [0, 0.11].forEach((dt, i) => {
                const len = Math.floor(ac.sampleRate * 0.07), nb = ac.createBuffer(1, len, ac.sampleRate), d = nb.getChannelData(0);
                for (let k = 0; k < len; k++) d[k] = (Math.random() * 2 - 1) * Math.pow(1 - k / len, 2);
                const src = ac.createBufferSource(), bp = ac.createBiquadFilter(), g = ac.createGain();
                src.buffer = nb; bp.type = 'bandpass'; bp.frequency.value = 1800 + i * 500; bp.Q.value = 0.9; g.gain.value = 0.9;
                src.connect(bp); bp.connect(g); g.connect(sfxGain); src.start(t + dt);
            });
            const o = ac.createOscillator(), og = ac.createGain();
            o.type = 'sine'; o.frequency.setValueAtTime(520, t + 0.2); o.frequency.exponentialRampToValueAtTime(780, t + 0.36);
            og.gain.setValueAtTime(0.0001, t + 0.2); og.gain.exponentialRampToValueAtTime(0.16, t + 0.24); og.gain.exponentialRampToValueAtTime(0.0001, t + 0.4);
            o.connect(og); og.connect(sfxGain); o.start(t + 0.2); o.stop(t + 0.42);
            return;
        }
        const n = Math.floor(ac.sampleRate * 0.28), buf = ac.createBuffer(1, n, ac.sampleRate), d = buf.getChannelData(0);
        for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3);
        const src = ac.createBufferSource(), hp = ac.createBiquadFilter(), g = ac.createGain();
        src.buffer = buf; hp.type = 'highpass'; hp.frequency.value = 700; g.gain.value = 0.45;
        src.connect(hp); hp.connect(g); g.connect(sfxGain); src.start(t);
        const o = ac.createOscillator(), og = ac.createGain();
        o.type = 'sine'; o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(40, t + 0.16);
        og.gain.setValueAtTime(0.5, t); og.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
        o.connect(og); og.connect(sfxGain); o.start(t); o.stop(t + 0.2);
    }
    function play(name) {
        if (soundOn && ac && (name === 'shot' || name === 'tick' || name === 'munch')) { synth(name); return; }
        if (!soundOn || !ac || !buffers[name]) return;
        const src = ac.createBufferSource(), g = ac.createGain();
        g.gain.value = SFX_VOL[name];
        src.buffer = buffers[name];
        src.connect(g); g.connect(sfxGain);
        src.start();
    }

    // 시대별 배경음: 코드로 만든 5음 음계 가락 (파일 없음)
    const BGM = {
        gojoseon: { root: 196.0, scale: [0, 2, 5, 7, 9], beat: 0.62, seed: 3 },
        samguk:   { root: 220.0, scale: [0, 3, 5, 7, 10], beat: 0.46, seed: 11 },
        nambuk:   { root: 207.7, scale: [0, 2, 4, 7, 9], beat: 0.54, seed: 23 },
        goryeo:   { root: 233.1, scale: [0, 2, 5, 7, 10], beat: 0.50, seed: 31 },
        joseon1:  { root: 261.6, scale: [0, 2, 4, 7, 9], beat: 0.48, seed: 47 },
        joseon2:  { root: 246.9, scale: [0, 2, 5, 7, 9], beat: 0.52, seed: 59 },
        gaehang:  { root: 220.0, scale: [0, 2, 3, 7, 8], beat: 0.50, seed: 71 },
        ilje:     { root: 196.0, scale: [0, 3, 5, 7, 8], beat: 0.60, seed: 83 }
    };
    const phrases = {};
    function phrase(key, seed) {
        const ck = key + '|' + seed;
        if (phrases[ck]) return phrases[ck];
        let s = (seed || BGM[key].seed) % 2147483646 + 1, at = 2;
        const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
        const notes = [];
        for (let i = 0; i < 32; i++) {
            at = Math.max(0, Math.min(8, at + Math.floor(rnd() * 5) - 2));
            if (i % 8 === 7) at = i % 16 === 15 ? 0 : 3;
            notes.push(i % 4 !== 0 && rnd() < 0.3 ? null : at);
        }
        return (phrases[ck] = notes);
    }
    function tone(freq, t, len, type, vol) {
        const o = ac.createOscillator(), g = ac.createGain();
        o.type = type; o.frequency.value = freq;
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(vol, t + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, t + len);
        o.connect(g); g.connect(bgmGain);
        o.start(t); o.stop(t + len + 0.05);
    }
    // 장면마다 다른 가락: 시대 음계를 바탕으로, 장면 번호로 가락과 악기를, 장면 종류로 분위기를 바꾼다.
    //  calm=시대 기본, tense=위기(빠르고 낮고 북소리), bright=광복(밝고 종소리), sad=BAD END(느리고 낮음)
    const MOODS = {
        calm:   { scale: null, beat: 1, root: 1 },
        tense:  { scale: [0, 1, 5, 7, 8], beat: 0.72, root: 0.75 },
        bright: { scale: [0, 2, 4, 7, 9], beat: 0.82, root: 1.5 },
        sad:    { scale: [0, 3, 5, 7, 10], beat: 1.45, root: 0.5 }
    };
    const TIMBRES = ['triangle', 'pluck', 'flute'];
    let mood = 'calm', seed = 0, timbre = 'triangle';
    function hash(str) { let h = 7; for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) % 1000003; return h; }
    function setMusic(id, type) {
        mood = id === 'liberation_day' || type === 'good' ? 'bright' : type === 'crisis' ? 'tense' : type === 'ending' ? 'sad' : 'calm';
        seed = hash(id);
        timbre = mood === 'calm' ? TIMBRES[seed % 3] : (mood === 'sad' ? 'flute' : (mood === 'bright' ? 'pluck' : 'triangle'));
        step = 0;   // 새 장면은 가락의 처음부터
    }
    function thump(t) {
        const o = ac.createOscillator(), g = ac.createGain();
        o.type = 'sine'; o.frequency.setValueAtTime(120, t); o.frequency.exponentialRampToValueAtTime(45, t + 0.18);
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.9, t + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
        o.connect(g); g.connect(bgmGain); o.start(t); o.stop(t + 0.25);
    }
    function scheduleBgm() {
        if (!ac || ac.state !== 'running' || trackSrc || introHold) return;
        const b = BGM[era], m = MOODS[mood];
        const scale = m.scale || b.scale, beat = b.beat * m.beat, root = b.root * m.root;
        if (nextTime < ac.currentTime) nextTime = ac.currentTime + 0.05;
        while (nextTime < ac.currentTime + 0.5) {
            const n = phrase(era, seed + (mood === 'calm' ? 0 : 99991))[step % 32];
            if (n !== null) {
                const f = root * Math.pow(2, (scale[n % 5] + 12 * Math.floor(n / 5)) / 12);
                if (timbre === 'pluck') tone(f, nextTime, beat * 0.9, 'triangle', 0.8);
                else if (timbre === 'flute') tone(f, nextTime, beat * 2.4, 'sine', 0.75);
                else tone(f, nextTime, beat * 1.8, 'triangle', 0.7);
                if (mood === 'bright') tone(f * 2, nextTime, beat * 0.6, 'sine', 0.25);   // 종소리 같은 윗소리
            }
            if (step % 8 === 0) tone(root / 2, nextTime, beat * 7, 'sine', mood === 'sad' ? 0.3 : 0.45);
            if (mood === 'tense' && step % 2 === 0) thump(nextTime);                      // 두근두근 북소리
            nextTime += beat; step++;
        }
    }
    window.gameSfx = play;
    window.gameFxOn = () => fxOn;
    function startBgm() { if (!bgmTimer) bgmTimer = setInterval(scheduleBgm, 150); }
    // 소리는 첫 터치 때 켠다. 여기서는 단추를 눌렀을 때만 상태를 바꾼다.
    function setSound(on) {
        soundOn = on;
        save('korean_history_sound', on ? 'on' : 'off');
        if (on) unlockAudio(); else if (ac) ac.suspend().catch(() => {});
        soundLabel();
    }
    function soundLabel() {
        const on = soundOn, b = document.getElementById('sound-btn');
        b.textContent = on ? '🔊' : '🔇';
        b.setAttribute('aria-label', on ? '소리 끄기' : '소리 켜기');
    }
    document.addEventListener('pointerdown', unlockAudio, true);
    document.addEventListener('keydown', unlockAudio, true);
    document.addEventListener('click', e => {
        unlockAudio();
        if (e.target.closest('#choices button, #choice-result-proceed')) play('select');
    }, true);
    document.addEventListener('visibilitychange', () => {
        if (!ac) return;
        if (document.hidden) ac.suspend().catch(() => {});
        else if (soundOn) ac.resume().catch(() => {});
    });

    // ---------- 장면 연출 ----------
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
    function showArt(emoji, name) {
        const box = document.getElementById('scene-icon');
        box.innerHTML = '';
        box.classList.remove('welcome-art');
        const img = new Image();
        img.alt = `${name} 그림`;
        img.onerror = () => { box.classList.remove('has-art'); box.textContent = emoji; };
        img.src = art(era);
        const badge = document.createElement('span');
        badge.className = 'scene-badge';
        badge.textContent = emoji;
        box.classList.add('has-art');
        box.append(img, badge);
    }
    // 첫 화면(환영합니다)의 그림: 시대 그림 8장이 천천히 바뀌며 보인다. 장면이 열리면 사라진다.
    function welcomeArt() {
        const box = document.getElementById('scene-icon');
        if (!box || box.classList.contains('has-art')) return;
        const keys = Object.keys(ERA_NAMES);
        box.textContent = '';
        box.classList.add('has-art', 'welcome-art');
        const imgs = keys.map((k, i) => {
            const im = new Image();
            im.className = 'ws' + (i === 0 ? ' on' : '');
            im.alt = i === 0 ? '역사의 선택 대표 그림' : '';
            im.src = art(k);
            box.append(im);
            return im;
        });
        let i = 0;
        const tick = () => {
            if (!box.classList.contains('welcome-art') || !box.contains(imgs[0])) return;   // 장면이 열렸으면 멈춤
            if (!document.hidden && fxOn && !calm.matches) {
                imgs[i].classList.remove('on');
                i = (i + 1) % imgs.length;
                imgs[i].classList.add('on');
            }
            setTimeout(tick, 3400);
        };
        setTimeout(tick, 3400);
    }
    function danger(on) {
        const veil = document.getElementById('danger-veil');
        const box = document.getElementById('game-container');
        veil.className = '';
        box.classList.remove('shake');
        if (!on || !fxOn) return;
        void veil.offsetWidth;
        veil.className = 'on';
        if (!calm.matches) box.classList.add('shake');
    }
    let eraTimer = null;
    function eraTitle(key) {
        const el = document.getElementById('era-title');
        clearTimeout(eraTimer);
        el.querySelector('img').src = art(key);
        el.querySelector('strong').textContent = ERA_NAMES[key];
        el.classList.add('on');
        eraTimer = setTimeout(() => el.classList.remove('on'), 1700);
    }

    // ---------- 내 역사 연표 ----------
    let noteTimer = null;
    function collect(id) {
        if (!eraOf[id] || cards.has(id)) return;
        cards.add(id);
        save(TIMELINE_KEY, JSON.stringify([...cards]));
        updateCount();
        const note = document.getElementById('card-note');
        note.textContent = `📜 연표에 새 카드: ${gameData[id].title}`;
        note.classList.add('on');
        clearTimeout(noteTimer);
        noteTimer = setTimeout(() => note.classList.remove('on'), 2600);
        setTimeout(() => play('card'), 450);
    }
    function updateCount() {
        document.getElementById('timeline-count').textContent = `${cards.size}/${ALL.length}`;
    }
    function openTimeline() {
        const body = document.getElementById('timeline-body');
        body.innerHTML = '';
        Object.entries(ERA_SCENES).forEach(([key, ids]) => {
            const h = document.createElement('h3');
            h.textContent = `${ERA_NAMES[key]} (${ids.filter(id => cards.has(id)).length}/${ids.length})`;
            const grid = document.createElement('div');
            grid.className = 'tl-grid';
            ids.forEach(id => {
                const s = gameData[id];
                const c = document.createElement('div');
                c.className = 'tl-card';
                if (cards.has(id)) {
                    c.innerHTML = `<div class="tl-pic"><img src="${art(key)}" alt="" loading="lazy"><span>${s.icon || '📜'}</span></div><small>${s.year}</small><b>${s.title}</b>${window.gameStarsFor && window.gameStarsFor(id) ? `<i class="tl-star">${window.gameStarsFor(id)}</i>` : ''}`;
                } else {
                    c.classList.add('locked');
                    c.innerHTML = '<div class="tl-pic">?</div><small>&nbsp;</small><b>아직 지나지 않음</b>';
                }
                grid.appendChild(c);
            });
            body.append(h, grid);
        });
        document.getElementById('timeline-modal').classList.add('on');
        body.scrollTop = 0;
        lockBodyScroll(true, 'timeline');
    }
    function closeTimeline() {
        document.getElementById('timeline-modal').classList.remove('on');
        lockBodyScroll(false, 'timeline');
    }

    // ---------- 화면 요소 ----------
    document.body.insertAdjacentHTML('beforeend', `
        <div id="danger-veil"></div>
        <div id="era-title" role="status"><div><img alt=""><strong></strong></div></div>
        <div id="card-note" role="status"></div>
        <div id="timeline-modal">
            <div class="tl-box">
                <div class="tl-head"><h2>📜 내 역사 연표</h2><button type="button" id="timeline-close" aria-label="닫기">✕</button></div>
                <div id="timeline-body"></div>
                <div class="tl-foot"><button type="button" id="fx-btn"></button></div>
            </div>
        </div>`);
    const tools = document.getElementById('header-tools');
    tools.innerHTML = '<button type="button" id="timeline-btn">📜 연표 <span id="timeline-count"></span></button><button type="button" id="sound-btn"></button>';
    document.getElementById('timeline-btn').onclick = openTimeline;
    document.getElementById('timeline-close').onclick = closeTimeline;
    document.getElementById('sound-btn').onclick = () => setSound(!soundOn);
    const fxBtn = document.getElementById('fx-btn');
    const fxLabel = () => { fxBtn.textContent = fxOn ? '화면 효과: 켜짐' : '화면 효과: 꺼짐'; };
    fxBtn.onclick = () => { fxOn = !fxOn; save('korean_history_fx', fxOn ? 'on' : 'off'); fxLabel(); if (!fxOn) danger(false); };
    document.getElementById('era-title').onclick = e => { clearTimeout(eraTimer); e.currentTarget.classList.remove('on'); };
    const row = tools.parentElement.querySelector('.flex.gap-3');
    row.classList.add('tool-row');
    row.prepend(...tools.parentElement.querySelectorAll('#header-tools'));
    fxLabel(); updateCount(); soundLabel(); welcomeArt();

    // ---------- 장면이 바뀔 때 ----------
    let lastHistory = null, shown = false;
    function onScene(id) {
        const data = getSafeData(id);
        const isHistory = data.type === 'history';
        const finished = id === 'liberation_day';
        const prevEra = era;
        if (eraOf[id]) era = eraOf[id];
        setMusic(id, data.type);
        wantTrack = trackFor(id, data.type);
        syncTrack();

        // 앞 사건을 지나 다음 사건에 닿으면 앞 사건 카드를 얻는다 (처음으로 돌아가기·책갈피 건너뛰기는 제외)
        if (id === 'start') lastHistory = null;
        else if ((isHistory || finished) && lastHistory && lastHistory !== id
                 && !(lastHistory === 'start' && runUsedCheckpoint)
                 && data.progress >= gameData[lastHistory].progress) collect(lastHistory);
        if (isHistory) lastHistory = id;

        showArt(data.icon || '📜', ERA_NAMES[era]);
        const bad = data.type === 'crisis' || (data.type === 'ending' && !finished);
        danger(bad);
        if (shown) {
            if (finished) play('win');
            else if (data.type === 'ending') play('fail');
            else if (bad) play('crisis');
            else if (id !== 'start') play('success');
            if (isHistory && era !== prevEra && fxOn) eraTitle(era);
        }
        shown = true;

        if (data.type === 'ending') {
            const b = document.createElement('button');
            b.type = 'button';
            b.className = 'w-full py-4 px-6 rounded-lg font-bold text-lg mb-3 btn-card min-h-[64px] no-num';
            b.textContent = '📜 내 역사 연표 보기';
            b.onclick = openTimeline;
            document.getElementById('choices').appendChild(b);
        }
    }
    const render = window.renderScene;
    window.renderScene = function (id) { render(id); onScene(id); };
})();
