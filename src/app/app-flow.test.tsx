// 앱 흐름 통합 테스트 (phase 03 완료 기준): 실제 라우터와 목 API(MSW node)로 화면을 끝까지 돌린다.
// 목은 app 레이어에만 있어서 이 테스트도 app에 둔다.
import { configure, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { setupServer } from 'msw/node'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

import { handlers } from './mocks/handlers'

const server = setupServer(...handlers)

// 목 응답 지연(300~500ms)과 500 응답의 재시도 1회(약 1초)를 기다린다.
configure({ asyncUtilTimeout: 5000 })

/** 라우터와 쿼리 캐시는 모듈에 하나씩이라, 테스트마다 새로 불러와 앞 테스트의 주소·캐시를 남기지 않는다. */
async function renderApp() {
  vi.resetModules()
  const { App } = await import('./App')
  render(<App />)
}

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }))
afterAll(() => server.close())
beforeEach(() => {
  localStorage.clear()
  window.history.replaceState(null, '', '/')
  // jsdom에 없는 브라우저 API: ThemeProvider가 시스템 테마를 읽는다.
  window.matchMedia ??= ((query: string) => ({
    matches: false,
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  })) as unknown as typeof window.matchMedia
})
afterEach(() => server.resetHandlers())

const history = () => screen.getByRole('navigation', { name: '최근' })

describe('첫 화면에서 질문하기', () => {
  it('Enter로 보내면 새 대화 화면으로 가고, 사이드바 기록 맨 위에 선택 상태로 생긴다', async () => {
    const user = userEvent.setup()
    await renderApp()

    const input = await screen.findByLabelText('질문')
    await user.type(input, '  하자 보수 기간은?  {Enter}')

    expect(
      await screen.findByRole('heading', { level: 1, name: '하자 보수 기간은?' }),
    ).toBeInTheDocument()
    expect(window.location.pathname).toMatch(/^\/threads\/.+/)

    const current = await within(history()).findByRole('link', { name: '하자 보수 기간은?' })
    expect(current).toHaveAttribute('aria-current', 'page')
    const links = within(history()).getAllByRole('link')
    expect(links[0]).toBe(current)
  })

  it('긴 질문(1001자)도 보낼 수 있다 (phase 05)', async () => {
    const user = userEvent.setup()
    await renderApp()

    const long = '가'.repeat(1001)
    await user.click(await screen.findByLabelText('질문'))
    await user.paste(long)
    await user.keyboard('{Enter}')

    expect(await screen.findByRole('heading', { level: 1, name: long })).toBeInTheDocument()
    expect(window.location.pathname).toMatch(/^\/threads\/.+/)
  })

  it('Enter를 연타해도 대화는 하나만 만들어진다 (리뷰 03)', async () => {
    const user = userEvent.setup()
    await renderApp()

    const input = await screen.findByLabelText('질문')
    await user.type(input, '입찰 마감일은?{Enter}{Enter}{Enter}')
    await screen.findByRole('heading', { level: 1, name: '입찰 마감일은?' })

    const saved = JSON.parse(localStorage.getItem('team2-mock-threads') ?? '[]') as {
      title: string
    }[]
    expect(saved.filter((thread) => thread.title === '입찰 마감일은?')).toHaveLength(1)
  })

  it('Shift+Enter는 줄을 바꾸고 보내지 않는다. 빈 질문은 보내지 않는다', async () => {
    const user = userEvent.setup()
    await renderApp()

    const input = await screen.findByLabelText('질문')
    await user.type(input, '{Enter}')
    await user.type(input, '첫 줄{Shift>}{Enter}{/Shift}둘째 줄')

    expect(input).toHaveValue('첫 줄\n둘째 줄')
    expect(window.location.pathname).toBe('/')
    expect(screen.getByRole('button', { name: '질문 보내기' })).toHaveAttribute(
      'aria-disabled',
      'false',
    )
  })

  it('예시 질문을 누르면 그 질문으로 새 대화를 시작한다', async () => {
    const user = userEvent.setup()
    await renderApp()

    await user.click(await screen.findByRole('button', { name: '사업 예산과 계약 기간을 알려 줘' }))

    expect(
      await screen.findByRole('heading', { level: 1, name: '사업 예산과 계약 기간을 알려 줘' }),
    ).toBeInTheDocument()
  })
})

describe('시나리오', () => {
  it('ask-error: 보내기에 실패하면 오류 문장을 보이고 질문을 남긴다', async () => {
    localStorage.setItem('team2-mock', 'ask-error')
    const user = userEvent.setup()
    await renderApp()

    const input = await screen.findByLabelText('질문')
    await user.type(input, '평가 기준은?{Enter}')

    expect(await screen.findByRole('alert')).toHaveTextContent('질문을 보내지 못했습니다')
    expect(input).toHaveValue('평가 기준은?')
    expect(window.location.pathname).toBe('/')
  })

  it('ask-invalid: BE가 입력을 거절하면 BE가 보낸 이유를 보이고 질문을 남긴다', async () => {
    localStorage.setItem('team2-mock', 'ask-invalid')
    const user = userEvent.setup()
    await renderApp()

    const input = await screen.findByLabelText('질문')
    await user.type(input, '평가 기준은?{Enter}')

    expect(await screen.findByRole('alert')).toHaveTextContent(
      '질문을 보내지 못했습니다. 질문이 너무 깁니다.',
    )
    expect(input).toHaveValue('평가 기준은?')
    expect(window.location.pathname).toBe('/')
  })

  it('empty: 기록이 비었다고 알린다', async () => {
    localStorage.setItem('team2-mock', 'empty')
    await renderApp()

    expect(await within(history()).findByText('아직 질문이 없습니다')).toBeInTheDocument()
  })

  it('error: 기록을 불러오지 못하면 다시 시도할 수 있다', async () => {
    localStorage.setItem('team2-mock', 'error')
    await renderApp()

    expect(
      await within(history()).findByText('대화 기록을 불러오지 못했습니다'),
    ).toBeInTheDocument()
    expect(within(history()).getByRole('button', { name: '다시 시도' })).toBeInTheDocument()
  })

  it('없는 대화는 찾을 수 없다고 알리고 새 질문으로 갈 수 있다', async () => {
    window.history.replaceState(null, '', '/threads/nope')
    await renderApp()

    expect(await screen.findByText('대화를 찾을 수 없습니다')).toBeInTheDocument()
    expect(within(screen.getByRole('main')).getByRole('link', { name: '새 질문' })).toHaveAttribute(
      'href',
      '/',
    )
  })
})
