import { QueryClient } from '@tanstack/react-query'
import { describe, expect, it, vi } from 'vitest'

import { sessionKeys } from '@/entities/session'
import { SESSION_EXPIRED_STATE } from '@/pages/login'
import { ApiError } from '@/shared/api'

import { createSessionExpiry } from './session-expiry'

// 쓰는 중 로그인이 풀리면(401 NOT_AUTHENTICATED) 한 번만 처리한다 (phase 11, 사용자 결정 2026-12-18).

const expired = () =>
  new ApiError(401, { code: 'NOT_AUTHENTICATED', message: '로그인이 필요합니다.' })

function setup(path = '/conversations/c_1?source=m_2%3A1') {
  const queryClient = new QueryClient()
  queryClient.setQueryData(['conversations', 'list'], [{ conversationId: 'c_1' }])
  queryClient.setQueryData(sessionKeys.me(), { consultantId: 1, name: '김입찰', email: 'a@b.c' })
  let current = path
  const navigate = vi.fn(async (to: string) => {
    current = new URL(to, 'http://localhost').pathname
  })
  const onError = createSessionExpiry({ queryClient, currentPath: () => current, navigate })
  /** 사용자가 다른 주소로 옮겼다 (다시 로그인해서 앱으로 돌아옴 등) */
  const goTo = (next: string) => (current = next)
  return { queryClient, navigate, onError, goTo }
}

describe('createSessionExpiry', () => {
  it('풀렸으면 캐시를 비우고 로그아웃 상태로 두고, 지금 주소를 next로 달아 로그인 화면으로 바꾼다', () => {
    const { queryClient, navigate, onError } = setup()

    onError(expired())

    expect(queryClient.getQueryData(['conversations', 'list'])).toBeUndefined()
    expect(queryClient.getQueryData(sessionKeys.me())).toBeNull()
    expect(navigate).toHaveBeenCalledTimes(1)
    expect(navigate).toHaveBeenCalledWith(
      `/login?next=${encodeURIComponent('/conversations/c_1?source=m_2%3A1')}`,
      { replace: true, state: SESSION_EXPIRED_STATE },
    )
  })

  it('요청 여럿이 한꺼번에 401이어도 한 번만 보낸다', () => {
    const { navigate, onError } = setup()

    onError(expired())
    onError(expired())
    onError(expired())

    expect(navigate).toHaveBeenCalledTimes(1)
  })

  it('이미 로그인 화면이면 아무것도 하지 않는다', () => {
    const { queryClient, navigate, onError } = setup('/login')

    onError(expired())

    expect(navigate).not.toHaveBeenCalled()
    expect(queryClient.getQueryData(['conversations', 'list'])).toBeDefined()
  })

  it('계정 틀림·다른 오류는 건드리지 않는다', () => {
    const { queryClient, navigate, onError } = setup()

    onError(new ApiError(401, { code: 'INVALID_CREDENTIALS', message: '틀림' }))
    onError(new ApiError(500, { code: 'INTERNAL_ERROR', message: '서버' }))
    onError(new TypeError('Failed to fetch'))

    expect(navigate).not.toHaveBeenCalled()
    expect(queryClient.getQueryData(['conversations', 'list'])).toBeDefined()
  })

  it('다시 로그인해 앱으로 돌아온 뒤 또 풀리면 또 처리한다', async () => {
    const { navigate, onError, goTo } = setup()

    onError(expired())
    await navigate.mock.results[0]!.value
    goTo('/conversations/c_1')
    onError(expired())

    expect(navigate).toHaveBeenCalledTimes(2)
  })
})
