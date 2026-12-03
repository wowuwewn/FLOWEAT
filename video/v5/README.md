# FLOWEAT V5 (광고 버전) — 작업 폴더

V4(`video/animated/`)와 분리해 관리한다. 결과물은 `out/`(로컬 전용, 커밋하지 않음).

| 파일 | 역할 |
|---|---|
| `char.js` | V5 학생 캐릭터(평면 도형, 흰자+눈동자 시선 연기, 그림자 면 1개) |
| `op.js`, `op.html` | 오프닝 0–13.44초 타임라인(125BPM 격자). 타이포·카메라·전환 30fps, 캐릭터 12fps |
| `render.js` | Playwright 프레임 렌더 → ffmpeg (`PAGE=op.html node render.js video OUT.mp4 0 13.44`) |
| `music/edit935.py` | 선정 음악(Mixkit 935)을 마디 단위로 편집해 75초 음악 베드 생성 + 박자 격자 JSON |
| `music/compose.py` | 자체 작곡 비교 후보 A/B/C(최종 미사용) |
| `sfx.py` | 화면 동작별 효과음 합성 |
| `mix_open.py` | 오프닝 믹스(음악·내레이션·효과음, 덕킹, -16 LUFS, 트루 피크 -1.5 dBTP) |
| `contest.html`, `contest.js`, `timing_contest.json` | **공모전 최종 후보 컷(86.40초)** — 한 학생의 점심 이야기. v5 장면 재사용 + 신규 장면 20개. 음악 `music/plan_contest.json`, 믹스 `mix_contest.py`, 기록 `docs/contest/FINAL_REPORT.md` |
| `timing.json` | 시간 대응표(현재 v5, 88.48초 — 최대 90초): 영상 시간 ← 원본 시간(마디 단위, 일부 구간 반속도, 원본 110 이상은 v3 새 장면) |
| `film5.js`, `film5.html` | **전체 영상**(0–13.44초는 `op.js` 오프닝 v3 그대로, 이후 실제 앱·키오스크·호출기·추론 캡처 패널 + V5 모션그래픽). 캡처 폴더는 `CAP_DIR`(기본 `/tmp/claude-0/cap/`) |
| `mix_full.py` | 75초 믹스: 음악 베드 + M1 임시 내레이션 22줄 + 동작별 효과음, 덕킹, -16 LUFS / -1.5 dBTP, SRT 생성 |
| `qa_full.py` | 75초 자동 QA(컷·깜빡임·정지 구간·박자·효과음·음량·호출 정지 박·내레이션 ASR·자막) |
| `tts/supertonic_full.py` | 13.44초 이후 내레이션(Supertonic 3, 임시) — 대사별 N회 생성 후 로컬 한국어 ASR로 최적 테이크 선택 |
| `tts/gemini_tts.py` | Gemini TTS로 대사 생성(키는 환경 비밀값으로만) |
| `docs/` | 음악·TTS 조사와 라이선스, 대본, 박자 격자 |

재현(v5 88.48초, 길이는 `timing.json`):
```
python3 music/edit935.py <935.mp3> /tmp/claude-0/v5/bed
PAGE=film5.html node render.js video /tmp/claude-0/v5/r5/video.mp4 0 88.48   # 4구간 병렬 후 concat도 가능
python3 -I mix_full.py /tmp/claude-0/v5/bed/bed.wav assets/vo assets/vo M1 /tmp/claude-0/v5/mix75
ffmpeg -i video.mp4 -i full_M1.wav -i full_M1.srt -map 0:v -map 1:a -map 2:s -c:v copy -c:a aac -b:a 320k -c:s mov_text -t 88.48 FLOWEAT_V5_88s_v5.mp4
```
오프닝만:
```
python3 music/edit935.py <935.mp3> /tmp/claude-0/v5/bed
node render.js video /tmp/claude-0/v5/open/v.mp4 0 13.44
python3 mix_open.py /tmp/claude-0/v5/bed/bed.wav <VO_DIR> M1 /tmp/claude-0/v5/open
```
음악 원본은 https://assets.mixkit.co/music/935/935.mp3 (Mixkit Stock Music Free License).

## 산출물 원칙 (2026-12-02부터)
- V4·이전 버전과 나란히 놓는 비교 영상, Before/After 비교본은 만들지 않는다. 기존 비교 파일(`out/FLOWEAT_V4_vs_V5_opening_v1~v3.mp4`)은 보존만 한다.
- 매 회차 산출물: 현재 버전 단독 MP4, 필요할 때만 주요 장면 고화질 스틸, 기술 QA 결과와 필수 수정 사항, 최신 소스와 제작 기록.
- 검수는 단독 영상만 대상으로 한다. 현재 기준: 오프닝 v3 (`docs/QA_OPENING_v3.md`), 전체 v5 88.48초 (`docs/QA_FULL_v5.md`; 이전 기록 `QA_FULL_v1~v4.md`). **영상 길이는 최대 90초.** 공모전 후보: `docs/contest/FINAL_REPORT.md`.
