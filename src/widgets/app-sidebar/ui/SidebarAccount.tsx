import { useQuery } from '@tanstack/react-query'

import { LogoutButton } from '@/features/logout'
import { sessionQuery } from '@/entities/session'

/** 사이드바 아래 계정 줄: 이름·이메일과 로그아웃 (phase 11). 이메일이 길면 말줄임 */
export function SidebarAccount() {
  const { data: consultant } = useQuery(sessionQuery())
  if (!consultant) return null
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 gap-y-1 ps-3">
      <div className="min-w-0">
        <p className="truncate text-label font-medium">{consultant.name}</p>
        <p className="truncate text-caption text-muted-foreground">{consultant.email}</p>
      </div>
      <LogoutButton errorClassName="col-span-2 pe-3 text-caption text-destructive" />
    </div>
  )
}
