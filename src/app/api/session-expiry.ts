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
 * 로그아웃 상태(세션 `null`)로 두고 지금 주소를 `next`로 달아 로그인 화면으로 바꾼다. 요청 여럿이 한꺼번에 실패해도
 * 한 번만 하고, 이미 로그인 화면이면 하지 않는다.
 *
 * 쿼리 캐시는 비우지 않는다. 비우면 아직 떠 있는 화면(React가 로그인 화면을 그리기 전)이 비워진 데이터를 다시 받으려고
 * 같은 401 요청을 한 번 더 보낸다(phase 12, 실제 BE·목 개발 서버에서 확인). 앞 계정의 데이터는 다시 로그인할 때
 * 로그인 화면이 비우고(`LoginPage`), 그 전에는 쓰이지 않는 쿼리라 `gcTime` 뒤 저절로 지워진다.
 */
export function createSessionExpiry({ queryClient, currentPath, navigate }: SessionExpiryOptions) {
  let moving = false
  return (error: unknown) => {
    if (moving || !isSessionExpired(error)) return
    const path = currentPath()
    if (new URL(path, 'http://app.invalid').pathname === routes.login()) return
    moving = true
    queryClient.setQueryData(sessionKeys.me(), null)
    void Promise.resolve(
      navigate(routes.login(path), { replace: true, state: SESSION_EXPIRED_STATE }),
    ).finally(() => {
      moving = false
    })
  }
}
