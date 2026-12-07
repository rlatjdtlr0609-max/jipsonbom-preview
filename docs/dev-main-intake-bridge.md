# 집손봄 메인 수리접수 — 기존 WORK01 개발용 연결

*대상:* 기존 메인 HTML `index.html` · 기존 회원/비회원 WORK01 API. 새로운 업무 DB, 실제 고객접수 또는 새로운 공용 백엔드는 만들지 않는다.

- **공개 고정링크:** 기존 GitHub Pages `index.html`은 변경하지 않았다. 콘텐츠 보안정책 `connect-src 'none'`을 유지하므로 실제 개인정보·사진이 전송되지 않는다.
- **개발 연결:** `node scripts/dev-main-intake-server.mjs` 로컬 루프백 서버에서 `http://127.0.0.1:4173/?jsb_dev=1`에 접속하면 기존 접수 폼이 WORK01 개발 API에 연결된다. API는 별도로 기존 `jipsonbom-platform/src/server.mjs`가 **127.0.0.1:3001**에서 실행돼야 한다.
- **회원:** 기존 `/api/auth/login` → `/api/auth/user`로 실제 계정 검증 후 `/api/member/requests` 접수, `/api/member/requests/:id` 조회.
- **비회원:** 기존 `/api/guest/requests` 접수 및 메모리 내 발급된 조회권한으로 `/api/guest/status` 조회. 토큰은 브라우저에 저장하거나 화면에 출력하지 않는다.
- **중복·보안:** 요청별 64자리 난수 idempotency-key를 같은 입력의 재시도에 재사용, JSON 크기 제한, 동일 출처 프록시, 서비스 키 브라우저 미노출, QA- 합성 자료만 허용.
- **사진:** WORK11 검역/비공개 스토리지 연결 전까지 사용자가 파일을 선택하면 접수 자체를 차단한다. 파일을 무시한 채 접수됐다고 안내하지 않는다.
- **주의:** `work01-dev-v1`은 개발용 동의 버전이며 운영용 동의나 실제 전화 인증이 아니다. 실제 고객정보·실사진을 입력하지 않는다.
- **검증:** `tests/dev-main-intake.qa.mjs`가 Playwright로 기존 폼에서 로그인·회원접수·비회원접수·접수조회·재시도·사진차단·미승인 외부출처 차단 및 일반 공개 HTML 불변을 검증한다. 테스트는 합성 백엔드를 사용하며 실제 DEV DB E2E와는 구별한다.

### 활성화 전 남은 사항
개발용 signed JWT A/B 실제 계정 시험, 서비스키가 분리된 비회원 RPC 시험, WORK11 사진 업로드 검역·스토리지 연결, 법률상 실제 개인정보 동의문/연락처 인증, 사용자 운영 개시 승인이 필요하다.
