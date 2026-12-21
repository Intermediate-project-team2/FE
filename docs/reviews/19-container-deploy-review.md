# Review 19: GCP VM에 컨테이너로 띄울 준비 (nginx 이미지, /api 넘기기)

- 대상 phase: [19-container-deploy.md](../phases/19-container-deploy.md)
- 리뷰 대상: 브랜치 `setup/42-container-deploy`, 기준 커밋 `36d8bcf` (이미지·compose `8479949`, CI `f0a968f`, 문서 `e8938b0`)
- 리뷰 계획 커밋: `9dd0615`
- 작성일: 2026-12-21
- 결과: 통과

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

| #   | 완료 기준                                                                                                                                             | 확인 방법                                                                                                                                                           | 결과                                                                                                                                                                                                                                                                                                                                           |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | `pnpm format:check`, `pnpm lint`, `pnpm typecheck`, `pnpm build`, `pnpm test`, `pnpm test:scripts`, `pnpm check:process` 통과, CI `docker build` 통과 | 명령 실행, `check:process`는 PR 설명 파일로. CI 로그에서 배포 이미지 두 단계                                                                                        | 통과(로컬). format·lint(가드레일 57개)·typecheck·build·test 309개·test:scripts 212개·`check:process` 8개(PR 설명 파일로). CI의 `docker build`·`nginx -t`는 PR CI에서 본다(로컬 arm64에서 둘 다 통과)                                                                                                                                           |
| 2   | 로컬에서 `web` + BE develop으로 로그인, 질문(SSE 진행 문구가 하나씩), 답, 출처 PDF·요약 보기                                                          | BE develop(`db85df9`)을 `rfp-fecheck`로 띄우고 FE `compose.yaml`로 `web`. `curl -N`으로 SSE 이벤트 도착 시각, Playwright(1440 라이트·390 다크) 흐름                 | 통과. BE develop(`db85df9`, 프로젝트 `rfp-fecheck`, 18080) + `web`(18091). 1440 라이트·390 다크 모두 로그인 → 질문 → 진행 문구 8개가 약 300ms 간격으로 하나씩 → 답 "예산은 3억 5천만 원입니다" → 요약 보기(예산 12쪽·사업기간 2쪽·제출마감 3쪽) → 12쪽 PDF(`blob:…#page=12&navpanes=0`, 화면에 12쪽). 콘솔은 로그인 전 401뿐, 실패한 요청 없음 |
| 3   | 새로고침·깊은 주소가 화면을 띄우고, `/assets/` 1년 캐시, 없는 덩어리 404, `index.html` `no-cache`                                                     | `curl -D -`로 경로마다 상태·헤더, Playwright 새로고침                                                                                                               | 통과. `/healthz` 200, `/`·`/conversations/abc?source=m_1:1` 200 `text/html` `no-cache`, `/assets/index-*.js` 200 `public, max-age=31536000, immutable`, `/assets/nope.js` 404(캐시 헤더 없음, 처음에는 붙어서 고침), `/favicon.svg` 200 `no-cache`. 새로고침하면 `/conversations/c_2?source=m_4:1&page=12`로 같은 대화·패널                    |
| 4   | 이미지에 `.env*`(예시 제외)·목(MSW)이 없고, nginx가 root가 아닌 사용자로 돈다                                                                         | 빌드 단계 이미지의 `/app` 목록, 실행 이미지의 `dist` 목록과 문자열 검색, `docker image inspect`의 `User`                                                            | 통과. 빌드 단계 `/app`에 `.env.example`만(`.env.local` 없음). 실행 이미지 `dist`에 `mockServiceWorker.js`·`browser-*` 없음, `team2-mock`·`mockServiceWorker` 문자열 없음. `User` 101, 26 MB. 다만 목 계정 안내 글자는 번들에 있다(발견 1)                                                                                                      |
| 5   | `architecture.md` 5장만 보고 VM에서 처음 띄우기·업데이트·되돌리기를 할 수 있다                                                                        | 5장을 순서대로 읽으며 로컬에서 같은 명령(네트워크 이름 확인, `up -d --build`, `ps`, `/api/health`, `down`)을 따라 해 본다. VM 전용(방화벽, `ss`)은 명령 형식만 본다 | 통과. 로컬에서 5장 순서대로: `docker network ls`(이름 확인), `up -d --build`, `ps`(healthy), `/api/health` 200, `down`. 기본값으로 `docker compose config`가 포트 8090·네트워크 `rfp-insight_default`·`API_UPSTREAM api:8080`. VM 전용 단계(방화벽, `ss -ltnp`)는 실행하지 못했다(3절)                                                         |

### 1.3 공통 확인 항목

| 영역   | 확인할 것                                                                                                   | 확인 방법                                                                                         | 결과                                                                                                                                                                                                        |
| ------ | ----------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| FSD    | 아래 레이어가 위 레이어를 import 하지 않는다                                                                | `src/` 변경 없음 확인(`git diff --stat`)                                                          | 통과. `src/` 변경 없음                                                                                                                                                                                      |
| FSD    | 같은 레이어 슬라이스끼리 import 하지 않는다                                                                 | 같음                                                                                              | 통과(변경 없음)                                                                                                                                                                                             |
| FSD    | 슬라이스 밖에서는 `index.ts`로만 import 한다                                                                | 같음                                                                                              | 통과(변경 없음)                                                                                                                                                                                             |
| 디자인 | 색은 의미 토큰만 쓴다 (`#hex`, 팔레트 직접 사용 없음)                                                       | 해당 없음(화면 변경 없음)                                                                         | 해당 없음                                                                                                                                                                                                   |
| 디자인 | 라이트/다크 둘 다 깨지지 않는다                                                                             | 컨테이너로 띄운 화면 스크린샷(1440 라이트, 390 다크)                                              | 통과. scratchpad `pw/out/p19/flow-1440-light.png`, `flow-390-dark.png`                                                                                                                                      |
| 접근성 | 글자 대비 4.5:1 이상, 키보드로 조작 가능, 아이콘 버튼에 `aria-label`                                        | 해당 없음(화면 변경 없음)                                                                         | 해당 없음                                                                                                                                                                                                   |
| 상태   | 로딩, 빈 상태, 에러 상태가 있다                                                                             | BE가 없을 때 `/api` 502가 화면에서 어떻게 보이는지(로그인 화면 오류 문구)                         | 통과. BE `api`를 멈추면 `/api/auth/me`가 nginx 502 → 첫 화면 loader 실패 → 라우트 오류 화면 "페이지를 표시하지 못했습니다"와 새로고침(architecture.md 3장 "로그인"에 적힌 동작). nginx는 BE 없이도 시작한다 |
| 보안   | 새 의존성이 phase 문서에 적혀 있고 확인되었다                                                               | 베이스 이미지 두 개의 태그·digest·배포일(3일 규칙)·관리 주체를 phase 문서와 대조. npm 의존성 diff | 통과. `node:24.21.0-bookworm-slim` 2026-10-06(Docker 공식), `nginxinc/nginx-unprivileged:1.30.6-alpine` 2026-10-19(nginx 조직), digest가 Docker Hub 태그와 같음. npm 의존성 변경 없음                       |
| 보안   | 비밀값, 토큰이 코드나 커밋에 없다                                                                           | diff 검색. 로컬 확인에 쓴 BE 비밀값(scratchpad `be-fecheck.env`)이 저장소에 없는지                | 통과. diff에 비밀값 없음. 로컬 확인용 BE 비밀값은 scratchpad `be-fecheck.env`(권한 600)에만 있고 저장소에 없음. `.dockerignore`가 `.env*`를 뺀다                                                            |
| TDD    | RED 커밋의 테스트가 phase의 테스트 계획과 이번 변경의 완료 기준을 확인한다 (아무 실패나 하는 테스트가 아님) | 해당 없음: TDD 대상(`src/**/*.ts`)을 바꾸지 않음. `check:process` 검사 7이 통과하는지             | 해당 없음. 검사 7·8 통과                                                                                                                                                                                    |
| TDD    | RED 커밋의 실패 이유가 바라던 것이다 (설정 오류, 오타가 아님)                                               | 해당 없음                                                                                         | 해당 없음                                                                                                                                                                                                   |
| TDD    | 구현 뒤 테스트가 경계 사례(빈 값, 범위 끝)도 다룬다                                                         | 해당 없음. 대신 컨테이너 경계 사례: BE 없음(502), BE 다시 만들기(IP 바뀜), 없는 덩어리            | 통과. BE 없음(502, nginx는 시작), BE 다시 만들기(IP .3 → .5, 바로 200), 없는 덩어리(404)                                                                                                                    |

### 1.4 이번 변경에서 특히 볼 것

- **BE api를 다시 만들면 nginx가 따라가는가.** 정적 `proxy_pass http://api:8080`이면 시작할 때 IP를 한 번만 찾는다. 변수 + `resolver`로 바꿨다. IP가 실제로 바뀌는 경우를 만들어 본다.
  - 결과: 따라간다. `api`를 멈추고 그 IP(.3)를 다른 컨테이너로 차지한 뒤 다시 만들어 .5가 됐다. `web`을 건드리지 않고 `/api/health`가 바로 200. BE 전체 `down`/`up`에도 `web`은 붙어 있었다.
- **SSE가 모여서 오지 않는가.** `proxy_buffering off`, gzip 대상에서 `text/event-stream` 뺌. 이벤트 도착 간격을 BE 직접(18080)과 nginx 경유(18091)로 비교한다.
  - 결과: 모이지 않는다. 이벤트 9개 도착 시각이 BE 직접 0.00·0.00·0.31·…·2.14초, nginx 경유 0.00·0.00·0.30·…·2.14초로 같다.
- **`add_header` 상속.** location에 `add_header`가 있으면 server 블록 것을 물려받지 않는다. 모든 응답(`/api` 포함)에 보안 헤더가 붙는지 경로마다 본다.
  - 결과: 붙는다. `/api/` location에는 `add_header`가 없어 server 것을 물려받는다(`/api/auth/login` 응답에 셋 다). `/assets/`·`/`는 같은 줄을 다시 적었다.
- **`/api` 응답의 헤더 중복.** BE가 보내는 헤더와 nginx 헤더가 겹치거나, `Set-Cookie`가 그대로 넘어오는지.
  - 결과: 문제없음. `set-cookie: session=…; HttpOnly; Max-Age=604800; Path=/; SameSite=lax` 그대로. 겹치는 헤더 없음(`Server: nginx`만, BE의 `server: uvicorn`은 nginx가 바꿈).
- **`X-Frame-Options: DENY`와 PDF 보기.** 패널의 PDF는 `blob:` iframe이다. `DENY`가 이것을 막지 않는지 실제 브라우저로 본다.
  - 결과: 막지 않는다. `X-Frame-Options`는 다른 출처가 우리 화면을 틀에 넣는 것을 막는 헤더이고, `blob:` PDF는 응답 헤더가 없다. 스크린샷에서 12쪽이 보인다.
- **읽기 전용 컨테이너.** `read_only` + tmpfs로 nginx 시작·템플릿 쓰기·로그가 되는지. 로그는 표준 출력으로 가는지.
  - 결과: 된다. `ReadonlyRootfs=true`, `CapDrop=[ALL]`, healthy. 템플릿은 tmpfs `/etc/nginx/conf.d`에 써진다. `docker compose logs web`에 접근 로그가 나온다(이미지가 로그 파일을 표준 출력에 연결).
- **목 계정 안내 글자가 배포 번들에 남는다.** `LoginPage`의 "목 API 계정: … / demo-password"가 `isApiMocked()`(함수) 뒤에 있어 빌드에서 빠지지 않는다. 보이지는 않는다. phase 11부터 있던 것으로, 이 phase에서 고칠지 정한다.
  - 결과: 고치지 않는다(발견 1). `src/`를 바꾸지 않는 phase이고, 실제 비밀값이 아니라 목 계정이다.
- **http 공개의 위험이 문서에 적혔는가.** 방화벽에서 IP를 좁히라는 것, HTTPS가 다음 일이라는 것.
  - 결과: 적혔다. 5장 "처음 띄우기" 4번(방화벽에서 들어올 IP만 허용, http라 비밀번호가 평문), "HTTPS로 갈 때", phase 위험 3.

## 2. 발견 사항

| #   | 심각도 | 위치                                                           | 내용                                                                                                                                                                                                            | 조치                                                                                                                            |
| --- | ------ | -------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| 1   | 낮음   | `src/pages/login/ui/LoginPage.tsx`, `src/shared/config/env.ts` | 목 계정 안내 "목 API 계정: consultant1@example.com / demo-password"가 목을 끈 배포 번들에도 글자로 남는다. `isApiMocked()`가 함수라 빌드가 지우지 못한다. 화면에는 보이지 않고 실제 계정이 아니다(phase 11부터) | 그대로 둠. 이 phase는 `src/`를 바꾸지 않는다. 후속으로 `isApiMocked`를 빌드 상수로 바꿔 목 코드가 빠지게 할 수 있다             |
| 2   | 낮음   | `deploy/nginx/default.conf.template` `/assets/`                | 없는 파일 404에도 `Cache-Control: … immutable`(1년)이 붙었다(`always`). 브라우저가 404를 캐시할 수 있다                                                                                                         | 고침(커밋 전 로컬 확인에서 발견해 `8479949`에 반영): 캐시 헤더에서 `always`를 빼 성공 응답에만 붙인다. `curl`로 404에 없음 확인 |

## 3. 확인 못 한 것

- VM에서 실제로 띄우기: 이 PC의 `gcloud`는 다른 프로젝트를 가리키고 팀 VM에 접근할 수 없다. 5장의 VM 전용 단계(포트 확인, 방화벽, VM IP로 접속)는 실행하지 못했다.
- VM에서의 빌드 시간·메모리: 로컬(arm64)에서는 캐시 없이 몇십 초였다. VM(x86_64)은 CI 빌드 시간으로 짐작한다.
- amd64 이미지의 실제 실행: CI가 x86_64에서 빌드·`nginx -t`까지 한다. 브라우저 흐름은 arm64 이미지로 봤다(베이스 이미지 둘 다 두 아키텍처를 같은 digest 목록으로 준다).
- PR #23(실제 LLM) BE와 붙이기: OpenAI key가 없다. SSE 간격·ping은 develop의 mock 그래프로만 봤다.

## 4. 결론

통과. 완료 기준 5개를 로컬에서 확인했고(VM 전용 단계는 3절), 리뷰 중 찾은 404 캐시 헤더(발견 2)를 고쳤다. 목 계정 안내 글자(발견 1)는 후속으로 남긴다. 남은 일: VM 접근 권한이 있는 사람이 5장대로 띄우고, 도메인이 정해지면 HTTPS phase.

## 5. 계획 변경: amd64 이미지 tar + scp

- 리뷰 대상: 기준 커밋 `f49f5f3` (계획 변경 `c011fb3`, `compose.yaml` 태그·tar 무시 `41dda87`, 문서 `2823544`)
- 리뷰 계획 커밋: `680a5a8`
- 결과: 통과

### 5.1 변경 요약

`git diff 425b341..f49f5f3` (앞 리뷰 결과 뒤 전부)

- 결정이 바뀌었다: VM에서 `git pull` 뒤 빌드 → 내 PC에서 `docker buildx build --platform linux/amd64 --output type=docker,dest=web-<커밋>.tar`로 만들어 `scp`, VM에서 `docker load` 뒤 `WEB_TAG=<커밋> docker compose up -d --no-build`(Artifact Registry 없음).
- `compose.yaml`: `image: rfp-insight-web:${WEB_TAG:-local}`, `pull_policy: never`, 머리 주석에 로컬·VM 명령.
- `.gitignore`·`.dockerignore`: `*.tar`.
- `architecture.md` 5장: "이미지 만들기(내 PC)", "VM에 처음 올리기"(SSH 터널 또는 방화벽), "업데이트와 되돌리기"(태그로), 값 표에 `WEB_TAG`. `README.md` 명령.
- `Dockerfile`·nginx 설정·CI·`src/`는 바뀌지 않았다.

### 5.2 확인 방법

| #   | 확인할 것                                                                                    | 방법                                                                                                                                          | 결과                                                                                                                                                                                                                                                                                                                     |
| --- | -------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1   | 검사 명령 전부와 CI                                                                          | `format:check`·`lint`·`typecheck`·`build`·`test`·`test:scripts`·`check:process`(PR 설명 파일), PR CI                                          | 통과. format·lint(가드레일 57개)·typecheck·build·test:scripts 212개 통과. test는 처음에 1개 실패(load 4.7, amd64 에뮬레이션 컨테이너가 도는 중), 다시 돌려 309개 통과(`src/` 변경 없음, 부하 때 통합 테스트 시간 초과로 알려진 것). `check:process`·PR CI는 리뷰 결과 커밋 뒤에 본다                                     |
| 2   | Mac(arm64)에서 만든 tar가 amd64이고, 로컬 이미지 저장소를 거치지 않고 파일로 나온다          | `buildx --output type=docker,dest=`, `docker image inspect`(load 전 없음, load 뒤 `amd64`), tar 크기, gzip 효과                               | 통과. `buildx --output type=docker,dest=`로 tar만 생기고 로컬 이미지 목록에는 없다. `docker load` 뒤 `amd64`. 캐시 없이 37초. tar 25.8 MB, gzip 25.7 MB라 gzip 안 함                                                                                                                                                     |
| 3   | VM처럼 `compose.yaml`과 tar만 있는 폴더(Dockerfile 없음)에서 `--no-build`로 뜨고 BE와 붙는다 | scratchpad 빈 폴더, BE develop(`db85df9`, `rfp-fecheck`), `/api/health`·로그인, Playwright(1440 라이트·390 다크)로 질문·SSE·PDF·요약·새로고침 | 통과. scratchpad `vmsim`에 `compose.yaml`·tar 둘만. `docker load` 뒤 `WEB_TAG=c011fb3 … up -d --no-build --wait` → healthy, `/api/health` 200, 로그인 200. Playwright 1440 라이트·390 다크: 진행 문구 8개 약 300ms 간격, 답, 요약 3칸, 12쪽 PDF, 새로고침 뒤 같은 패널. 콘솔은 로그인 전 401뿐(에뮬레이션된 amd64 nginx) |
| 4   | 불러오지 않은 태그를 주면 어디서 받으려 하지 않고 멈춘다                                     | `load` 전에 `WEB_TAG=<태그> up --no-build`                                                                                                    | 통과. `No such image: rfp-insight-web:c011fb3`로 멈춤(받으려 하지 않음)                                                                                                                                                                                                                                                  |
| 5   | 이전 태그로 되돌리기                                                                         | 두 커밋(`8479949`, `c011fb3`) tar를 불러와 `WEB_TAG`만 바꿔 다시 띄우기                                                                       | 통과. `WEB_TAG=8479949`로 바꿔 다시 띄우니 `rfp-insight-web:8479949` healthy, `/api/health` 200, `/` 200                                                                                                                                                                                                                 |
| 6   | tar가 git·빌드 문맥에 들어가지 않는다                                                        | 저장소 폴더에 `*.tar`를 만들고 `git status`, 그 상태로 빌드                                                                                   | 통과. 저장소에 `web-test.tar`를 만들어도 `git status`에 안 나오고, 그 상태로 빌드 성공                                                                                                                                                                                                                                   |
| 7   | 로컬 흐름(`up -d --build`, 태그 `local`)이 그대로다                                          | `docker compose config`, `WEB_TAG` 없이 띄우기                                                                                                | 통과. `WEB_TAG` 없이 `docker compose config` → `image: rfp-insight-web:local`, `pull_policy: never`. `up --build`는 빌드하므로 로컬 흐름은 그대로                                                                                                                                                                        |
| 8   | 5장만 보고 따라 할 수 있다, 남은 "VM에서 빌드" 문구가 없다                                   | 5장을 순서대로 읽으며 3~5번 명령과 대조, `grep`                                                                                               | 통과. 5장 "이미지 만들기"·"VM에 처음 올리기" 5~6번·"되돌리기"가 3~5번에서 실제로 친 명령과 같다. `git pull`·"VM에서 빌드" 문구 없음(phase 문서의 지운 결정 제외)                                                                                                                                                         |

### 5.3 발견 사항

| #   | 심각도 | 위치                      | 내용                                                                                                          | 조치                                                                            |
| --- | ------ | ------------------------- | ------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| 3   | 낮음   | 5장 "업데이트와 되돌리기" | `.env`에 `WEB_TAG`를 적어 두고 명령줄로만 다른 태그를 주면, 다음에 `.env`를 읽어 띄울 때 예전 태그로 돌아간다 | 문서에 "`.env`에 적었다면 그 줄도 고친다"를 적었다. 둘 중 하나만 쓰는 것이 낫다 |

### 5.4 확인 못 한 것

- 실제 VM에서 `scp`·`docker load`·띄우기: VM에 SSH할 수 없다. VM 쪽 Docker 버전·`docker compose` 플러그인 유무·sudo 필요 여부는 5장 2번으로 사람이 확인한다.
- 실제 x86_64에서 이 tar 실행: Mac에서는 에뮬레이션으로 돌렸다. 같은 Dockerfile을 CI가 x86_64에서 빌드·`nginx -t` 한다.

### 5.5 결론

통과. 레지스트리 없이 amd64 tar를 옮겨 띄우는 흐름을 VM처럼 꾸민 폴더에서 처음 올리기·되돌리기까지 확인했다. 남은 일은 앞 4절과 같다(VM 접근 권한이 있는 사람이 5장대로).

## 6. 계획 변경: VM에서 git pull 뒤 build로 되돌림

- 리뷰 대상: 기준 커밋 `ed86e85` (계획 변경 `fa30d79`, 되돌림 `6426041`·`d2fee32`)
- 리뷰 계획 커밋: `fe6c65b`
- 결과: 통과

5절의 tar + `scp` 흐름을 쓰지 않기로 했다(사용자 결정). 5절 기록은 그 흐름을 확인한 근거로 남긴다. 5절 발견 3(`.env`의 `WEB_TAG`)은 `WEB_TAG`가 없어져 해당 없다.

| #   | 확인할 것                                                        | 방법                                                                                                        | 결과                                                                                                                                     |
| --- | ---------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | phase·리뷰 문서 밖의 파일이 1~4절에서 리뷰한 상태와 똑같다       | `git diff 425b341 -- . ':!docs/phases' ':!docs/reviews'`                                                    | 통과. 차이 없음(빈 출력)                                                                                                                 |
| 2   | 검사 명령 전부와 CI                                              | `format:check`·`lint`·`typecheck`·`build`·`test`·`test:scripts`·`check:process`(PR 설명 파일), PR CI        | 통과(로컬). format·lint(가드레일 57개)·typecheck·build·test 309개·test:scripts 212개·`check:process` 8개. PR CI는 이 결과 커밋 뒤에 본다 |
| 3   | 로컬 흐름(`up -d --build`, `rfp-insight-web:local`)과 `nginx -t` | `docker compose config`, `docker build`, `docker run … nginx -t`                                            | 통과. `image: rfp-insight-web:local`(`pull_policy` 없음), `docker build` 성공, `nginx -t` 성공                                           |
| 4   | phase 문서의 범위·설계·작업 단계가 처음 계획과 같다              | `git diff 425b341 -- docs/phases/19-container-deploy.md`가 상태·리뷰 링크·빌드 결정 괄호·단계 7·변경 기록만 | 통과. 상태, 리뷰 문서 링크, 빌드 결정 끝의 괄호, 단계 7, 변경 기록만 다르다                                                              |

결론: 통과. 배포 흐름은 1~4절에서 리뷰한 그대로다(VM에서 `git pull` 뒤 `docker compose up -d --build`).
