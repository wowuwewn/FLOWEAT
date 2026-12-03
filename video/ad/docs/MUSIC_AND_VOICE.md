# FLOWEAT V5 — 음악·내레이션 기록

## 1. 음악

### 탐색한 라이브러리 (2026-12-02)

| 라이브러리 | 접근 결과 | 판단 |
|---|---|---|
| Mixkit | 일반 브라우저(Playwright Chromium)로 정상 열람. 라이선스 페이지와 곡 목록·미리듣기 확인 | 사용 |
| Pixabay Music | Cloudflare 확인 화면("Just a moment...")에서 차단. 우회하지 않음 | 미확인 |
| YouTube 오디오 보관함 | YouTube Studio 로그인 필요. 로그인 정보 없음 | 미확인 |
| Artlist(사용자 제시 레퍼런스) | 곡 페이지의 장르·무드·악기 태그만 확인. 미리듣기 음원은 CloudFront 403 → 우회하지 않음 | 스타일 태그만 참고, 청취 못 함 |

### Mixkit 라이선스 (원문 확인, 스크린샷 `video/references/originals/mixkit_license_musicFree_2026-12-02.png`, 로컬 전용)

“Items under the Mixkit Stock Music Free License can be used in your commercial and non-commercial projects for free. You're permitted to download, copy, modify, distribute and publicly perform the Music Items on any web or social media platform, including internet-based video on demand services, podcasts and advertisements. You're not allowed to use them in CDs or DVDs, video games or tv or radio broadcasts. You're also not allowed to remix them (or incorporate in a music-only track), claim them as your own or register them on any rights management service.”

- 허용: 온라인 광고, 소셜·유튜브 영상, 교육 목적, 상업·비상업, **편집(modify)**.
- 금지: **TV·라디오 방송**, CD·DVD, 게임, 음악만 있는 트랙으로 재가공, 저작권 등록(Content ID 등).
- 출처 표기 의무 없음(“without attribution” — 사이트 구조화 데이터). 그래도 크레딧에 표기한다.
- 주의: 공모전 결과물이 **TV 방송**에 쓰이면 이 라이선스로는 허용되지 않는다. 온라인 제출·상영·홍보 영상은 허용 범위.
- 영상에 맞춰 마디 단위로 잘라 붙이는 것은 ‘modify’에 해당한다. 영상 없이 음악만 따로 배포하지 않는다.

### 후보 5곡 비교 (모두 Mixkit Stock Music Free License, 작곡 Michael Ramir C.)

측정 방법: 공식 미리듣기 MP3(256kbps, 다운로드 파일과 같은 주소)를 librosa로 분석. 박자 격자는 박 검출값을 직선 회귀(잔차 2–5ms). **사람이 직접 청취한 평가는 아님.**

| ID | 곡 | 장르 | BPM | 킥 타격(dB) | 클랩 타격(dB) | 다이내믹 범위(dB) | 구조 | 장면 전환에 쓸 구간 |
|---|---|---|---|---|---|---|---|---|
| **935** | **Disco Ain't Old School** | Disco | **125.0** | **13.2** | **10.3** | 9.7 | 0–19초 2마디마다 악기가 쌓이는 빌드 → 19.2초부터 풀 그루브, 65–73초 가벼운 변주, 96.6초 다운비트에서 끊어지는 엔딩 | 빌드 진입점(2마디 간격), 19.2초 풀 진입, 38.4초 새 악기, 하드 스톱 엔딩 |
| 928 | You're Somewhere in Between | Disco | 120.0 | 9.6 | 8.9 | **16.3** | 0–16초 필터된 베이스+2마디마다 끊김 → 16초 드롭, 56초 상승, 72–75.5초 브레이크, 잔향 엔딩 | 드롭·브레이크·잔향 엔딩이 가장 극적 |
| 983 | Cherry on Top | Funk | 130.0 | 7.8 | 6.6 | 10.3 | 재즈펑크 싱코페이션, 73–76초 브레이크, 페이드 엔딩 | 브레이크 |
| 1147 | Midnight Funk | Pop | 118.0 | 9.0 | 7.6 | 10.4 | 0–16초 패드 인트로 → 풀 | 인트로 |
| 1119 | Shoot the Devil Tonight | EDM | 120.0 | 6.5 | 7.2 | 8.5 | 0–8초 펌핑 인트로 → 평탄 | 8초 진입 |

### 우선 후보(최종 미확정): 935 “Disco Ain't Old School” — Michael Ramir C.

> 수치(BPM·타격감·구조)로 고른 **우선 후보**다. 사람이 실제로 들어 보고 확정해야 한다(체크리스트: `QA_OPENING_v2.md` 마지막 절). 라이선스 조건: `LICENSES.md`.

- 원본: https://mixkit.co/free-stock-music/disco/ (곡 ID 935), 파일 https://assets.mixkit.co/music/935/935.mp3, 라이선스 https://mixkit.co/license/#musicFree, 게시 2020-01-28, 길이 1:38
- 이유: 비트 타격감이 후보 중 가장 강하고(킥·클랩 모두 1위), 128BPM 권장치에 가장 가까운 125BPM 누디스코. 2마디마다 들어오는 악기가 컷 지점이 되고, 다운비트에서 끊기는 엔딩이 ‘갑자기 멈춘 뒤 로고’ 엔딩에 맞는다.
- 차점: 928(구조가 가장 극적이나 타격감이 약함).
- 박자 격자: 125.0BPM, 1박 0.480초, 1마디 1.920초, 첫 박 0.015초.
- 증빙: `video/ad/docs/mixkit_candidates_jsonld.json`(Mixkit 페이지의 구조화 데이터: 제목·작곡가·장르·길이·라이선스 URL), 라이선스 스크린샷(로컬).

### 자체 작곡 후보 A/B/C

`video/ad/music/compose.py`로 만든 128/126/130BPM 곡은 비교용으로만 보관한다(최종본 미사용).

## 2. 내레이션 (TTS)

### 서비스 확인

| 서비스 | 상태 |
|---|---|
| Gemini TTS (1순위) | 공식 문서 확인: `gemini-3.8-flash-tts` / `gemini-3.8-flash-lite-tts`, 한국어 지원, 프리빌트 음성 30종, `speech_metadata`의 style 지시 + `<short pause>` 같은 인라인 태그. **API 키 없음** → 이 세션에서 생성 못 함. 키를 환경 설정의 Network secrets(호스트 `generativelanguage.googleapis.com`, 헤더 `x-goog-api-key`)에 넣으면 새 세션에서 `video/ad/tts/gemini_tts.py`로 바로 생성 가능. AI Studio 웹은 Google 로그인 필요 |
| ElevenLabs | API 키 제공 거절됨. 웹은 로그인 필요 |
| Typecast | 웹·API 모두 로그인/키 필요 |
| Supertonic 3 (Supertone, 로컬) | 설치·생성 완료. 라이선스 BigScience OpenRAIL-M: 출력물 권리 주장 없음·상업 이용 제한 없음, 단 사용 제한 조항과 **AI 생성 표기 의무(Attachment A (e))**. **임시 기본 음성 M1**, 최종 미확정 — Gemini 3.8 TTS와 비교 후 결정 |

### 이 세션에서 실제 생성한 오프닝 내레이션 (Supertonic 3, 2026-12-02)

대사: o1 “점심시간, 시작!”(0.52초) · o2 “근데, 어느 줄이 빠르지?”(5.86) · o3 “잠깐.”(9.70) · o4 “가기 전에, 보면 되잖아?”(10.16) · o5 “플로우잇!”(11.60).
음성별로 3번씩 생성해 음성 인식 일치율이 가장 높은 것을 골랐다. 사람 청취 평가는 아님.

| 후보 | 음성 | 음성 인식 결과 요약 | 비고 |
|---|---|---|---|
| A 남성 | M1 | 5줄 모두 일치, 브랜드명 “플로우 잇”으로 가장 또렷 | 질문 문장 끝이 마침표로 인식(올림이 약할 수 있음) |
| B 여성 | F2 | 4줄 일치, 브랜드명 “플로 이” | 음높이 변화 가장 큼(약 8반음), 질문이 물음표로 인식 |
| C 중간 음역 | F5 | 4줄 일치, 브랜드명 “플로우입” | 약 155Hz |

속도 1.0 이상(1.25~1.4)으로 올리면 문장이 비정상적으로 빨라지고 짧은 대사가 뭉개져 1.0~1.05로 고정했다.
