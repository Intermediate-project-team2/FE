import { createBrowserRouter } from 'react-router'

import { HomePage } from '@/pages/home'
import { NotFoundPage } from '@/pages/not-found'
import { RouteErrorPage } from '@/pages/route-error'
import { ConversationPage } from '@/pages/conversation'

import { AppLoading } from '../layouts/AppLoading'
import { RootLayout } from '../layouts/RootLayout'
import { focusOnNavigate } from './focus-on-navigate'

function createRouter() {
  return createBrowserRouter([
    {
      path: '/',
      Component: RootLayout,
      HydrateFallback: AppLoading,
      ErrorBoundary: RouteErrorPage,
      children: [
        { index: true, Component: HomePage },
        { path: 'conversations/:conversationId', Component: ConversationPage },
        { path: '*', Component: NotFoundPage },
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
  router = created
  return created
}
