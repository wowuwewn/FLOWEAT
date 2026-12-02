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
| `tts/gemini_tts.py` | Gemini TTS로 대사 생성(키는 환경 비밀값으로만) |
| `docs/` | 음악·TTS 조사와 라이선스, 대본, 박자 격자 |

재현:
```
python3 music/edit935.py <935.mp3> /tmp/claude-0/v5/bed
node render.js video /tmp/claude-0/v5/open/v.mp4 0 13.44
python3 mix_open.py /tmp/claude-0/v5/bed/bed.wav <VO_DIR> M1 /tmp/claude-0/v5/open
```
음악 원본은 https://assets.mixkit.co/music/935/935.mp3 (Mixkit Stock Music Free License).
