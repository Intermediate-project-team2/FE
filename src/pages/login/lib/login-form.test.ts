import { describe, expect, it } from 'vitest'

import { ApiError } from '@/shared/api'

import { EMPTY_FIELDS_MESSAGE, loginErrorMessage, missingFields } from './login-form'

describe('missingFields', () => {
  it('빈 칸을 화면 순서(이메일, 비밀번호)로 준다. 이메일은 앞뒤 공백을 뺀다', () => {
    expect(missingFields('', '')).toEqual(['email', 'password'])
    expect(missingFields('   ', 'pw')).toEqual(['email'])
    expect(missingFields('a@b.c', '')).toEqual(['password'])
    expect(missingFields('a@b.c', 'pw')).toEqual([])
  })

  it('비밀번호는 공백만 있어도 빈 칸이 아니다 (공백도 비밀번호일 수 있다)', () => {
    expect(missingFields('a@b.c', '   ')).toEqual([])
  })

  it('빈 칸 문구는 계약 422 문구와 같다', () => {
    expect(EMPTY_FIELDS_MESSAGE).toBe('이메일과 비밀번호를 입력해 주세요.')
  })
})

describe('loginErrorMessage', () => {
  const be = (status: number, code: string, message: string) =>
    new ApiError(status, { code, message })

  it('계정 틀림(401)과 입력 오류(422)는 BE 문구 그대로다', () => {
    expect(
      loginErrorMessage(
        be(401, 'INVALID_CREDENTIALS', '이메일 또는 비밀번호가 올바르지 않습니다.'),
      ),
    ).toBe('이메일 또는 비밀번호가 올바르지 않습니다.')
    expect(loginErrorMessage(be(422, 'INVALID_INPUT', '이메일과 비밀번호를 입력해 주세요.'))).toBe(
      '이메일과 비밀번호를 입력해 주세요.',
    )
  })

  it('서버·네트워크 오류는 고정 문구다 (BE·개발용 문장을 보이지 않는다)', () => {
    const fixed = '로그인하지 못했습니다. 잠시 뒤 다시 시도해 주세요.'
    expect(loginErrorMessage(be(500, 'INTERNAL_ERROR', '서버 내부 문구'))).toBe(fixed)
    expect(loginErrorMessage(new ApiError(502, '<html>bad gateway</html>'))).toBe(fixed)
    expect(loginErrorMessage(new TypeError('Failed to fetch'))).toBe(fixed)
  })
})
