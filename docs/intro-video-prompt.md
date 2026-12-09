# 인트로 영상 제작 안내 (Google Vids)

현재 이 게임에는 인트로 영상이 없다. 영상 파일(`media/intro.mp4`)이 생기면 `~/.claude/guides/intro-video.md` 규칙대로 붙인다(바로 재생, 건너뛰기 확인 창, 마지막 장면 유지).

## 참고 이미지 3장 (`docs/intro-ref/`)
1. `ref1_gojoseon.png` — 고조선: 고인돌, 신단수, 환웅, 곰과 호랑이 (이야기의 시작)
2. `ref2_hwaseong.png` — 조선: 화성 성문과 거중기, 설계도를 든 인물 (나라를 짓는 사람들)
3. `ref3_liberation.png` — 광복: 산 위로 해가 뜨고 만세 부르는 사람들 (결말)

세 장 모두 게임의 시대 그림과 같은 그림체다(따뜻한 수채화 선화, 아이 같은 비율의 인물, 한지 느낌 배경).
순서: 1 → 2 → 3 이 영상의 시작 → 중간 → 끝이다.

## 프롬프트 (영어, 그대로 붙여넣기)

```
Reference images, in order: (1) Gojoseon myth scene with a dolmen, a sacred tree, Hwanung, a bear and a tiger; (2) Joseon-era Hwaseong fortress gate with a wooden crane and a scholar holding a blueprint; (3) a joyful crowd in hanbok raising their arms under a rising sun over mountains. Keep exactly this art style in every shot.

Style: warm hand-drawn watercolor and ink-line illustration of Korean history, cute chibi-proportioned characters, soft aged hanji paper texture, muted earthy palette, gentle painterly light. A 15-second storybook-like animation, smooth slow camera, no fast cuts, no text, no subtitles, no logos, no modern objects, peaceful and hopeful mood.

0-5 s: Misty dawn over the Gojoseon landscape from image 1. Slow push-in toward the dolmen and the sacred tree; leaves sway, the little bear and tiger blink and look up; Hwanung opens his arms as soft golden light spreads. The ink-wash scene gently "turns the page" like a book.
5-10 s: Pages of history flow past in a soft painted dissolve: ancient hill fortress, a crowned king, temples, celadon vases, then arrive at the Hwaseong fortress from image 2 where workers raise a stone with the wooden crane. A hand rolls out a blueprint. Calm, steady movement, no battle violence.
10-13 s: The sky darkens briefly with a gentle rain-cloud wash (a hint of hardship, nothing scary), then clears; the mountains from image 3 appear with a sun slowly rising.
13-15 s: The joyful crowd in hanbok from image 3 raises their arms in celebration under the warm sunrise. In the last 2 seconds only soft light rays and drifting petals move; the final frame stays nearly the same as it was 2 seconds earlier so the shot can hold calmly.

Audio: none (the game plays its own music).
```

## 사용 요령
- Google Vids에서 영상 만들기 → 참고 이미지 3장 첨부(이미지 첨부를 받지 않으면 이미지는 그림체 참고용으로만 쓰고 위 문장 앞부분이 그림체를 설명한다).
- 한 번에 15초가 안 나오면 앞부분(0-10초)과 뒷부분(10-15초)으로 나눠 만들고 Vids에서 이어 붙인다. 이때 뒷부분 프롬프트에 "continue from the previous scene" 문장을 앞에 더한다.
- 영상 속 한글은 깨지기 쉬우므로 프롬프트에 글자를 넣지 않았다. 제목(`역사의 선택: 광복을 향하여`)은 편집 화면에서 12~15초 구간에 글자로 얹는다.
- 학생 얼굴이나 실제 사람 사진은 쓰지 않는다. 제작 후 `credits.html`과 `THIRD-PARTY-NOTICES.txt`에 "인트로 영상: Google Vids로 제작"을 적는다.
