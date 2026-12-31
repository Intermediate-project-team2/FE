// 앱 흐름 통합 테스트 (phase 03·04·05 완료 기준): 실제 라우터와 목 API(MSW node)로 화면을 끝까지 돌린다.
// 목은 app 레이어에만 있어서 이 테스트도 app에 둔다.
import { act, cleanup, configure, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

import { appendMessage, createConversation, startPendingRun } from './mocks/conversations'
import { handlers } from './mocks/handlers'

const server = setupServer(...handlers)

// phase 26: 패널은 PDF를 pdf.js로 그린다. pdf.js는 jsdom에서 돌지 않으므로 PDF를 여는 곳만 가짜 문서로 바꾼다.
// 가짜 문서는 40쪽이고 모든 쪽에 예산 문장이 있다. 그래서 형광이 근거 쪽에만 생기는지 볼 수 있다.
const loadPdfMock = vi.hoisted(() => vi.fn())
vi.mock('@/shared/lib/pdf/load-pdf', () => ({ loadPdf: loadPdfMock }))
const BUDGET_QUOTE = '사업예산: 350,000,000원 (VAT 포함)'
const fakePdf = {
  pageCount: 40,
  destroy: () => {},
  page: async () => ({
    width: 600,
    height: 800,
    textItems: async () => [
      { str: '1. 사업 개요', transform: [12, 0, 0, 12, 50, 720], width: 80, height: 12 },
      { str: `나. ${BUDGET_QUOTE}`, transform: [12, 0, 0, 12, 50, 700], width: 260, height: 12 },
    ],
    render: () => ({ done: Promise.resolve(), cancel: () => {} }),
    toView: (rect: { x: number; y: number; width: number; height: number }, scale: number) => ({
      left: rect.x * scale,
      top: (800 - rect.y - rect.height) * scale,
      width: rect.width * scale,
      height: rect.height * scale,
    }),
  }),
}

// 목 응답 지연(300ms)과 500 응답의 재시도 1회(약 1초)를 기다린다. SSE 간격은 beforeEach에서 0으로 줄인다.
configure({ asyncUtilTimeout: 5000 })

/** 앞 테스트의 라우터를 치운다. 남아 있으면 뒤로 가기(popstate)를 같이 받아 그 테스트의 로그인 상태로 화면을 옮긴다 */
let disposeRouter: (() => void) | undefined

/** 라우터와 쿼리 캐시는 모듈에 하나씩이라, 테스트마다 새로 불러와 앞 테스트의 주소·캐시를 남기지 않는다. */
async function renderApp() {
  disposeRouter?.()
  vi.resetModules()
  const { App } = await import('./App')
  render(<App />)
  // App과 같은 모듈 묶음에서 불러오므로 App이 쓰는 그 라우터다
  const { getRouter } = await import('./router/router')
  disposeRouter = () => getRouter().dispose()
}

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }))
afterAll(() => server.close())
beforeEach(() => {
  localStorage.clear()
  localStorage.setItem('team2-mock-delay', '0')
  // 목 API는 로그인해야 쓸 수 있다(phase 11). 로그인 테스트 밖은 로그인한 상태에서 시작한다.
  localStorage.setItem('team2-mock-session', '1')
  window.history.replaceState(null, '', '/')
  // jsdom에 없는 브라우저 API: ThemeProvider가 시스템 테마를 읽는다.
  window.matchMedia ??= ((query: string) => ({
    matches: false,
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  })) as unknown as typeof window.matchMedia
  // jsdom에는 레이아웃과 스크롤이 없다. 대화 화면이 스크롤을 옮기므로(phase 10) 부른 것만 남긴다.
  window.scrollTo = vi.fn() as unknown as typeof window.scrollTo
  window.scrollBy = vi.fn() as unknown as typeof window.scrollBy
  Element.prototype.scrollIntoView = vi.fn()
  Object.defineProperty(window, 'scrollY', { value: 0, configurable: true })
  // 출처 미리보기 카드(Radix HoverCard)는 자리를 잡으려고 크기를 지켜본다(phase 23). jsdom에는 없다.
  loadPdfMock.mockResolvedValue(fakePdf)
  window.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
})
afterEach(() => server.resetHandlers())

const history = () => screen.getByRole('navigation', { name: '최근' })
/** 사이드바 기록을 기다려 찾는다. 첫 화면은 로그인 확인(loader)이 끝난 뒤에 그려진다 (phase 11) */
const findHistory = () => screen.findByRole('navigation', { name: '최근' })

/** 계약 Case 3의 답. 본문의 [1]은 출처 번호 알약이라 글자로는 찾지 않는다 (phase 07) */
const BUDGET_ANSWER = /^예산은 3억 5천만 원입니다\./

/**
 * 본문(main) 안에서 찾는다. 페이지마다 main이 따로라(phase 08) 화면이 바뀌면 다른 요소가 되므로,
 * 찾을 때마다 main을 다시 집는다.
 */
const findInMain = {
  role: (role: string) =>
    vi.waitFor(() => within(screen.getByRole('main')).getByRole(role), { timeout: 5000 }),
  text: (text: string) =>
    vi.waitFor(() => within(screen.getByRole('main')).getByText(text), { timeout: 5000 }),
}

/** 대화 화면의 내 질문 말풍선들 (phase 04 리뷰 뒤 변경: 질문은 제목이 아니라 말풍선) */
const userBubbles = () => Array.from(document.querySelectorAll('[data-message-role="user"]'))

describe('첫 화면에서 질문하기', () => {
  // phase 24: 서비스 이름 JADU. 사이드바(넓은 화면)와 머리(좁은 화면)의 로고 링크
  it('사이드바와 머리의 로고는 이름이 JADU인 처음 화면 링크이고, "team2" 글자는 없다', async () => {
    window.history.replaceState(null, '', '/conversations/c_seed_budget')
    await renderApp()
    await findHistory()

    const logos = screen.getAllByRole('link', { name: 'JADU' })
    expect(logos.length).toBeGreaterThan(0)
    for (const logo of logos) {
      expect(logo).toHaveAttribute('href', '/')
      // 링크마다 그림은 한 장이다 (둘이면 링크 이름이 "JADU JADU"가 된다)
      expect(within(logo).getAllByRole('img', { name: 'JADU' })).toHaveLength(1)
    }
    expect(screen.queryByText('team2')).not.toBeInTheDocument()
  })

  it('Enter로 보내면 새 대화 화면으로 가고, 사이드바 기록 맨 위에 선택 상태로 생긴다', async () => {
    const user = userEvent.setup()
    await renderApp()

    const input = await screen.findByLabelText('질문')
    await user.type(input, '  하자 보수 기간은?  {Enter}')

    expect(
      await screen.findByRole('heading', { level: 1, name: '하자 보수 기간은?' }),
    ).toBeInTheDocument()
    expect(window.location.pathname).toMatch(/^\/conversations\/.+/)
    expect(userBubbles()).toHaveLength(1)
    expect(userBubbles()[0]).toHaveTextContent('내 질문: 하자 보수 기간은?')

    expect(await screen.findByText(/목 API의 견본 답변입니다/)).toBeInTheDocument()
    expect(within(screen.getByRole('main')).queryByRole('status')).not.toBeInTheDocument()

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

    // 보이지 않는 h1은 대화 제목(앞 30자), 말풍선은 질문 전체
    expect(
      await screen.findByRole('heading', { level: 1, name: `${'가'.repeat(30)}…` }),
    ).toBeInTheDocument()
    expect(userBubbles()[0]).toHaveTextContent(long)
    expect(window.location.pathname).toMatch(/^\/conversations\/.+/)
    // 긴 질문 말풍선은 6줄로 자르고 펼칠 수 있다. 탭 제목은 30자로 줄인다 (phase 05 리뷰 → 04)
    const toggle = screen.getByRole('button', { name: '질문 전체 보기' })
    expect(toggle).toHaveAttribute('aria-expanded', 'false')
    // 펼치기 버튼은 그 질문의 말풍선 안에 있다 (리뷰 04 뒤 사용자 의견)
    expect(userBubbles()[0]!.contains(toggle)).toBe(true)
    await user.click(toggle)
    expect(screen.getByRole('button', { name: '질문 접기' })).toHaveAttribute(
      'aria-expanded',
      'true',
    )
    expect(document.title).toBe(`${'가'.repeat(30)}… · JADU`)

    // 계약 8번 title은 첫 질문 전체다(BE #38). 사이드바는 탭 제목처럼 앞 30자 + "…"로 줄인다 (phase 20)
    const link = await within(history()).findByRole('link', { name: `${'가'.repeat(30)}…` })
    expect(link).toHaveAttribute('title', `${'가'.repeat(30)}…`)
  })

  it('여러 줄 질문의 사이드바 제목은 줄바꿈 없이 한 줄이다 (phase 20)', async () => {
    const user = userEvent.setup()
    await renderApp()

    await user.click(await screen.findByLabelText('질문'))
    await user.paste('가로등 예산\n\n  마감일도')
    await user.keyboard('{Enter}')

    const link = await within(history()).findByRole('link', { name: '가로등 예산 마감일도' })
    // 접근성 이름은 공백을 접어서 계산하므로 보이는 글자와 툴팁을 그대로 본다
    expect(link.textContent).toBe('가로등 예산 마감일도')
    expect(link).toHaveAttribute('title', '가로등 예산 마감일도')
  })

  it('Enter를 연타해도 대화는 하나만 만들어진다 (리뷰 03)', async () => {
    const user = userEvent.setup()
    await renderApp()

    const input = await screen.findByLabelText('질문')
    await user.type(input, '입찰 참가 자격은?{Enter}{Enter}{Enter}')
    await screen.findByRole('heading', { level: 1, name: '입찰 참가 자격은?' })

    await screen.findByText(/목 API의 견본 답변입니다/)
    const saved = JSON.parse(localStorage.getItem('team2-mock-conversations') ?? '[]') as {
      messages: { content: string }[]
    }[]
    const asked = saved.flatMap((c) => c.messages).filter((m) => m.content === '입찰 참가 자격은?')
    expect(asked).toHaveLength(1)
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

describe('답 받기와 후속 질문 (phase 04)', () => {
  it('보내는 동안 진행 문구가 바뀌고, 끝나면 답이 보인다', async () => {
    localStorage.setItem('team2-mock-delay', '150')
    const user = userEvent.setup()
    await renderApp()

    await user.type(await screen.findByLabelText('질문'), '스마트 가로등 사업 예산 얼마야?{Enter}')

    const main = () => screen.getByRole('main')
    expect(await findInMain.role('status')).toHaveTextContent(/중입니다/)
    expect(await screen.findByText(BUDGET_ANSWER)).toBeInTheDocument()
    expect(within(main()).queryByRole('status')).not.toBeInTheDocument()
  })

  // phase 22: 진행 문구 뒤에 지난 초. 초는 status 밖이라 낭독기가 1초마다 읽지 않는다
  it('보내는 동안 진행 문구 뒤에 지난 초가 늘어난다', async () => {
    localStorage.setItem('team2-mock-delay', '400')
    const user = userEvent.setup()
    await renderApp()

    await user.type(await screen.findByLabelText('질문'), '스마트 가로등 사업 예산 얼마야?{Enter}')

    expect(await findInMain.text('· 1초')).toBeInTheDocument()
    expect(within(screen.getByRole('main')).getByRole('status')).not.toHaveTextContent('초')
    expect(await screen.findByText(BUDGET_ANSWER, undefined, { timeout: 5000 })).toBeInTheDocument()
    expect(within(screen.getByRole('main')).queryByText(/^· \d+초$/)).not.toBeInTheDocument()
  }, 10_000)

  it('후속 질문은 같은 대화에 말풍선으로 붙고, 질문은 제목 태그가 아니다', async () => {
    const user = userEvent.setup()
    await renderApp()

    await user.type(await screen.findByLabelText('질문'), '스마트 가로등 사업 예산 얼마야?{Enter}')
    await screen.findByText(BUDGET_ANSWER)
    const path = window.location.pathname

    await user.type(screen.getByLabelText('질문'), '그 사업 보안 요구사항 정리해줘{Enter}')

    expect(await screen.findByText(/보안 요구사항은 다음과 같습니다/)).toBeInTheDocument()
    expect(userBubbles().map((bubble) => bubble.textContent)).toEqual([
      '내 질문: 스마트 가로등 사업 예산 얼마야?',
      '내 질문: 그 사업 보안 요구사항 정리해줘',
    ])
    expect(window.location.pathname).toBe(path)
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1)
    expect(screen.queryAllByRole('heading', { level: 2 })).toHaveLength(0)
  })

  it('보내는 중에 다른 대화로 가면, 그 대화의 질문창은 앞 대화의 보내는 상태를 물려받지 않는다 (리뷰 04)', async () => {
    // 견본 대화(B)를 먼저 열어 캐시에 둔다. 다시 올 때 불러오기 없이 바로 그려진다.
    window.history.replaceState(null, '', '/conversations/c_seed_budget')
    const user = userEvent.setup()
    await renderApp()
    await screen.findByText(BUDGET_ANSWER)
    await user.click(screen.getAllByRole('link', { name: '새 질문' })[0]!)

    await user.type(await screen.findByLabelText('질문'), '하자 보수 기간은?{Enter}')
    await screen.findByText(/목 API의 견본 답변입니다/)

    localStorage.setItem('team2-mock-delay', '300')
    await user.type(screen.getByLabelText('질문'), '그 사업 보안 요구사항 정리해줘{Enter}')
    const main = () => screen.getByRole('main')
    await findInMain.role('status')

    await user.click(
      within(history()).getByRole('link', { name: '스마트 가로등 사업 예산 얼마야?' }),
    )
    await vi.waitFor(() => expect(window.location.pathname).toBe('/conversations/c_seed_budget'))

    await vi.waitFor(() =>
      expect(within(main()).queryByText('대화를 불러오는 중')).not.toBeInTheDocument(),
    )
    expect(within(main()).queryByRole('status')).not.toBeInTheDocument()
    expect(screen.getByLabelText('질문')).toHaveValue('')
    await user.type(screen.getByLabelText('질문'), '마감은?')
    expect(screen.getByRole('button', { name: '질문 보내기' })).toHaveAttribute(
      'aria-disabled',
      'false',
    )
  })

  it('clarification의 선택지가 보이고, 선택지를 그대로 보내면 답이 온다', async () => {
    const user = userEvent.setup()
    await renderApp()

    await user.type(await screen.findByLabelText('질문'), '가로등 사업 마감 언제야?{Enter}')
    expect(await screen.findByText('어느 공고를 말씀하시는 건가요?')).toBeInTheDocument()
    expect(screen.getByText('R923: 스마트 가로등 통합관제')).toBeInTheDocument()

    await user.type(screen.getByLabelText('질문'), 'R923: 스마트 가로등 통합관제{Enter}')
    expect(await screen.findByText(/제출 마감은 2027년 1월 5일/)).toBeInTheDocument()
  })
})

describe('시나리오', () => {
  it('agent-fail: 답을 만들지 못하면 BE 문구와 다시 묻기를 보이고, 다시 물으면 답이 온다', async () => {
    localStorage.setItem('team2-mock', 'agent-fail')
    const user = userEvent.setup()
    await renderApp()

    await user.type(await screen.findByLabelText('질문'), '스마트 가로등 사업 예산 얼마야?{Enter}')

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('답변을 만들지 못했습니다. 다시 시도해 주세요.')
    localStorage.removeItem('team2-mock')
    await user.click(within(alert).getByRole('button', { name: '다시 묻기' }))

    expect(await screen.findByText(BUDGET_ANSWER)).toBeInTheDocument()
    // 계약 v2: 같은 질문으로 다시 보내면 새로 저장하지 않는다. 말풍선은 하나다
    expect(userBubbles()).toHaveLength(1)
  })

  // 리뷰 07: 실패한 다시 묻기의 오류 문구가 다른 질문의 실패 상자에 남지 않는다
  it('다시 묻기 실패 문구는 그 질문에만 보이고, 다른 질문이 실패하면 남지 않는다', async () => {
    localStorage.setItem('team2-mock', 'agent-fail')
    const user = userEvent.setup()
    await renderApp()
    await user.type(await screen.findByLabelText('질문'), '스마트 가로등 사업 예산 얼마야?{Enter}')
    const alert = await screen.findByRole('alert')

    localStorage.setItem('team2-mock', 'busy')
    await user.click(within(alert).getByRole('button', { name: '다시 묻기' }))
    expect(await screen.findByText(/^질문을 보내지 못했습니다\./)).toBeInTheDocument()

    localStorage.setItem('team2-mock', 'agent-fail')
    await user.type(screen.getByLabelText('질문'), '그 사업 보안 요구사항 정리해줘{Enter}')
    await vi.waitFor(() => expect(userBubbles()).toHaveLength(2))
    const failed = await screen.findByRole('alert')
    expect(within(failed).getByRole('button', { name: '다시 묻기' })).toBeInTheDocument()
    expect(screen.queryByText(/^질문을 보내지 못했습니다\./)).not.toBeInTheDocument()
  })

  it('답 없이 끝난 질문은 새로고침 뒤 문구 없이 재시도 버튼만 보이고, 누르면 답이 온다', async () => {
    localStorage.setItem('team2-mock', 'agent-fail')
    const user = userEvent.setup()
    await renderApp()
    await user.type(await screen.findByLabelText('질문'), '스마트 가로등 사업 예산 얼마야?{Enter}')
    await screen.findByRole('alert')

    // 새로고침: 앱을 다시 띄운다. 주소와 목 저장소는 그대로다
    localStorage.removeItem('team2-mock')
    cleanup()
    await renderApp()

    const retry = await screen.findByRole('button', { name: '다시 묻기' })
    const main = () => screen.getByRole('main')
    expect(within(main()).queryByRole('alert')).not.toBeInTheDocument()
    expect(within(main()).queryByText(/답을 받지 못한/)).not.toBeInTheDocument()
    await user.click(retry)

    expect(await screen.findByText(BUDGET_ANSWER)).toBeInTheDocument()
    expect(userBubbles()).toHaveLength(1)
    expect(screen.queryByRole('button', { name: '다시 묻기' })).not.toBeInTheDocument()
  })

  it('answering: 스트림이 끊겨도 답변 중이면 표시하고 질문창을 막는다. 새로고침해도 이어지고, 답이 저장되면 보여 준다', async () => {
    localStorage.setItem('team2-mock', 'answering')
    // run(진행 문구 5개 + 1 × 300ms = 1.8초)이 메시지 조회(300ms)보다 길어야 답변 중을 본다
    localStorage.setItem('team2-mock-delay', '300')
    const user = userEvent.setup()
    await renderApp()

    await user.type(await screen.findByLabelText('질문'), '스마트 가로등 사업 예산 얼마야?{Enter}')
    expect(await findInMain.role('status')).toHaveTextContent('답변을 만드는 중입니다')

    // 새로고침: 앱을 다시 띄운다. 주소와 목 저장소는 그대로다
    cleanup()
    await renderApp()

    // 처음에는 "대화를 불러오는 중" status가 먼저 보인다
    await screen.findByRole('main')
    const main = () => screen.getByRole('main')
    expect(await findInMain.text('답변을 만드는 중입니다')).toHaveAttribute('role', 'status')
    // 질문을 써도 보낼 수 없다 (빈 입력이면 원래 막혀 있으므로 글자를 넣고 본다)
    await user.type(screen.getByLabelText('질문'), '유지보수 조건은?')
    expect(screen.getByRole('button', { name: '질문 보내기' })).toHaveAttribute(
      'aria-disabled',
      'true',
    )
    expect(screen.queryByRole('button', { name: '다시 묻기' })).not.toBeInTheDocument()

    expect(await screen.findByText(BUDGET_ANSWER, undefined, { timeout: 8000 })).toBeInTheDocument()
    expect(within(main()).queryByRole('status')).not.toBeInTheDocument()
    expect(within(main()).queryByRole('alert')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: '질문 보내기' })).not.toHaveAttribute(
      'aria-disabled',
      'true',
    )
    expect(userBubbles()).toHaveLength(1)
  }, 15000)

  // 리뷰 22: 새로고침 뒤 답변 중이면 보낸 시각을 모르므로 마지막 질문의 created_at부터 센다
  it('새로고침 뒤 답변 중이면 진행 문구 뒤 초를 마지막 질문 시각부터 센다', async () => {
    server.use(
      http.get('/api/conversations/c_busy/messages', () =>
        HttpResponse.json({
          messages: [
            {
              message_id: 'm_busy_1',
              role: 'user',
              type: null,
              content: '스마트 가로등 사업 예산 얼마야?',
              citations: [],
              options: [],
              created_at: new Date(Date.now() - 30_000).toISOString(),
            },
          ],
          has_more: false,
          is_answering: true,
        }),
      ),
    )
    window.history.replaceState(null, '', '/conversations/c_busy')
    await renderApp()

    expect(await findInMain.text('답변을 만드는 중입니다')).toHaveAttribute('role', 'status')
    expect(within(screen.getByRole('main')).getByText(/^· 3\d초$/)).toBeInTheDocument()
  })

  it('답변 중 다시 받기가 실패해도 보던 대화를 그대로 두고, 다음 다시 받기에서 답을 보여 준다 (리뷰 06)', async () => {
    localStorage.setItem('team2-mock', 'answering')
    localStorage.setItem('team2-mock-delay', '300')
    const user = userEvent.setup()
    await renderApp()
    await user.type(await screen.findByLabelText('질문'), '스마트 가로등 사업 예산 얼마야?{Enter}')
    await findInMain.text('답변을 만드는 중입니다')

    // 다시 받기가 500으로 실패하게 한다
    let failed = 0
    const onResponse = ({ response }: { response: Response }) => {
      if (response.status === 500) failed += 1
    }
    server.events.on('response:mocked', onResponse)
    localStorage.setItem('team2-mock', 'error')
    // 첫 실패 → 재시도 실패(쿼리가 에러가 됨) → 다음 다시 받기까지 기다린다
    await vi.waitFor(() => expect(failed).toBeGreaterThanOrEqual(3), { timeout: 9000 })

    expect(screen.queryByText('대화를 불러오지 못했습니다')).toBeNull()
    expect(userBubbles()).toHaveLength(1)

    localStorage.removeItem('team2-mock')
    expect(await screen.findByText(BUDGET_ANSWER, undefined, { timeout: 8000 })).toBeInTheDocument()
    server.events.removeListener('response:mocked', onResponse)
  }, 25000)

  it('busy: 앞 질문에 답하는 중이면(409) BE 문구를 보이고 질문을 남긴다', async () => {
    localStorage.setItem('team2-mock', 'busy')
    const user = userEvent.setup()
    await renderApp()

    const input = await screen.findByLabelText('질문')
    await user.type(input, '평가 기준은?{Enter}')

    expect(await screen.findByRole('alert')).toHaveTextContent(
      '질문을 보내지 못했습니다. 앞 질문에 답변하는 중입니다.',
    )
    expect(input).toHaveValue('평가 기준은?')
    expect(window.location.pathname).toBe('/')
  })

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

  it('4,000자를 넘기면 BE가 보낸 이유를 보이고 질문을 남긴다 (계약 v2 Case 19)', async () => {
    const user = userEvent.setup()
    await renderApp()

    const long = '가'.repeat(4001)
    const input = await screen.findByLabelText('질문')
    await user.click(input)
    await user.paste(long)
    await user.keyboard('{Enter}')

    expect(await screen.findByRole('alert')).toHaveTextContent(
      '질문을 보내지 못했습니다. 질문은 4,000자까지 보낼 수 있습니다.',
    )
    expect(input).toHaveValue(long)
    expect(window.location.pathname).toBe('/')
  })

  it('empty: 기록이 비었다고 알린다', async () => {
    localStorage.setItem('team2-mock', 'empty')
    await renderApp()

    expect(await within(await findHistory()).findByText('아직 질문이 없습니다')).toBeInTheDocument()
  })

  it('error: 기록을 불러오지 못하면 다시 시도할 수 있다', async () => {
    localStorage.setItem('team2-mock', 'error')
    await renderApp()

    expect(
      await within(await findHistory()).findByText('대화 기록을 불러오지 못했습니다'),
    ).toBeInTheDocument()
    expect(within(history()).getByRole('button', { name: '다시 시도' })).toBeInTheDocument()
  })

  it('없는 대화는 찾을 수 없다고 알리고 새 질문으로 갈 수 있다', async () => {
    window.history.replaceState(null, '', '/conversations/nope')
    await renderApp()

    expect(await screen.findByText('대화를 찾을 수 없습니다')).toBeInTheDocument()
    expect(within(screen.getByRole('main')).getByRole('link', { name: '새 질문' })).toHaveAttribute(
      'href',
      '/',
    )
  })
})

describe('다른 탭의 답변 중에 질문하기 (phase 14)', () => {
  it('409 문구를 보이고 대화를 다시 받아 다른 탭의 질문과 답변 중을 보인다. 답이 오면 질문창이 풀리고 질문과 문구는 남는다', async () => {
    const user = userEvent.setup()
    await renderApp()
    await user.type(await screen.findByLabelText('질문'), '스마트 가로등 사업 예산 얼마야?{Enter}')
    await screen.findByText(BUDGET_ANSWER)
    const conversationId = decodeURIComponent(window.location.pathname.split('/').at(-1)!)

    // 다른 탭: 같은 대화에 질문을 보냈고 BE가 답하는 중이다. 이 탭은 아직 모른다.
    appendMessage(conversationId, {
      role: 'user',
      type: null,
      content: '그 사업 계약 기간은?',
      citations: [],
      options: [],
    })
    startPendingRun(conversationId, '그 사업 계약 기간은?', 1500)

    const input = screen.getByLabelText('질문')
    await user.type(input, '끼어드는 질문{Enter}')

    expect(await screen.findByRole('alert')).toHaveTextContent(
      '질문을 보내지 못했습니다. 앞 질문에 답변하는 중입니다.',
    )
    await findInMain.text('답변을 만드는 중입니다')
    await vi.waitFor(() => expect(userBubbles()).toHaveLength(2))
    expect(userBubbles()[1]).toHaveTextContent('그 사업 계약 기간은?')
    expect(screen.getByRole('button', { name: '질문 보내기' })).toHaveAttribute(
      'aria-disabled',
      'true',
    )
    expect(input).toHaveValue('끼어드는 질문')

    // 답이 저장되면 다음 다시 받기(2초)에서 보인다
    await vi.waitFor(
      () => expect(within(screen.getByRole('main')).queryByRole('status')).toBeNull(),
      { timeout: 8000 },
    )
    // 다른 탭 질문의 답 (목의 견본 답변)
    expect(screen.getByText(/^목 API의 견본 답변입니다\./)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '질문 보내기' })).not.toHaveAttribute(
      'aria-disabled',
      'true',
    )
    expect(input).toHaveValue('끼어드는 질문')
    expect(screen.getByRole('alert')).toHaveTextContent('앞 질문에 답변하는 중입니다.')
  }, 15000)
})

describe('답 렌더링 (phase 07)', () => {
  /** 새 대화에서 묻고 답이 올 때까지 기다린다. 답 아래 출처 목록(없으면 null)을 돌려준다 */
  async function askAndWait(question: string, answer: RegExp) {
    const user = userEvent.setup()
    await renderApp()
    await user.type(await screen.findByLabelText('질문'), `${question}{Enter}`)
    await screen.findByText(answer)
    return { user, sources: () => screen.queryByRole('region', { name: '출처' }) }
  }

  /** 출처 링크가 여는 출처 (phase 08: 대화 주소의 ?source={message_id}:{n}) */
  const sourceOf = (link: HTMLElement) =>
    new URL(link.getAttribute('href') ?? '', window.location.origin).searchParams.get('source')

  it('본문의 [n]은 출처를 여는 번호 알약이고, 답 아래에 출처 목록이 있다 (Case 3)', async () => {
    const { sources } = await askAndWait('스마트 가로등 사업 예산 얼마야?', BUDGET_ANSWER)

    const pill = screen.getByRole('link', { name: '출처 1: 스마트 가로등 통합관제 12쪽' })
    expect(sourceOf(pill)).toMatch(/:1$/)

    const rows = within(sources()!).getAllByRole('link')
    expect(rows).toHaveLength(1)
    // 배지는 번호·제목·쪽만. quote는 패널에서 본다 (phase 22)
    expect(rows[0]).toHaveAccessibleName('출처 1: 스마트 가로등 통합관제 · 12쪽')
    expect(sources()).not.toHaveTextContent('사업예산')
    expect(rows[0]).toHaveAttribute('href', pill.getAttribute('href'))
  })

  it('목록 답은 list로 그리고, 출처는 quote 없는 배지다 (Case 2, phase 22)', async () => {
    const { sources } = await askAndWait('그 사업 보안 요구사항 정리해줘', /보안 요구사항은/)

    const main = () => screen.getByRole('main')
    expect(within(main()).getAllByRole('listitem').length).toBeGreaterThanOrEqual(2)
    const rows = within(sources()!).getAllByRole('link')
    expect(rows).toHaveLength(2)
    expect(rows[0]).toHaveTextContent('스마트 가로등 통합관제 · 31쪽')
    expect(sources()).not.toHaveTextContent('개인정보는 안전한 알고리즘으로')
    expect(sourceOf(rows[1]!)).toMatch(/:2$/)
  })

  it('표 답은 table로 그린다 (Case 4)', async () => {
    await askAndWait('두 사업 예산 비교해줘', /유지보수 사업의 예산이/)

    const table = screen.getByRole('table')
    expect(within(table).getByRole('columnheader', { name: '공고' })).toBeInTheDocument()
    expect(within(table).getByRole('cell', { name: '스마트 가로등 유지보수' })).toBeInTheDocument()
    expect(
      within(table).getByRole('link', { name: '출처 2: 스마트 가로등 유지보수 8쪽' }),
    ).toBeInTheDocument()
  })

  // phase 18: BE PR #23 본문의 실제 답변. 질문 글자가 같으면 목이 그 답을 준다(계약 Case 5와 같은 질문).
  // page null 출처(공고 자체)는 "공고 요약 보기"의 R952 테스트로 옮겼다.
  it('실제 답변의 표 칸마다 출처 알약이 있고, 출처 배지에는 quote가 없다 (BE #23 TC-AGT-04, phase 22)', async () => {
    const { sources } = await askAndWait(
      '1월 10일까지 마감하는 가로등 공고 보여줘',
      /마감하는 가로등 공고는 2건입니다/,
    )

    const table = screen.getByRole('table')
    expect(
      within(table)
        .getAllByRole('columnheader')
        .map((header) => header.textContent),
    ).toEqual(['사업명', '발주기관', '제출 마감', '사업예산'])
    expect(
      within(table)
        .getAllByRole('link')
        .map((pill) => pill.getAttribute('aria-label')),
    ).toEqual([
      '출처 1: 스마트 가로등 통합관제 3쪽',
      '출처 2: 스마트 가로등 통합관제 12쪽',
      '출처 3: 스마트 가로등 유지보수 4쪽',
      '출처 4: 스마트 가로등 유지보수 8쪽',
    ])
    const rows = within(sources()!).getAllByRole('link')
    expect(rows).toHaveLength(4)
    expect(rows[0]).toHaveTextContent('스마트 가로등 통합관제 · 3쪽')
    expect(sources()!).not.toHaveTextContent('제출마감: 2027년 1월 5일 17시')
  })

  it('citation 없는 실제 답변은 출처 알약도 출처 목록도 없다 (BE #23 TC-AGT-11, 계약 Case 3-1)', async () => {
    const { sources } = await askAndWait(
      '공공도서관 통합예약시스템 마감 언제야?',
      /나라장터 기준이며 공고 문서에서는 위치를 찾지 못했습니다/,
    )

    expect(sources()).toBeNull()
    expect(screen.queryByRole('link', { name: /^출처 \d/ })).not.toBeInTheDocument()
  })

  it('마지막 clarification의 선택지를 누르면 그 값으로 답을 받고, 선택지와 안내 문구가 돌아간다 (Case 9)', async () => {
    const { user } = await askAndWait('가로등 사업 마감 언제야?', /어느 공고를 말씀하시는 건가요/)

    const input = screen.getByLabelText('질문')
    expect(input).toHaveAttribute('placeholder', '답을 입력하거나 위에서 고르세요')
    const options = within(screen.getByRole('list', { name: '선택지' })).getAllByRole('button')
    expect(options.map((option) => option.textContent)).toEqual([
      'R923: 스마트 가로등 통합관제',
      'R931: 스마트 가로등 유지보수',
    ])

    await user.click(options[0]!)

    expect(await screen.findByText(/제출 마감은 2027년 1월 5일/)).toBeInTheDocument()
    expect(userBubbles().at(-1)).toHaveTextContent('내 질문: R923: 스마트 가로등 통합관제')
    // 지난 clarification의 선택지는 숨긴다
    expect(screen.queryByRole('list', { name: '선택지' })).not.toBeInTheDocument()
    expect(input).toHaveAttribute('placeholder', '이어서 질문하세요')
  })

  it('선택지 없는 clarification이면 안내 문구가 "답을 입력하세요"다 (Case 10)', async () => {
    await askAndWait('그 공고 요약해줘', /어느 공고를 요약할까요/)

    expect(screen.getByLabelText('질문')).toHaveAttribute('placeholder', '답을 입력하세요')
    expect(screen.queryByRole('list', { name: '선택지' })).not.toBeInTheDocument()
  })

  it('abstain은 흐린 글자이고 출처 목록이 없다 (Case 11)', async () => {
    const { sources } = await askAndWait(
      '그 사업 작년 낙찰자 누구야?',
      /공고 문서에서 관련 내용을 찾지 못했습니다/,
    )

    const text = screen.getByText(/공고 문서에서 관련 내용을 찾지 못했습니다/)
    expect(text.closest('.text-muted-foreground')).not.toBeNull()
    expect(sources()).toBeNull()
  })

  // 리뷰 07: 지난 clarification에서 실패한 선택지의 오류 문구가 새 clarification 아래에 다시 보이지 않는다
  it('선택지 보내기 실패 문구는 그 clarification에만 보인다', async () => {
    const { user } = await askAndWait('가로등 사업 마감 언제야?', /어느 공고를 말씀하시는 건가요/)

    localStorage.setItem('team2-mock', 'busy')
    await user.click(screen.getByRole('button', { name: 'R923: 스마트 가로등 통합관제' }))
    expect(await screen.findByText(/^답을 보내지 못했습니다\./)).toBeInTheDocument()

    localStorage.removeItem('team2-mock')
    await user.type(screen.getByLabelText('질문'), 'R931: 스마트 가로등 유지보수{Enter}')
    await screen.findByText(/제출 마감은 2027년 1월 5일/)
    await user.type(screen.getByLabelText('질문'), '그 사업 마감 다시 알려줘{Enter}')
    await vi.waitFor(() =>
      expect(screen.getAllByText('어느 공고를 말씀하시는 건가요?')).toHaveLength(2),
    )

    expect(screen.getByRole('list', { name: '선택지' })).toBeInTheDocument()
    expect(screen.queryByText(/^답을 보내지 못했습니다\./)).not.toBeInTheDocument()
  })
})

describe('출처 원문 패널 (phase 08)', () => {
  /** 화면 폭. 넓으면(xl, 80rem 이상) 패널이 채팅 옆이고 좁으면 채팅을 덮는 대화상자다 */
  function screenWidth(wide: boolean) {
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: wide && query === '(min-width: 80rem)',
      media: query,
      addEventListener: () => {},
      removeEventListener: () => {},
    }))
  }

  beforeEach(() => {
    // jsdom에는 URL.createObjectURL이 없다. 받은 PDF마다 번호가 오르는 가짜 blob: 주소를 준다.
    let count = 0
    vi.stubGlobal(
      'URL',
      class extends URL {
        static override createObjectURL = () => `blob:test/${++count}`
        static override revokeObjectURL = () => {}
      },
    )
  })

  async function askAndWait(question: string, answer: RegExp) {
    const user = userEvent.setup()
    await renderApp()
    await user.type(await screen.findByLabelText('질문'), `${question}{Enter}`)
    await screen.findByText(answer)
    return user
  }

  const panel = () => screen.queryByRole('complementary', { name: '출처 원문' })
  const source = () => new URLSearchParams(window.location.search).get('source')
  const sources = () => screen.getByRole('region', { name: '출처' })
  /** 패널의 보기 줄: 요약과 이 답의 근거 번호 (phase 09 번호 줄, phase 15) */
  const views = (root: HTMLElement) => within(root).getByRole('navigation', { name: '패널 보기' })
  /** 패널의 PDF 쪽 그림 이름: "{사업명} 원문 12쪽" (phase 26, 전에는 iframe 제목) */
  const PDF_PAGE = /원문 \d+쪽$/
  /** 패널 안에서 지금 보이는 것인지. 숨은 것은 `inert` 안에 있다 (phase 15) */
  const shown = (element: Element) => element.closest('[inert]') === null
  /** 출처 미리보기 카드 (phase 23). 화면 읽기 프로그램에 따로 이름이 없는 덧붙임이라 슬롯으로 찾는다 */
  const card = () => document.querySelector<HTMLElement>('[data-slot="hover-card-content"]')
  const findCard = () =>
    vi.waitFor(
      () => {
        const found = card()
        expect(found).not.toBeNull()
        return found!
      },
      { timeout: 3000 },
    )

  it('넓은 화면: 알약을 누르면 채팅 옆 패널이 바로 quote와 그 쪽 PDF로 열리고, 누른 출처가 표시된다. "공고 요약"은 없다 (Case 3, phase 23)', async () => {
    screenWidth(true)
    const user = await askAndWait('스마트 가로등 사업 예산 얼마야?', BUDGET_ANSWER)
    const pill = screen.getByRole('link', { name: '출처 1: 스마트 가로등 통합관제 12쪽' })

    await user.click(pill)

    const aside = await screen.findByRole('complementary', { name: '출처 원문' })
    expect(within(aside).getByRole('heading', { level: 2 })).toHaveTextContent(
      '스마트 가로등 통합관제',
    )
    expect(new URLSearchParams(window.location.search).get('view')).toBeNull()
    expect(within(aside).getByText('“사업예산: 350,000,000원 (VAT 포함)”')).toBeInTheDocument()
    const frame = await within(aside).findByRole('img', {
      name: '스마트 가로등 통합관제 원문 12쪽',
    })
    expect(shown(frame)).toBe(true)
    expect(within(aside).queryByRole('link', { name: '공고 요약' })).not.toBeInTheDocument()
    expect(within(aside).queryByRole('region', { name: '공고 요약' })).not.toBeInTheDocument()
    const newTab = within(aside).getByRole('link', { name: '새 탭에서 원문 열기' })
    expect(newTab).toHaveAttribute(
      'href',
      `${window.location.origin}/api/documents/R923/raw#page=12`,
    )
    expect(newTab).toHaveAttribute('target', '_blank')

    expect(source()).toMatch(/:1$/)
    expect(pill).toHaveAttribute('aria-current', 'true')
    expect(within(sources()).getByRole('link')).toHaveAttribute('aria-current', 'true')
    // 채팅은 그대로 쓸 수 있다 (대화상자가 아니다)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.getByLabelText('질문')).toBeEnabled()
  })

  it('열린 채 다른 출처를 누르면 패널 내용만 바뀌고, 근거로 바꾸면 quote가 보인다. 뒤로 가기는 패널을 닫는다 (Case 2)', async () => {
    screenWidth(true)
    const user = await askAndWait('그 사업 보안 요구사항 정리해줘', /보안 요구사항은/)
    const [first, second] = within(sources()).getAllByRole('link')

    await user.click(first!)
    expect(await within(panel()!).findByRole('img', { name: PDF_PAGE })).toHaveAccessibleName(
      /원문 31쪽$/,
    )
    await user.click(second!)

    await vi.waitFor(() =>
      expect(within(panel()!).getByRole('img', { name: PDF_PAGE })).toHaveAccessibleName(
        /원문 32쪽$/,
      ),
    )
    // 출처 배지도 바로 근거로 연다 (phase 23)
    expect(new URLSearchParams(window.location.search).get('view')).toBeNull()
    expect(first).not.toHaveAttribute('aria-current')
    expect(second).toHaveAttribute('aria-current', 'true')

    await user.click(
      within(views(panel()!)).getByRole('link', { name: '출처 2: 스마트 가로등 통합관제 32쪽' }),
    )
    await vi.waitFor(() =>
      expect(shown(within(panel()!).getByRole('img', { name: PDF_PAGE }))).toBe(true),
    )
    expect(shown(within(panel()!).getByText('“관리자 계정은 2단계 인증을 적용하여야 한다.”'))).toBe(
      true,
    )

    // 바꾸기는 기록을 쌓지 않아서, 뒤로 가기 한 번이면 패널이 닫히고 대화에 남는다
    window.history.back()
    await vi.waitFor(() => expect(panel()).not.toBeInTheDocument())
    expect(window.location.pathname).toMatch(/^\/conversations\//)
    expect(source()).toBeNull()
  })

  it('닫기 버튼을 누르면 패널이 닫히고 주소에서 출처가 빠진다', async () => {
    screenWidth(true)
    const user = await askAndWait('스마트 가로등 사업 예산 얼마야?', BUDGET_ANSWER)
    await user.click(screen.getByRole('link', { name: '출처 1: 스마트 가로등 통합관제 12쪽' }))

    await user.click(await screen.findByRole('button', { name: '원문 닫기' }))

    // 출처 링크로 열었으면 닫기는 뒤로 가기(navigate(-1))라 popstate 뒤에 닫힌다
    await vi.waitFor(() => expect(panel()).not.toBeInTheDocument())
    expect(source()).toBeNull()
    // 닫기 버튼이 사라져도 포커스가 body로 빠지지 않고 열었던 출처 알약으로 돌아온다
    expect(screen.getByRole('link', { name: '출처 1: 스마트 가로등 통합관제 12쪽' })).toHaveFocus()
    expect(window.location.pathname).toMatch(/^\/conversations\//)
  })

  /** 계약 7번이 실패하게 한다 */
  const rawFails = (status: number, code: string, message: string) =>
    server.use(
      http.get('/api/documents/:docId/raw', () => HttpResponse.json({ code, message }, { status })),
    )

  it('PDF가 없으면(404) 패널에 "원문을 찾을 수 없습니다"가 보이고 다시 시도는 없다', async () => {
    screenWidth(true)
    rawFails(404, 'NOT_FOUND', '문서를 찾을 수 없습니다.')
    const user = await askAndWait('스마트 가로등 사업 예산 얼마야?', BUDGET_ANSWER)
    await user.click(screen.getByRole('link', { name: '출처 1: 스마트 가로등 통합관제 12쪽' }))

    const alert = await within(panel()!).findByRole('alert')
    expect(alert).toHaveTextContent('원문을 찾을 수 없습니다')
    expect(within(alert).queryByRole('button', { name: '다시 시도' })).not.toBeInTheDocument()
    expect(within(panel()!).queryByRole('img', { name: PDF_PAGE })).not.toBeInTheDocument()
  })

  it('PDF를 받지 못하면(500) 패널에 오류와 다시 시도가 보이고, 다시 시도하면 열린다', async () => {
    screenWidth(true)
    rawFails(500, 'INTERNAL_ERROR', '서버에 문제가 생겼습니다.')
    const user = await askAndWait('스마트 가로등 사업 예산 얼마야?', BUDGET_ANSWER)
    await user.click(screen.getByRole('link', { name: '출처 1: 스마트 가로등 통합관제 12쪽' }))

    // 바로 근거로 열리므로 PDF 자리에 오류가 보인다 (phase 23)
    const alert = await within(panel()!).findByRole('alert')
    expect(alert).toHaveTextContent('원문을 불러오지 못했습니다')
    expect(shown(alert)).toBe(true)
    expect(within(panel()!).queryByRole('img', { name: PDF_PAGE })).not.toBeInTheDocument()

    server.resetHandlers()
    await user.click(within(alert).getByRole('button', { name: '다시 시도' }))
    expect(await within(panel()!).findByRole('img', { name: PDF_PAGE })).toHaveAccessibleName(
      /원문 12쪽$/,
    )
  })

  it('좁은 화면: 패널이 채팅을 덮는 대화상자로 열리고, Esc로 닫으면 채팅으로 돌아온다', async () => {
    screenWidth(false)
    const user = await askAndWait('스마트 가로등 사업 예산 얼마야?', BUDGET_ANSWER)
    await user.click(screen.getByRole('link', { name: '출처 1: 스마트 가로등 통합관제 12쪽' }))

    const dialog = await screen.findByRole('dialog', { name: '스마트 가로등 통합관제' })
    const frame = await within(dialog).findByRole('img', { name: PDF_PAGE })
    expect(frame).toHaveAccessibleName(/원문 12쪽$/)
    expect(shown(frame)).toBe(true)
    expect(within(dialog).queryByRole('link', { name: '공고 요약' })).not.toBeInTheDocument()
    expect(panel()).not.toBeInTheDocument()

    await user.keyboard('{Escape}')

    await vi.waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(source()).toBeNull()
    // 대화상자는 닫힌 뒤 타이머로 포커스를 돌려준다(Radix FocusScope)
    await vi.waitFor(() =>
      expect(
        screen.getByRole('link', { name: '출처 1: 스마트 가로등 통합관제 12쪽' }),
      ).toHaveFocus(),
    )
    expect(screen.getByText(BUDGET_ANSWER)).toBeInTheDocument()
  })

  // 리뷰 08: 뒤로 가기는 닫기 버튼을 거치지 않아도 포커스를 열었던 출처 링크로 돌려보낸다
  it('좁은 화면: 뒤로 가기로 닫아도 포커스가 출처 링크로 돌아온다', async () => {
    screenWidth(false)
    const user = await askAndWait('스마트 가로등 사업 예산 얼마야?', BUDGET_ANSWER)
    const pill = screen.getByRole('link', { name: '출처 1: 스마트 가로등 통합관제 12쪽' })
    await user.click(pill)
    await screen.findByRole('dialog')

    window.history.back()

    await vi.waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    await vi.waitFor(() => expect(pill).toHaveFocus())
  })

  // 리뷰 08: 넓은 화면 패널도 Esc로 닫는다 (패널 안에 포커스가 있을 때)
  it('넓은 화면: 패널 안에서 Esc를 누르면 닫히고 포커스가 출처 링크로 돌아온다', async () => {
    screenWidth(true)
    const user = await askAndWait('스마트 가로등 사업 예산 얼마야?', BUDGET_ANSWER)
    const pill = screen.getByRole('link', { name: '출처 1: 스마트 가로등 통합관제 12쪽' })
    await user.click(pill)
    act(() => within(panel()!).getByRole('link', { name: '새 탭에서 원문 열기' }).focus())

    await user.keyboard('{Escape}')

    // 닫기는 navigate(-1)이라 popstate 뒤에 반영된다 (리뷰 10 발견 3, 리뷰 09 발견 2와 같음)
    await vi.waitFor(() => expect(panel()).not.toBeInTheDocument())
    expect(pill).toHaveFocus()
  })

  // 리뷰 08 발견 9: phase 04 목은 'message-id'·'doc-id'(계약 v1)로 저장했다. 그 데이터가 남은 브라우저에서
  // 메시지 id가 비어 출처를 찾지 못했다. 목은 예전 형식을 버리고 견본으로 다시 시작한다.
  it('목 저장소에 예전(계약 v1) 형식이 남아 있으면 견본으로 다시 시작해 패널이 열린다', async () => {
    screenWidth(true)
    const v1 = (id: string, role: string, content: string, citations: unknown[] = []) => ({
      'message-id': id,
      role,
      type: role === 'user' ? null : 'answer',
      content,
      citations,
      options: [],
      'created-at': '2026-12-15T10:00:00+09:00',
    })
    localStorage.setItem(
      'team2-mock-conversations',
      JSON.stringify([
        {
          id: 'c_seed_budget',
          createdAt: '2026-12-15T10:00:00+09:00',
          messages: [
            v1('m_seed_1', 'user', '스마트 가로등 사업 예산 얼마야?'),
            v1('m_seed_2', 'assistant', '예산은 3억 5천만 원입니다. [1]', [
              {
                number: 1,
                'doc-id': 'R923',
                title: '스마트 가로등 통합관제',
                page: 12,
                quote: null,
              },
            ]),
          ],
        },
      ]),
    )
    window.history.replaceState(null, '', '/conversations/c_seed_budget?source=m_seed_2%3A1')
    await renderApp()

    const aside = await screen.findByRole('complementary', { name: '출처 원문' })
    expect(await within(aside).findByRole('img', { name: PDF_PAGE })).toHaveAccessibleName(
      /원문 12쪽$/,
    )
  })

  it('주소에 출처가 있으면 처음부터 열리고, 이 대화에 없는 출처면 열지 않는다', async () => {
    screenWidth(true)
    window.history.replaceState(null, '', '/conversations/c_seed_budget?source=m_seed_2%3A1')
    await renderApp()
    expect(
      await within(await screen.findByRole('complementary', { name: '출처 원문' })).findByRole(
        'img',
        { name: PDF_PAGE },
      ),
    ).toHaveAccessibleName(/원문 12쪽$/)

    cleanup()
    window.history.replaceState(null, '', '/conversations/c_seed_budget?source=m_seed_2%3A9')
    await renderApp()
    await screen.findByText(BUDGET_ANSWER)
    expect(panel()).not.toBeInTheDocument()
  })

  it('대화 중간에서 출처를 열고 바꾸고 닫아도 채팅을 맨 위로 보내지 않는다 (phase 10, phase 08 버그)', async () => {
    screenWidth(true)
    const user = await askAndWait('그 사업 보안 요구사항 정리해줘', /보안 요구사항은/)
    // 채팅을 내려 읽던 중이다
    Object.defineProperty(window, 'scrollY', { value: 800, configurable: true })
    const scrollTo = vi.mocked(window.scrollTo)
    scrollTo.mockClear()

    await user.click(screen.getByRole('link', { name: '출처 1: 스마트 가로등 통합관제 31쪽' }))
    const aside = await screen.findByRole('complementary', { name: '출처 원문' })
    await user.click(
      within(views(aside)).getByRole('link', { name: '출처 2: 스마트 가로등 통합관제 32쪽' }),
    )
    await vi.waitFor(() => expect(source()).toMatch(/:2$/))
    await user.click(within(aside).getByRole('button', { name: '원문 닫기' }))
    await vi.waitFor(() => expect(panel()).not.toBeInTheDocument())

    expect(scrollTo).not.toHaveBeenCalledWith(0, 0)
  })

  describe('고객사 출처 (phase 21, BE #48 계약 Case 7-1)', () => {
    const CLIENT_QUOTE =
      '실적: 그룹웨어 구축, 분류: 그룹웨어, 계약 금액(원): 420,000,000, 지분율(%): 100, 완료일: 2023-06-30, 하도급: 아니오'
    const CLIENT_LABEL = '출처 1: 가람웨어 고객사 실적'
    const NOTICE_LABEL = '출처 2: 스마트 가로등 통합관제 12쪽'

    /** 고객사 출처 하나와 공고 출처 하나가 섞인 답. 목 저장소가 아니라 9번 응답으로 바로 준다 */
    function serveClientAnswer() {
      server.use(
        http.get('/api/conversations/c_client/messages', () =>
          HttpResponse.json({
            messages: [
              {
                message_id: 'm_client_1',
                role: 'user',
                type: null,
                content: '가람웨어 그룹웨어 실적 있어?',
                citations: [],
                options: [],
                created_at: '2026-12-28T10:00:00+09:00',
              },
              {
                message_id: 'm_client_2',
                role: 'assistant',
                type: 'answer',
                content:
                  '가람웨어의 그룹웨어 구축 실적은 4억 2천만 원 1건입니다. [1]\n\n비슷한 공고의 예산은 3억 5천만 원입니다. [2]',
                citations: [
                  {
                    number: 1,
                    doc_id: null,
                    title: '가람웨어',
                    page: null,
                    quote: CLIENT_QUOTE,
                    client_id: 'C001',
                    field: 'projects',
                  },
                  {
                    number: 2,
                    doc_id: 'R923',
                    title: '스마트 가로등 통합관제',
                    page: 12,
                    quote: '사업예산: 350,000,000원 (VAT 포함)',
                    client_id: null,
                    field: null,
                  },
                ],
                options: [],
                created_at: '2026-12-28T10:00:05+09:00',
              },
            ],
            has_more: false,
            is_answering: false,
          }),
        ),
      )
    }

    /** 앱이 보낸 요청의 경로. 고객사 출처로는 7번(/documents/…)을 부르지 않아야 한다 */
    function trackRequests() {
      const paths: string[] = []
      server.events.on('request:start', ({ request }) => {
        paths.push(new URL(request.url).pathname)
      })
      return paths
    }
    afterEach(() => server.events.removeAllListeners())

    async function openConversation() {
      serveClientAnswer()
      window.history.replaceState(null, '', '/conversations/c_client')
      await renderApp()
      await screen.findByText(/^가람웨어의 그룹웨어 구축 실적은/)
      return userEvent.setup()
    }

    it('출처 목록 줄과 본문 알약이 고객사 이름과 근거 종류를 말한다', async () => {
      await openConversation()

      const rows = within(sources()).getAllByRole('link')
      expect(rows[0]).toHaveTextContent('가람웨어 · 고객사 실적')
      // 배지에는 quote가 없다. 패널에서 본다 (phase 22)
      expect(rows[0]).not.toHaveTextContent(CLIENT_QUOTE)
      expect(rows[1]).toHaveTextContent('스마트 가로등 통합관제 · 12쪽')
      expect(
        within(screen.getByRole('main')).getByRole('link', { name: CLIENT_LABEL }),
      ).toBeInTheDocument()
    })

    it('넓은 화면: 고객사 출처를 열면 근거 종류와 quote 전체가 보이고, PDF·공고 요약·새 탭이 없다. 공고 번호로 바꾸면 PDF가 돌아온다', async () => {
      screenWidth(true)
      const paths = trackRequests()
      const user = await openConversation()

      await user.click(within(sources()).getAllByRole('link')[0]!)

      const aside = await screen.findByRole('complementary', { name: '출처 원문' })
      expect(within(aside).getByRole('heading', { level: 2 })).toHaveTextContent('가람웨어')
      expect(within(aside).getByText('고객사 실적')).toBeInTheDocument()
      expect(within(aside).getByText(CLIENT_QUOTE)).toBeInTheDocument()
      expect(within(aside).getByText(/원문 PDF가 없습니다/)).toBeInTheDocument()
      expect(
        within(aside).queryByRole('link', { name: '새 탭에서 원문 열기' }),
      ).not.toBeInTheDocument()
      expect(within(aside).queryByRole('img', { name: PDF_PAGE })).not.toBeInTheDocument()
      expect(within(aside).queryByRole('region', { name: '공고 요약' })).not.toBeInTheDocument()

      // 보기 줄: 번호만이고 지금 번호가 채워진다
      expect(
        within(views(aside))
          .getAllByRole('link')
          .map((link) => link.getAttribute('aria-label')),
      ).toEqual([CLIENT_LABEL, NOTICE_LABEL])
      expect(within(views(aside)).getByRole('link', { name: CLIENT_LABEL })).toHaveAttribute(
        'aria-current',
        'true',
      )
      expect(paths.filter((path) => path.startsWith('/api/documents/'))).toEqual([])

      await user.click(within(views(aside)).getByRole('link', { name: NOTICE_LABEL }))
      expect(within(aside).getByRole('heading', { level: 2 })).toHaveTextContent(
        '스마트 가로등 통합관제',
      )
      const frame = await within(aside).findByRole('img', {
        name: /^스마트 가로등 통합관제 원문 \d+쪽$/,
      })
      expect(shown(frame)).toBe(true)
      expect(
        within(views(aside)).queryByRole('link', { name: '공고 요약' }),
      ).not.toBeInTheDocument()
    })

    // 리뷰 21: 공고 출처에서 보기 줄로 고객사 번호로 바꾸면 PDF를 더 받지 않는다
    it('공고 출처를 연 채 보기 줄로 고객사 번호로 바꾸면 고객사 근거로 바뀐다', async () => {
      screenWidth(true)
      const paths = trackRequests()
      const user = await openConversation()

      await user.click(within(sources()).getAllByRole('link')[1]!)
      const aside = await screen.findByRole('complementary', { name: '출처 원문' })
      await within(aside).findByRole('img', { name: /^스마트 가로등 통합관제 원문 \d+쪽$/ })
      const before = paths.filter((path) => path.startsWith('/api/documents/')).length

      await user.click(within(views(aside)).getByRole('link', { name: CLIENT_LABEL }))

      expect(within(aside).getByRole('heading', { level: 2 })).toHaveTextContent('가람웨어')
      expect(within(aside).getByText(CLIENT_QUOTE)).toBeInTheDocument()
      expect(within(views(aside)).getByRole('link', { name: CLIENT_LABEL })).toHaveAttribute(
        'aria-current',
        'true',
      )
      expect(within(aside).queryByRole('img', { name: PDF_PAGE })).not.toBeInTheDocument()
      expect(paths.filter((path) => path.startsWith('/api/documents/'))).toHaveLength(before)
      expect(paths.filter((path) => path.includes('/documents/null'))).toEqual([])
    })

    it('본문 알약으로 열어도 같고, 닫으면 포커스가 그 알약으로 돌아온다', async () => {
      screenWidth(true)
      const paths = trackRequests()
      const user = await openConversation()
      const pill = within(screen.getByRole('main')).getByRole('link', { name: CLIENT_LABEL })

      await user.click(pill)
      const aside = await screen.findByRole('complementary', { name: '출처 원문' })
      expect(within(aside).getByText(CLIENT_QUOTE)).toBeInTheDocument()
      expect(pill).toHaveAttribute('aria-current', 'true')

      await user.click(within(aside).getByRole('button', { name: '원문 닫기' }))
      await vi.waitFor(() => expect(panel()).not.toBeInTheDocument())
      expect(pill).toHaveFocus()
      expect(paths.filter((path) => path.startsWith('/api/documents/'))).toEqual([])
    })

    // phase 23: 공고 출처 배지는 바로 근거로 연다. 배지에서 뺀 quote(phase 22)는 근거 보기 맨 위에 있다
    it('공고 출처 배지로 열면 바로 그 출처의 quote와 PDF가 보인다', async () => {
      screenWidth(true)
      const user = await openConversation()

      await user.click(within(sources()).getAllByRole('link')[1]!)

      const aside = await screen.findByRole('complementary', { name: '출처 원문' })
      expect(within(views(aside)).getByRole('link', { name: NOTICE_LABEL })).toHaveAttribute(
        'aria-current',
        'true',
      )
      expect(shown(within(aside).getByText('“사업예산: 350,000,000원 (VAT 포함)”'))).toBe(true)
      expect(shown(await within(aside).findByRole('img', { name: PDF_PAGE }))).toBe(true)
    })

    // phase 23: 고객사 출처 카드는 근거 종류와 quote뿐이고 공고 정보를 받지 않는다
    it('고객사 출처에 마우스를 올리면 카드에 근거 종류와 quote, "누르면 근거 전체"가 보이고 공고 정보는 없다', async () => {
      screenWidth(true)
      const paths = trackRequests()
      const user = await openConversation()

      await user.hover(within(sources()).getAllByRole('link')[0]!)

      const preview = await findCard()
      expect(preview).toHaveTextContent('가람웨어 · 고객사 실적')
      expect(preview).toHaveTextContent(`“${CLIENT_QUOTE}”`)
      expect(preview).toHaveTextContent('누르면 근거 전체')
      expect(preview).not.toHaveTextContent('발주기관')
      expect(paths.filter((path) => path.startsWith('/api/documents/'))).toEqual([])
    })

    // phase 22: 질문(10:00:00)과 답(10:00:05)의 created_at 차이
    it('답 아래에 응답에 걸린 시간이 보인다', async () => {
      await openConversation()

      const main = screen.getByRole('main')
      expect(within(main).getByText('응답 5초')).toBeInTheDocument()
    })

    it('좁은 화면: 대화상자 이름이 고객사 이름이고 같은 근거가 보인다', async () => {
      screenWidth(false)
      const user = await openConversation()

      await user.click(within(sources()).getAllByRole('link')[0]!)

      const dialog = await screen.findByRole('dialog', { name: '가람웨어' })
      expect(within(dialog).getByText(CLIENT_QUOTE)).toBeInTheDocument()
      expect(within(dialog).queryByRole('img', { name: PDF_PAGE })).not.toBeInTheDocument()
    })
  })

  describe('보기 줄 (phase 09 번호 줄, phase 15)', () => {
    const switcher = views

    it('패널에 근거 번호가 있고, 번호를 누르면 그 근거로 바뀐다. 기록은 쌓이지 않는다 (Case 2, phase 23)', async () => {
      screenWidth(true)
      const user = await askAndWait('그 사업 보안 요구사항 정리해줘', /보안 요구사항은/)
      await user.click(screen.getByRole('link', { name: '출처 1: 스마트 가로등 통합관제 31쪽' }))
      const aside = await screen.findByRole('complementary', { name: '출처 원문' })

      const nav = switcher(aside)
      const links = within(nav).getAllByRole('link')
      expect(links.map((link) => link.getAttribute('aria-label'))).toEqual([
        '출처 1: 스마트 가로등 통합관제 31쪽',
        '출처 2: 스마트 가로등 통합관제 32쪽',
      ])
      // 출처 링크는 바로 근거로 연다. 연 번호가 채워진다
      expect(links[0]).toHaveAttribute('aria-current', 'true')
      expect(links[1]).not.toHaveAttribute('aria-current')

      await user.click(links[1]!)

      await vi.waitFor(() =>
        expect(within(aside).getByRole('img', { name: PDF_PAGE })).toHaveAccessibleName(
          /원문 32쪽$/,
        ),
      )
      expect(shown(within(aside).getByRole('img', { name: PDF_PAGE }))).toBe(true)
      expect(aside).toHaveTextContent('32쪽')
      expect(aside).toHaveTextContent('“관리자 계정은 2단계 인증을 적용하여야 한다.”')
      const after = within(switcher(aside)).getAllByRole('link')
      expect(after[1]).toHaveAttribute('aria-current', 'true')
      expect(after[0]).not.toHaveAttribute('aria-current')
      // 채팅 쪽 표시도 따라 바뀐다
      const chatRows = within(sources()).getAllByRole('link')
      expect(chatRows[1]).toHaveAttribute('aria-current', 'true')
      expect(chatRows[0]).not.toHaveAttribute('aria-current')
      // 바꾸기는 기록을 쌓지 않는다
      window.history.back()
      await vi.waitFor(() => expect(panel()).not.toBeInTheDocument())
      expect(source()).toBeNull()
    })

    it('좁은 화면: 대화상자 안의 번호 줄로 닫지 않고 바꾼다', async () => {
      screenWidth(false)
      const user = await askAndWait('그 사업 보안 요구사항 정리해줘', /보안 요구사항은/)
      await user.click(screen.getByRole('link', { name: '출처 1: 스마트 가로등 통합관제 31쪽' }))
      const dialog = await screen.findByRole('dialog')

      await user.click(
        within(switcher(dialog)).getByRole('link', {
          name: '출처 2: 스마트 가로등 통합관제 32쪽',
        }),
      )

      await vi.waitFor(() =>
        expect(
          within(screen.getByRole('dialog')).getByRole('img', { name: PDF_PAGE }),
        ).toHaveAccessibleName(/원문 32쪽$/),
      )
      expect(source()).toMatch(/:2$/)
    })

    // 리뷰 09: 패널 안에서 바꾼 뒤 뒤로 가기로 닫으면 포커스가 body로 빠지거나(넓은 화면) 처음 연 링크로 갔다(좁은 화면).
    // 어느 쪽이든 마지막에 열려 있던 근거의 채팅 링크로 돌아온다.
    it.each([
      ['넓은 화면', true],
      ['좁은 화면', false],
    ])(
      '%s: 번호 줄로 바꾼 뒤 뒤로 가기로 닫으면 포커스가 바꾼 근거의 채팅 링크로 간다',
      async (_, wide) => {
        screenWidth(wide)
        const user = await askAndWait('그 사업 보안 요구사항 정리해줘', /보안 요구사항은/)
        await user.click(screen.getByRole('link', { name: '출처 1: 스마트 가로등 통합관제 31쪽' }))
        const root = wide
          ? await screen.findByRole('complementary', { name: '출처 원문' })
          : await screen.findByRole('dialog')
        await user.click(
          within(switcher(root)).getByRole('link', {
            name: '출처 2: 스마트 가로등 통합관제 32쪽',
          }),
        )

        window.history.back()

        await vi.waitFor(() => expect(source()).toBeNull())
        await vi.waitFor(() =>
          expect(
            screen.getByRole('link', { name: '출처 2: 스마트 가로등 통합관제 32쪽' }),
          ).toHaveFocus(),
        )
      },
    )

    it('근거가 하나여도 보기 줄에 그 번호가 있다 (Case 3, phase 23)', async () => {
      screenWidth(true)
      const user = await askAndWait('스마트 가로등 사업 예산 얼마야?', BUDGET_ANSWER)
      await user.click(screen.getByRole('link', { name: '출처 1: 스마트 가로등 통합관제 12쪽' }))

      const aside = await screen.findByRole('complementary', { name: '출처 원문' })
      expect(
        within(switcher(aside))
          .getAllByRole('link')
          .map((link) => link.getAttribute('aria-label')),
      ).toEqual(['출처 1: 스마트 가로등 통합관제 12쪽'])
    })
  })

  describe('출처 미리보기 카드 (phase 23)', () => {
    const serverError = (path: string) =>
      server.use(
        http.get(path, () =>
          HttpResponse.json(
            { code: 'INTERNAL_ERROR', message: '서버에 문제가 생겼습니다.' },
            { status: 500 },
          ),
        ),
      )

    it('넓은 화면: 배지에 마우스를 올리면 카드에 제목·쪽, quote, 공고 정보 한 줄, 안내가 보이고, 벗어나면 사라진다', async () => {
      screenWidth(true)
      const user = await askAndWait('스마트 가로등 사업 예산 얼마야?', BUDGET_ANSWER)
      const badge = within(sources()).getAllByRole('link')[0]!

      await user.hover(badge)

      const preview = await findCard()
      expect(preview).toHaveTextContent('스마트 가로등 통합관제 · 12쪽')
      expect(preview).toHaveTextContent('“사업예산: 350,000,000원 (VAT 포함)”')
      expect(preview).toHaveTextContent('누르면 원문 12쪽')
      // 공고 정보: 아이콘 + 값, 예산은 줄여 쓴다. 칸마다 화면 읽기용 이름이 있다
      await vi.waitFor(() => expect(preview).toHaveTextContent('가온시청'))
      for (const text of [
        '3.5억 원',
        '계약일로부터 8개월',
        '2027년 1월 5일 17:00 마감',
        '발주기관',
        '예산',
        '사업기간',
        '제출마감',
      ]) {
        expect(preview).toHaveTextContent(text)
      }
      expect(preview).not.toHaveTextContent('문서에 없음')
      // 카드 안에는 누를 것이 없고, 올리기만 해서는 패널이 열리지 않는다
      expect(within(preview).queryAllByRole('link')).toEqual([])
      expect(within(preview).queryAllByRole('button')).toEqual([])
      expect(panel()).not.toBeInTheDocument()
      expect(source()).toBeNull()

      await user.unhover(badge)
      await vi.waitFor(() => expect(card()).toBeNull())
    })

    it('본문 번호에 키보드 포커스하면 카드가 열리고 포커스는 번호에 남는다. Esc로 닫힌다', async () => {
      screenWidth(true)
      const user = await askAndWait('스마트 가로등 사업 예산 얼마야?', BUDGET_ANSWER)
      const pill = screen.getByRole('link', { name: '출처 1: 스마트 가로등 통합관제 12쪽' })

      act(() => pill.focus())

      const preview = await findCard()
      expect(preview).toHaveTextContent('“사업예산: 350,000,000원 (VAT 포함)”')
      expect(pill).toHaveFocus()

      await user.keyboard('{Escape}')
      await vi.waitFor(() => expect(card()).toBeNull())
      expect(pill).toHaveFocus()
    })

    it('다른 공고(R931)는 그 공고의 값이 보인다', async () => {
      screenWidth(true)
      const user = await askAndWait('두 사업 예산 비교해줘', /유지보수 사업의 예산이/)

      await user.hover(screen.getByRole('link', { name: '출처 2: 스마트 가로등 유지보수 8쪽' }))

      const preview = await findCard()
      await vi.waitFor(() => expect(preview).toHaveTextContent('4.8억 원'))
      expect(preview).toHaveTextContent('스마트 가로등 유지보수 · 8쪽')
      expect(preview).toHaveTextContent('계약일로부터 12개월')
      expect(preview).toHaveTextContent('2027년 1월 7일 15:00 마감')
      expect(preview).toHaveTextContent('누르면 원문 8쪽')
    })

    it('공고 정보를 받지 못하면 카드에 한 줄 안내가 보이고 quote는 그대로다. 다시 시도 버튼은 없다', async () => {
      screenWidth(true)
      serverError('/api/documents/:docId/metadata')
      const user = await askAndWait('스마트 가로등 사업 예산 얼마야?', BUDGET_ANSWER)

      await user.hover(within(sources()).getAllByRole('link')[0]!)

      const preview = await findCard()
      // 500은 한 번 다시 받고(약 1초) 오류가 된다
      await vi.waitFor(() => expect(preview).toHaveTextContent('공고 정보를 불러오지 못했습니다'), {
        timeout: 5000,
      })
      expect(preview).toHaveTextContent('“사업예산: 350,000,000원 (VAT 포함)”')
      expect(within(preview).queryAllByRole('button')).toEqual([])
    }, 10_000)

    it('값이 없는 공고(계약 v6 Case 2)는 빈 칸 없이 발주기관만 보인다', async () => {
      screenWidth(true)
      // 견본 답은 R947을 인용하지 않으므로 R923 자리에 R947 응답을 준다
      server.use(
        http.get('/api/documents/:docId/metadata', () =>
          HttpResponse.json({
            doc_id: 'R947',
            duplicate_of: null,
            file_name: '나래대학교_학사정보시스템 고도화.hwp',
            agency: '나래대학교',
            project_name: '학사정보시스템 고도화',
            category: '고도화',
            domain: ['교육'],
            tech_tags: [],
            keywords: ['학사정보', '수강신청', '성적', '장학', '통합 화면'],
            budget_krw: null,
            budget_type: null,
            vat_included: null,
            budget_page: null,
            budget_quote: null,
            duration_days: null,
            duration_basis: null,
            duration_text: null,
            duration_page: null,
            bid_deadline_date: null,
            bid_deadline_time: null,
            bid_deadline_raw: null,
            deadline_page: null,
            deadline_quote: null,
            deadline_source: null,
            notice_no: null,
            notice_date: null,
          }),
        ),
      )
      const user = await askAndWait('스마트 가로등 사업 예산 얼마야?', BUDGET_ANSWER)

      await user.hover(within(sources()).getAllByRole('link')[0]!)

      const preview = await findCard()
      await vi.waitFor(() => expect(preview).toHaveTextContent('나래대학교'))
      // quote("사업예산: …")와 섞이지 않게 공고 정보 칸만 본다
      expect(
        within(preview)
          .getAllByRole('listitem')
          .map((item) => item.textContent),
      ).toEqual(['발주기관 나래대학교'])
      expect(preview).not.toHaveTextContent('문서에 없음')
    })

    // phase 18: R952는 마감을 나라장터에서 가져왔다. 공고 자체를 가리키는 출처(page·quote null)가 있는 지난 대화를 넣는다.
    it('나라장터 마감은 (나라장터)가 붙고, 쪽이 없는 출처는 쪽 없이 "누르면 원문"이다', async () => {
      screenWidth(true)
      const conversationId = createConversation()
      appendMessage(conversationId, {
        role: 'user',
        type: null,
        content: '공공도서관 통합예약시스템 공고 알려줘',
        citations: [],
        options: [],
      })
      appendMessage(conversationId, {
        role: 'assistant',
        type: 'answer',
        content: '다온군청의 공공도서관 통합예약시스템 구축 공고입니다. [1]',
        citations: [
          {
            number: 1,
            doc_id: 'R952',
            title: '공공도서관 통합예약시스템 구축',
            page: null,
            quote: null,
            client_id: null,
            field: null,
          },
        ],
        options: [],
      })
      window.history.replaceState(null, '', `/conversations/${conversationId}`)
      const user = userEvent.setup()
      await renderApp()
      await screen.findByText(/통합예약시스템 구축 공고입니다/)

      const [row] = within(screen.getByRole('region', { name: '출처' })).getAllByRole('link')
      expect(row).toHaveAccessibleName('출처 1: 공공도서관 통합예약시스템 구축')
      await user.hover(row!)

      const preview = await findCard()
      await vi.waitFor(() => expect(preview).toHaveTextContent('다온군청'))
      expect(preview).toHaveTextContent('2027년 1월 20일 10:00 마감 (나라장터)')
      expect(preview).toHaveTextContent('누르면 원문')
      expect(preview).not.toHaveTextContent('쪽')
      // quote가 없으면 따옴표 줄이 없다
      expect(preview).not.toHaveTextContent('“')
    })

    // phase 23: 요약 보기(phase 15)를 없앴다. 예전 주소의 view·page는 보지 않고 근거로 연다
    it.each([['view=summary'], ['page=3'], ['view=summary&page=3']])(
      '예전 주소(%s)로 들어와도 근거 쪽 PDF로 열린다',
      async (old) => {
        screenWidth(true)
        window.history.replaceState(
          null,
          '',
          `/conversations/c_seed_budget?source=m_seed_2%3A1&${old}`,
        )
        await renderApp()

        const aside = await screen.findByRole('complementary', { name: '출처 원문' })
        const frame = await within(aside).findByRole('img', { name: PDF_PAGE })
        expect(frame).toHaveAccessibleName(/원문 12쪽$/)
        expect(shown(frame)).toBe(true)
        expect(within(aside).queryByRole('link', { name: '공고 요약' })).not.toBeInTheDocument()
        expect(within(aside).queryByRole('region', { name: '공고 요약' })).not.toBeInTheDocument()
      },
    )

    it('공고 화면(/documents/:docId)은 없다', async () => {
      window.history.replaceState(null, '', '/documents/R923')
      await renderApp()

      expect(
        await screen.findByRole('heading', { level: 1, name: '페이지를 찾을 수 없습니다' }),
      ).toBeInTheDocument()
    })
  })

  describe('근거 PDF 형광 (phase 26)', () => {
    /** 쪽 그림 위의 형광. 그림의 일부라 접근성 트리에 없어서 슬롯으로 찾는다 */
    const highlights = (root: HTMLElement) => root.querySelectorAll('[data-slot="pdf-highlight"]')
    const pager = (root: HTMLElement) => within(root).getByRole('navigation', { name: '쪽 넘기기' })

    it('출처를 누르면 근거 쪽에 인용문 형광이 있고, 쪽을 넘기면 형광이 없으며 돌아오면 다시 있다', async () => {
      screenWidth(true)
      const user = await askAndWait('스마트 가로등 사업 예산 얼마야?', BUDGET_ANSWER)
      await user.click(screen.getByRole('link', { name: '출처 1: 스마트 가로등 통합관제 12쪽' }))

      const aside = await screen.findByRole('complementary', { name: '출처 원문' })
      const page12 = await within(aside).findByRole('img', {
        name: '스마트 가로등 통합관제 원문 12쪽',
      })
      await vi.waitFor(() => expect(highlights(page12).length).toBeGreaterThan(0))
      expect(within(pager(aside)).getByText('12 / 40')).toBeInTheDocument()
      // 받은 PDF의 바이트로 연다 (다시 받지 않는다)
      expect(loadPdfMock).toHaveBeenCalledTimes(1)
      expect(loadPdfMock.mock.calls[0]![0]).toBeInstanceOf(Uint8Array)

      await user.click(within(pager(aside)).getByRole('button', { name: '다음 쪽' }))
      const page13 = await within(aside).findByRole('img', {
        name: '스마트 가로등 통합관제 원문 13쪽',
      })
      expect(within(pager(aside)).getByText('13 / 40')).toBeInTheDocument()
      // 13쪽에도 같은 글이 있지만 근거 쪽이 아니라 칠하지 않는다
      expect(highlights(page13)).toHaveLength(0)

      await user.click(within(pager(aside)).getByRole('button', { name: '이전 쪽' }))
      const back = await within(aside).findByRole('img', {
        name: '스마트 가로등 통합관제 원문 12쪽',
      })
      await vi.waitFor(() => expect(highlights(back).length).toBeGreaterThan(0))
      expect(loadPdfMock).toHaveBeenCalledTimes(1)
    })

    it('쪽을 넘긴 뒤 다른 출처를 고르면 그 출처의 근거 쪽으로 간다', async () => {
      screenWidth(true)
      const user = await askAndWait('그 사업 보안 요구사항 정리해줘', /보안 요구사항은/)
      const [first, second] = within(sources()).getAllByRole('link')
      await user.click(first!)
      const aside = await screen.findByRole('complementary', { name: '출처 원문' })
      await within(aside).findByRole('img', { name: /원문 31쪽$/ })

      await user.click(within(pager(aside)).getByRole('button', { name: '이전 쪽' }))
      await within(aside).findByRole('img', { name: /원문 30쪽$/ })
      await user.click(second!)

      // 출처를 바꾸면 패널을 다시 그리므로 패널을 새로 찾는다
      expect(await within(panel()!).findByRole('img', { name: /원문 32쪽$/ })).toBeInTheDocument()
    })

    it('근거 쪽에서 인용문을 찾지 못하면 형광 없이 그 쪽만 보인다', async () => {
      screenWidth(true)
      const user = await askAndWait('그 사업 보안 요구사항 정리해줘', /보안 요구사항은/)
      await user.click(within(sources()).getAllByRole('link')[1]!)

      const aside = await screen.findByRole('complementary', { name: '출처 원문' })
      const page = await within(aside).findByRole('img', { name: /원문 32쪽$/ })
      expect(highlights(page)).toHaveLength(0)
      expect(within(aside).queryByRole('alert')).not.toBeInTheDocument()
    })

    it('PDF를 열지 못하면(깨진 파일) 오류 문구가 보이고 새 탭 링크는 남는다', async () => {
      screenWidth(true)
      loadPdfMock.mockRejectedValue(new Error('Invalid PDF structure'))
      const user = await askAndWait('스마트 가로등 사업 예산 얼마야?', BUDGET_ANSWER)
      await user.click(screen.getByRole('link', { name: '출처 1: 스마트 가로등 통합관제 12쪽' }))

      const aside = await screen.findByRole('complementary', { name: '출처 원문' })
      expect(await within(aside).findByRole('alert')).toHaveTextContent(
        '원문을 표시하지 못했습니다',
      )
      expect(within(aside).queryByRole('img', { name: PDF_PAGE })).not.toBeInTheDocument()
      expect(within(aside).getByRole('link', { name: '새 탭에서 원문 열기' })).toBeInTheDocument()
    })
  })
})

describe('이전 메시지 더 보기와 스크롤 (phase 10)', () => {
  /** 질문·답 25쌍(50개). 계약 9번 limit 20이면 최신 20개, 20개, 10개 세 페이지다 */
  function storeLongConversation() {
    const messages = Array.from({ length: 25 }, (_, index) => {
      const n = index + 1
      const at = `2026-12-15T10:${String(n).padStart(2, '0')}:00+09:00`
      return [
        {
          message_id: `m_q${n}`,
          role: 'user',
          type: null,
          content: `질문 ${n}`,
          citations: [],
          options: [],
          created_at: at,
        },
        {
          message_id: `m_a${n}`,
          role: 'assistant',
          type: 'answer',
          content: `답 ${n}`,
          citations: [],
          options: [],
          created_at: at,
        },
      ]
    }).flat()
    localStorage.setItem(
      'team2-mock-conversations',
      JSON.stringify([{ id: 'c_long', createdAt: '2026-12-15T10:00:00+09:00', messages }]),
    )
    window.history.replaceState(null, '', '/conversations/c_long')
  }

  const more = () => within(screen.getByRole('main')).queryByRole('button', { name: /이전 메시지/ })
  const bubbleTexts = () => userBubbles().map((bubble) => bubble.textContent)

  it('긴 대화는 최신 20개부터 보이고, 더 보기로 끝까지 받으면 버튼이 사라지고 포커스는 제목으로 간다', async () => {
    const user = userEvent.setup()
    storeLongConversation()
    await renderApp()

    await findInMain.text('답 25')
    expect(bubbleTexts()[0]).toBe('내 질문: 질문 16')
    // 첫 질문을 아직 받지 않았어도 제목은 대화의 첫 질문이다 (계약 8번 title)
    expect(await screen.findByRole('heading', { level: 1, name: '질문 1' })).toBeInTheDocument()
    const button = screen.getByRole('button', { name: '이전 메시지 더 보기' })

    await user.click(button)
    await vi.waitFor(() => expect(bubbleTexts()[0]).toBe('내 질문: 질문 6'))
    expect(bubbleTexts()).toHaveLength(20)
    // 같은 버튼이 남아 포커스를 지킨다
    expect(screen.getByRole('button', { name: '이전 메시지 더 보기' })).toBe(button)
    expect(button).toHaveFocus()
    expect(within(screen.getByRole('main')).getByRole('status')).toHaveTextContent(
      '이전 메시지 20개를 불러왔습니다',
    )

    await user.click(button)
    await vi.waitFor(() => expect(bubbleTexts()[0]).toBe('내 질문: 질문 1'))
    expect(bubbleTexts()).toHaveLength(25)
    expect(more()).not.toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 1 })).toHaveFocus()
    expect(within(screen.getByRole('main')).getByRole('status')).toHaveTextContent(
      '이전 메시지 30개를 불러왔습니다',
    )
  })

  it('받는 동안은 누를 수 없고, 실패하면 문구와 다시 시도가 보이며 보던 대화는 그대로다', async () => {
    const user = userEvent.setup()
    storeLongConversation()
    let release!: () => void
    const gate = new Promise<void>((resolve) => (release = resolve))
    let failing = true
    server.use(
      http.get('*/api/conversations/:conversationId/messages', async ({ request }) => {
        if (!new URL(request.url).searchParams.has('before')) return
        await gate
        if (failing) {
          return HttpResponse.json(
            { code: 'INTERNAL_ERROR', message: '서버 문제' },
            { status: 500 },
          )
        }
      }),
    )
    await renderApp()
    await findInMain.text('답 25')

    const button = screen.getByRole('button', { name: '이전 메시지 더 보기' })
    await user.click(button)
    await vi.waitFor(() => expect(button).toHaveAccessibleName('불러오는 중…'))
    expect(button).toHaveAttribute('aria-disabled', 'true')

    release()
    expect(await findInMain.text('이전 메시지를 불러오지 못했습니다')).toBeInTheDocument()
    expect(button).toHaveAccessibleName('다시 시도')
    expect(bubbleTexts()[0]).toBe('내 질문: 질문 16')

    failing = false
    await user.click(button)
    await vi.waitFor(() => expect(bubbleTexts()[0]).toBe('내 질문: 질문 6'))
    expect(
      within(screen.getByRole('main')).queryByText('이전 메시지를 불러오지 못했습니다'),
    ).not.toBeInTheDocument()
    expect(button).toHaveAccessibleName('이전 메시지 더 보기')
  })

  it('더 없는 대화에는 버튼이 없다', async () => {
    window.history.replaceState(null, '', '/conversations/c_seed_budget')
    await renderApp()
    await screen.findByText(BUDGET_ANSWER)
    expect(more()).not.toBeInTheDocument()
  })

  it('대화를 열면 맨 아래(최신)로 바로 간다', async () => {
    storeLongConversation()
    await renderApp()
    await findInMain.text('답 25')

    await vi.waitFor(() =>
      expect(window.scrollTo).toHaveBeenCalledWith(
        expect.objectContaining({ behavior: 'instant' }),
      ),
    )
  })

  it('질문을 보내면 맨 아래로 가고, 답이 오면 그 답의 첫 줄로 간다', async () => {
    const user = userEvent.setup()
    window.history.replaceState(null, '', '/conversations/c_seed_budget')
    await renderApp()
    await screen.findByText(BUDGET_ANSWER)
    const scrollTo = vi.mocked(window.scrollTo)
    const scrollIntoView = vi.mocked(Element.prototype.scrollIntoView)
    scrollTo.mockClear()

    await user.type(screen.getByLabelText('질문'), '하자 보수 기간은?{Enter}')

    await vi.waitFor(() =>
      expect(scrollTo).toHaveBeenCalledWith(expect.objectContaining({ behavior: 'smooth' })),
    )
    const answer = await screen.findByText(/목 API의 견본 답변입니다/)
    await vi.waitFor(() => expect(scrollIntoView).toHaveBeenCalled())
    const target = scrollIntoView.mock.contexts.at(-1) as Element
    expect(target.id).toMatch(/^message-/)
    expect(target.contains(answer)).toBe(true)
    expect(scrollIntoView).toHaveBeenLastCalledWith({ block: 'start', behavior: 'smooth' })
  })
})

describe('로그인 (phase 11)', () => {
  const loggedOut = () => localStorage.removeItem('team2-mock-session')
  const loginHeading = () => screen.findByRole('heading', { level: 1, name: '로그인' })
  const next = () => new URLSearchParams(window.location.search).get('next')

  it('로그인하지 않고 대화 주소를 열면 로그인 화면이고, 틀리면 BE 문구, 맞으면 그 대화로 간다', async () => {
    loggedOut()
    vi.stubEnv('VITE_API_MOCK', 'true')
    window.history.replaceState(null, '', '/conversations/c_seed_budget')
    const user = userEvent.setup()
    await renderApp()

    expect(await loginHeading()).toBeInTheDocument()
    expect(window.location.pathname).toBe('/login')
    expect(next()).toBe('/conversations/c_seed_budget')
    expect(document.title).toBe('로그인 · JADU')
    // phase 24: 맨 위는 "team2" 글자가 아니라 JADU 로고. 적용된 테마의 그림 한 장만 그린다
    expect(screen.getByRole('img', { name: 'JADU' })).toBeInTheDocument()
    expect(screen.queryByText('team2')).not.toBeInTheDocument()
    // 로그인 전에는 사이드바(대화 기록)가 없다
    expect(screen.queryByRole('navigation', { name: '최근' })).not.toBeInTheDocument()
    expect(
      screen.getByText('목 API 계정: consultant1@example.com / demo-password'),
    ).toBeInTheDocument()

    const email = screen.getByLabelText('이메일')
    const password = screen.getByLabelText('비밀번호')
    expect(email).toHaveAttribute('autocomplete', 'username')
    expect(password).toHaveAttribute('type', 'password')
    await user.type(email, 'consultant1@example.com')
    await user.type(password, 'wrong-password')
    await user.click(screen.getByRole('button', { name: '로그인' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      '이메일 또는 비밀번호가 올바르지 않습니다.',
    )
    expect(password).toHaveValue('')
    expect(password).toHaveFocus()

    await user.type(password, 'demo-password{Enter}')

    expect(await screen.findByText(BUDGET_ANSWER)).toBeInTheDocument()
    expect(window.location.pathname).toBe('/conversations/c_seed_budget')
    expect(
      within(history()).getByRole('link', { name: '스마트 가로등 사업 예산 얼마야?' }),
    ).toBeInTheDocument()
  })

  it('로그인한 뒤 비밀번호가 뮤테이션 캐시(메모리)에 남지 않는다 (리뷰 11 발견 1)', async () => {
    loggedOut()
    window.history.replaceState(null, '', '/login')
    const user = userEvent.setup()
    await renderApp()
    // renderApp이 불러온 앱과 같은 모듈이다 (vi.resetModules 뒤 처음 불러온 것)
    const { queryClient } = await import('./api/query-client')
    await loginHeading()

    await user.type(screen.getByLabelText('이메일'), 'consultant1@example.com')
    await user.type(screen.getByLabelText('비밀번호'), 'demo-password{Enter}')
    await screen.findByRole('heading', { level: 1, name: 'RFP 문서에 무엇이든 물어보세요' })

    await vi.waitFor(() =>
      expect(
        queryClient
          .getMutationCache()
          .getAll()
          .some((mutation) => JSON.stringify(mutation.state.variables).includes('demo-password')),
      ).toBe(false),
    )
  })

  it('빈 칸으로 보내면 요청하지 않고 문구를 보이며, 빈 칸 표시와 첫 빈 칸 포커스', async () => {
    loggedOut()
    let requests = 0
    server.use(
      http.post('*/api/auth/login', () => {
        requests += 1
      }),
    )
    window.history.replaceState(null, '', '/login')
    const user = userEvent.setup()
    await renderApp()
    await loginHeading()

    await user.click(screen.getByRole('button', { name: '로그인' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('이메일과 비밀번호를 입력해 주세요.')
    const email = screen.getByLabelText('이메일')
    expect(email).toHaveAttribute('aria-invalid', 'true')
    expect(screen.getByLabelText('비밀번호')).toHaveAttribute('aria-invalid', 'true')
    expect(email).toHaveFocus()

    await user.type(email, 'consultant1@example.com')
    await user.click(screen.getByRole('button', { name: '로그인' }))
    expect(screen.getByLabelText('비밀번호')).toHaveFocus()
    expect(email).not.toHaveAttribute('aria-invalid', 'true')
    expect(requests).toBe(0)
  })

  it('목 API가 아니면 목 계정 안내가 없다', async () => {
    loggedOut()
    vi.stubEnv('VITE_API_MOCK', 'false')
    window.history.replaceState(null, '', '/login')
    await renderApp()
    await loginHeading()

    expect(screen.queryByText(/목 API 계정/)).not.toBeInTheDocument()
  })

  it('로그인한 채 로그인 화면을 열면 next(없으면 첫 화면)로 간다', async () => {
    window.history.replaceState(null, '', '/login?next=%2Fconversations%2Fc_seed_budget')
    await renderApp()

    expect(await screen.findByText(BUDGET_ANSWER)).toBeInTheDocument()
    expect(window.location.pathname).toBe('/conversations/c_seed_budget')
  })

  it('이미 로그아웃된 상태(로그아웃 401)에서 로그아웃하면 실패 문장·풀림 안내 없이 로그인 화면이다 (phase 12, 계약 v5)', async () => {
    window.history.replaceState(null, '', '/conversations/c_seed_budget')
    const user = userEvent.setup()
    await renderApp()
    await screen.findByText(BUDGET_ANSWER)

    loggedOut() // 다른 탭에서 로그아웃했거나 쿠키가 만료됐다. 목 3번은 401이다
    await user.click(screen.getByRole('button', { name: '로그아웃' }))

    expect(await loginHeading()).toBeInTheDocument()
    expect(window.location.pathname).toBe('/login')
    expect(next()).toBeNull()
    expect(screen.queryByText('로그인이 풀렸습니다. 다시 로그인해 주세요.')).not.toBeInTheDocument()
    expect(screen.queryByText(/로그아웃하지 못했습니다/)).not.toBeInTheDocument()
  })

  it('사이드바에 계정이 있고, 로그아웃하면 로그인 화면이며 뒤로 가도 대화가 보이지 않는다', async () => {
    const user = userEvent.setup()
    await renderApp()
    await user.click(
      await within(await findHistory()).findByRole('link', {
        name: '스마트 가로등 사업 예산 얼마야?',
      }),
    )
    await screen.findByText(BUDGET_ANSWER)

    expect(screen.getByText('김입찰')).toBeInTheDocument()
    expect(screen.getByText('consultant1@example.com')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: '로그아웃' }))

    expect(await loginHeading()).toBeInTheDocument()
    expect(window.location.pathname).toBe('/login')
    expect(localStorage.getItem('team2-mock-session')).toBeNull()

    act(() => window.history.back())
    await vi.waitFor(() => expect(window.location.pathname).toBe('/login'))
    expect(await loginHeading()).toBeInTheDocument()
    expect(screen.queryByText(BUDGET_ANSWER)).not.toBeInTheDocument()
  })

  it('쓰는 중 로그인이 풀리면 질문을 보낼 때 로그인 화면으로 가고, 다시 로그인하면 그 대화로 돌아온다', async () => {
    window.history.replaceState(null, '', '/conversations/c_seed_budget')
    const user = userEvent.setup()
    await renderApp()
    await screen.findByText(BUDGET_ANSWER)

    loggedOut() // 쿠키가 만료됐다
    await user.type(screen.getByLabelText('질문'), '하자 보수 기간은?{Enter}')

    expect(await loginHeading()).toBeInTheDocument()
    expect(next()).toBe('/conversations/c_seed_budget')
    expect(screen.getByRole('status')).toHaveTextContent(
      '로그인이 풀렸습니다. 다시 로그인해 주세요.',
    )

    await user.type(screen.getByLabelText('이메일'), 'consultant1@example.com')
    await user.type(screen.getByLabelText('비밀번호'), 'demo-password{Enter}')

    expect(await screen.findByText(BUDGET_ANSWER)).toBeInTheDocument()
    expect(window.location.pathname).toBe('/conversations/c_seed_budget')
  })
})
