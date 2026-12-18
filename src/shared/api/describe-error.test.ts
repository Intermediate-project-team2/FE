import { describe, expect, it } from 'vitest'

import { ApiError } from './client'
import { describeError } from './describe-error'

const apiError = (status: number, code?: string) =>
  new ApiError(status, code ? { code, message: 'BE 문구' } : 'not json')

describe('describeError', () => {
  it('401은 로그인 안내', () => {
    expect(describeError(apiError(401, 'NOT_AUTHENTICATED'))).toMatchObject({
      title: '로그인이 필요합니다',
      retryable: false,
    })
  })

  it('401 INVALID_CREDENTIALS(계정 틀림)는 로그인 안내가 아니라 BE 문구를 설명으로 준다 (phase 11)', () => {
    expect(describeError(apiError(401, 'INVALID_CREDENTIALS'))).toEqual({
      title: '로그인하지 못했습니다',
      description: 'BE 문구',
      retryable: false,
    })
  })

  it('BE 형식이 아닌 401도 로그인 안내다', () => {
    expect(describeError(apiError(401))).toMatchObject({ title: '로그인이 필요합니다' })
  })

  it('403은 접근 불가 안내', () => {
    expect(describeError(apiError(403, 'FORBIDDEN'))).toMatchObject({
      title: '접근할 수 없습니다',
      retryable: false,
    })
  })

  it('404는 화면이 준 notFound, 없으면 failed, 그것도 없으면 기본 제목', () => {
    const e = apiError(404, 'NOT_FOUND')
    expect(describeError(e, { notFound: '게시글을 찾을 수 없습니다', failed: 'x' }).title).toBe(
      '게시글을 찾을 수 없습니다',
    )
    expect(describeError(e, { failed: '게시글을 불러오지 못했습니다' }).title).toBe(
      '게시글을 불러오지 못했습니다',
    )
    expect(describeError(e).title).toBe('찾을 수 없습니다')
  })

  it('422는 입력 문제라 다시 시도하지 않고, BE message를 설명에 쓴다', () => {
    expect(
      describeError(apiError(422, 'INVALID_INPUT'), { failed: '질문을 보내지 못했습니다' }),
    ).toEqual({ title: '질문을 보내지 못했습니다', description: 'BE 문구', retryable: false })
  })

  it('422인데 BE 형식이 아니면 고정 문구', () => {
    expect(describeError(apiError(422))).toMatchObject({
      description: '입력한 내용을 확인해 주세요.',
      retryable: false,
    })
  })

  it('409(앞 질문에 답하는 중)는 지금 다시 보내도 안 되고, BE message를 설명에 쓴다 (phase 04)', () => {
    expect(
      describeError(apiError(409, 'CONVERSATION_BUSY'), { failed: '질문을 보내지 못했습니다' }),
    ).toEqual({ title: '질문을 보내지 못했습니다', description: 'BE 문구', retryable: false })
  })

  it('409인데 BE 형식이 아니면 고정 문구', () => {
    expect(describeError(apiError(409))).toMatchObject({
      description: '앞 질문에 답하는 중입니다. 답이 끝난 뒤 다시 보내 주세요.',
      retryable: false,
    })
  })

  it('그 밖의 상태는 다시 시도할 수 있고, BE message를 설명에 쓰지 않는다', () => {
    const d = describeError(apiError(500, 'INTERNAL_ERROR'), {
      failed: '게시글을 불러오지 못했습니다',
    })
    expect(d).toEqual({
      title: '게시글을 불러오지 못했습니다',
      description: '잠시 뒤 다시 시도해 주세요.',
      retryable: true,
    })
  })

  it('ApiError가 아니면(네트워크 실패) 서버 연결 실패', () => {
    expect(describeError(new TypeError('Failed to fetch'))).toMatchObject({
      title: '서버에 연결하지 못했습니다',
      retryable: true,
    })
  })
})
