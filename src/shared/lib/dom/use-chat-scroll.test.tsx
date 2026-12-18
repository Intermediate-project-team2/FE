import { act, render, renderHook } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { useChatScroll, useKeepInView, type ScrollTarget } from './use-chat-scroll'

// jsdom에는 레이아웃이 없다. 스크롤 함수가 어떻게 불렸는지만 본다. 실제 위치는 Playwright로 본다 (phase 10).
const scrollTo = vi.fn()
const scrollBy = vi.fn()
const scrollIntoView = vi.fn()

function reducedMotion(reduce: boolean) {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: reduce && query === '(prefers-reduced-motion: reduce)',
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  }))
}

function scrolledTo(y: number) {
  Object.defineProperty(window, 'scrollY', { value: y, configurable: true })
}

beforeEach(() => {
  scrollTo.mockReset()
  scrollBy.mockReset()
  scrollIntoView.mockReset()
  vi.stubGlobal('scrollTo', scrollTo)
  vi.stubGlobal('scrollBy', scrollBy)
  Element.prototype.scrollIntoView = scrollIntoView
  reducedMotion(false)
  scrolledTo(0)
})

const end = { top: document.documentElement.scrollHeight }

type Props = { ready: boolean; target: ScrollTarget }

/** 라우터 안에서 훅을 돌린다. 처음 화면 열기는 POP이고, `push`로 연 화면은 PUSH다 */
function renderInRouter(initial: Props, { push = false } = {}) {
  let props = initial
  function Probe() {
    useChatScroll(props.ready, props.target)
    return null
  }
  const router = createMemoryRouter(
    [
      { path: '/', element: null },
      { path: '/chat', element: <Probe /> },
    ],
    { initialEntries: [push ? '/' : '/chat'] },
  )
  render(<RouterProvider router={router} />)
  if (push) act(() => void router.navigate('/chat'))
  return {
    rerender(next: Props) {
      props = next
      // 같은 화면을 다시 그린다 (주소는 그대로)
      act(() => void router.navigate('/chat', { replace: true }))
    },
  }
}

const stay = (key: string): ScrollTarget => ({ key, to: 'stay' })

describe('useChatScroll: 열 때', () => {
  it('받기 전에는 옮기지 않고, 처음 받으면 맨 아래로 바로 간다 (한 번만)', () => {
    const view = renderInRouter({ ready: false, target: stay('empty') })
    expect(scrollTo).not.toHaveBeenCalled()

    view.rerender({ ready: true, target: stay('question:m_1') })
    expect(scrollTo).toHaveBeenCalledTimes(1)
    expect(scrollTo).toHaveBeenCalledWith({ ...end, behavior: 'instant' })

    view.rerender({ ready: true, target: stay('question:m_1') })
    expect(scrollTo).toHaveBeenCalledTimes(1)
  })

  it('처음 받을 때의 목표(마지막 답)로는 가지 않는다. 열 때는 맨 아래다', () => {
    renderInRouter({
      ready: true,
      target: { key: 'answer:m_a1', to: 'element', elementId: 'message-m_a1' },
    })
    expect(scrollIntoView).not.toHaveBeenCalled()
    expect(scrollTo).toHaveBeenCalledWith({ ...end, behavior: 'instant' })
  })

  it('뒤로·앞으로 가기(POP)로 와서 저장된 위치가 이미 복원됐으면 그대로 둔다', () => {
    scrolledTo(640)
    renderInRouter({ ready: true, target: stay('question:m_1') })
    expect(scrollTo).not.toHaveBeenCalled()
  })

  it('링크로 연 화면(PUSH)이면 위치가 있어도 맨 아래로 간다', () => {
    scrolledTo(640)
    renderInRouter({ ready: true, target: stay('question:m_1') }, { push: true })
    expect(scrollTo).toHaveBeenCalledWith({ ...end, behavior: 'instant' })
  })
})

describe('useChatScroll: 연 뒤', () => {
  function opened() {
    const view = renderInRouter({ ready: true, target: stay('question:m_1') })
    scrollTo.mockReset()
    return view
  }

  it('key가 바뀌어 맨 아래가 목표면 부드럽게 맨 아래로 간다', () => {
    const view = opened()
    view.rerender({ ready: true, target: { key: 'sending:예산?', to: 'end' } })
    expect(scrollTo).toHaveBeenCalledWith({ ...end, behavior: 'smooth' })
  })

  it('key가 바뀌어 요소가 목표면 그 요소의 위쪽이 화면 위에 오게 옮긴다', () => {
    const view = opened()
    const block = document.createElement('div')
    block.id = 'message-m_a1'
    document.body.append(block)

    view.rerender({
      ready: true,
      target: { key: 'answer:m_a1', to: 'element', elementId: 'message-m_a1' },
    })

    expect(scrollIntoView).toHaveBeenCalledTimes(1)
    expect(scrollIntoView.mock.contexts[0]).toBe(block)
    expect(scrollIntoView).toHaveBeenCalledWith({ block: 'start', behavior: 'smooth' })
    block.remove()
  })

  it('key가 같거나 목표가 stay면 옮기지 않는다', () => {
    const view = opened()
    view.rerender({ ready: true, target: stay('question:m_1') })
    view.rerender({ ready: true, target: stay('question:m_2') })
    expect(scrollTo).not.toHaveBeenCalled()
    expect(scrollIntoView).not.toHaveBeenCalled()
  })

  it('움직임 줄이기 설정이면 부드럽게 넘기지 않고 바로 옮긴다', () => {
    reducedMotion(true)
    const view = opened()
    view.rerender({ ready: true, target: { key: 'sending:예산?', to: 'end' } })
    expect(scrollTo).toHaveBeenCalledWith({ ...end, behavior: 'instant' })
  })
})

describe('useKeepInView', () => {
  /** getBoundingClientRect().top을 정해 둔 요소 */
  function blockAt(top: number) {
    const block = document.createElement('div')
    document.body.append(block)
    const place = (y: number) =>
      vi.spyOn(block, 'getBoundingClientRect').mockReturnValue({ top: y } as DOMRect)
    place(top)
    return { block, place }
  }

  it('잡아 둔 요소가 key가 바뀐 뒤 아래로 밀렸으면 그만큼 스크롤해 제자리에 둔다', () => {
    const { block, place } = blockAt(120)
    const { result, rerender } = renderHook(({ key }) => useKeepInView(key), {
      initialProps: { key: 'm_6' },
    })

    result.current(block)
    place(1720) // 위에 메시지가 붙어 1600px 밀렸다
    rerender({ key: 'm_1' })

    expect(scrollBy).toHaveBeenCalledWith(0, 1600)
    block.remove()
  })

  it('key가 그대로면(받는 중 표시만 바뀜) 옮기지 않고, 한 번 맞춘 뒤에는 다시 맞추지 않는다', () => {
    const { block, place } = blockAt(120)
    const { result, rerender } = renderHook(({ key }) => useKeepInView(key), {
      initialProps: { key: 'm_6' },
    })

    result.current(block)
    rerender({ key: 'm_6' })
    expect(scrollBy).not.toHaveBeenCalled()

    place(1720)
    rerender({ key: 'm_1' })
    rerender({ key: 'm_0' })
    expect(scrollBy).toHaveBeenCalledTimes(1)
    block.remove()
  })

  it('브라우저가 이미 제자리에 두었거나(차이 0) 요소가 사라졌으면 옮기지 않는다', () => {
    const { block } = blockAt(120)
    const { result, rerender } = renderHook(({ key }) => useKeepInView(key), {
      initialProps: { key: 'm_6' },
    })

    result.current(block)
    rerender({ key: 'm_1' })
    expect(scrollBy).not.toHaveBeenCalled()

    result.current(block)
    block.remove()
    rerender({ key: 'm_0' })
    expect(scrollBy).not.toHaveBeenCalled()
  })
})
