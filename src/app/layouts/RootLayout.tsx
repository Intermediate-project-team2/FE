import { Outlet, ScrollRestoration } from 'react-router'

import { AppSidebar, MobileTopBar } from '@/widgets/app-sidebar'

/**
 * 앱 틀: 왼쪽 사이드바 + 본문. 모바일은 위쪽 막대와 서랍 (design-system 4.8).
 * 본문(`main`, 최대 768px)은 페이지가 `PageMain`으로 둔다. 대화 화면이 그 옆에 출처 원문 패널을 둔다 (phase 08).
 */
export function RootLayout() {
  return (
    <div className="flex min-h-svh bg-background text-foreground">
      <AppSidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <MobileTopBar />
        <Outlet />
      </div>
      {/* 새 화면으로 가면 맨 위로, 뒤로 가기면 원래 위치로 스크롤한다. */}
      <ScrollRestoration />
    </div>
  )
}
