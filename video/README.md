# 공모전 소개 영상 (FLOWEAT)

2026 단국대 「AI로 바꾸는 단국 라이프」 제출용 소개 영상(88초)을 **코드로 만드는** 폴더예요.
영상 MP4와 음악 원본은 라이선스 때문에 GitHub에 올리지 않고, 여기에는 영상을 다시 만들 수 있는 소스만 있어요.

👉 **영상 내용 한눈에 보기: [`ad/docs/FINAL.md`](ad/docs/FINAL.md)** (장면 구성 · 대사 · 사실관계 · 라이선스 · 검사 결과)

## 폴더 구조

```
video/ad/
├─ contest.html, contest.js   ← 공모전 영상 본체(장면·자막 라벨·타임라인)
├─ timing_contest.json        ← 장면 시간표(언제 어떤 장면이 몇 배속으로 나오는지)
├─ op.js, film5.js, char.js   ← 오프닝·재사용 장면·캐릭터 그림
├─ render.js                  ← 브라우저로 프레임을 찍어 MP4로 만드는 도구
├─ music/                     ← 음악을 박자에 맞춰 자르는 스크립트와 계획표
├─ mix_contest.py, sfx.py     ← 내레이션·효과음·음악 믹스, 자막 생성
├─ assets/vo/                 ← 실제로 쓰는 내레이션 음성 38개(AI 합성, 임시)
├─ tts/                       ← 내레이션 생성 스크립트(Supertonic, Gemini)
├─ tools/capture.js           ← 실제 앱 화면을 찍는 도구(영상 속 앱 화면은 전부 진짜 캡처)
├─ qa_full.py                 ← 자동 검사(멈춘 화면·깜빡임·박자·음량·자막)
├─ build.sh                   ← 위 과정을 한 번에 실행
└─ docs/
   ├─ FINAL.md                ← 최종 영상 정리 (먼저 읽기)
   ├─ PRODUCT_CLAIMS.md       ← 영상에서 말해도 되는 것 / 안 되는 것
   ├─ CONTEST_FIT.md          ← 공모전 요구사항과의 연결
   ├─ RECORDING_SCRIPT.md     ← 사람 목소리로 녹음할 때 쓰는 대본·시각표
   ├─ LICENSES.md, MUSIC_AND_VOICE.md ← 음악·음성 라이선스, 음악을 고른 기록
   └─ subtitles.srt, narration_timing.json, qa_final.json ← 자막·대사 시각·검사 결과
```

## 다시 만들기

```bash
npm run dev                      # 앱 실행(다른 터미널)
node video/ad/tools/capture.js   # 실제 앱 화면 캡처
bash video/ad/build.sh           # 음악 다운로드 → 렌더 → 믹스 → MP4 → 자동 검사
```

결과: `video/ad/out/FLOWEAT_contest_ad.mp4`. 중간 시안과 이전 버전 기록은 git 기록에 남아 있어요.
