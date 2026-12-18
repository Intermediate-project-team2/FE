import { ApiError, describeError } from '@/shared/api'

export type LoginField = 'email' | 'password'

/** 빈 칸 문구. 계약 2번 422(`INVALID_INPUT`) 문구와 같다 */
export const EMPTY_FIELDS_MESSAGE = '이메일과 비밀번호를 입력해 주세요.'

/**
 * 비어 있는 칸 (화면 순서). 이메일은 앞뒤 공백을 빼고 본다. 비밀번호는 공백도 글자일 수 있어 그대로 본다.
 */
export function missingFields(email: string, password: string): LoginField[] {
  const missing: LoginField[] = []
  if (email.trim() === '') missing.push('email')
  if (password === '') missing.push('password')
  return missing
}

/**
 * 로그인 실패 문구 (phase 11). 계정 틀림(401)·입력 오류(422)는 BE만 이유를 알아서 BE 문구를 그대로 쓴다.
 * 그 밖(500·네트워크)은 BE·개발용 문장을 보이지 않고 다음에 할 일을 적은 고정 문구다.
 */
export function loginErrorMessage(error: unknown) {
  const { description } = describeError(error)
  const fromBackend =
    error instanceof ApiError &&
    error.code !== undefined &&
    (error.code === 'INVALID_CREDENTIALS' || error.status === 422)
  return fromBackend ? (description ?? error.message) : `로그인하지 못했습니다. ${description}`
}
