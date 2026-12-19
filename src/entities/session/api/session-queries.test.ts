import { QueryClient } from '@tanstack/react-query'
import { describe, expect, it, vi } from 'vitest'

import { login, logout, sessionKeys, sessionQuery } from './session-queries'

// 계약 v4 2·3·4번 (team2-rfp-insight docs/API.md, phase 11)

function stubFetch(status: number, body?: unknown) {
  const fetchMock = vi.fn(
    async () =>
      new Response(body === undefined ? null : JSON.stringify(body), {
        status,
        headers: { 'Content-Type': 'application/json' },
      }),
  )
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

function requestOf(fetchMock: ReturnType<typeof stubFetch>) {
  const [url, init] = fetchMock.mock.calls[0] as unknown as [URL, RequestInit]
  return {
    path: new URL(url).pathname,
    method: init.method,
    credentials: init.credentials,
    body: init.body === undefined ? undefined : JSON.parse(String(init.body)),
  }
}

const consultantDto = { consultant_id: 1, name: '김입찰', email: 'consultant1@example.com' }
const consultant = { consultantId: 1, name: '김입찰', email: 'consultant1@example.com' }

const newClient = () => new QueryClient({ defaultOptions: { queries: { retry: false } } })

describe('sessionQuery (4번 GET /auth/me)', () => {
  it('로그인했으면 계정을 화면용으로 바꿔 준다. 쿠키를 보낸다', async () => {
    const fetchMock = stubFetch(200, consultantDto)

    await expect(newClient().fetchQuery(sessionQuery())).resolves.toEqual(consultant)
    expect(requestOf(fetchMock)).toMatchObject({
      path: '/api/auth/me',
      method: 'GET',
      credentials: 'include',
    })
    expect(sessionQuery().queryKey).toEqual(sessionKeys.me())
  })

  it('401(로그인 안 함)은 실패가 아니라 null이다', async () => {
    stubFetch(401, { code: 'NOT_AUTHENTICATED', message: '로그인이 필요합니다.' })

    await expect(newClient().fetchQuery(sessionQuery())).resolves.toBeNull()
  })

  it('그 밖 오류는 그대로 실패한다', async () => {
    stubFetch(500, { code: 'INTERNAL_ERROR', message: '서버 문제' })

    await expect(newClient().fetchQuery(sessionQuery())).rejects.toMatchObject({ status: 500 })
  })
})

describe('login (2번 POST /auth/login)', () => {
  it('이메일·비밀번호를 보내고 계정을 준다', async () => {
    const fetchMock = stubFetch(200, consultantDto)

    await expect(
      login({ email: 'consultant1@example.com', password: 'demo-password' }),
    ).resolves.toEqual(consultant)
    expect(requestOf(fetchMock)).toEqual({
      path: '/api/auth/login',
      method: 'POST',
      credentials: 'include',
      body: { email: 'consultant1@example.com', password: 'demo-password' },
    })
  })

  it('계정이 틀리면 INVALID_CREDENTIALS ApiError', async () => {
    stubFetch(401, {
      code: 'INVALID_CREDENTIALS',
      message: '이메일 또는 비밀번호가 올바르지 않습니다.',
    })

    await expect(login({ email: 'a@b.c', password: 'x' })).rejects.toMatchObject({
      status: 401,
      code: 'INVALID_CREDENTIALS',
      message: '이메일 또는 비밀번호가 올바르지 않습니다.',
    })
  })
})

describe('logout (3번 POST /auth/logout)', () => {
  it('본문 없이 보내고 204면 끝난다', async () => {
    const fetchMock = stubFetch(204)

    await expect(logout()).resolves.toBeUndefined()
    expect(requestOf(fetchMock)).toEqual({
      path: '/api/auth/logout',
      method: 'POST',
      credentials: 'include',
      body: undefined,
    })
  })

  // 계약 v5 3번 Case 2: 쿠키가 없거나 만료됐으면 401. 이미 로그아웃된 것이라 실패로 보지 않는다 (phase 12)
  it('401(이미 로그아웃됨)이면 실패가 아니라 그대로 끝난다', async () => {
    stubFetch(401, { code: 'NOT_AUTHENTICATED', message: '로그인이 필요합니다.' })

    await expect(logout()).resolves.toBeUndefined()
  })

  it('그 밖 실패(500)는 그대로 실패한다', async () => {
    stubFetch(500, { code: 'INTERNAL_ERROR', message: '서버 문제' })

    await expect(logout()).rejects.toMatchObject({ status: 500 })
  })
})
