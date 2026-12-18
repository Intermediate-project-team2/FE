/** 로그인이 풀려 로그인 화면으로 보낼 때 기록 state에 남기는 표시 (phase 11, `app/api/session-expiry.ts`) */
export const SESSION_EXPIRED_STATE = { sessionExpired: true } as const

/** 로그인이 풀려서 로그인 화면에 왔는지 */
export function cameFromExpiredSession(state: unknown) {
  return (
    typeof state === 'object' &&
    state !== null &&
    'sessionExpired' in state &&
    state.sessionExpired === true
  )
}
