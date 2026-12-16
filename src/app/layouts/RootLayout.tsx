import { Outlet, ScrollRestoration } from 'react-router'

import { Header } from '@/widgets/header'

export function RootLayout() {
  return (
    <div className="flex min-h-svh flex-col bg-background text-foreground">
      <Header />
      <main className="mx-auto w-full max-w-320 flex-1 px-4 py-12 md:px-10 md:py-20">
        <Outlet />
      </main>
      {/* 새 화면으로 가면 맨 위로, 뒤로 가기면 원래 위치로 스크롤한다. */}
      <ScrollRestoration />
    </div>
  )
}
