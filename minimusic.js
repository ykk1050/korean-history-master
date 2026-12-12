// 미니게임이 열려 있는 동안 배경음악을 게임에 맞는 곡으로 바꾼다.
// 다른 미니게임 스크립트가 startMinigame을 감싼 뒤 가장 바깥에서 감싸야 하므로 마지막에 불러온다.
(() => {
    const TRACK = {
        defense_game: 'battle', salsu_game: 'battle', imjin_game: 'battle', heung_game: 'battle',
        river_game: 'chase', march_game: 'chase', ahn_rhythm_game: 'chase',
        hwaseong_game: 'build', hangul_game: 'build', dictionary_game: 'build',
        seohee_game: 'wit', faction_balance_game: 'wit',
        bear_game: 'folk', daedong_game: 'folk'
    };
    // 새 게임은 .on 클래스로, 옛 게임은 display로 열고 닫는다
    const LAYERS = ['og', 'hangul', 'imjin', 'seohee', 'salsu', 'hwaseong', 'daedong', 'march', 'dictionary'];
    const BOXES = ['minigame-overlay', 'river-game-overlay', 'defense-game-window', 'faction-game-overlay', 'heung-game-overlay', 'ahn-game-overlay'];
    let type = null;

    const isOpen = () =>
        LAYERS.some(n => { const el = document.getElementById(n + '-overlay'); return el && el.classList.contains('on'); }) ||
        BOXES.some(id => { const el = document.getElementById(id); return el && getComputedStyle(el).display !== 'none'; });
    const sync = () => window.gameMusicMini(type && isOpen() ? 'bgm_mg_' + TRACK[type] : null);

    const original = window.startMinigame;
    window.startMinigame = function (id, nextScene) {
        original(id, nextScene);
        type = TRACK[id] ? id : null;
        sync();
    };
    setInterval(sync, 400);
})();
