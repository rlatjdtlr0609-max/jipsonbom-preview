# 집손봄 메인 고정링크 — 기존 WORK01 + WORK11 개발용 연결

**기준: 2026-12-07. 기존 MASTER_11 정책과 WORK 원장을 재사용하며, 중복 접수 API·중복 파일 검역·새 DB 테이블을 만들지 않는다.**

## 실행 범위

- 공개 GitHub Pages `index.html`의 콘텐츠 보안정책 **`connect-src 'none'` 유지**. 실고객 접수·실사진 업로드는 계속 차단한다.
- 로컬 루프백에서만 `node scripts/dev-main-intake-server.mjs` → `http://127.0.0.1:4173/?jsb_dev=1`로 개발 화면을 이용한다. 같은 출처 허용목록 외 접근은 거부한다.
- 실제 개발 서버가 필요한 경우 기존 **`jipsonbom-platform/src/work05/server.mjs` (WORK05 통합 서버)**를 `127.0.0.1:3001`에서 사용해야 한다. 단순 `src/server.mjs`는 WORK11 라우트가 없다. 개발용 Auth publishable key, 분리된 서버 전용 service key, 바이러스 검사기, 검역 정책, 비공개 버킷이 갖춰지지 않으면 MEDIA_UNAVAILABLE/검역 대기로 안전하게 실패한다.
- 개발 인입은 **QA- 합성 이름·수리제목·설명·지역 / 01000000000**만 허용한다. 원본 실제 고객정보·실제 사진을 입력하지 않는다.

## 기존 업무 흐름만 연결

| 순서 | 기존 연결 지점 | 검증 |
|---|---|---|
| 1 | `/api/auth/login`, `/api/auth/user` | 서명 회원과 본인 계정 확인 |
| 2 | `/api/member/requests` 또는 `/api/guest/requests` | 기존 WORK01 64자리 요청키, WORK11 `photos` 개수 연결 |
| 3 | `/api/work11/upload/INTAKE/<receiptUUID>` | 기존 WORK11 `list → prepare → server validate → private storage → finish` 사용 |
| 4 | `/api/work11/action/INTAKE/<receiptUUID>` (오직 `intake_state`) | WORK11 검역 `ACCEPTED` + `media_state=READY` 확인 |
| 5 | `/api/member/requests/:id` 또는 `/api/guest/status` | 기존 접수별 인증 후 상태조회 |

- **파일 제한:** 로컬 연결은 JPG/PNG 합성 사진 최대 5장, 각 10MB 이하만 허용. WORK11의 실제 정책 제한이 더 엄격하면 서버가 차단한다. 영상·관리자 공개·원본 다운로드·파일 삭제 등 다른 WORK11 기능은 로컬 연결 프록시에서 허용하지 않는다.
- **중복 방지:** 기본 접수는 변경되지 않은 동일 요청키로 1회만 발급한다. 전송 실패 시 같은 접수번호를 유지하고, 파일의 **SHA-256**을 포함한 식별정보로 같은 WORK11 UUID 재시도 키를 재사용한다. 파일을 바꾸는 경우 기존 접수를 덮어쓰지 않고 새 접수 흐름을 요구한다.
- **권한/비밀:** 회원은 서명 JWT, 비회원은 해당 접수의 64자리 grant만 WORK11에 전달한다. service key는 통합 서버 밖으로 나오지 않으며, 토큰은 로컬스토리지·세션스토리지·HTML에 저장하지 않는다.
- **실패 상태:** 사진이 `QUARANTINED`, `REJECTED`, 검역 중, 또는 정책/비공개 저장소가 미설정된 경우 **기본 접수 저장**과 **사진 연결 미완료**를 구분해서 표시한다. 성공으로 오인시키지 않는다.
- **주소:** 실제 주소 카탈로그가 없으면 WORK11 `NEEDS_NORMALIZATION` 상태로 유지하고 방문 확정을 표시하지 않는다.

## 검증 및 차단사항

- `tests/dev-main-intake.qa.mjs`는 실제 Chromium 브라우저와 합성 HTTP 백엔드를 이용해 기존 폼의 회원·비회원 접수, 사진 WORK11 업로드 요청, 접근권한 분리, 동일 파일 재시도, 검역 완료 표시, 미허가 MEDIA API 차단 및 공개 HTML 불변을 확인한다.
- 기존 사설 개발 repo의 `tests/work11.test.mjs`, `tests/work11-ui.test.mjs`가 **실제 WORK11 검역·DB/RLS·비공개 저장소 인터페이스**의 별도 검증 책임을 가진다. 브라우저 합성시험의 ACCEPTED 응답은 실제 ClamAV 검사 완료의 증거가 아니다.
- DEV Supabase 실제 확인 결과(2026-12-07): **활성 파일 정책 0건, 파일 0건, 접수 0건, 주소 카탈로그 0건**. 실제 정책 승인·검역기 및 비공개 버킷 운영 준비·서명 A/B E2E를 완료하기 전에는 실사진 업로드나 공개 서비스 개시를 주장하지 않는다.
- 운영환경 반영·실제 고객 개인정보 수집·파일 정책 승인·비공개 스토리지 실사용 전 사용자 사업/보안 승인 필요.
