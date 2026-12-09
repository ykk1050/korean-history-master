# 인트로 영상 제작 안내 (Google Vids)

현재 이 게임에는 인트로 영상이 없다. 영상 파일(`media/intro.mp4`)이 생기면 `~/.claude/guides/intro-video.md` 규칙대로 붙인다(바로 재생, 건너뛰기 확인 창, 마지막 장면 유지).

## 참고 이미지 3장 (`docs/intro-ref/`)
1. `ref1_gojoseon.png` — 고조선: 고인돌, 신단수, 환웅, 곰과 호랑이 (이야기의 시작)
2. `ref2_hwaseong.png` — 조선: 화성 성문과 거중기, 설계도를 든 인물 (나라를 짓는 사람들)
3. `ref3_liberation.png` — 광복: 산 위로 해가 뜨고 만세 부르는 사람들 (결말)

세 장 모두 게임의 시대 그림과 같은 그림체다(따뜻한 수채화 선화, 아이 같은 비율의 인물, 한지 느낌 배경).
순서: 1 → 2 → 3 이 영상의 시작 → 중간 → 끝이다.

## 프롬프트 (영어, 그대로 붙여넣기)

제목 글자는 영상 마지막에 크게 나오고, 게임은 영상이 끝나면 그 마지막 화면(제목 화면)을 멈춰 두고 계속 보여 준다. 그래서 마지막 3~4초는 움직임이 거의 없는 "정지된 제목 장면"으로 만든다.
제목은 게임 이름 그대로 **「역사의 선택」(큰 글자) + 「광복을 향하여」(그 아래, 조금 작게)** 로 적었다.

```
Reference images, in order: (1) Gojoseon myth scene with a dolmen, a sacred tree, Hwanung, a bear and a tiger; (2) Joseon-era Hwaseong fortress gate with a wooden crane and a scholar holding a blueprint; (3) a joyful crowd in hanbok raising their arms under a rising sun over mountains. Keep exactly this art style in every shot.

Style: warm hand-drawn watercolor and ink-line illustration of Korean history, cute chibi-proportioned characters, soft aged hanji paper texture, muted earthy palette, gentle painterly light. A 15-second storybook-like opening animation, smooth slow camera, no fast cuts, no logos, no modern objects, peaceful and hopeful mood. No text at all until the title appears.

0-4 s: Misty dawn over the Gojoseon landscape from image 1. Slow push-in toward the dolmen and the sacred tree; leaves sway, the little bear and tiger blink and look up; Hwanung opens his arms as soft golden light spreads. The scene gently turns like a page of an old book.
4-8 s: Pages of history flow past in soft painted dissolves: a hill fortress, a crowned king, temples and celadon vases, then the Hwaseong fortress from image 2 where workers raise a stone with the wooden crane and a hand unrolls a blueprint. Calm, steady movement, no battle violence.
8-10 s: A brief gentle rain-cloud wash passes (a hint of hardship, nothing scary), then clears; the mountains from image 3 appear with the sun slowly rising and the joyful crowd in hanbok raising their arms.
10-12 s: The camera settles into a wide, centered, stable composition of the sunrise over the mountains with the crowd below. Large calligraphy title text fades in at the center-top, written in black brush-ink Korean Hangul with a soft warm golden glow, exactly: first line "역사의 선택" (large), second line "광복을 향하여" (smaller, directly below). Spell the Hangul exactly as written; do not add any other text, English, numbers, or watermark.
12-15 s: HOLD. Everything stays almost perfectly still. The title text stays fully visible, sharp and unchanged, in the same position. Only very subtle motion: soft light rays, a few drifting petals, tiny sparkles. The final frame must look nearly identical to the frame at 12 s so it can be frozen and held as a title screen.

Audio: none (the game plays its own music).
```

### 한글 제목이 깨질 때 (예비 방법)
AI 영상은 한글이 잘 깨진다. 제목 글자가 틀리게 나오면 프롬프트의 10-12 s 줄에서 제목 문장을 빼고 아래 문장으로 바꿔 다시 만든 뒤, 글자는 Google Vids 편집 화면에서 직접 얹는다(글꼴은 붓글씨 계열, 검은 글자에 은은한 금빛, 10초부터 끝까지 유지).
```
At 10 s leave a clear calm space at the center-top of the frame (just sky and soft light) for text to be added later. No text anywhere.
```

## 사용 요령
- Google Vids에서 영상 만들기 → 참고 이미지 3장 첨부(이미지 첨부를 받지 않으면 이미지는 그림체 참고용으로만 쓰고 위 문장 앞부분이 그림체를 설명한다).
- 한 번에 15초가 안 나오면 앞부분(0-10초)과 뒷부분(10-15초)으로 나눠 만들고 Vids에서 이어 붙인다. 이때 뒷부분 프롬프트에 "continue from the previous scene" 문장을 앞에 더한다.
- 제목 글자는 영상 안에서 만들도록 적었다. 글자가 틀리면 위 예비 방법으로 바꾸고 편집 화면에서 얹는다.
- 학생 얼굴이나 실제 사람 사진은 쓰지 않는다. 제작 후 `credits.html`과 `THIRD-PARTY-NOTICES.txt`에 "인트로 영상: Google Vids로 제작"을 적는다.
