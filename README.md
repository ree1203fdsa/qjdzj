# PROJECT UNDERGROUND

지하 벙커 건설 및 운영 타이쿤. React, TypeScript, Vite, Tailwind CSS로 만들었다.

```
npm install
npm run dev      # 개발 서버
npm test         # 엔진 테스트와 60일 자동 플레이 시뮬레이션
npm run build    # dist/에 배포용 파일 생성
```

## 구조

| 경로 | 내용 |
|---|---|
| `src/game/data` | 시설, 직군, 연구, 자원, 목표 수치. 균형 조정은 여기서 한다 |
| `src/game/engine` | 화면과 무관한 게임 규칙. `derive`(효율·수지 계산), `tick`(시간 진행), `actions`(플레이어 행동), `events`(사건) |
| `src/game/store.ts` | 게임 루프와 화면 상태 |
| `src/save` | Firebase Realtime Database와 IndexedDB 저장 |
| `src/render` | 벙커 단면과 시설 그림(Canvas) |
| `src/ui` | 메뉴 화면과 HUD |

## 데이터베이스

저장은 IndexedDB에 먼저 쓰고 Firebase로 올린다. 다른 DB를 쓰려면 `.env`에 `VITE_FIREBASE_DB=https://...`를 넣는다.
배포 전에 `database.rules.json` 내용을 Firebase 콘솔의 Realtime Database > 규칙에 붙여 넣어야 한다.
로그인 대신 20자리 이어하기 코드가 열쇠 역할을 하며, 이 규칙은 코드를 모르면 목록을 볼 수 없게 막는다.
