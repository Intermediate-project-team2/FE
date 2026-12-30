# Review 24: 서비스 이름 JADU, 로고·파비콘·탭 제목

- 대상 phase: [24-jadu-brand.md](../phases/24-jadu-brand.md)
- 리뷰 대상: 브랜치 `design/54-jadu-brand`, 기준 커밋 `af90f85` (phase의 구현 커밋)
- 리뷰 계획 커밋: (1절까지 쓰고 커밋·푸시한 해시)
- 작성일: 2026-12-31
- 결과: 진행 중

## 1. 리뷰 계획

### 1.1 변경 요약

`git diff f9a08f2..af90f85`: 14개 파일, +107 −28.

- `shared/ui/brand-logo/` 새로: `BrandLogo`(`index.tsx`)와 로고 그림 두 장(`jadu-logo.webp` 8.8KB, `jadu-logo-dark.webp` 9.0KB, 251 × 96 무손실). 적용된 테마(`useTheme().resolvedTheme`)에 맞는 `<img>` 한 장, 대체 텍스트 "JADU", `width`·`height` 적음.
- 로그인(`h-12`), 데스크톱 사이드바·좁은 화면 머리(`h-7`, 처음 화면 링크)의 "team2" 글자를 로고로.
- `use-document-title.ts` `APP_NAME` → `'JADU'`(새 테스트 `use-document-title.test.ts`), `index.html` `<title>JADU</title>`, 파비콘 `public/favicon-32.png`(PNG link), `public/favicon.svg` 지움.
- 계획과 다른 점(phase 변경 기록 `1b59a55`): CSS로 숨긴 두 장 → 테마에 맞는 한 장, 그림 위치 `shared/assets` → `shared/ui/brand-logo/`.
- 통합 테스트: 탭 제목 두 곳 `· JADU`, 로그인 로고, 사이드바·머리 로고 링크 테스트 새로.
- 문서: design-system 6장·8장·변경 기록.

### 1.2 완료 기준 확인 방법

| #   | 완료 기준                                                                                                               | 확인 방법                                                                                      | 결과 |
| --- | ----------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- | ---- |
| 1   | `pnpm format:check`, `lint`, `typecheck`, `build`, `test`, `test:scripts`, `check:process` 통과                         | 명령 실행. `check:process --body-file pr24.md`                                                 |      |
| 2   | 로그인 화면·데스크톱 사이드바·좁은 화면 머리에 "team2" 글자 대신 JADU 로고. 라이트는 진한 글자, 다크는 크림색 글자 로고 | Playwright 1440 라이트·1280 다크·390 다크/라이트(로그인, 처음 화면, 서랍) 스크린샷과 그림 주소 |      |
| 3   | 로고 비율이 원본(2554:980)과 같고 흐릿하지 않다(2배 크기)                                                               | 그림 크기(`sips`), 화면의 너비/높이 비, 2배 화면(`deviceScaleFactor: 2`) 스크린샷              |      |
| 4   | 대체 텍스트 "JADU", 사이드바·머리 로고 링크 이름 "JADU", 테마마다 그림 한 장                                            | 통합 테스트(`getAllByRole('link', { name: 'JADU' })`), Playwright 링크 이름, 코드              |      |
| 5   | 탭 제목 `제목 · JADU`(제목 없으면 `JADU`), 탭에 자두 파비콘                                                             | 단위·통합 테스트, Playwright `page.title()`, 파비콘 link 주소·응답(200, `image/png`), `dist/`  |      |
| 6   | 화면에 보이는 곳에 "team2"가 남지 않는다(내부 이름 빼고)                                                                | `grep -rn team2 src index.html`(목·키 빼고), Playwright `body.innerText`                       |      |
| 7   | 새 패키지가 없고, 넣은 이미지 합계가 원본보다 훨씬 작다(목표 100KB 미만)                                                | `package.json`·`pnpm-lock.yaml` diff, 파일 크기                                                |      |

### 1.3 공통 확인 항목

| 영역   | 확인할 것                                                                                | 확인 방법                                                       | 결과 |
| ------ | ---------------------------------------------------------------------------------------- | --------------------------------------------------------------- | ---- |
| FSD    | 아래 레이어가 위 레이어를 import 하지 않는다                                             | `brand-logo`의 import(같은 shared의 `lib/theme`, `lib/utils`만) |      |
| FSD    | 같은 레이어 슬라이스끼리 import 하지 않는다                                              | import 경로 검색                                                |      |
| FSD    | 슬라이스 밖에서는 `index.ts`로만 import 한다                                             | `@/shared/ui/brand-logo`(파일 단위 shared/ui 규칙), steiger     |      |
| 디자인 | 색은 의미 토큰만 쓴다                                                                    | `grep`(새 코드에 색 클래스 없음)                                |      |
| 디자인 | 라이트/다크 둘 다 깨지지 않는다. 다크 로고가 사이드바(`bg-muted`)·로그인 바탕에서 보인다 | 스크린샷                                                        |      |
| 접근성 | 대체 텍스트, 키보드로 로고 링크에 가고 포커스 표시가 보인다                              | Playwright Tab·Enter, 포커스 스크린샷                           |      |
| 상태   | 그림이 늦거나 실패해도 자리가 흔들리지 않고 대체 텍스트가 보인다                         | 코드(`width`·`height`), 그림 요청을 막은 Playwright             |      |
| 보안   | 새 의존성 없음                                                                           | diff                                                            |      |
| 보안   | 비밀값, 토큰이 코드나 커밋에 없다                                                        | diff 검색                                                       |      |
| TDD    | RED 커밋 테스트가 계획의 테스트(탭 제목, 로고 링크)를 확인한다                           | RED 커밋 `d9a38ca` diff                                         |      |
| TDD    | RED 실패 이유가 바라던 것이다(`team2`, 로고 링크 없음)                                   | RED 커밋에서 `pnpm test`, CI 검사 8                             |      |
| TDD    | 경계 사례(제목 없음, 제목 바뀜)                                                          | `use-document-title.test.ts`                                    |      |

### 1.4 이번 변경에서 특히 볼 것

- **첫 화면에서 다른 테마 그림이 잠깐 보이는지.** `index.html` 스크립트가 React보다 먼저 `.dark`를 붙이고, `ThemeProvider`는 첫 렌더에 저장값·OS 설정을 읽는다. 첫 그림이 맞는 테마인지 새로고침으로 본다(시스템 테마 포함).
- **테마를 바꿀 때.** 그림 주소가 바뀌어 다른 한 장을 처음 받는 동안 비는지(약 9KB, 자리는 유지).
- **`BrandLogo`가 `ThemeProvider` 밖에서 쓰이면 오류가 난다(`useTheme`).** 지금 쓰는 곳 셋이 모두 `App`의 provider 안인지, 라우트 오류 화면 등 provider 밖에서 쓰지 않는지.
- **비율.** 251 × 96 = 2.615, 원본 2.606(0.3% 차이). `w-auto`로 그림 비율을 따르므로 눈에 띄지 않는지.
- **파비콘 캐시.** 주소가 바뀌어(`/favicon.svg` → `/favicon-32.png`) 배포 뒤 새로 받는지. 지운 `favicon.svg`를 다른 곳(nginx 설정, 문서)이 가리키지 않는지.
- **좁은 화면 서랍.** 서랍을 열면 머리 로고와 서랍 로고가 동시에 있어 "JADU" 링크가 둘이 된다. 서랍은 모달이라 바깥이 가려지는지.

## 2. 발견 사항

| #   | 심각도 | 위치 | 내용 | 조치 |
| --- | ------ | ---- | ---- | ---- |

## 3. 확인 못 한 것

-

## 4. 결론
