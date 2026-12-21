# FE 배포 이미지 (phase 19, docs/architecture.md 5장).
# 1) Node로 배포 빌드(목 끔) → 2) root가 아닌 nginx가 화면 파일을 주고 /api를 BE api 컨테이너로 넘긴다.
# 베이스 이미지는 태그와 digest를 같이 적는다. 태그가 다른 내용으로 바뀌어도 이 digest만 받는다.
# 바꿀 때는 배포된 지 3일 지난 digest를 고른다 (pnpm-workspace.yaml minimumReleaseAge와 같은 이유).

# ---- 빌드 ----
# node 24.21.0-bookworm-slim, 2026-10-06 (.nvmrc·engines 24.x)
FROM node:24.21.0-bookworm-slim@sha256:d6aa754f16b3197301076f047b5def2f02ea1dbbc2ca920407d46d7ec7f87b20 AS build
WORKDIR /app
# package.json의 packageManager(pnpm@12.21.0)를 corepack이 받는다
RUN corepack enable

# 의존성만 먼저 설치해 소스만 바뀐 빌드는 이 층을 다시 쓴다.
# pnpm-workspace.yaml의 minimumReleaseAge·allowBuilds가 여기서도 그대로 걸린다.
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile

COPY . .
# 배포 빌드는 늘 목을 끈다. .env.local은 .dockerignore로 빠지지만, 값으로도 한 번 더 막는다.
# VITE_API_BASE_URL은 비워 같은 출처의 /api로 보낸다 (쿠키).
ENV VITE_API_MOCK=false VITE_API_BASE_URL=
RUN pnpm build \
  # public/의 MSW worker는 목을 끈 빌드에서는 쓰지 않는다(등록하지 않음). 배포 파일에서 뺀다.
  && rm -f dist/mockServiceWorker.js

# ---- 실행 ----
# nginx 1.30.6 (stable), alpine, root가 아닌 사용자(uid 101), 8080에서 받는다. 2026-10-19
FROM nginxinc/nginx-unprivileged:1.30.6-alpine@sha256:f5116ed4606f3eb015dd4a8e28cb9b351476dc0ad4bc6e9f93b19cec130cdf03

# /api를 넘길 곳. VM에서는 BE Compose 네트워크의 api 서비스다.
ENV API_UPSTREAM=api:8080
# 컨테이너의 DNS(Docker 네트워크면 127.0.0.11)를 NGINX_LOCAL_RESOLVERS로 꺼내 설정의 resolver에 쓴다.
# 그래야 BE api 컨테이너를 다시 만들어 주소가 바뀌어도 따라간다.
ENV NGINX_ENTRYPOINT_LOCAL_RESOLVERS=1

# 기본 설정(default.conf)은 템플릿이 시작할 때 덮어쓴다
COPY deploy/nginx/default.conf.template /etc/nginx/templates/default.conf.template
COPY --from=build /app/dist /usr/share/nginx/html

EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s \
  CMD wget -q -O /dev/null http://127.0.0.1:8080/healthz || exit 1
