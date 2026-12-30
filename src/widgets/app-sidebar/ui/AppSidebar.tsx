import { useState } from 'react'
import { Menu } from 'lucide-react'
import { Link } from 'react-router'

import { routes } from '@/shared/config'
import { BrandLogo } from '@/shared/ui/brand-logo'
import { Button } from '@/shared/ui/button'
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from '@/shared/ui/sheet'

import { SidebarBody } from './SidebarBody'

/** 데스크톱(md 이상) 왼쪽 사이드바. 화면 높이에 붙어 있고 기록 목록만 스크롤된다. */
export function AppSidebar() {
  return (
    <aside className="sticky top-0 hidden h-svh w-64 shrink-0 bg-muted md:block">
      <SidebarBody />
    </aside>
  )
}

/** 모바일(md 미만) 위쪽 막대. 메뉴 버튼이 사이드바를 왼쪽 서랍으로 연다. 기록을 고르면 닫힌다. */
export function MobileTopBar() {
  const [open, setOpen] = useState(false)
  const close = () => setOpen(false)

  return (
    <div className="sticky top-0 z-40 flex h-14 items-center gap-1 border-b bg-background px-2 md:hidden">
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetTrigger asChild>
          <Button variant="ghost" size="icon" aria-label="메뉴 열기">
            <Menu />
          </Button>
        </SheetTrigger>
        <SheetContent side="left" className="bg-muted p-0" aria-describedby={undefined}>
          <SheetTitle className="sr-only">메뉴</SheetTitle>
          <SidebarBody onNavigate={close} />
        </SheetContent>
      </Sheet>
      <Link to={routes.home} className="flex items-center no-underline">
        <BrandLogo className="h-7" />
      </Link>
    </div>
  )
}
