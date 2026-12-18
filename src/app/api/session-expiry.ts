import type { QueryClient } from '@tanstack/react-query'

import { sessionKeys } from '@/entities/session'
import { SESSION_EXPIRED_STATE } from '@/pages/login'
import { isSessionExpired } from '@/shared/api'
import { routes } from '@/shared/config'

type SessionExpiryOptions = {
  queryClient: QueryClient
  /** 지금 주소 (경로 + 쿼리) */
  currentPath: () => string
  navigate: (to: string, options: { replace: boolean; state: unknown }) => unknown
}

/**
 * 쓰는 중 로그인이 풀렸을 때(어느 요청이든 401 `NOT_AUTHENTICATED`)의 처리 (phase 11, 사용자 결정 2026-12-18).
 * 쿼리 캐시를 비우고(다른 계정으로 로그인해도 앞 계정의 대화가 남지 않게) 로그아웃 상태로 둔 뒤, 지금 주소를
 * `next`로 달아 로그인 화면으로 바꾼다. 요청 여럿이 한꺼번에 실패해도 한 번만 하고, 이미 로그인 화면이면 하지 않는다.
 */
export function createSessionExpiry({ queryClient, currentPath, navigate }: SessionExpiryOptions) {
  let moving = false
  return (error: unknown) => {
    if (moving || !isSessionExpired(error)) return
    const path = currentPath()
    if (new URL(path, 'http://app.invalid').pathname === routes.login()) return
    moving = true
    queryClient.removeQueries()
    queryClient.setQueryData(sessionKeys.me(), null)
    void Promise.resolve(
      navigate(routes.login(path), { replace: true, state: SESSION_EXPIRED_STATE }),
    ).finally(() => {
      moving = false
    })
  }
}
