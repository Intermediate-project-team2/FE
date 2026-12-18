import { describe, expect, it, vi } from 'vitest'

import { ApiError } from '@/shared/api'

import { queryClient, setRequestErrorHandler } from './query-client'

const apiError = (status: number) => new ApiError(status, { code: 'X', message: 'BE 문구' })

describe('queryClient 기본값', () => {
  const retry = queryClient.getDefaultOptions().queries!.retry as (
    failureCount: number,
    error: unknown,
  ) => boolean

  it('4xx(로그인 필요·없음 등)는 다시 요청하지 않는다. 408·429는 한 번 더', () => {
    expect(retry(0, apiError(401))).toBe(false)
    expect(retry(0, apiError(404))).toBe(false)
    expect(retry(0, apiError(408))).toBe(true)
    expect(retry(0, apiError(429))).toBe(true)
  })

  it('서버·네트워크 오류는 한 번만 더 시도한다', () => {
    expect(retry(0, apiError(500))).toBe(true)
    expect(retry(0, new TypeError('Failed to fetch'))).toBe(true)
    expect(retry(1, apiError(500))).toBe(false)
  })
})

// 쿼리·뮤테이션 어느 쪽이 실패해도 요청 오류 처리(로그인 풀림, phase 11)를 부른다
describe('setRequestErrorHandler', () => {
  it('쿼리가 실패하면 그 오류로 부른다', async () => {
    const onError = vi.fn()
    setRequestErrorHandler(onError)
    const error = apiError(401)

    await queryClient
      .fetchQuery({
        queryKey: ['test', 'query'],
        queryFn: () => Promise.reject(error),
        retry: false,
      })
      .catch(() => {})

    expect(onError).toHaveBeenCalledWith(error)
  })

  it('뮤테이션이 실패해도 그 오류로 부른다', async () => {
    const onError = vi.fn()
    setRequestErrorHandler(onError)
    const error = apiError(401)

    await queryClient
      .getMutationCache()
      .build(queryClient, { mutationFn: () => Promise.reject(error) })
      .execute(undefined)
      .catch(() => {})

    expect(onError).toHaveBeenCalledWith(error)
  })
})
