// 옛 미니게임 6개(웅녀·주몽·삼별초·탕평책·척화비·안중근)의 설명·성공·실패 화면.
// 이야기 모드에서만 쓴다. 아케이드는 index.html의 원래 흐름 그대로다.
(() => {
    const img = (src, alt) => `<img src="${src}" alt="${alt}">`;
    const GAMES = {
        bear_game: {
            box: 'minigame-overlay', fail: 'end_bear_fail',
            title: '곰의 인내', pic: img('garlic.webp', '마늘') + img('Mugwort.webp', '쑥'),
            story: '『삼국유사』에 실린 단군 이야기에는, 곰이 <b>쑥과 마늘</b>을 먹으며 햇빛을 피해 견딘 끝에 사람(웅녀)이 되었다고 전해져요.',
            how: '🖐️ 떨어지는 <b>쑥·마늘</b>을 눌러 <b>100점</b>을 모아요(하나에 4점). <b>고기·벼</b>를 누르면 점수가 깎이고 ❤를 잃어요.<br>⏳ <b>60초</b> 안에 못 모으거나 ❤4개를 모두 잃으면 실패예요!',
            win: '곰이 사람이 되었다!',
            after: '이야기 속에서 웅녀는 환웅과 결혼해 <b>단군왕검</b>을 낳았고, 단군왕검은 <b>고조선</b>을 세웠어요.',
            lose: '참지 못했다', why: '곰은 끝까지 견디지 못하고 동굴을 뛰쳐나왔어요.'
        },
        river_game: {
            box: 'river-game-overlay', fail: 'end_river_fail',
            title: '강을 건너라', pic: img('mong.webp', '주몽'),
            story: '『삼국사기』에는, 부여를 떠나던 주몽이 강(엄리대수)에 막히자 <b>물고기와 자라</b>가 떠올라 다리를 놓아 주었다는 이야기가 실려 있어요.',
            how: '🖐️ <b>◀▲▼▶ 단추</b>로 물고기와 자라를 밟고 <b>오른쪽 끝</b>까지 가요. 빈 곳을 밟으면 처음으로 돌아가요.<br>⏳ 물고기와 자라는 점점 사라져요. 다 사라지기 전에 못 건너면 실패예요!',
            win: '강을 건넜다!',
            after: '이야기에 따르면 강을 건넌 주몽은 <b>졸본</b>에 이르러 <b>고구려</b>를 세웠어요(기원전 37년).',
            lose: '강을 건너지 못했다', why: '물고기와 자라가 모두 사라지고, 뒤쫓는 사람들이 강가에 닿았어요.'
        },
        defense_game: {
            box: 'defense-game-window', fail: 'end_defense_fail',
            title: '삼별초의 항쟁', pic: img('castlekorean.webp', '성'),
            story: '1270년, 고려 조정이 몽골과 화해하고 개경으로 돌아가자 <b>삼별초</b>는 이에 반대해 진도와 제주도로 옮겨 가며 계속 싸웠어요.',
            how: '🖐️ 몽골군을 <b>손가락으로 눌러</b> 화살을 쏘아요. <b>총공격</b>이 올 때까지 성을 지키면 성공이에요(약 35초).<br>⚠️ 그 전에 성의 HP가 0이 되면 실패예요!',
            win: '총공격까지 버텼다!',
            after: '삼별초는 끝까지 싸웠지만 <b>1273년 제주도</b>에서 고려·몽골 연합군에게 무너졌어요. 이 게임에서 마지막에 성이 무너진 것도 그 때문이에요.',
            lose: '성이 너무 일찍 무너졌다', why: '총공격이 오기도 전에 성문이 부서졌어요.'
        },
        faction_balance_game: {
            box: 'faction-game-overlay', fail: 'end_faction_fail',
            title: '탕평책의 저울', pic: img('noron.webp', '노론 신하') + img('soron.webp', '소론 신하'),
            story: '<b>영조</b>는 당파끼리의 다툼을 줄이려고, 어느 한쪽에 치우치지 않고 인재를 뽑는 <b>탕평책</b>을 폈어요.',
            how: '🖐️ 적은 쪽의 <b>등용 단추</b>를 눌러 두 당파의 차이를 <b>3명 이하</b>로 지켜요. 균형 시간 <b>30초</b>를 모으면 성공이에요.<br>⚠️ 차이가 4초 넘게 계속 벌어지면 ❤를 잃고, ❤3개를 모두 잃으면 실패예요!',
            win: '균형을 지켰다!',
            after: '영조는 <b>1742년</b> 성균관 입구에 <b>탕평비</b>를 세워 탕평의 뜻을 알렸어요.',
            lose: '균형이 무너졌다', why: '한쪽 당파가 조정을 차지하고 말았어요.'
        },
        heung_game: {
            box: 'heung-game-overlay', fail: 'end_heung_fail',
            title: '척화비를 세워라', pic: img('heung.webp', '흥선 대원군'),
            story: '<b>병인양요</b>(1866년), <b>신미양요</b>(1871년)처럼 서양 세력이 쳐들어오자, 흥선 대원군은 서양과 교류하지 않겠다는 뜻을 굳혔어요.',
            how: '🖐️ <b>◀▲▼▶ 단추</b>를 누르고 있으면 움직여요. 선을 그려 땅을 확보해 숨은 그림을 <b>80%</b> 드러내요.<br>⚠️ 선을 긋는 동안 <b>이양선</b>에 부딪히면 ❤를 잃어요. ❤3개를 모두 잃으면 실패예요!',
            win: '척화비가 드러났다!',
            after: '<b>1871년</b>, 흥선 대원군은 서울과 전국 곳곳에 <b>척화비</b>를 세워 서양과 화친하지 않겠다는 뜻을 알렸어요.',
            lose: '이양선을 막지 못했다', why: '척화비를 다 세우기 전에 쓰러지고 말았어요.'
        },
        ahn_rhythm_game: {
            box: 'ahn-game-overlay', fail: 'end_ahn_fail',
            title: '하얼빈의 세 발', pic: img('ahn.webp', '안중근 의거 장면'),
            story: '<b>1909년 10월 26일</b>, 안중근은 하얼빈역에서 한국 침략에 앞장선 <b>이토 히로부미</b>를 기다렸어요.',
            how: '🖐️ 불빛이 <b>선 위</b>를 지날 때 <b>발사 단추</b>를 눌러요. <b>3번</b> 맞히면 성공이에요.<br>⚠️ 놓치거나 헛쏘면 ❤를 잃고, ❤3개를 모두 잃으면 실패예요!',
            win: '코레아 우라!',
            after: '붙잡힌 안중근은 <b>1910년 3월</b> 뤼순 감옥에서 순국했어요. 옥에서 동양의 평화를 바라며 『동양평화론』을 쓰다가 끝맺지 못했지요.',
            lose: '거사에 실패했다', why: '총알은 빗나갔고 안중근은 그 자리에서 붙잡혔어요.'
        }
    };

    const sfx = n => window.gameSfx && window.gameSfx(n);
    let overlay, timer = null, type = null, next = '';
    const $ = s => overlay.querySelector(s);

    function build() {
        overlay = document.createElement('div');
        overlay.id = 'og-overlay';
        overlay.setAttribute('role', 'dialog');
        overlay.innerHTML = '<div class="og-box"><div class="og-top"><strong></strong></div>' +
            '<div class="og-panel"><div class="og-pic"></div><h2></h2><p></p><button type="button"></button></div></div>';
        document.body.appendChild(overlay);
    }
    function panel(head, pic, title, html, label, action) {
        if (!overlay) build();
        $('.og-top strong').textContent = head;
        $('.og-pic').innerHTML = pic;
        $('.og-panel h2').textContent = title;
        $('.og-panel p').innerHTML = html;
        const old = $('.og-panel button');
        const b = old.cloneNode(false);   // 앞 화면의 단추를 두 번 누른 것이 넘어오지 않게
        b.textContent = label;
        old.replaceWith(b);
        b.disabled = true;
        setTimeout(() => { b.disabled = false; }, 350);
        b.addEventListener('click', action);
        overlay.classList.add('on');
        $('.og-panel').scrollTop = 0;
    }
    const hide = () => { if (overlay) overlay.classList.remove('on'); };

    // 게임 화면을 닫고 장면으로 간다
    function leave(g, scene) {
        hide();
        const box = document.getElementById(g.box);
        box.style.display = 'none';
        if (g.box === 'defense-game-window') box.classList.add('hidden');
        lockBodyScroll(false);
        renderScene(scene);
    }

    window.oldGameEnd = function (id, success, note) {
        const g = GAMES[id];
        clearTimeout(timer);
        timer = setTimeout(() => {
            const fx = window.gameFx;
            if (success) {
                sfx('win');
                if (fx) { fx.flash('rgba(250, 204, 21, .45)'); if (id === 'bear_game' || id === 'river_game') fx.confetti(26); }
                panel(g.title, g.pic, g.win, (note ? note + '<br>' : '') + g.after, '진행하기 ▶', () => leave(g, next));
            } else {
                // 실패하면 다시 하지 않고 BAD END로 간다
                sfx('fail');
                if (fx) { fx.flash(); fx.shake(overlay && overlay.querySelector('.og-box')); }
                panel(g.title, '💢', g.lose, (note ? note + '<br>' : '') + g.why, '결말 보기 ▶', () => leave(g, g.fail));
            }
        }, 700);
    };

    const original = window.startMinigame;
    window.startMinigame = function (id, nextScene) {
        const g = GAMES[id];
        if (!g || !nextScene) return original(id, nextScene);
        type = id;
        next = nextScene;
        clearTimeout(timer);
        lockBodyScroll(true);
        panel(g.title, g.pic, g.title, `${g.story}<br>${g.how}`, '시작하기', () => {
            hide();
            original(type, next);   // 여기서부터 게임이 움직인다
            // 방어전은 자기 설명 화면이 따로 있어 건너뛴다
            if (type === 'defense_game') document.getElementById('defense-start-btn').click();
        });
    };
    window.__oldGames = GAMES;
})();
