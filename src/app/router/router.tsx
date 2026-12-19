import { createBrowserRouter } from 'react-router'

import { HomePage } from '@/pages/home'
import { LoginPage } from '@/pages/login'
import { NotFoundPage } from '@/pages/not-found'
import { RouteErrorPage } from '@/pages/route-error'
import { ConversationPage } from '@/pages/conversation'
import { DocumentPage } from '@/pages/document'

import { queryClient, setRequestErrorHandler } from '../api/query-client'
import { createSessionExpiry } from '../api/session-expiry'
import { AppLoading } from '../layouts/AppLoading'
import { RootLayout } from '../layouts/RootLayout'
import { guestOnly, requireSession } from './auth-loaders'
import { focusOnNavigate } from './focus-on-navigate'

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
            { path: 'conversations/:conversationId', Component: ConversationPage },
            { path: 'documents/:docId', Component: DocumentPage },
            { path: '*', Component: NotFoundPage },
          ],
        },
      ],
    },
  ])
}

let router: ReturnType<typeof createRouter> | undefined

/**
 * Data mode 라우터. 만드는 순간 첫 화면의 loader가 돌기 때문에, 목 API가 켜진 뒤(App이 그려질 때) 만든다.
 * 나중에 SSR/prerender가 필요해지면 React Router framework mode로 옮길 수 있도록 라우트 단위로 페이지를 나눠 둔다.
 */
export function getRouter() {
  if (router) return router
  const created = createRouter()
  focusOnNavigate(created)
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
