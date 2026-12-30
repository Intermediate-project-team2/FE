import { Plus } from 'lucide-react'
import { Link } from 'react-router'

import { ThemeToggle } from '@/features/theme-toggle'
import { routes } from '@/shared/config'
import { BrandLogo } from '@/shared/ui/brand-logo'
import { Button } from '@/shared/ui/button'

import { ConversationHistory } from './ConversationHistory'
import { SidebarAccount } from './SidebarAccount'

/** 사이드바 안쪽. 데스크톱 사이드바와 모바일 서랍이 같이 쓴다. */
export function SidebarBody({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <div className="flex h-full flex-col gap-6 p-3">
      <Link
        to={routes.home}
        onClick={onNavigate}
        className="flex items-center self-start px-3 pt-2 no-underline"
      >
        <BrandLogo className="h-7" />
      </Link>

      <Button asChild variant="outline" size="sm" className="justify-start">
        <Link to={routes.home} onClick={onNavigate}>
          <Plus />새 질문
        </Link>
      </Button>

      <nav
        aria-labelledby="conversation-history-title"
        className="flex min-h-0 flex-1 flex-col gap-2"
      >
        <p id="conversation-history-title" className="px-3 text-caption text-muted-foreground">
          최근
        </p>
        <div className="-mx-1 min-h-0 flex-1 overflow-y-auto overscroll-contain px-1">
          <ConversationHistory onNavigate={onNavigate} />
        </div>
      </nav>

      <div className="flex flex-col gap-2">
        <SidebarAccount />
        <div className="px-1">
          <ThemeToggle />
        </div>
      </div>
    </div>
  )
}
