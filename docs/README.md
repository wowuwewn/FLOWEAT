# FLOWEAT 문서

앱을 이해하고 심사하는 데 필요한 문서만 모았습니다.

| 폴더 | 내용 |
|---|---|
| [demo/](demo/) | [심사위원 체험 안내](demo/judge-guide.md) (먼저 읽기) |
| [architecture/](architecture/) | [전체 구조·저장소·실시간](architecture/overview.md) |
| [ai/](ai/) | [영상 인식](ai/vision.md), [예측 모델](ai/prediction.md), [현장 보정 방법](ai/calibration.md), [평가 결과](ai/evaluation/) (운영 대시보드 `/ops`가 직접 읽음) |
| [process/](process/) | [생성형 AI 활용 기록](process/ai-usage.md), [팀 역할 기록](process/team-roles.md) |
| [dev-log/](dev-log/) | 생성형 AI(Claude Code)로 개발한 날짜별 기록 |
| [evidence/](evidence/) | 메뉴·공간 데이터의 출처: [현장 자료(2026-11-25)](evidence/field-2026-11-25/README.md), 현장 인수인계팩, [미확인 사항](evidence/open-questions.md) (메뉴 데이터 생성 스크립트가 읽음) |

## 데이터 상태 표기 원칙

- `simulated` 시뮬레이션 / `recorded_inference` 테스트 영상 AI 분석 재생 / `staged_live` 연출 영상 실시간 분석 / `live` 실제 현장 연동(현재 없음)
- 확인되지 않은 공간·브랜드·가격 정보는 `null`로 두고 화면에서 숨기거나 "참고"로 표시합니다.
