// 앱 흐름 통합 테스트 (phase 03·04·05 완료 기준): 실제 라우터와 목 API(MSW node)로 화면을 끝까지 돌린다.
// 목은 app 레이어에만 있어서 이 테스트도 app에 둔다.
import { act, cleanup, configure, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

import { appendMessage, startPendingRun } from './mocks/conversations'
import { handlers } from './mocks/handlers'

const server = setupServer(...handlers)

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
    expect(document.title).toBe(`${'가'.repeat(30)}… · team2`)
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
    expect(screen.getByText('R023: 스마트 가로등 통합관제')).toBeInTheDocument()

    await user.type(screen.getByLabelText('질문'), 'R023: 스마트 가로등 통합관제{Enter}')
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
    expect(rows[0]).toHaveAccessibleName('출처 1: 스마트 가로등 통합관제 · 12쪽')
    expect(rows[0]).toHaveAttribute('href', pill.getAttribute('href'))
  })

  it('목록 답은 list로 그리고, 출처 줄 아래에 근거 원문(quote)이 보인다 (Case 2)', async () => {
    const { sources } = await askAndWait('그 사업 보안 요구사항 정리해줘', /보안 요구사항은/)

    const main = () => screen.getByRole('main')
    expect(within(main()).getAllByRole('listitem').length).toBeGreaterThanOrEqual(2)
    const rows = within(sources()!).getAllByRole('link')
    expect(rows).toHaveLength(2)
    expect(rows[0]).toHaveTextContent(
      '“개인정보는 안전한 알고리즘으로 암호화하여 저장하여야 한다.”',
    )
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

  it('page가 null인 출처는 쪽수 없이 보인다 (Case 5)', async () => {
    const { sources } = await askAndWait(
      '1월 10일까지 마감하는 가로등 공고 보여줘',
      /조건에 맞는 공고는 2건입니다/,
    )

    const rows = within(sources()!).getAllByRole('link')
    expect(rows[0]).toHaveAccessibleName('출처 1: 스마트 가로등 통합관제')
    expect(rows[0]).not.toHaveTextContent('쪽')
  })

  it('마지막 clarification의 선택지를 누르면 그 값으로 답을 받고, 선택지와 안내 문구가 돌아간다 (Case 9)', async () => {
    const { user } = await askAndWait('가로등 사업 마감 언제야?', /어느 공고를 말씀하시는 건가요/)

    const input = screen.getByLabelText('질문')
    expect(input).toHaveAttribute('placeholder', '답을 입력하거나 위에서 고르세요')
    const options = within(screen.getByRole('list', { name: '선택지' })).getAllByRole('button')
    expect(options.map((option) => option.textContent)).toEqual([
      'R023: 스마트 가로등 통합관제',
      'R031: 스마트 가로등 유지보수',
    ])

    await user.click(options[0]!)

    expect(await screen.findByText(/제출 마감은 2027년 1월 5일/)).toBeInTheDocument()
    expect(userBubbles().at(-1)).toHaveTextContent('내 질문: R023: 스마트 가로등 통합관제')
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
    await user.click(screen.getByRole('button', { name: 'R023: 스마트 가로등 통합관제' }))
    expect(await screen.findByText(/^답을 보내지 못했습니다\./)).toBeInTheDocument()

    localStorage.removeItem('team2-mock')
    await user.type(screen.getByLabelText('질문'), 'R031: 스마트 가로등 유지보수{Enter}')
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

  it('넓은 화면: 알약을 누르면 채팅 옆 패널에 그 PDF 쪽이 열리고, 누른 출처가 표시된다 (Case 3)', async () => {
    screenWidth(true)
    const user = await askAndWait('스마트 가로등 사업 예산 얼마야?', BUDGET_ANSWER)
    const pill = screen.getByRole('link', { name: '출처 1: 스마트 가로등 통합관제 12쪽' })

    await user.click(pill)

    const aside = await screen.findByRole('complementary', { name: '출처 원문' })
    expect(within(aside).getByRole('heading', { level: 2 })).toHaveTextContent(
      '스마트 가로등 통합관제',
    )
    expect(aside).toHaveTextContent('12쪽')
    const frame = await within(aside).findByTitle('스마트 가로등 통합관제 원문')
    expect(frame).toHaveAttribute('src', 'blob:test/1#page=12&navpanes=0')
    const newTab = within(aside).getByRole('link', { name: '새 탭에서 원문 열기' })
    expect(newTab).toHaveAttribute(
      'href',
      `${window.location.origin}/api/documents/R023/raw#page=12`,
    )
    expect(newTab).toHaveAttribute('target', '_blank')

    expect(source()).toMatch(/:1$/)
    expect(pill).toHaveAttribute('aria-current', 'true')
    expect(within(sources()).getByRole('link')).toHaveAttribute('aria-current', 'true')
    // 채팅은 그대로 쓸 수 있다 (대화상자가 아니다)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.getByLabelText('질문')).toBeEnabled()
  })

  it('열린 채 다른 출처를 누르면 패널 내용만 바뀌고, quote가 보인다. 뒤로 가기는 패널을 닫는다 (Case 2)', async () => {
    screenWidth(true)
    const user = await askAndWait('그 사업 보안 요구사항 정리해줘', /보안 요구사항은/)
    const [first, second] = within(sources()).getAllByRole('link')

    await user.click(first!)
    expect(await within(panel()!).findByTitle(/원문$/)).toHaveAttribute(
      'src',
      expect.stringMatching(/#page=31&navpanes=0$/),
    )
    await user.click(second!)

    await vi.waitFor(() =>
      expect(within(panel()!).getByTitle(/원문$/)).toHaveAttribute(
        'src',
        expect.stringMatching(/#page=32&navpanes=0$/),
      ),
    )
    expect(panel()).toHaveTextContent('“관리자 계정은 2단계 인증을 적용하여야 한다.”')
    expect(first).not.toHaveAttribute('aria-current')
    expect(second).toHaveAttribute('aria-current', 'true')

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
    expect(within(panel()!).queryByTitle(/원문$/)).not.toBeInTheDocument()
  })

  it('PDF를 받지 못하면(500) 패널에 오류와 다시 시도가 보이고, 다시 시도하면 열린다', async () => {
    screenWidth(true)
    rawFails(500, 'INTERNAL_ERROR', '서버에 문제가 생겼습니다.')
    const user = await askAndWait('스마트 가로등 사업 예산 얼마야?', BUDGET_ANSWER)
    await user.click(screen.getByRole('link', { name: '출처 1: 스마트 가로등 통합관제 12쪽' }))

    const alert = await within(panel()!).findByRole('alert')
    expect(alert).toHaveTextContent('원문을 불러오지 못했습니다')
    expect(within(panel()!).queryByTitle(/원문$/)).not.toBeInTheDocument()

    server.resetHandlers()
    await user.click(within(alert).getByRole('button', { name: '다시 시도' }))
    expect(await within(panel()!).findByTitle(/원문$/)).toHaveAttribute(
      'src',
      expect.stringMatching(/#page=12&navpanes=0$/),
    )
  })

  it('좁은 화면: 패널이 채팅을 덮는 대화상자로 열리고, Esc로 닫으면 채팅으로 돌아온다', async () => {
    screenWidth(false)
    const user = await askAndWait('스마트 가로등 사업 예산 얼마야?', BUDGET_ANSWER)
    await user.click(screen.getByRole('link', { name: '출처 1: 스마트 가로등 통합관제 12쪽' }))

    const dialog = await screen.findByRole('dialog', { name: '스마트 가로등 통합관제' })
    expect(await within(dialog).findByTitle(/원문$/)).toHaveAttribute(
      'src',
      expect.stringMatching(/#page=12&navpanes=0$/),
    )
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
                'doc-id': 'R023',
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
    expect(await within(aside).findByTitle(/원문$/)).toHaveAttribute(
      'src',
      expect.stringMatching(/#page=12&navpanes=0$/),
    )
  })

  it('주소에 출처가 있으면 처음부터 열리고, 이 대화에 없는 출처면 열지 않는다', async () => {
    screenWidth(true)
    window.history.replaceState(null, '', '/conversations/c_seed_budget?source=m_seed_2%3A1')
    await renderApp()
    expect(
      await within(await screen.findByRole('complementary', { name: '출처 원문' })).findByTitle(
        /원문$/,
      ),
    ).toHaveAttribute('src', expect.stringMatching(/#page=12&navpanes=0$/))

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
      within(within(aside).getByRole('navigation', { name: '이 답의 출처' })).getAllByRole(
        'link',
      )[1]!,
    )
    await vi.waitFor(() => expect(source()).toMatch(/:2$/))
    await user.click(within(aside).getByRole('button', { name: '원문 닫기' }))
    await vi.waitFor(() => expect(panel()).not.toBeInTheDocument())

    expect(scrollTo).not.toHaveBeenCalledWith(0, 0)
  })

  describe('출처 번호 줄 (phase 09)', () => {
    const switcher = (root: HTMLElement) =>
      within(root).queryByRole('navigation', { name: '이 답의 출처' })

    it('근거가 둘 이상이면 패널에 번호 줄이 있고, 누르면 그 근거로 바뀐다. 기록은 쌓이지 않는다 (Case 2)', async () => {
      screenWidth(true)
      const user = await askAndWait('그 사업 보안 요구사항 정리해줘', /보안 요구사항은/)
      await user.click(screen.getByRole('link', { name: '출처 1: 스마트 가로등 통합관제 31쪽' }))
      const aside = await screen.findByRole('complementary', { name: '출처 원문' })

      const nav = switcher(aside)!
      const links = within(nav).getAllByRole('link')
      expect(links.map((link) => link.getAttribute('aria-label'))).toEqual([
        '출처 1: 스마트 가로등 통합관제 31쪽',
        '출처 2: 스마트 가로등 통합관제 32쪽',
      ])
      expect(links[0]).toHaveAttribute('aria-current', 'true')
      expect(links[1]).not.toHaveAttribute('aria-current')

      await user.click(links[1]!)

      await vi.waitFor(() =>
        expect(within(aside).getByTitle(/원문$/)).toHaveAttribute(
          'src',
          expect.stringMatching(/#page=32&navpanes=0$/),
        ),
      )
      expect(aside).toHaveTextContent('32쪽')
      expect(aside).toHaveTextContent('“관리자 계정은 2단계 인증을 적용하여야 한다.”')
      expect(within(switcher(aside)!).getAllByRole('link')[1]).toHaveAttribute(
        'aria-current',
        'true',
      )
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
        within(switcher(dialog)!).getByRole('link', {
          name: '출처 2: 스마트 가로등 통합관제 32쪽',
        }),
      )

      await vi.waitFor(() =>
        expect(within(screen.getByRole('dialog')).getByTitle(/원문$/)).toHaveAttribute(
          'src',
          expect.stringMatching(/#page=32&navpanes=0$/),
        ),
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
          within(switcher(root)!).getByRole('link', {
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

    it('근거가 하나면 번호 줄이 없다 (Case 3)', async () => {
      screenWidth(true)
      const user = await askAndWait('스마트 가로등 사업 예산 얼마야?', BUDGET_ANSWER)
      await user.click(screen.getByRole('link', { name: '출처 1: 스마트 가로등 통합관제 12쪽' }))

      const aside = await screen.findByRole('complementary', { name: '출처 원문' })
      await within(aside).findByTitle(/원문$/)
      expect(switcher(aside)).not.toBeInTheDocument()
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
    expect(document.title).toBe('로그인 · team2')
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

describe('공고 화면 (phase 13)', () => {
  /** 화면 폭. 넓으면(80rem 이상) PDF가 요약 옆이고 좁으면 쪽을 누를 때 대화상자로 연다 */
  function screenWidth(wide: boolean) {
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: wide && query === '(min-width: 80rem)',
      media: query,
      addEventListener: () => {},
      removeEventListener: () => {},
    }))
  }

  beforeEach(() => {
    // jsdom에는 URL.createObjectURL이 없다 (phase 08 테스트와 같음)
    let count = 0
    vi.stubGlobal(
      'URL',
      class extends URL {
        static override createObjectURL = () => `blob:test/${++count}`
        static override revokeObjectURL = () => {}
      },
    )
  })

  /** 묻고 답이 오면 출처 알약을 눌러 출처 원문 패널을 연다 */
  async function openSource(question: string, answer: RegExp, pill: string) {
    const user = userEvent.setup()
    await renderApp()
    await user.type(await screen.findByLabelText('질문'), `${question}{Enter}`)
    await screen.findByText(answer)
    await user.click(screen.getByRole('link', { name: pill }))
    return user
  }

  /** 공고 화면을 주소로 바로 연다 */
  async function openDirect(path: string) {
    window.history.replaceState(null, '', path)
    const user = userEvent.setup()
    await renderApp()
    return user
  }

  const findTitle = (name: string) => screen.findByRole('heading', { level: 1, name })
  const summary = () => screen.getByRole('region', { name: '공고 요약' })
  /** 본문 안의 PDF (좁은 화면의 대화상자는 포털이라 본문 밖이다) */
  const pdfInMain = () => within(screen.getByRole('main')).queryByTitle(/원문$/)
  const SUMMARY_LABELS = [
    '예산',
    '사업기간',
    '제출마감',
    '제출방식',
    '참가자격',
    '요구조건',
    '평가방식',
  ]

  it('넓은 화면: 출처 패널의 "공고 요약 보기"로 가서 기본 정보·요약·PDF를 보고, 쪽을 누르면 PDF가 그 쪽으로 간다. 돌아가면 패널이 열려 있다 (Case 1)', async () => {
    screenWidth(true)
    const user = await openSource(
      '스마트 가로등 사업 예산 얼마야?',
      BUDGET_ANSWER,
      '출처 1: 스마트 가로등 통합관제 12쪽',
    )
    const aside = await screen.findByRole('complementary', { name: '출처 원문' })
    const link = within(aside).getByRole('link', { name: '공고 요약 보기' })
    expect(link).toHaveAttribute('href', '/documents/R023?page=12')

    await user.click(link)

    expect(await findTitle('스마트 가로등 통합관제')).toBeInTheDocument()
    expect(window.location.pathname).toBe('/documents/R023')
    const main = screen.getByRole('main')
    for (const text of [
      '가온시청',
      '공고번호 20261201234',
      '예산 350,000,000원',
      '공고일 2026년 12월 1일',
      '마감 2027년 1월 5일 17:00',
    ]) {
      expect(main).toHaveTextContent(text)
    }
    expect(document.title).toBe('스마트 가로등 통합관제 · team2')

    // 요약: 배열 순서대로, 빈 값은 "문서에 없음", 값이 여럿이면 목록
    const terms = await within(summary()).findAllByRole('term')
    expect(terms.map((term) => term.textContent?.replace(/\d+쪽$/, ''))).toEqual(SUMMARY_LABELS)
    expect(within(summary()).getByText('문서에 없음')).toBeInTheDocument()
    expect(within(summary()).getAllByRole('listitem')).toHaveLength(3)

    // 처음 쪽은 들어온 출처의 쪽(12)
    expect(await within(main).findByTitle('스마트 가로등 통합관제 원문')).toHaveAttribute(
      'src',
      expect.stringMatching(/#page=12&navpanes=0$/),
    )
    const budget = screen.getByRole('link', { name: '예산, 원문 12쪽 보기' })
    expect(budget).toHaveAttribute('aria-current', 'true')

    const requirements = screen.getByRole('link', { name: '요구조건, 원문 14쪽 보기' })
    await user.click(requirements)

    await vi.waitFor(() =>
      expect(pdfInMain()).toHaveAttribute('src', expect.stringMatching(/#page=14&navpanes=0$/)),
    )
    expect(window.location.search).toBe('?page=14')
    expect(requirements).toHaveAttribute('aria-current', 'true')
    expect(budget).not.toHaveAttribute('aria-current')
    expect(requirements).toHaveFocus()

    // 쪽 바꾸기는 기록을 쌓지 않아서 "대화로 돌아가기"(뒤로 가기) 한 번에 대화로 간다.
    // 링크 주소는 그 대화(패널이 열린 채)라 Ctrl·Cmd+클릭이면 새 탭에 열린다
    const back = screen.getByRole('link', { name: '대화로 돌아가기' })
    expect(back).toHaveAttribute('href', expect.stringMatching(/^\/conversations\/[^?]+\?source=/))
    await user.click(back)

    expect(await screen.findByRole('complementary', { name: '출처 원문' })).toBeInTheDocument()
    expect(window.location.pathname).toMatch(/^\/conversations\//)
    expect(new URLSearchParams(window.location.search).get('source')).toMatch(/:1$/)
  })

  it('마감이 날짜만이고 요약이 아직 없는 공고는 BE 문구를 흐리게 보이고, 기본 정보와 PDF는 보인다 (R031, Case 2)', async () => {
    screenWidth(true)
    const user = await openSource(
      '두 사업 예산 비교해줘',
      /유지보수 사업의 예산이/,
      '출처 2: 스마트 가로등 유지보수 8쪽',
    )
    const aside = await screen.findByRole('complementary', { name: '출처 원문' })
    await user.click(within(aside).getByRole('link', { name: '공고 요약 보기' }))

    expect(await findTitle('스마트 가로등 유지보수')).toBeInTheDocument()
    expect(screen.getByRole('main')).toHaveTextContent('마감 2027년 1월 7일')
    expect(screen.getByRole('main')).not.toHaveTextContent(/마감 2027년 1월 7일 \d/)
    expect(
      await within(summary()).findByText('아직 요약이 준비되지 않았습니다.'),
    ).toBeInTheDocument()
    expect(within(summary()).queryByRole('alert')).not.toBeInTheDocument()
    expect(within(summary()).queryAllByRole('term')).toHaveLength(0)
    expect(await within(screen.getByRole('main')).findByTitle(/원문$/)).toHaveAttribute(
      'src',
      expect.stringMatching(/#page=8&navpanes=0$/),
    )
  })

  it('주소로 바로 열면 "대화로 돌아가기"가 없고, 값이 없는 칸은 빠지며 PDF는 첫 쪽이다 (R047, Case 3)', async () => {
    screenWidth(true)
    await openDirect('/documents/R047')

    expect(await findTitle('학사정보시스템 고도화')).toBeInTheDocument()
    const main = screen.getByRole('main')
    expect(main).toHaveTextContent('나래대학교')
    for (const missing of ['공고번호', '예산', '공고일', '마감']) {
      expect(within(main).queryByText(new RegExp(`^${missing}`))).not.toBeInTheDocument()
    }
    expect(screen.queryByRole('link', { name: '대화로 돌아가기' })).not.toBeInTheDocument()
    expect(
      await within(summary()).findByText('아직 요약이 준비되지 않았습니다.'),
    ).toBeInTheDocument()
    expect(await within(main).findByTitle(/원문$/)).toHaveAttribute(
      'src',
      expect.stringMatching(/#navpanes=0$/),
    )
  })

  it('없는 공고(404)는 "공고를 찾을 수 없습니다"이고 요약·PDF가 없다', async () => {
    screenWidth(true)
    await openDirect('/documents/R999')

    const alert = await findInMain.role('alert')
    expect(alert).toHaveTextContent('공고를 찾을 수 없습니다')
    expect(within(alert).queryByRole('button', { name: '다시 시도' })).not.toBeInTheDocument()
    expect(screen.queryByRole('region', { name: '공고 요약' })).not.toBeInTheDocument()
    expect(pdfInMain()).not.toBeInTheDocument()
  })

  it('기본 정보를 받지 못하면(500) 화면 전체에 오류와 다시 시도가 보이고, 다시 시도하면 공고가 보인다 (리뷰 13)', async () => {
    screenWidth(true)
    server.use(
      http.get('/api/documents/:docId/metadata', () =>
        HttpResponse.json(
          { code: 'INTERNAL_ERROR', message: '서버에 문제가 생겼습니다.' },
          { status: 500 },
        ),
      ),
    )
    const user = await openDirect('/documents/R023')

    const alert = await findInMain.role('alert')
    expect(alert).toHaveTextContent('공고를 불러오지 못했습니다')
    expect(screen.queryByRole('region', { name: '공고 요약' })).not.toBeInTheDocument()

    server.resetHandlers()
    await user.click(within(alert).getByRole('button', { name: '다시 시도' }))
    expect(await findTitle('스마트 가로등 통합관제')).toBeInTheDocument()
    expect(await within(summary()).findAllByRole('term')).toHaveLength(SUMMARY_LABELS.length)
  })

  it('요약을 받지 못하면(500) 요약 칸에만 오류와 다시 시도가 보이고, 다시 시도하면 요약이 보인다', async () => {
    screenWidth(true)
    server.use(
      http.get('/api/documents/:docId/summary', () =>
        HttpResponse.json(
          { code: 'INTERNAL_ERROR', message: '서버에 문제가 생겼습니다.' },
          { status: 500 },
        ),
      ),
    )
    const user = await openDirect('/documents/R023')

    expect(await findTitle('스마트 가로등 통합관제')).toBeInTheDocument()
    const alert = await within(summary()).findByRole('alert')
    expect(alert).toHaveTextContent('요약을 불러오지 못했습니다')
    expect(await within(screen.getByRole('main')).findByTitle(/원문$/)).toBeInTheDocument()

    server.resetHandlers()
    await user.click(within(alert).getByRole('button', { name: '다시 시도' }))
    expect(await within(summary()).findAllByRole('term')).toHaveLength(SUMMARY_LABELS.length)
  })

  it('좁은 화면: 출처 대화상자에도 "공고 요약 보기"가 있다', async () => {
    screenWidth(false)
    await openSource(
      '스마트 가로등 사업 예산 얼마야?',
      BUDGET_ANSWER,
      '출처 1: 스마트 가로등 통합관제 12쪽',
    )

    const dialog = await screen.findByRole('dialog', { name: '스마트 가로등 통합관제' })
    expect(within(dialog).getByRole('link', { name: '공고 요약 보기' })).toHaveAttribute(
      'href',
      '/documents/R023?page=12',
    )
  })

  it('좁은 화면: PDF는 본문에 없고, 쪽을 누르면 그 쪽의 PDF가 대화상자로 열린다. 닫으면 누른 링크로 포커스가 돌아온다', async () => {
    screenWidth(false)
    const user = await openDirect('/documents/R023')

    await findTitle('스마트 가로등 통합관제')
    await within(summary()).findAllByRole('term')
    expect(pdfInMain()).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: '원문 보기' })).toBeInTheDocument()

    const budget = screen.getByRole('link', { name: '예산, 원문 12쪽 보기' })
    await user.click(budget)

    const dialog = await screen.findByRole('dialog', { name: '스마트 가로등 통합관제 원문' })
    expect(await within(dialog).findByTitle(/원문$/)).toHaveAttribute(
      'src',
      expect.stringMatching(/#page=12&navpanes=0$/),
    )
    expect(window.location.search).toBe('?page=12')

    await user.keyboard('{Escape}')

    await vi.waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    await vi.waitFor(() => expect(budget).toHaveFocus())
  })
})
