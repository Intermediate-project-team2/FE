# Review 19: GCP VM에 컨테이너로 띄울 준비 (nginx 이미지, /api 넘기기)

- 대상 phase: [19-container-deploy.md](../phases/19-container-deploy.md)
- 리뷰 대상: 브랜치 `setup/42-container-deploy`, 기준 커밋 `36d8bcf` (이미지·compose `8479949`, CI `f0a968f`, 문서 `e8938b0`)
- 리뷰 계획 커밋:
- 작성일: 2026-12-21
- 결과:

## 1. 리뷰 계획

### 1.1 변경 요약

`git diff 5ba30c0..36d8bcf`

- `Dockerfile`(새): 빌드 단계 `node:24.21.0-bookworm-slim@sha256:d6aa…`(corepack pnpm, `pnpm install --frozen-lockfile`, `VITE_API_MOCK=false VITE_API_BASE_URL=` `pnpm build`, `mockServiceWorker.js` 지움) → 실행 단계 `nginxinc/nginx-unprivileged:1.30.6-alpine@sha256:f511…`(`API_UPSTREAM=api:8080`, `NGINX_ENTRYPOINT_LOCAL_RESOLVERS=1`, 템플릿, `dist`, `HEALTHCHECK` `/healthz`).
- `.dockerignore`(새): `.env*`(예시 제외), `node_modules`, `dist`, `.git`, `.github`, `.claude` 등.
- `deploy/nginx/default.conf.template`(새): gzip(JS·CSS·JSON·SVG), `server_tokens off`, 보안 헤더 셋, `/healthz`, `/api/`(resolver + 변수 `proxy_pass`, 버퍼링 끔, 300초, `X-Forwarded-*`, 1 MB), `/assets/`(1년 캐시는 성공만, 없으면 404), `/`(`try_files $uri /index.html`, `no-cache`).
- `compose.yaml`(새): `web`(포트 `${FE_PORT:-8090}:8080`, `API_UPSTREAM`, 외부 네트워크 `${BE_NETWORK:-rfp-insight_default}`, `read_only`, tmpfs `/tmp`·`/etc/nginx/conf.d`, `cap_drop: ALL`, `no-new-privileges`, `restart: unless-stopped`).
- `.github/workflows/ci.yml`: `check`에 `docker build`와 `docker run … nginx -t`.
- 문서: `architecture.md` 5장(구성, 값, 처음 띄우기, 업데이트·되돌리기, HTTPS 때 할 일, 로컬 확인), 3장 합의 체크리스트 배포 줄, `README.md` "컨테이너로 띄우기".
- 계획과 다른 점: phase 변경 기록(MSW worker 지움, 404 캐시 헤더, `nginx -t`, compose 하드닝).

### 1.2 완료 기준 확인 방법

| #   | 완료 기준                                                                                                                                             | 확인 방법                                                                                                                                                           | 결과 |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---- |
| 1   | `pnpm format:check`, `pnpm lint`, `pnpm typecheck`, `pnpm build`, `pnpm test`, `pnpm test:scripts`, `pnpm check:process` 통과, CI `docker build` 통과 | 명령 실행, `check:process`는 PR 설명 파일로. CI 로그에서 배포 이미지 두 단계                                                                                        |      |
| 2   | 로컬에서 `web` + BE develop으로 로그인, 질문(SSE 진행 문구가 하나씩), 답, 출처 PDF·요약 보기                                                          | BE develop(`db85df9`)을 `rfp-fecheck`로 띄우고 FE `compose.yaml`로 `web`. `curl -N`으로 SSE 이벤트 도착 시각, Playwright(1440 라이트·390 다크) 흐름                 |      |
| 3   | 새로고침·깊은 주소가 화면을 띄우고, `/assets/` 1년 캐시, 없는 덩어리 404, `index.html` `no-cache`                                                     | `curl -D -`로 경로마다 상태·헤더, Playwright 새로고침                                                                                                               |      |
| 4   | 이미지에 `.env*`(예시 제외)·목(MSW)이 없고, nginx가 root가 아닌 사용자로 돈다                                                                         | 빌드 단계 이미지의 `/app` 목록, 실행 이미지의 `dist` 목록과 문자열 검색, `docker image inspect`의 `User`                                                            |      |
| 5   | `architecture.md` 5장만 보고 VM에서 처음 띄우기·업데이트·되돌리기를 할 수 있다                                                                        | 5장을 순서대로 읽으며 로컬에서 같은 명령(네트워크 이름 확인, `up -d --build`, `ps`, `/api/health`, `down`)을 따라 해 본다. VM 전용(방화벽, `ss`)은 명령 형식만 본다 |      |

### 1.3 공통 확인 항목

| 영역   | 확인할 것                                                                                                   | 확인 방법                                                                                         | 결과 |
| ------ | ----------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- | ---- |
| FSD    | 아래 레이어가 위 레이어를 import 하지 않는다                                                                | `src/` 변경 없음 확인(`git diff --stat`)                                                          |      |
| FSD    | 같은 레이어 슬라이스끼리 import 하지 않는다                                                                 | 같음                                                                                              |      |
| FSD    | 슬라이스 밖에서는 `index.ts`로만 import 한다                                                                | 같음                                                                                              |      |
| 디자인 | 색은 의미 토큰만 쓴다 (`#hex`, 팔레트 직접 사용 없음)                                                       | 해당 없음(화면 변경 없음)                                                                         |      |
| 디자인 | 라이트/다크 둘 다 깨지지 않는다                                                                             | 컨테이너로 띄운 화면 스크린샷(1440 라이트, 390 다크)                                              |      |
| 접근성 | 글자 대비 4.5:1 이상, 키보드로 조작 가능, 아이콘 버튼에 `aria-label`                                        | 해당 없음(화면 변경 없음)                                                                         |      |
| 상태   | 로딩, 빈 상태, 에러 상태가 있다                                                                             | BE가 없을 때 `/api` 502가 화면에서 어떻게 보이는지(로그인 화면 오류 문구)                         |      |
| 보안   | 새 의존성이 phase 문서에 적혀 있고 확인되었다                                                               | 베이스 이미지 두 개의 태그·digest·배포일(3일 규칙)·관리 주체를 phase 문서와 대조. npm 의존성 diff |      |
| 보안   | 비밀값, 토큰이 코드나 커밋에 없다                                                                           | diff 검색. 로컬 확인에 쓴 BE 비밀값(scratchpad `be-fecheck.env`)이 저장소에 없는지                |      |
| TDD    | RED 커밋의 테스트가 phase의 테스트 계획과 이번 변경의 완료 기준을 확인한다 (아무 실패나 하는 테스트가 아님) | 해당 없음: TDD 대상(`src/**/*.ts`)을 바꾸지 않음. `check:process` 검사 7이 통과하는지             |      |
| TDD    | RED 커밋의 실패 이유가 바라던 것이다 (설정 오류, 오타가 아님)                                               | 해당 없음                                                                                         |      |
| TDD    | 구현 뒤 테스트가 경계 사례(빈 값, 범위 끝)도 다룬다                                                         | 해당 없음. 대신 컨테이너 경계 사례: BE 없음(502), BE 다시 만들기(IP 바뀜), 없는 덩어리            |      |

### 1.4 이번 변경에서 특히 볼 것

- **BE api를 다시 만들면 nginx가 따라가는가.** 정적 `proxy_pass http://api:8080`이면 시작할 때 IP를 한 번만 찾는다. 변수 + `resolver`로 바꿨다. IP가 실제로 바뀌는 경우를 만들어 본다.
  - 결과:
- **SSE가 모여서 오지 않는가.** `proxy_buffering off`, gzip 대상에서 `text/event-stream` 뺌. 이벤트 도착 간격을 BE 직접(18080)과 nginx 경유(18091)로 비교한다.
  - 결과:
- **`add_header` 상속.** location에 `add_header`가 있으면 server 블록 것을 물려받지 않는다. 모든 응답(`/api` 포함)에 보안 헤더가 붙는지 경로마다 본다.
  - 결과:
- **`/api` 응답의 헤더 중복.** BE가 보내는 헤더와 nginx 헤더가 겹치거나, `Set-Cookie`가 그대로 넘어오는지.
  - 결과:
- **`X-Frame-Options: DENY`와 PDF 보기.** 패널의 PDF는 `blob:` iframe이다. `DENY`가 이것을 막지 않는지 실제 브라우저로 본다.
  - 결과:
- **읽기 전용 컨테이너.** `read_only` + tmpfs로 nginx 시작·템플릿 쓰기·로그가 되는지. 로그는 표준 출력으로 가는지.
  - 결과:
- **목 계정 안내 글자가 배포 번들에 남는다.** `LoginPage`의 "목 API 계정: … / demo-password"가 `isApiMocked()`(함수) 뒤에 있어 빌드에서 빠지지 않는다. 보이지는 않는다. phase 11부터 있던 것으로, 이 phase에서 고칠지 정한다.
  - 결과:
- **http 공개의 위험이 문서에 적혔는가.** 방화벽에서 IP를 좁히라는 것, HTTPS가 다음 일이라는 것.
  - 결과:

## 2. 발견 사항

| #   | 심각도 | 위치 | 내용 | 조치 |
| --- | ------ | ---- | ---- | ---- |

## 3. 확인 못 한 것

## 4. 결론
