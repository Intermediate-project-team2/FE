import { QueryClient } from '@tanstack/react-query'
import type { LoaderFunctionArgs } from 'react-router'
import { describe, expect, it, vi } from 'vitest'

import { guestOnly, requireSession } from './auth-loaders'

// 앱 화면은 4번(GET /auth/me)으로 로그인을 확인하고, 로그인 화면은 로그인했으면 돌려보낸다 (phase 11).

const consultantDto = { consultant_id: 1, name: '김입찰', email: 'consultant1@example.com' }

function stubMe(status: 200 | 401) {
  const fetchMock = vi.fn(
    async () =>
      new Response(
        JSON.stringify(
          status === 200
            ? consultantDto
            : { code: 'NOT_AUTHENTICATED', message: '로그인이 필요합니다.' },
        ),
        { status, headers: { 'Content-Type': 'application/json' } },
      ),
  )
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

const newClient = () => new QueryClient({ defaultOptions: { queries: { retry: false } } })

/** loader를 부르고, 던지거나 돌려준 redirect의 주소를 준다. 통과면 undefined */
async function run(
  loader: (args: LoaderFunctionArgs) => unknown,
  url: string,
): Promise<string | undefined> {
  const args = { request: new Request(url), params: {}, context: {} } as LoaderFunctionArgs
  const result: unknown = await Promise.resolve(loader(args)).catch((thrown: unknown) => thrown)
  if (result instanceof Response) return result.headers.get('Location') ?? 'no location'
  return undefined
}

describe('requireSession', () => {
  it('로그인하지 않았으면 가려던 주소(경로·쿼리)를 next로 달아 로그인 화면으로 보낸다', async () => {
    stubMe(401)
    const location = await run(
      requireSession(newClient()),
      'http://localhost/conversations/c_1?source=m_2%3A1',
    )
    expect(location).toBe(`/login?next=${encodeURIComponent('/conversations/c_1?source=m_2%3A1')}`)
  })

  it('첫 화면에서 왔으면 next 없이 보낸다', async () => {
    stubMe(401)
    expect(await run(requireSession(newClient()), 'http://localhost/')).toBe('/login')
  })

  it('로그인했으면 통과하고, 한 번 확인한 뒤에는 다시 묻지 않는다', async () => {
    const fetchMock = stubMe(200)
    const client = newClient()

    expect(await run(requireSession(client), 'http://localhost/conversations/c_1')).toBeUndefined()
    expect(await run(requireSession(client), 'http://localhost/')).toBeUndefined()
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })
})

describe('guestOnly', () => {
  it('로그인하지 않았으면 로그인 화면을 보인다', async () => {
    stubMe(401)
    expect(
      await run(guestOnly(newClient()), 'http://localhost/login?next=%2Fconversations%2Fc_1'),
    ).toBeUndefined()
  })

  it('로그인했으면 next로 보낸다. next가 앱 밖이면 첫 화면이다', async () => {
    stubMe(200)
    const client = newClient()
    expect(await run(guestOnly(client), 'http://localhost/login?next=%2Fconversations%2Fc_1')).toBe(
      '/conversations/c_1',
    )
    expect(await run(guestOnly(client), 'http://localhost/login?next=%2F%2Fevil.example')).toBe('/')
    expect(await run(guestOnly(client), 'http://localhost/login')).toBe('/')
  })
})
