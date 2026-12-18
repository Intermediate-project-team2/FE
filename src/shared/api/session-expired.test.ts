import { describe, expect, it } from 'vitest'

import { ApiError } from './client'
import { isSessionExpired } from './session-expired'

const apiError = (status: number, code?: string) =>
  new ApiError(status, code ? { code, message: 'BE 문구' } : 'not json')

// 계약 v4: /health·/auth/login 밖의 요청은 쿠키가 없거나 만료되면 401 NOT_AUTHENTICATED (phase 11)
describe('isSessionExpired', () => {
  it('401 NOT_AUTHENTICATED면 로그인이 풀린 것이다', () => {
    expect(isSessionExpired(apiError(401, 'NOT_AUTHENTICATED'))).toBe(true)
  })

  it('BE 형식이 아닌 401도 풀린 것으로 본다 (프록시·게이트웨이가 준 401)', () => {
    expect(isSessionExpired(apiError(401))).toBe(true)
  })

  it('계정 틀림(401 INVALID_CREDENTIALS)은 풀린 것이 아니다. 로그인 화면이 문구를 보인다', () => {
    expect(isSessionExpired(apiError(401, 'INVALID_CREDENTIALS'))).toBe(false)
  })

  it('403·404·500·네트워크 오류는 아니다', () => {
    expect(isSessionExpired(apiError(403, 'FORBIDDEN'))).toBe(false)
    expect(isSessionExpired(apiError(404, 'NOT_FOUND'))).toBe(false)
    expect(isSessionExpired(apiError(500, 'INTERNAL_ERROR'))).toBe(false)
    expect(isSessionExpired(new TypeError('Failed to fetch'))).toBe(false)
    expect(isSessionExpired(undefined)).toBe(false)
  })
})
