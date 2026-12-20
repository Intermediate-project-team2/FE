import { createBrowserRouter } from 'react-router'

import { HomePage } from '@/pages/home'
import { LoginPage } from '@/pages/login'
import { NotFoundPage } from '@/pages/not-found'
import { RouteErrorPage } from '@/pages/route-error'

import { queryClient, setRequestErrorHandler } from '../api/query-client'
import { createSessionExpiry } from '../api/session-expiry'
import { AppLoading } from '../layouts/AppLoading'
import { RootLayout } from '../layouts/RootLayout'
import { guestOnly, requireSession } from './auth-loaders'
import { focusOnNavigate } from './focus-on-navigate'

/**
 * 대화 화면은 답 마크다운 그리기(약 160 kB)를 함께 가져오므로 따로 받는다. 로그인·첫 화면에는 필요 없다 (phase 16).
 * 같은 모듈의 동적 import는 브라우저가 한 번만 받는다. 미리 받기와 라우트가 같이 불러도 된다.
 */
const loadConversationPage = () => import('@/pages/conversation')

function createRouter() {
  return createBrowserRouter([
    {
      // 로그인 화면과 앱 화면(사이드바)은 형제다. 첫 화면을 열 때 loader(로그인 확인)가 끝나기 전에는 빈 바탕이다 (phase 11).
      HydrateFallback: AppLoading,
      ErrorBoundary: RouteErrorPage,
      children: [
        { path: 'login', loader: guestOnly(queryClient), Component: LoginPage },
        {
          path: '/',
          loader: requireSession(queryClient),
          Component: RootLayout,
          children: [
            { index: true, Component: HomePage },
            {
              path: 'conversations/:conversationId',
              // 받는 동안은 지금 화면에 머문다. 못 받으면 라우트 에러(RouteErrorPage)다.
              lazy: { Component: async () => (await loadConversationPage()).ConversationPage },
            },
            { path: '*', Component: NotFoundPage },
          ],
        },
      ],
    },
  ])
}

let router: ReturnType<typeof createRouter> | undefined

/**
 * 첫 화면이 정해진 뒤(loader 끝, 이동 중 아님) 대화 화면을 한 번 미리 받는다.
 * 첫 화면에서 질문을 보내면 곧 대화로 옮기는데, 그때 기다리지 않게 하기 위해서다 (phase 16).
 */
function preloadAfterFirstScreen(created: ReturnType<typeof createRouter>) {
  const preload = () => {
    // 실패해도 보일 것은 없다. 대화로 옮길 때 라우트가 다시 받는다.
    loadConversationPage().catch(() => undefined)
  }
  if (created.state.initialized && created.state.navigation.state === 'idle') return preload()
  const unsubscribe = created.subscribe((state) => {
    if (!state.initialized || state.navigation.state !== 'idle') return
    unsubscribe()
    preload()
  })
}

/**
 * Data mode 라우터. 만드는 순간 첫 화면의 loader가 돌기 때문에, 목 API가 켜진 뒤(App이 그려질 때) 만든다.
 * 나중에 SSR/prerender가 필요해지면 React Router framework mode로 옮길 수 있도록 라우트 단위로 페이지를 나눠 둔다.
 */
export function getRouter() {
  if (router) return router
  const created = createRouter()
  focusOnNavigate(created)
  preloadAfterFirstScreen(created)
  // 쓰는 중 로그인이 풀리면(401) 로그인 화면으로 보낸다 (phase 11)
  setRequestErrorHandler(
    createSessionExpiry({
      queryClient,
      currentPath: () => created.state.location.pathname + created.state.location.search,
      navigate: (to, options) => created.navigate(to, options),
    }),
  )
  router = created
  return created
}
