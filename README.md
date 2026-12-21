# team2 FE

team2 웹 프론트엔드. Vite + React + TypeScript SPA.

기술스택, 폴더 구조, BE 연동 방식은 [docs/architecture.md](docs/architecture.md)에, 작업 절차와 코드 규칙은 [CLAUDE.md](CLAUDE.md)에 정리되어 있다. 디자인 토큰은 [docs/design-system.md](docs/design-system.md) (지금은 중립 값).

## 시작하기

Node 24가 필요하다 (`.nvmrc`, `engines`는 `24.x`). pnpm 버전은 `package.json`의 `packageManager`로 고정되어 있으니 Corepack으로 맞춘다.

```bash
corepack enable        # 처음 한 번
pnpm install
cp .env.example .env.local   # 필요하면 BE 주소 수정, BE 없이 하려면 VITE_API_MOCK=true
pnpm dev               # http://localhost:5173
```

## 스크립트

| 명령                                | 설명                                                 |
| ----------------------------------- | ---------------------------------------------------- |
| `pnpm dev`                          | 개발 서버                                            |
| `pnpm build`                        | 타입 체크 + 프로덕션 빌드 (`dist/`)                  |
| `pnpm preview`                      | 빌드 결과 미리보기                                   |
| `pnpm lint`                         | ESLint + FSD 규칙 검사(steiger) + 가드레일 자체 검사 |
| `pnpm typecheck`                    | TypeScript 타입 체크                                 |
| `pnpm format` / `pnpm format:check` | Prettier 포맷 적용 / 확인                            |
| `pnpm test` / `pnpm test:watch`     | 제품 코드 테스트 (Vitest) / 파일이 바뀔 때마다       |
| `pnpm test:scripts`                 | 작업 절차 검사와 Claude Code 훅의 테스트             |
| `pnpm check:process`                | 현재 브랜치의 작업 절차 검사                         |

## 컨테이너로 띄우기

BE(`team2-rfp-insight`)의 `docker compose`가 먼저 떠 있어야 한다. nginx 컨테이너가 화면 파일을 주고 `/api`를 BE로 넘긴다.

```bash
docker compose up -d --build   # http://localhost:8090 (FE_PORT로 바꿈)
docker compose ps              # web이 healthy인지
docker compose down
```

VM(x86_64)에는 레지스트리 없이 내 PC에서 만든 이미지 tar를 `scp`로 옮겨 띄운다.

```bash
TAG=$(git rev-parse --short HEAD)
docker buildx build --platform linux/amd64 -t rfp-insight-web:$TAG --output type=docker,dest=web-$TAG.tar .
```

VM에 처음 올리기, 업데이트, 되돌리기는 [docs/architecture.md](docs/architecture.md) 5장에 있다.

## 작업 흐름 요약

```
phase 문서(docs/phases) → 승인 → 커밋 → 실패하는 테스트(RED 커밋) → 구현 → 커밋
→ 리뷰 계획(docs/reviews) → 커밋 → 리뷰 실행·수정 → 커밋 → PR (merge commit으로 머지)
```

동작을 바꾸는 코드는 테스트를 먼저 쓰고 `test(범위): RED — 설명`으로 커밋한 뒤 구현한다 (CLAUDE.md "작업 순서 2"). CI가 PR마다 이 순서를 검사한다 (`scripts/check-process.mjs`).

## UI 컴포넌트 추가

shadcn/ui 컴포넌트는 CLI로 레포에 복사해서 쓴다. 추가한 뒤 디자인 시스템 4장에 맞게 고친다.

```bash
pnpm exec shadcn add dialog
```
