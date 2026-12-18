import { ApiError } from './client'

/**
 * 로그인이 풀린 실패인지 (phase 11). 계약 v4: 쿠키가 없거나 만료되면 401 `NOT_AUTHENTICATED`.
 * BE 형식이 아닌 401(프록시 등)도 같이 본다. 로그인 폼의 계정 틀림(401 `INVALID_CREDENTIALS`)은 아니다.
 */
export function isSessionExpired(error: unknown) {
  return error instanceof ApiError && error.status === 401 && error.code !== 'INVALID_CREDENTIALS'
}
