import { Outlet, ScrollRestoration } from 'react-router'

import { AppSidebar, MobileTopBar } from '@/widgets/app-sidebar'

/** 앱 틀: 왼쪽 사이드바 + 본문(최대 768px). 모바일은 위쪽 막대와 서랍 (design-system 4.8). */
export function RootLayout() {
  return (
    <div className="flex min-h-svh bg-background text-foreground">
      <AppSidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <MobileTopBar />
        <main className="mx-auto flex w-full max-w-192 flex-1 flex-col px-4 py-12 md:px-10 md:py-20">
          <Outlet />
        </main>
      </div>
      {/* 새 화면으로 가면 맨 위로, 뒤로 가기면 원래 위치로 스크롤한다. */}
      <ScrollRestoration />
    </div>
  )
}
