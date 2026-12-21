# Phase 19: GCP VM에 컨테이너로 띄울 준비 (nginx 이미지, /api 넘기기)

- 상태: 리뷰 중
- 선행 phase: 없음 (화면 기능과 독립. [16 코드 나누기](16-code-splitting.md)의 배포 빌드를 그대로 쓴다)
- 관련 이슈: #42
- 브랜치: `setup/42-container-deploy`
- 계획 커밋: `5ba30c0`
- 구현 커밋: `8479949`(이미지·compose), CI `f0a968f`, 문서 `e8938b0` / 계획 변경 뒤 `41dda87`(태그·tar 무시), 문서 `2823544`
- 리뷰 문서: [19-container-deploy-review.md](../reviews/19-container-deploy-review.md)

## 목표

FE를 BE와 같은 GCP VM에서 Docker 컨테이너로 띄울 수 있게 한다. 컨테이너 하나(nginx)가 화면 파일을 주고 `/api`를 BE `api` 컨테이너로 넘겨, 브라우저에는 FE와 BE가 같은 주소(출처)로 보인다. VM에서 실행할 순서와 되돌리는 법을 문서로 남기고, 로컬에서 실제 BE(develop)와 붙여 확인한다.

## 배경

- BE 배포 결정(`team2-rfp-insight` develop `docs/ARCHITECTURE.md`): GCP VM(g2-standard-4, x86_64)에서 Docker Compose로 `api`와 `db`를 따로 실행한다. `api`는 VM 안에서만 `127.0.0.1:8080`으로 열고, 컨테이너끼리는 Compose 네트워크로 붙는다(Compose 프로젝트 이름 `rfp-insight` → 네트워크 `rfp-insight_default`). VM은 JupyterHub와 같이 쓴다.
- BE 계약 "합의 체크리스트 > 배포"(아직 체크 안 됨)
  - cookie: FE와 BE를 같은 출처로 연결(`/api`). HTTPS를 쓰면 `Secure` 추가.
  - cookie 서명 key: 서버 `.env`에 개발 PC와 다른 `RFP_SESSION_SECRET`(BE 몫).
  - SSE buffering: BE가 `EventSourceResponse`(`X-Accel-Buffering: no`, 15초 `: ping`)를 쓴다.
- FE 지금 상태
  - `apiClient`는 `VITE_API_BASE_URL`이 비면 같은 출처의 `/api`로, `credentials: 'include'`로 보낸다. 개발 중에는 Vite 개발 서버가 `/api`를 넘겨 같은 출처를 만든다. 배포에서는 이 일을 누가 할지 정해지지 않았다(`architecture.md` 5장 "아직 정하지 않았다").
  - 배포 빌드는 `pnpm build`(`tsc -b && vite build`), 목을 끄면 JS 세 덩어리(phase 16). 덩어리 이름에 해시가 붙는다.
  - Dockerfile·nginx 설정이 없다.
- 이 PC(Mac Studio)는 arm64, VM은 x86_64다. 로컬 `gcloud`는 다른 프로젝트를 가리켜 팀 VM에 접근할 수 없다. VM에서 실행하는 것은 사용자(또는 VM 관리자)가 한다.
- 사용자 결정 (2026-12-21)
  - 연결: FE 저장소에 이미지(빌드 → nginx)를 두고, nginx가 화면 파일을 주고 `/api`를 BE `api` 컨테이너로 넘긴다. VM에서는 BE Compose 네트워크에 붙는다. BE 저장소는 바꾸지 않는다.
  - 주소: 우선 http + VM IP:포트. 도메인·HTTPS는 정해지면 다음 phase. 지금 BE 쿠키(`Secure` 없음)와 맞는다.
  - 빌드: ~~VM에서 `git pull` 뒤 `docker compose build`~~ → 계획 변경(아래 "변경 기록"): 내 PC에서 `docker buildx build --platform linux/amd64`로 x86 이미지를 tar 파일로 만들어 `scp`로 VM에 옮기고 `docker load`. Artifact Registry가 없어서 레지스트리를 쓰지 않는다.
- 팀 회의록(Notion)은 Claude가 읽을 수 없다. 배포 일정·포트·방화벽에 관한 팀 결정은 받지 못했다(위험 1).

## 범위

### 하는 것

1. **`Dockerfile`** (저장소 루트, 두 단계)
   - 빌드 단계: `node:24.21-bookworm-slim`(digest 고정). `corepack`으로 `packageManager`의 pnpm. `pnpm install --frozen-lockfile`(`pnpm-workspace.yaml`의 `minimumReleaseAge`·`allowBuilds` 그대로 적용됨). `VITE_API_MOCK=false`로 `pnpm build`.
   - 실행 단계: `nginxinc/nginx-unprivileged:<stable>-alpine`(digest 고정, root가 아닌 사용자, 8080에서 받음). `dist`와 nginx 설정만 복사.
   - `HEALTHCHECK`: nginx 자체 `/healthz`(BE 상태와 무관).
2. **`.dockerignore`**: `.env*`(`.env.example` 제외), `node_modules`, `dist`, `.git`, `.claude`, 테스트 산출물 등. `.env.local`의 `VITE_API_MOCK=true`가 이미지에 들어가지 않게 한다.
3. **nginx 설정** (`deploy/nginx/default.conf.template`, 공식 이미지의 템플릿 치환)
   - `/api/` → `http://${API_UPSTREAM}`(기본 `api:8080`). `proxy_http_version 1.1`, `proxy_buffering off`, `proxy_cache off`(SSE), 읽기 시간 제한 넉넉히(답까지 9~15초, BE ping 15초). `Host`·`X-Forwarded-*` 전달.
   - `/assets/`: 해시 붙은 파일. `Cache-Control: public, max-age=31536000, immutable`. 없는 파일은 404(HTML을 돌려주지 않음 → 예전 덩어리를 찾으면 phase 16의 `RouteErrorPage` "새로고침").
   - 그 밖의 경로: SPA라 `index.html`(`try_files $uri /index.html`), `Cache-Control: no-cache`.
   - gzip은 JS·CSS·JSON·SVG만(`text/event-stream`은 압축하지 않음, 버퍼링 방지).
   - `server_tokens off`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: same-origin`, `X-Frame-Options: DENY`.
4. **`compose.yaml`** (FE 저장소 루트): 서비스 `web` 하나. `build: .`, 이미지 `rfp-insight-web:${WEB_TAG:-local}`(VM에서는 불러온 이미지의 태그를 골라 `--no-build`로 띄운다), 포트 `${FE_PORT:-8090}:8080`(VM 밖에서 들어오는 포트, 기본값은 VM에서 비어 있는지 확인 뒤 정함), `restart: unless-stopped`, 외부 네트워크 `${BE_NETWORK:-rfp-insight_default}`, `API_UPSTREAM` 환경변수.
5. **CI**: `ci.yml`의 `check`에 `docker build .` 한 줄(새 action 없음). Dockerfile이 깨지면 PR에서 안다. VM 아키텍처(amd64)로 build된다(GitHub runner).
6. **문서**
   - `architecture.md` 5장 "배포": 구성 그림, 내 PC에서 amd64 이미지 tar 만들기 → `scp` → VM에서 `docker load`·띄우기, 업데이트, 되돌리기(이전 태그로), 확인할 것(방화벽, BE `.env`), HTTPS로 갈 때 할 일.
   - `README.md`: 컨테이너로 띄우는 명령 몇 줄과 5장 링크.
   - BE 계약 "배포" 체크리스트의 FE 쪽 답은 이 phase 문서와 5장에 적는다(BE 문서는 고치지 않음).

### 하지 않는 것

- 도메인·HTTPS·인증서, 쿠키 `Secure`: 다음 phase(도메인이 정해지면).
- VM에 실제로 올리기, GCP 방화벽 규칙: VM 접근 권한이 없다. 실행 순서만 문서로 남긴다.
- 레지스트리(GHCR·Artifact Registry)와 자동 배포(CD).
- BE 저장소 변경(`compose.yaml`에 web 추가 등).
- CSP(Content-Security-Policy): PDF를 `blob:` iframe으로 보여서(phase 08) `frame-src`·`object-src` 등을 따져야 한다. 따로 본다.
- 화면 코드(`src/`) 변경: 없음. 그래서 RED 커밋도 없다(TDD 대상 파일을 바꾸지 않음).

## 설계

### 구성

```
브라우저 ──http://VM_IP:8090──▶ [web: nginx(8080)] ──/api/*──▶ [api: uvicorn(8080)] ──▶ [db]
                                 │ /assets/* (1년 캐시)           (rfp-insight_default 네트워크)
                                 └ 그 밖 → index.html (no-cache)
```

- 브라우저에는 `http://VM_IP:8090` 하나다. `/api`가 같은 출처라 `session` 쿠키(`SameSite=Lax`, `Secure` 없음)가 붙는다.
- `api`의 `127.0.0.1:8080` 포트는 그대로 둔다(VM 밖에 열지 않음). `web`은 Compose 네트워크 안에서 `api:8080`으로 붙는다.
- `web` 컨테이너는 BE Compose와 따로 올리고 내린다(VM에서는 `WEB_TAG=<태그> docker compose up -d --no-build`). BE를 다시 만들어도 네트워크 이름이 같으면 다시 붙는다. 네트워크가 없으면(BE가 안 떠 있으면) `web`이 시작하지 않는다.

### 이미지를 VM으로 옮기기 (계획 변경)

```
내 PC(arm64)                                            VM(x86_64)
docker buildx build --platform linux/amd64 \            ~/rfp-insight-web/
  -t rfp-insight-web:<커밋> --output type=docker,dest=…   ├ compose.yaml
  → web-<커밋>.tar ──scp(compose.yaml도)──────────────▶  ├ web-<커밋>.tar → docker load
                                                         └ WEB_TAG=<커밋> docker compose up -d --no-build
```

- 태그는 FE 커밋 해시(`git rev-parse --short HEAD`). 이미지와 코드가 바로 이어진다. 작업 트리가 깨끗할 때만 만든다.
- VM에는 git 저장소·node·빌드가 필요 없다. 이미지 tar와 `compose.yaml`(필요하면 `.env`)만 있다.
- 되돌리기: 이전 이미지가 VM에 남아 있으므로 `WEB_TAG=<이전 커밋> docker compose up -d --no-build`.
- 레이어가 이미 압축돼 있어 gzip은 하지 않는다(25.8 → 25.7 MB).
- `--platform linux/amd64`를 빼면 arm64 이미지가 되어 VM에서 `exec format error`로 뜨지 않는다. 문서에 이 점과 확인 명령(`docker image inspect … --format '{{.Architecture}}'`)을 적는다.

### FSD 배치

해당 없음(`src/`를 바꾸지 않음).

### 새 의존성

npm 패키지는 없다. 베이스 이미지 둘(태그와 digest를 Dockerfile에 함께 적는다. Docker Hub 공식·nginx 공식 조직, 배포된 지 3일 지난 digest):

| 이미지                                        | 쓰는 곳   | 이유                                                     |
| --------------------------------------------- | --------- | -------------------------------------------------------- |
| `node:24.21-bookworm-slim`                    | 빌드 단계 | `.nvmrc`·`engines`(24.x)와 같은 Node. 결과물에 남지 않음 |
| `nginxinc/nginx-unprivileged:<stable>-alpine` | 실행 단계 | root가 아닌 nginx, 템플릿 치환 내장, 작음                |

## 테스트 계획

`src/`를 바꾸지 않아 Vitest 테스트는 없다. 확인은 컨테이너를 실제로 띄워서 한다.

| 확인할 동작                                                                                          | 방법                                                                                              |
| ---------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| 이미지가 만들어지고 목이 꺼져 있다(`browser-*` 덩어리·MSW 없음)                                      | `docker build`, 이미지 안 `dist` 목록                                                             |
| 로그인 → 질문 → SSE 진행 문구가 하나씩 온다(한꺼번에 오지 않음) → 답, 출처 PDF·요약 보기             | 로컬에서 BE develop(`db85df9`)을 별도 Compose 프로젝트로 띄우고 `web`을 붙여 Playwright(1440·390) |
| 새로고침·주소로 바로 들어오기(`/conversations/:id?source=…`)가 `index.html`을 받는다                 | `curl`·Playwright                                                                                 |
| `/assets/` 캐시 헤더, 없는 덩어리는 404, `index.html`은 `no-cache`, 보안 헤더                        | `curl -I`                                                                                         |
| 쿠키가 같은 출처로 붙는다(로그인 뒤 `/api/auth/me` 200)                                              | Playwright 요청 기록                                                                              |
| amd64로도 빌드된다                                                                                   | CI(`docker build`, ubuntu runner)                                                                 |
| `.env.local`이 이미지에 없다                                                                         | 빌드 문맥·이미지 파일 목록                                                                        |
| (변경) amd64 tar를 만들어 지운 뒤 `docker load` → `compose.yaml`만 있는 폴더에서 `--no-build`로 뜬다 | 로컬에서 VM처럼 빈 폴더에 `compose.yaml`과 tar만 두고 따라 하기(Colima가 amd64를 에뮬레이션)      |
| (변경) 태그를 바꿔 되돌리기, 화면이 뜨는지                                                           | 태그 둘을 불러와 `WEB_TAG`만 바꿔 다시 띄우기, BE develop과 붙여 `/api/health`·로그인             |

## 작업 단계

- [x] 1. 베이스 이미지 digest·배포일 확인(3일 규칙), `Dockerfile`·`.dockerignore`
- [x] 2. nginx 템플릿, `compose.yaml`
- [x] 3. 로컬 확인: BE develop을 scratchpad에 clone해 다른 프로젝트 이름·포트로 띄우고(지금 8081 컨테이너는 건드리지 않음) `web`을 붙여 위 표를 확인
- [x] 4. CI에 `docker build`
- [x] 5. 문서: `architecture.md` 5장, `README.md`
- [x] 6. `pnpm format:check`, `pnpm lint`, `pnpm typecheck`, `pnpm build`, `pnpm test`, `pnpm test:scripts`
- [x] 7. (계획 변경) `compose.yaml` 이미지 태그 `WEB_TAG`
- [x] 8. (계획 변경) 로컬에서 VM처럼 tar → `load` → `--no-build`, 태그로 되돌리기
- [x] 9. (계획 변경) `architecture.md` 5장·`README.md`를 tar + scp 흐름으로

## 완료 기준

- [ ] `pnpm format:check`, `pnpm lint`, `pnpm typecheck`, `pnpm build`, `pnpm test`, `pnpm test:scripts`, `pnpm check:process`가 통과하고, CI에서 `docker build`가 통과한다.
- [ ] 로컬에서 `web` 컨테이너 + BE develop으로 로그인, 질문(SSE 진행 문구가 하나씩), 답, 출처 PDF·요약 보기가 된다.
- [ ] 새로고침·깊은 주소가 화면을 띄우고, `/assets/`는 1년 캐시, 없는 덩어리는 404, `index.html`은 `no-cache`다.
- [ ] 이미지에 `.env*`(예시 제외)·목(MSW)이 없고, nginx가 root가 아닌 사용자로 돈다.
- [ ] `architecture.md` 5장만 보고 VM에서 처음 띄우기·업데이트·되돌리기를 할 수 있다(명령과 확인할 것). 이미지는 내 PC에서 amd64 tar로 만들어 `scp`로 옮긴다.

## 위험과 열린 질문

1. **VM 포트와 방화벽.** 8090이 VM에서 비어 있는지, GCP 방화벽에서 열 수 있는지 모른다(JupyterHub와 같이 씀). 포트는 `FE_PORT`로 바꿀 수 있게 하고, 5장에 VM 관리자가 확인할 것으로 적는다.
2. **BE Compose 프로젝트 이름.** VM에서 BE를 다른 폴더 이름이나 `-p`로 띄우면 네트워크 이름이 달라진다. `BE_NETWORK`로 바꿀 수 있게 하고, `docker network ls`로 확인하는 법을 적는다.
3. **http로 열면 비밀번호가 평문으로 간다.** 결정대로 우선 http지만, 공개 IP에서 오래 두지 않도록 5장에 적고 HTTPS phase를 다음 일로 남긴다.
4. **다시 배포하면 예전 덩어리가 없어진다.** 열려 있던 탭이 화면을 옮기다 덩어리를 못 받으면 `RouteErrorPage`의 "새로고침"이 뜬다(phase 16에서 정한 동작). 예전 덩어리를 남기는 것은 하지 않는다.
5. ~~**VM 빌드 시간·메모리.**~~ (계획 변경으로 VM에서 빌드하지 않음) **내 PC에서 amd64로 빌드.** Apple Silicon에서는 에뮬레이션이라 느리다(Colima에서 캐시 없이 약 40초). `--platform`을 빼먹으면 VM에서 뜨지 않는다(5장에 확인 명령).
6. **VM 디스크.** 배포마다 이미지(약 26 MB)와 tar가 쌓인다. 5장에 오래된 것 지우는 명령을 적는다.

## 변경 기록

- 2026-12-21: 작성, 사용자 승인
- 2026-12-21: 구현 끝. 계획에 없던 것
  - `public/mockServiceWorker.js`가 목을 끈 빌드에도 `dist`로 복사되어(쓰이지는 않음) 이미지 빌드에서 지운다.
  - `/assets/`의 없는 파일 404에도 1년 캐시 헤더가 붙어, `Cache-Control`은 성공 응답에만 붙이게 고쳤다(로컬 확인 중 발견).
  - CI에 `nginx -t`(템플릿을 채운 뒤 설정 문법 검사)도 더했다.
  - `compose.yaml`에 읽기 전용 파일 시스템·`cap_drop: ALL`·`no-new-privileges`를 더했다.
  - 로컬 확인은 BE develop(`db85df9`)을 scratchpad에 받아 다른 프로젝트 이름(`rfp-fecheck`)·포트로 띄웠다. Colima가 홈 폴더만 공유해서 `RFP_DATA_DIR`은 로컬 BE 저장소의 `data`(읽기 전용)를 가리켰다.
- 2026-12-21: 계획 변경 - 이미지를 VM에서 빌드하지 않고 내 PC에서 `docker buildx build --platform linux/amd64`로 만든 tar를 `scp`로 옮겨 `docker load`한다(사용자 결정). Artifact Registry가 없고, JupyterHub와 같이 쓰는 VM에서 node 빌드를 돌리지 않으며, VM에 git 저장소가 필요 없다. 이미지 태그는 커밋 해시, 되돌리기는 이전 태그로. 상태를 `승인됨`으로 되돌리고 작업 단계 7~9를 더한다. 이미 끝낸 확인(1~6)은 그대로 쓴다.
- 2026-12-21: 계획 변경분 구현 끝. 계획에 없던 것
  - `compose.yaml`에 `pull_policy: never`: 불러오지 않은 태그를 주면 Docker Hub에서 받으려 하지 않고 `No such image`로 멈춘다.
  - `*.tar`를 `.gitignore`·`.dockerignore`에: 저장소 폴더에 만든 tar가 커밋되거나 다음 빌드 문맥(26 MB)에 들어가지 않게.
  - 5장에 SSH 터널(`ssh -L`)로 들어가는 길을 더했다. 방화벽을 열지 않고 확인할 수 있고, http 평문 위험이 없다.
