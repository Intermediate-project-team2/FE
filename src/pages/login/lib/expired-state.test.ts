import { describe, expect, it } from 'vitest'

import { cameFromExpiredSession, SESSION_EXPIRED_STATE } from './expired-state'

// 로그인이 풀려서 로그인 화면으로 보낼 때 기록 state에 남기는 표시 (phase 11)
describe('cameFromExpiredSession', () => {
  it('풀려서 보낸 state면 참', () => {
    expect(cameFromExpiredSession(SESSION_EXPIRED_STATE)).toBe(true)
  })

  it('그 밖(state 없음, 다른 화면의 state)이면 거짓', () => {
    expect(cameFromExpiredSession(null)).toBe(false)
    expect(cameFromExpiredSession(undefined)).toBe(false)
    expect(cameFromExpiredSession({ sourcePanel: true })).toBe(false)
    expect(cameFromExpiredSession('sessionExpired')).toBe(false)
  })
})
