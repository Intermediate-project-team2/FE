import { Outlet, ScrollRestoration, type Location } from 'react-router'

import { AppSidebar, MobileTopBar } from '@/widgets/app-sidebar'

/**
 * 스크롤 위치는 경로마다 하나다. 주소의 `?source=`(출처 원문 패널)만 바뀌는 이동은 같은 위치를 써서, 패널을 열고
 * 바꾸고 닫아도 채팅이 맨 위로 가거나 연 때의 위치로 되돌아가지 않는다 (phase 10, phase 08 버그).
 */
const scrollKey = (location: Location) => location.pathname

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
      {/* 새 화면으로 가면 맨 위로, 뒤로 가기면 원래 위치로 스크롤한다. 대화 화면은 열 때 맨 아래로 다시 옮긴다 */}
      <ScrollRestoration getKey={scrollKey} />
    </div>
  )
}
