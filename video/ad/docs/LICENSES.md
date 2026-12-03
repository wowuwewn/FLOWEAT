# V5 사용 자산 라이선스와 조건 (2026-12-02 확인)

## 1. 음악 — Mixkit 935 “Disco Ain't Old School” (Michael Ramir C.) · 우선 후보, 최종 미확정

- 원본: https://assets.mixkit.co/music/935/935.mp3 · 목록 https://mixkit.co/free-stock-music/disco/ · 라이선스 https://mixkit.co/license/#musicFree
- 원문(라이선스 창, 스크린샷 로컬 보관 `video/references/originals/mixkit_license_musicFree_2026-12-02.png`):
  > Items under the Mixkit Stock Music Free License can be used in your commercial and non-commercial projects for free. You're permitted to download, copy, modify, distribute and publicly perform the Music Items on any web or social media platform, including internet-based video on demand services, podcasts and advertisements. You're not allowed to use them in CDs or DVDs, video games or tv or radio broadcasts. You're also not allowed to remix them (or incorporate in a music-only track), claim them as your own or register them on any rights management service. There are some important limits to these rights, described in our User Terms.

| 구분 | 내용 | V5에서의 처리 |
|---|---|---|
| 허용 | 상업·비상업 영상, 온라인 광고, 소셜·유튜브·VOD, 수정(편집) | 영상 박자에 맞춘 마디 단위 편집 |
| 금지 | TV·라디오 방송 | 공모전 결과물이 TV로 방송될 예정이면 이 곡은 사용 불가 → 다른 음악 필요 |
| 금지 | CD·DVD, 비디오 게임 | 해당 없음 |
| 금지 | 리믹스·음악만 있는 트랙으로 재가공 | 편집한 음악 베드(bed.wav)를 영상과 분리해 배포하지 않음 |
| 금지 | 자기 것이라 주장, Content ID 등 권리관리 등록 | 유튜브 업로드 시 Content ID 등록 금지. 크레딧 표기 |
| 확인 못 함 | “User Terms”의 세부 제한 | 원문 미확인 → 최종 확정 전 확인 필요 |
| 저장소 | 공개 GitHub에 원음·편집 음원·음악이 들어간 MP4를 올리지 않음 | `.gitignore`(`/video/ad/out/`, `/video/references/*`) |

크레딧 문구(안): `Music: "Disco Ain't Old School" by Michael Ramir C. (Mixkit)`

## 2. 내레이션 임시안 — Supertonic 3 (Supertone) · 임시 기본 M1, 최종 미확정

- 모델: https://huggingface.co/Supertone/supertonic-3 · 라이선스 BigScience **Open RAIL-M** (2022-08-18)
- §6 출력물: “Licensor claims no rights in the Output You generate using the Model. You are accountable for the Output you generate and its subsequent uses. No use of the output can contravene any provision as stated in the License.” → 생성 음성의 권리 주장 없음, 상업 이용 제한 조항 없음. 책임은 사용자.
- §5·Attachment A 사용 제한(요약): 위법 사용, 미성년자 착취, 남을 해치려는 허위 정보, 개인정보 유포, 명예훼손·괴롭힘, 동의 없는 사칭(딥페이크), 불리한 자동 의사결정, 차별, 취약계층 악용, 의료 조언, 사법·수사·이민 판단용 사용 금지.
- **Attachment A (e)**: 생성한 콘텐츠를 배포할 때 **기계가 생성했다는 사실을 명확히 밝히지 않으면 안 된다.** → Supertonic 음성을 최종본에 쓰면 엔딩 크레딧이나 설명란에 “내레이션: AI 음성 합성(Supertonic 3)”을 반드시 표기.
- §7: 라이선스 위반 사용을 원격 제한할 권리, 최신 버전 사용 노력 의무.
- 모델 자체를 재배포하지 않으므로 §4(재배포 조건)는 해당 없음. 저장소에는 생성된 WAV만 보관.

## 3. 비교 대상(미생성)

| 서비스 | 상태 | 확인해야 할 조건 |
|---|---|---|
| Gemini 3.8 Flash TTS | 키 없음. 환경 비밀값 등록 후 새 세션에서 `video/ad/tts/gemini_tts.py`로 생성 | Gemini API 약관의 출력물 이용 조건, 무료 등급 데이터 사용 조건 — 이 세션에서 원문 미확인 |
| Typecast · ElevenLabs | 로그인 필요, 생성 안 함 | 무료 플랜 상업 이용 가능 여부·출처 표기 의무 — 원문 미확인 |

## 4. 그 밖의 자산

- 글꼴 Pretendard: SIL Open Font License 1.1 (`video/ad/pretendard.css` 머리말).
- 캐릭터·그래픽·효과음: 이 저장소에서 코드로 직접 제작(`char.js`, `op.js`, `sfx.py`).
- 레퍼런스(BUCK, Apple, Headspace, OpenTable, Notion, Artlist): 분석용으로만 로컬 보관, 영상에 넣지 않음, 저장소에 올리지 않음.
