// 목 로그인 상태 (phase 11). 브라우저 목은 진짜 쿠키(HttpOnly)를 만들 수 없어 localStorage에 둔다.
// 로그인이 풀린 경우는 개발자 도구에서 localStorage.removeItem('team2-mock-session')으로 흉내 낸다.
import type { ConsultantDto } from '@/entities/session'

const SESSION_KEY = 'team2-mock-session'

/** 목 계정 하나 (계약 v4 2번 예시) */
export const MOCK_ACCOUNT = {
  email: 'consultant1@example.com',
  password: 'demo-password',
  consultant: { consultant_id: 1, name: '김입찰', email: 'consultant1@example.com' },
} satisfies { email: string; password: string; consultant: ConsultantDto }

/** 로그인한 계정. 로그인하지 않았으면 undefined */
export function currentConsultant(): ConsultantDto | undefined {
  try {
    return localStorage.getItem(SESSION_KEY) === String(MOCK_ACCOUNT.consultant.consultant_id)
      ? MOCK_ACCOUNT.consultant
      : undefined
  } catch {
    return undefined
  }
}

export function startSession() {
  try {
    localStorage.setItem(SESSION_KEY, String(MOCK_ACCOUNT.consultant.consultant_id))
  } catch {
    // 저장소를 못 쓰면 로그인이 남지 않는다.
  }
}

export function endSession() {
  try {
    localStorage.removeItem(SESSION_KEY)
  } catch {
    // 저장소를 못 쓰면 지울 것도 없다.
  }
}
